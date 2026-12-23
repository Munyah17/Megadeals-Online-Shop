import { randomBytes } from 'node:crypto';
import { all, count, get, getSetting, httpError, insert, parse, run, slugify, tx, update } from './db.js';
import { checkAvailable, productForStorefront } from './scraper.js';

export const ORDER_BASE = 10_000_000;
export const orderCode = (id) => `#${ORDER_BASE + id}`;
export const ORDER_STATUSES = ['pending', 'processing', 'completed', 'canceled'];
export const PAYMENT_STATUSES = ['pending', 'completed', 'failed', 'refunded', 'canceled'];
export const SHIP_STATUSES = ['pending', 'picked', 'delivering', 'delivered', 'canceled'];

const money = (v) => Math.round(v * 100) / 100;
const text = (v, max = 200) => String(v ?? '').trim().slice(0, max) || null;

export function addHistory(orderId, entry, user = null) {
  insert('order_history', { order_id: orderId, text: entry, user_name: user?.name ?? null });
}

const activePercent = (r, now) => (!r.starts || r.starts <= now) && (!r.ends || r.ends >= now);
function discountFor(code, subtotal) {
  if (!code) return { amount: 0, code: null };
  const row = get("SELECT * FROM records WHERE type='discount' AND status='published' AND title=? COLLATE NOCASE", code);
  const d = parse(row?.data, {});
  if (!row || !activePercent(d, new Date().toISOString().slice(0, 10)) || (d.limit && count('SELECT COUNT(*) FROM orders WHERE discount_code=? COLLATE NOCASE AND finished=1 AND status<>?', code, 'canceled') >= Number(d.limit))) throw httpError(400, "That discount code isn't valid.");
  if (d.minimum && subtotal < Number(d.minimum)) throw httpError(400, `That code needs an order of at least $${Number(d.minimum).toFixed(2)}.`);
  const amount = d.kind === 'amount' ? Number(d.value) : subtotal * (Number(d.value) / 100);
  return { amount: money(Math.min(subtotal, Math.max(0, amount || 0))), code: row.title };
}
const taxRate = () => all("SELECT data FROM records WHERE type='tax' AND status='published'").reduce((n, r) => n + (Number(parse(r.data, {}).percent) || 0), 0);

/** Current price, with any running flash sale taken into account. */
export function livePrice(product, variant = null) {
  const base = variant?.price != null ? variant : product;
  let price = base.sale_price != null && base.sale_price < base.price ? base.sale_price : base.price;
  const today = new Date().toISOString().slice(0, 10);
  for (const r of all("SELECT data FROM records WHERE type='flash-sale' AND status='published'")) {
    const d = parse(r.data, {});
    if (!activePercent(d, today) || !String(d.products || '').split(/[\s,]+/).includes(String(product.id))) continue;
    price = Math.min(price, money(base.price * (1 - (Number(d.percent) || 0) / 100)));
  }
  return price;
}

/** Prices always come from the database, never from the shopper's browser. */
async function resolveItems(items, { check }) {
  if (!Array.isArray(items) || !items.length || items.length > 50) throw httpError(400, 'Add at least one product.');
  const out = [];
  for (const it of items) {
    const qty = Math.trunc(Number(it.qty));
    if (!(qty >= 1 && qty <= 99)) throw httpError(400, 'Choose a quantity between 1 and 99.');
    const own = String(it.id).match(/^(?:own-)?(\d+)$/);
    const product = own ? get('SELECT * FROM products WHERE id=?', Number(own[1])) : await productForStorefront(it.id);
    const store = product && get('SELECT * FROM stores WHERE id=?', product.store_id);
    if (!product || product.status !== 'published' || store.status !== 'approved') throw httpError(409, 'One of these products is no longer for sale.');
    const variants = all('SELECT * FROM product_variants WHERE product_id=?', product.id);
    const variant = variants.length ? variants.find((v) => v.id === Number(it.variantId)) : null;
    if (variants.length && !variant) throw httpError(400, `Choose an option for ${product.name}.`);
    if (check && product.source && getSetting('scraper').checkBeforeOrder) {
      const ok = await checkAvailable(product).catch(() => null);
      if (ok === false) throw httpError(409, `${product.name} has just sold out.`);
    }
    const fresh = get('SELECT * FROM products WHERE id=?', product.id);
    const freshVariant = variant && get('SELECT * FROM product_variants WHERE id=?', variant.id);
    if (!fresh.in_stock || (freshVariant && !freshVariant.in_stock) || (fresh.quantity != null && fresh.quantity < qty)) throw httpError(409, `${product.name} is out of stock.`);
    const price = livePrice(fresh, freshVariant);
    if (!(price > 0)) throw httpError(409, `${product.name} has no price yet.`);
    const commission = store.type === 'platform' ? 0 : money(price * qty * ((store.commission_percent ?? getSetting('marketplace').commissionPercent) / 100));
    out.push({
      product_id: fresh.id, store_id: store.id, name: fresh.name, sku: freshVariant?.sku || fresh.sku, image: parse(fresh.images, [])[0] ?? null, options: freshVariant?.options ?? null, price, qty, commission,
      source: fresh.source, source_url: fresh.source_url, source_price_zar: freshVariant?.source_price_zar ?? fresh.source_price_zar,
    });
  }
  return out;
}

export async function createOrder(body, { ip = null, user = null, draft = false } = {}) {
  const c = { name: text(body.name, 120), email: text(body.email)?.toLowerCase() ?? null, phone: text(body.phone, 40), address: text(body.address, 300), city: text(body.city, 80) };
  const deliveryMethod = body.deliveryMethod === 'pickup' ? 'pickup' : 'delivery';
  if (!draft && (!c.name || !c.phone)) throw httpError(400, 'Enter a name and phone number.');
  if (!draft && deliveryMethod === 'delivery' && (!c.address || !c.city)) throw httpError(400, 'Enter the delivery address and city.');
  if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) throw httpError(400, 'Enter a valid email address.');
  const payments = getSetting('payments');
  const method = payments.methods.find((m) => m.id === (body.paymentMethod || payments.default));
  if (!draft && !(method?.enabled && method.offline)) throw httpError(400, 'Choose a payment method.');
  const items = await resolveItems(body.items, { check: !draft });
  const subtotal = money(items.reduce((n, i) => n + i.price * i.qty, 0));

  return tx(() => {
    const discount = discountFor(text(body.discountCode, 40), subtotal);
    const shipping = 0; // delivery is quote-after-ordering; pickup is always free
    const tax = money((subtotal - discount.amount) * (taxRate() / 100));
    let customerId = null;
    if (!draft) {
      const known = c.email ? get('SELECT id FROM customers WHERE email=?', c.email) : get('SELECT id FROM customers WHERE phone=? AND email IS NULL', c.phone);
      customerId = known?.id ?? insert('customers', c);
      for (const i of items) {
        if (run('UPDATE products SET quantity=quantity-?, in_stock=CASE WHEN quantity-?<=0 THEN 0 ELSE in_stock END WHERE id=? AND quantity IS NOT NULL AND quantity>=?', i.qty, i.qty, i.product_id, i.qty).changes) continue;
        if (get('SELECT quantity FROM products WHERE id=?', i.product_id).quantity != null) throw httpError(409, `${i.name} is out of stock.`);
      }
    }
    const id = insert('orders', {
      ...c, customer_id: customerId, note: text(body.note, 1000), finished: !draft, payment_method: method?.id ?? null, subtotal, discount: discount.amount, discount_code: discount.code,
      shipping, tax, total: money(subtotal - discount.amount + shipping + tax), variant: ['personalised', 'holdout'].includes(body.variant) ? body.variant : null, ip,
      delivery_method: deliveryMethod,
    });
    for (const i of items) insert('order_items', { ...i, order_id: id });
    if (!draft) {
      insert('payments', { order_id: id, charge_id: randomBytes(5).toString('hex').toUpperCase(), payer: c.name, amount: money(subtotal - discount.amount + shipping + tax), method: method.id });
      insert('invoices', { order_id: id });
      addHistory(id, user ? 'Order created in the admin' : 'Order placed by the customer', user);
      if (deliveryMethod === 'delivery') addHistory(id, 'Delivery fee to be quoted — confirm the courier cost with the customer before payment');
    }
    const out = { id, code: orderCode(id), total: money(subtotal - discount.amount + shipping + tax), instructions: method?.instructions || null, deliveryMethod };
    if (deliveryMethod === 'delivery') out.deliveryNote = 'Delivery fee will be confirmed by phone before payment.';
    if (deliveryMethod === 'pickup') {
      const storeIds = [...new Set(items.map((i) => i.store_id))];
      out.pickupPoints = storeIds.map((sid) => {
        const st = get('SELECT name,address,city,phone FROM stores WHERE id=?', sid);
        return st ? { store: st.name, address: st.address, city: st.city, phone: st.phone } : null;
      }).filter(Boolean);
    }
    return out;
  });
}

/** Puts tracked stock back once, when an order moves into "canceled". */
export function setOrderStatus(order, status, user) {
  if (!ORDER_STATUSES.includes(status)) throw httpError(400, 'Unknown order status.');
  if (order.status === status) return;
  if (order.status === 'canceled') throw httpError(409, "A canceled order can't be reopened. Create a new one.");
  tx(() => {
    if (status === 'canceled') {
      for (const i of all('SELECT * FROM order_items WHERE order_id=?', order.id)) run('UPDATE products SET quantity=quantity+?, in_stock=1 WHERE id=? AND quantity IS NOT NULL', i.qty, i.product_id);
      if (order.payment_status === 'pending') setPaymentStatus(order, 'canceled', user);
    }
    update('orders', order.id, { status, updated_at: new Date().toISOString().slice(0, 19).replace('T', ' ') });
    addHistory(order.id, `Status changed to ${status}`, user);
  });
}
export function setPaymentStatus(order, status, user) {
  if (!PAYMENT_STATUSES.includes(status)) throw httpError(400, 'Unknown payment status.');
  if (order.payment_status === status) return;
  tx(() => {
    run('UPDATE payments SET status=? WHERE order_id=?', status, order.id);
    update('orders', order.id, { payment_status: status });
    addHistory(order.id, `Payment marked as ${status}`, user);
  });
}

/** What a vendor has earned from finished, paid orders, minus commission and payouts. */
export function storeBalance(storeId) {
  const earned = get("SELECT COALESCE(SUM(i.price*i.qty),0) gross, COALESCE(SUM(i.commission),0) commission FROM order_items i JOIN orders o ON o.id=i.order_id WHERE i.store_id=? AND o.finished=1 AND o.status='completed' AND o.payment_status='completed'", storeId);
  const out = get("SELECT COALESCE(SUM(CASE WHEN status='paid' THEN amount END),0) paid, COALESCE(SUM(CASE WHEN status IN ('pending','approved') THEN amount END),0) waiting FROM withdrawals WHERE store_id=?", storeId);
  return { gross: money(earned.gross), commission: money(earned.commission), paid: money(out.paid), waiting: money(out.waiting), available: money(earned.gross - earned.commission - out.paid - out.waiting) };
}

export function uniqueStoreSlug(name) {
  const base = slugify(name);
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!get('SELECT id FROM stores WHERE slug=?', slug)) return slug;
  }
}
