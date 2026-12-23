import express from 'express';
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { all, count, cronKey, db, DB_BACKUP_DIR, get, getSetting, httpError, insert, list, log, MODULES, parse, PLATFORM_STORE, run, setSetting, slugify, tx, update } from './db.js';
import { can, cleanPermissions, hashPassword, need, otherOwners, validIdentity } from './auth.js';
import { applyBulk, backupLinked, linkedCount, listBackups, previewBulk, readBackup, repriceLinked } from './prices.js';
import { parseLink, SOURCE_NAMES } from './sources.js';
import { acceptMatch, retryErrors, runBatch, scraperStatus } from './scraper.js';
import { addHistory, createOrder, orderCode, ORDER_BASE, setOrderStatus, setPaymentStatus, SHIP_STATUSES, storeBalance, uniqueStoreSlug } from './orders.js';
import { bulkProducts, cleanFolder, deleteUpload, getProduct, listProducts, saveProduct, saveUpload } from './catalogue.js';
import { getConfig, updateConfig } from '../config.js';
import { insights, intelligence, report, topPages } from './insights.js';

const S = (v, max = 5000) => (v == null ? null : String(v).trim().slice(0, max) || null);

/** Simple content types: which role module guards them, and which fields they may store. */
export const RECORD_TYPES = {
  'product-category': ['products', 'parent_id', 'image', 'description', 'position'],
  'product-tag': ['products', 'description'],
  'product-attribute': ['products', 'values', 'display'],
  'product-option': ['products', 'values', 'kind', 'required'],
  'product-collection': ['products', 'description', 'image'],
  'product-label': ['products', 'color'],
  brand: ['products', 'logo', 'website', 'description'],
  review: ['products', 'product_id', 'rating', 'customer', 'comment'],
  'flash-sale': ['products', 'percent', 'products', 'starts', 'ends'],
  discount: ['products', 'kind', 'value', 'minimum', 'limit', 'starts', 'ends'],
  tax: ['products', 'percent', 'country'],
  page: ['content', 'description', 'content', 'image'],
  post: ['content', 'excerpt', 'content', 'category', 'image', 'author'],
  'post-category': ['content', 'description'],
  'post-tag': ['content', 'description'],
  ad: ['content', 'image', 'url', 'location', 'starts', 'ends'],
  slider: ['content', 'key', 'description'],
  slide: ['content', 'slider', 'image', 'subtitle', 'button', 'link', 'position'],
  faq: ['content', 'answer', 'category', 'position'],
  'faq-category': ['content', 'description'],
  newsletter: ['content', 'name'],
  contact: ['customers', 'email', 'phone', 'subject', 'message', 'reply'],
  country: ['content', 'code'],
  state: ['content', 'country'],
  city: ['content', 'state'],
  menu: ['design', 'location', 'items'],
  offer: ['insights', 'percent', 'segment', 'placement', 'starts', 'ends', 'message'],
};
const guard = (req, _res, next) => {
  const t = RECORD_TYPES[req.params.type];
  if (!Object.hasOwn(RECORD_TYPES, req.params.type)) return next(httpError(404, 'Unknown content type.'));
  need(t[0])(req, _res, next);
};
const row2record = (r) => ({ ...parse(r.data, {}), id: r.id, title: r.title, slug: r.slug, status: r.status, created_at: r.created_at, updated_at: r.updated_at });

function recordData(type, body, old = {}) {
  const keys = RECORD_TYPES[type].slice(1);
  const data = { ...old };
  for (const k of keys) if (body[k] !== undefined) data[k] = typeof body[k] === 'string' ? body[k].trim().slice(0, 100_000) : typeof body[k] === 'number' || typeof body[k] === 'boolean' || body[k] === null ? body[k] : String(body[k]);
  if (type === 'product-category') data.parent_id = Number(data.parent_id) || null;
  for (const k of ['image', 'logo', 'url', 'link', 'website']) if (data[k] && !/^(https?:\/\/|\/(?!\/))/.test(data[k])) throw httpError(400, 'Links and images have to start with https:// or /');
  return data;
}

export function adminRoutes(app, wrap) {
  const r = express.Router();
  app.use('/api/admin', r);
  r.use((req, _res, next) => next(req.user?.role_id ? undefined : httpError(401, 'Sign in to continue.')));

  // ---- Shell ---------------------------------------------------------------
  r.get('/badges', (req, res) => res.json({
    orders: can(req, 'orders') ? count("SELECT COUNT(*) FROM orders WHERE finished=1 AND status='pending'") : 0,
    payments: can(req, 'payments') ? count("SELECT COUNT(*) FROM payments WHERE status='pending'") : 0,
    vendors: can(req, 'marketplace') ? count("SELECT COUNT(*) FROM stores WHERE status='pending'") : 0,
    withdrawals: can(req, 'marketplace') ? count("SELECT COUNT(*) FROM withdrawals WHERE status='pending'") : 0,
    vendorProducts: can(req, 'products') ? count("SELECT COUNT(*) FROM products WHERE status='pending'") : 0,
    contact: can(req, 'customers') ? count("SELECT COUNT(*) FROM records WHERE type='contact' AND status='unread'") : 0,
    review: can(req, 'scraper') ? count("SELECT COUNT(*) FROM products WHERE link_status='review'") : 0,
    plugins: getSetting('plugins'),
  }));
  r.get('/dashboard', need('dashboard'), (req, res) => res.json({
    orders: count('SELECT COUNT(*) FROM orders WHERE finished=1'), products: count('SELECT COUNT(*) FROM products'),
    customers: count('SELECT COUNT(*) FROM customers'), reviews: count("SELECT COUNT(*) FROM records WHERE type='review'"),
    pages: topPages(req.query.range),
    recent: can(req, 'orders') ? all('SELECT id,name,total,status,created_at FROM orders WHERE finished=1 ORDER BY id DESC LIMIT 6').map((o) => ({ ...o, code: orderCode(o.id) })) : [],
    scraper: can(req, 'scraper') ? scraperStatus() : null,
  }));
  r.get('/search', (req, res) => {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) return res.json({ groups: [] });
    const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    const groups = [];
    if (can(req, 'products')) groups.push({ label: 'Products', items: all("SELECT id,name FROM products WHERE name LIKE ? ESCAPE '\\' OR sku LIKE ? ESCAPE '\\' LIMIT 6", like, like).map((p) => ({ label: p.name, to: `/admin/ecommerce/products/${p.id}` })) });
    if (can(req, 'orders')) groups.push({ label: 'Orders', items: all("SELECT id,name FROM orders WHERE finished=1 AND (CAST(id+? AS TEXT) LIKE ? OR name LIKE ? ESCAPE '\\' OR email LIKE ? ESCAPE '\\') ORDER BY id DESC LIMIT 6", ORDER_BASE, `%${q.replace('#', '')}%`, like, like).map((o) => ({ label: `${orderCode(o.id)} ${o.name}`, to: `/admin/ecommerce/orders/${o.id}` })) });
    if (can(req, 'marketplace')) groups.push({ label: 'Stores', items: all("SELECT id,name FROM stores WHERE name LIKE ? ESCAPE '\\' LIMIT 5", like).map((s) => ({ label: s.name, to: `/admin/marketplace/stores/${s.id}` })) });
    res.json({ groups: groups.filter((g) => g.items.length) });
  });
  r.get('/lookups', (_req, res) => res.json({
    stores: all("SELECT id,name,type FROM stores WHERE status='approved' ORDER BY type='vendor', name"),
    categories: all("SELECT id,title,data FROM records WHERE type='product-category' ORDER BY title").map((c) => ({ id: c.id, title: c.title, parent_id: parse(c.data, {}).parent_id ?? null })),
    brands: all("SELECT title FROM records WHERE type='brand' UNION SELECT DISTINCT brand FROM products WHERE brand IS NOT NULL ORDER BY 1 LIMIT 2000").map((b) => b.title),
    collections: all("SELECT id,title FROM records WHERE type='product-collection' ORDER BY title"),
    labels: all("SELECT id,title FROM records WHERE type='product-label' ORDER BY title"),
    sources: Object.entries(SOURCE_NAMES).map(([id, name]) => ({ id, name })),
  }));

  // ---- Products ------------------------------------------------------------
  r.get('/products', need('products'), (req, res) => res.json(listProducts(req.query)));
  r.get('/products/:id', need('products'), (req, res) => res.json(getProduct(req.params.id)));
  r.post('/products', need('products'), (req, res) => { const id = saveProduct(req.body); log(req, 'created product', req.body.name); res.json({ id }); });
  r.put('/products/:id', need('products'), (req, res) => { saveProduct(req.body, { id: req.params.id }); log(req, 'edited product', `${req.params.id}`); res.json({ ok: true }); });
  r.post('/products/bulk', need('products'), (req, res) => { const n = bulkProducts(req.body.ids, req.body.action); log(req, `${req.body.action === 'delete' ? 'deleted' : `set to ${req.body.action}`} ${n} products`); res.json({ changed: n }); });

  // ---- Generic content -----------------------------------------------------
  r.get('/records/:type', guard, (req, res) => {
    const where = ['type=?'];
    const args = [req.params.type];
    if (req.query.status) { where.push('status=?'); args.push(String(req.query.status)); }
    const out = list({ select: '*', from: 'records', where, args, columns: { id: 'id', title: 'title COLLATE NOCASE', status: 'status', created_at: 'created_at' }, search: ['title', 'data'] }, req.query);
    out.rows = out.rows.map(row2record);
    if (req.params.type === 'product-category') out.rows = out.rows.map((c) => ({ ...c, parent: get('SELECT title FROM records WHERE id=?', c.parent_id ?? 0)?.title ?? null, products: count('SELECT COUNT(*) FROM products WHERE category_id=?', c.id) }));
    if (req.params.type === 'brand') out.rows = out.rows.map((c) => ({ ...c, products: count('SELECT COUNT(*) FROM products WHERE brand=? COLLATE NOCASE', c.title) }));
    if (req.params.type === 'review') out.rows = out.rows.map((c) => ({ ...c, product: get('SELECT name FROM products WHERE id=?', Number(c.product_id) || 0)?.name ?? null }));
    res.json(out);
  });
  const saveRecord = (req, res) => {
    const { type, id } = req.params;
    const old = id ? get('SELECT * FROM records WHERE id=? AND type=?', Number(id), type) : null;
    if (id && !old) throw httpError(404, 'That item no longer exists.');
    const title = String(req.body.title ?? old?.title ?? '').trim().slice(0, 250);
    if (!title) throw httpError(400, 'Fill in the name.');
    const data = recordData(type, req.body, parse(old?.data, {}));
    if (type === 'product-category' && id) for (let p = data.parent_id, n = 0; p && n < 50; n++) {
      if (p === Number(id)) throw httpError(400, "A category can't sit inside itself.");
      p = parse(get('SELECT data FROM records WHERE id=?', p)?.data, {}).parent_id;
    }
    if (['discount', 'newsletter', 'product-tag', 'brand'].includes(type) && get('SELECT id FROM records WHERE type=? AND title=? COLLATE NOCASE AND id<>?', type, title, Number(id) || 0)) throw httpError(409, `"${title}" already exists.`);
    const row = { title, slug: slugify(req.body.slug || title), status: S(req.body.status, 30) ?? old?.status ?? 'published', data, updated_at: new Date().toISOString().slice(0, 19).replace('T', ' ') };
    const saved = old ? (update('records', old.id, row), old.id) : insert('records', { ...row, type });
    log(req, `${old ? 'edited' : 'created'} ${type.replace('-', ' ')}`, title);
    res.json({ id: saved });
  };
  r.post('/records/:type', guard, saveRecord);
  r.put('/records/:type/:id', guard, saveRecord);
  r.post('/records/:type/bulk/delete', guard, (req, res) => {
    const ids = JSON.stringify((req.body.ids ?? []).map(Number));
    const n = Number(run('DELETE FROM records WHERE type=? AND id IN (SELECT value FROM json_each(?))', req.params.type, ids).changes);
    log(req, `deleted ${n} ${req.params.type.replace('-', ' ')}`);
    res.json({ changed: n });
  });

  // ---- Orders --------------------------------------------------------------
  const ORDER_COLS = { id: 'o.id', name: 'o.name COLLATE NOCASE', total: 'o.total', payment_status: 'o.payment_status', status: 'o.status', tax: 'o.tax', shipping: 'o.shipping', created_at: 'o.created_at', payment_method: 'o.payment_method' };
  r.get('/orders', need('orders'), (req, res) => {
    const where = ['o.finished=?'];
    const args = [req.query.incomplete ? 0 : 1];
    for (const k of ['status', 'payment_status']) if (req.query[k]) { where.push(`o.${k}=?`); args.push(String(req.query[k])); }
    if (Number(req.query.store)) { where.push('EXISTS (SELECT 1 FROM order_items i WHERE i.order_id=o.id AND i.store_id=?)'); args.push(Number(req.query.store)); }
    const q = { ...req.query, q: String(req.query.q || '').replace(/^#/, '') };
    const out = list({ select: 'o.*', from: 'orders o', where, args, columns: ORDER_COLS, search: ['o.name', 'o.email', 'o.phone', `CAST(o.id+${ORDER_BASE} AS TEXT)`] }, q);
    const methods = Object.fromEntries(getSetting('payments').methods.map((m) => [m.id, m.name]));
    out.rows = out.rows.map((o) => ({ ...o, code: orderCode(o.id), payment_method: methods[o.payment_method] ?? o.payment_method, items: count('SELECT COALESCE(SUM(qty),0) FROM order_items WHERE order_id=?', o.id) }));
    res.json(out);
  });
  const findOrder = (id) => get('SELECT * FROM orders WHERE id=?', Number(id)) ?? (() => { throw httpError(404, 'That order no longer exists.'); })();
  r.get('/orders/:id', need('orders'), (req, res) => {
    const o = findOrder(req.params.id);
    res.json({
      ...o, code: orderCode(o.id), payment_method_name: getSetting('payments').methods.find((m) => m.id === o.payment_method)?.name ?? null,
      items: all('SELECT i.*, s.name store, s.type store_type FROM order_items i LEFT JOIN stores s ON s.id=i.store_id WHERE i.order_id=?', o.id).map((i) => ({ ...i, options: parse(i.options, null) })),
      history: all('SELECT * FROM order_history WHERE order_id=? ORDER BY id DESC', o.id), shipments: all('SELECT * FROM shipments WHERE order_id=? ORDER BY id DESC', o.id),
      returns: all('SELECT * FROM order_returns WHERE order_id=?', o.id), payment: get('SELECT * FROM payments WHERE order_id=?', o.id) ?? null, invoice: get('SELECT id FROM invoices WHERE order_id=?', o.id) ?? null,
      customerOrders: o.customer_id ? count('SELECT COUNT(*) FROM orders WHERE customer_id=? AND finished=1', o.customer_id) : 0,
    });
  });
  r.post('/orders', need('orders'), wrap(async (req, res) => { const o = await createOrder(req.body, { user: req.user, ip: req.ip }); log(req, 'created order', o.code); res.json(o); }));
  r.put('/orders/:id', need('orders'), (req, res) => {
    const o = findOrder(req.params.id);
    const b = req.body;
    tx(() => {
      if (b.payment_status) setPaymentStatus(o, b.payment_status, req.user);
      if (b.status) setOrderStatus(findOrder(o.id), b.status, req.user);
      const contact = Object.fromEntries(['name', 'email', 'phone', 'address', 'city', 'note'].filter((k) => b[k] !== undefined).map((k) => [k, S(b[k], 500)]));
      if (Object.keys(contact).length) { update('orders', o.id, contact); addHistory(o.id, 'Order details edited', req.user); }
      if (b.shipping !== undefined) {
        const fee = Number(b.shipping);
        if (!(fee >= 0 && fee <= 10000)) throw httpError(400, 'Delivery fee has to be a number from 0 to 10000.');
        const cur = findOrder(o.id);
        const total = Math.round((cur.subtotal - cur.discount + fee + cur.tax) * 100) / 100;
        update('orders', o.id, { shipping: fee, total });
        if (cur.payment_status === 'pending') run('UPDATE payments SET amount=? WHERE order_id=?', total, o.id);
        addHistory(o.id, `Delivery fee set to $${fee.toFixed(2)} — new total $${total.toFixed(2)}`, req.user);
      }
      if (S(b.comment)) addHistory(o.id, S(b.comment, 1000), req.user);
    });
    log(req, 'updated order', orderCode(o.id));
    res.json({ ok: true });
  });
  r.post('/orders/bulk/delete', need('orders'), (req, res) => {
    const ids = JSON.stringify((req.body.ids ?? []).map(Number));
    const n = Number(run('DELETE FROM orders WHERE id IN (SELECT value FROM json_each(?))', ids).changes);
    log(req, `deleted ${n} orders`, (req.body.ids ?? []).map((i) => orderCode(Number(i))).join(', ').slice(0, 300));
    res.json({ changed: n });
  });
  r.post('/orders/:id/shipments', need('orders'), (req, res) => {
    const o = findOrder(req.params.id);
    if (o.status === 'canceled') throw httpError(409, 'This order is canceled.');
    insert('shipments', { order_id: o.id, carrier: S(req.body.carrier, 100), tracking: S(req.body.tracking, 100) });
    update('orders', o.id, { shipping_status: 'pending' });
    addHistory(o.id, 'Shipment created', req.user);
    res.json({ ok: true });
  });
  r.get('/shipments', need('orders'), (req, res) => {
    const where = req.query.status ? ['x.status=?'] : [];
    const out = list({ select: 'x.*, o.name, o.city, o.total', from: 'shipments x JOIN orders o ON o.id=x.order_id', where, args: req.query.status ? [String(req.query.status)] : [], columns: { id: 'x.id', name: 'o.name', status: 'x.status', created_at: 'x.created_at', total: 'o.total' }, search: ['o.name', 'x.tracking', 'x.carrier'] }, req.query);
    out.rows = out.rows.map((x) => ({ ...x, code: orderCode(x.order_id) }));
    res.json(out);
  });
  r.put('/shipments/:id', need('orders'), (req, res) => {
    const x = get('SELECT * FROM shipments WHERE id=?', Number(req.params.id));
    if (!x) throw httpError(404, 'That shipment no longer exists.');
    if (req.body.status && !SHIP_STATUSES.includes(req.body.status)) throw httpError(400, 'Unknown shipment status.');
    tx(() => {
      update('shipments', x.id, { status: req.body.status, tracking: req.body.tracking === undefined ? undefined : S(req.body.tracking, 100), carrier: req.body.carrier === undefined ? undefined : S(req.body.carrier, 100) });
      if (req.body.status) { update('orders', x.order_id, { shipping_status: req.body.status }); addHistory(x.order_id, `Shipment marked as ${req.body.status}`, req.user); }
    });
    res.json({ ok: true });
  });
  r.get('/invoices', need('orders'), (req, res) => {
    const out = list({ select: 'v.id, v.order_id, v.created_at, o.name, o.total, o.payment_status status', from: 'invoices v JOIN orders o ON o.id=v.order_id', columns: { id: 'v.id', name: 'o.name', total: 'o.total', status: 'o.payment_status', created_at: 'v.created_at', order: 'v.order_id' }, search: ['o.name', `CAST(o.id+${ORDER_BASE} AS TEXT)`] }, req.query);
    out.rows = out.rows.map((x) => ({ ...x, code: `INV-${x.id}`, order_code: orderCode(x.order_id) }));
    res.json(out);
  });
  r.post('/invoices/generate', need('orders'), (_req, res) => res.json({ created: Number(run('INSERT INTO invoices(order_id,created_at) SELECT id,created_at FROM orders WHERE finished=1 AND id NOT IN (SELECT order_id FROM invoices)').changes) }));
  r.get('/returns', need('orders'), (req, res) => {
    const out = list({ select: 'x.*, o.name', from: 'order_returns x JOIN orders o ON o.id=x.order_id', columns: { id: 'x.id', name: 'o.name', status: 'x.status', amount: 'x.amount', created_at: 'x.created_at' }, search: ['o.name', 'x.reason'] }, req.query);
    out.rows = out.rows.map((x) => ({ ...x, code: orderCode(x.order_id) }));
    res.json(out);
  });
  r.post('/orders/:id/returns', need('orders'), (req, res) => {
    const o = findOrder(req.params.id);
    if (!S(req.body.reason)) throw httpError(400, 'Enter a reason for the return.');
    const amount = Number(req.body.amount || 0);
    if (!(amount >= 0 && amount <= o.total)) throw httpError(400, `The refund can't be more than $${o.total.toFixed(2)}.`);
    insert('order_returns', { order_id: o.id, reason: S(req.body.reason, 1000), amount });
    addHistory(o.id, 'Return requested', req.user);
    res.json({ ok: true });
  });
  r.put('/returns/:id', need('orders'), (req, res) => {
    const x = get('SELECT * FROM order_returns WHERE id=?', Number(req.params.id));
    if (!x || !['pending', 'approved', 'completed', 'rejected'].includes(req.body.status)) throw httpError(400, 'Unknown return status.');
    update('order_returns', x.id, { status: req.body.status });
    addHistory(x.order_id, `Return ${req.body.status}`, req.user);
    res.json({ ok: true });
  });

  // ---- Customers -----------------------------------------------------------
  r.get('/customers', need('customers'), (req, res) => res.json(list({ select: "c.*, (SELECT COUNT(*) FROM orders o WHERE o.customer_id=c.id AND o.finished=1) orders, (SELECT COALESCE(SUM(total),0) FROM orders o WHERE o.customer_id=c.id AND o.payment_status='completed') spent", from: 'customers c', columns: { id: 'c.id', name: 'c.name COLLATE NOCASE', created_at: 'c.created_at', orders: 'orders', spent: 'spent' }, search: ['c.name', 'c.email', 'c.phone'] }, req.query)));
  const saveCustomer = (req, res) => {
    const row = Object.fromEntries(['name', 'email', 'phone', 'address', 'city'].map((k) => [k, S(req.body[k], 300)]));
    if (!row.name) throw httpError(400, 'Enter a name.');
    row.status = req.body.status === 'blocked' ? 'blocked' : 'active';
    if (req.params.id) update('customers', Number(req.params.id), row); else insert('customers', row);
    res.json({ ok: true });
  };
  r.post('/customers', need('customers'), saveCustomer);
  r.put('/customers/:id', need('customers'), saveCustomer);
  r.post('/customers/bulk/delete', need('customers'), (req, res) => { const n = Number(run('DELETE FROM customers WHERE id IN (SELECT value FROM json_each(?))', JSON.stringify((req.body.ids ?? []).map(Number))).changes); log(req, `deleted ${n} customers`); res.json({ changed: n }); });

  // ---- Bulk price updater --------------------------------------------------
  r.post('/pricing/preview', need('pricing'), (req, res) => res.json(previewBulk(req.body)));
  r.post('/pricing/apply', need('pricing'), (req, res) => { const out = applyBulk(req.body); log(req, `changed ${out.updated} prices`, `${req.body.action} ${req.body.value ?? ''}, backup ${out.backup}`); res.json(out); });
  r.get('/pricing/backups', need('pricing'), (_req, res) => res.json({ backups: listBackups() }));
  r.get('/pricing/backups/:name', need('pricing'), (req, res) => { const csv = readBackup(req.params.name); res.attachment(req.params.name).type('text/csv').send(csv); });
  r.post('/pricing/restore', need('pricing'), (req, res) => { const out = applyBulk({ action: 'csv', csv: readBackup(String(req.body.name)) }); log(req, `restored ${out.updated} prices`, req.body.name); res.json(out); });

  // ---- Product scraper -----------------------------------------------------
  const scraperSettings = () => {
    const { zarToUsd, markupPercent, vendorMarkups, rounding, useListPrice, takealotApi, vendors, demoFallback } = getConfig();
    return { ...getSetting('scraper'), zarToUsd, markupPercent, vendorMarkups, rounding, useListPrice, takealotApi, vendors, demoFallback };
  };
  r.get('/scraper', need('scraper'), (req, res) => res.json({
    status: scraperStatus(), settings: scraperSettings(), automatic: linkedCount(), cronKey: can(req, 'scraper', 'manage') ? cronKey() : null,
    links: all('SELECT l.*, c.title category FROM scrape_links l LEFT JOIN records c ON c.id=l.category_id ORDER BY l.id DESC LIMIT 100'),
    problems: all('SELECT * FROM scrape_problems ORDER BY id DESC LIMIT 25'),
  }));
  r.post('/scraper/links', need('scraper'), wrap(async (req, res) => {
    const urls = [...new Set(String(req.body.links || '').split(/\s+/).filter(Boolean))];
    if (!urls.length) throw httpError(400, 'Paste at least one link.');
    if (urls.length > 100) throw httpError(400, 'Add up to 100 links at a time.');
    const max = req.body.max ? Math.trunc(Number(req.body.max)) : null;
    if (max != null && !(max > 0)) throw httpError(400, 'The maximum has to be 1 or more.');
    const category = Number(req.body.categoryId) || null;
    if (category && !get("SELECT id FROM records WHERE id=? AND type='product-category'", category)) throw httpError(400, 'That category no longer exists.');
    const added = [];
    const failed = [];
    for (const u of urls) {
      try { added.push(await parseLink(u)); } catch (e) { failed.push({ url: u, error: e.message }); }
    }
    tx(() => added.forEach((l) => insert('scrape_links', { ...l, category_id: category, max_products: l.kind === 'list' ? max : null })));
    if (added.length) log(req, `queued ${added.length} import links`);
    res.json({ added: added.length, failed });
  }));
  r.delete('/scraper/links/:id', need('scraper'), (req, res) => { run('DELETE FROM scrape_links WHERE id=?', Number(req.params.id)); res.json({ ok: true }); });
  r.post('/scraper/run', need('scraper'), (_req, res) => {
    if (scraperStatus().running) return res.json({ started: false });
    runBatch(20_000, 'manual').catch((e) => console.error('[scraper]', e));
    res.json({ started: true });
  });
  r.post('/scraper/retry', need('scraper'), (_req, res) => { retryErrors(); res.json({ ok: true }); });
  r.put('/scraper/settings', need('scraper'), (req, res) => {
    const b = req.body;
    const limits = { autoLinkScore: [1, 101], ignoreBelowScore: [0, 100], refreshHours: [1, 720], requestsPerMinute: [1, 120], imagesPerProduct: [1, 12], maxOptions: [0, 200] };
    const next = {};
    for (const [k, [min, max]] of Object.entries(limits)) if (b[k] !== undefined) {
      const n = Number(b[k]);
      if (b[k] === '' || !Number.isInteger(n) || n < min || n > max) throw httpError(400, `${k.replace(/([A-Z])/g, ' $1').toLowerCase()} has to be a whole number from ${min} to ${max}.`);
      next[k] = n;
    }
    for (const k of ['autoRun', 'matchExisting', 'refreshLinked', 'overwriteNames', 'overwriteDescriptions', 'checkBeforeOrder', 'publishImported']) if (b[k] !== undefined) next[k] = !!b[k];
    if (['pdpl', 'pdpxl', 'zoom'].includes(b.imageSize)) next.imageSize = b.imageSize;
    if (b.zarToUsd !== undefined && !(Number(b.zarToUsd) > 0)) throw httpError(400, 'Rand per 1 US dollar has to be more than 0.');
    if (b.markupPercent !== undefined && (b.markupPercent === '' || !(Number(b.markupPercent) >= 0))) throw httpError(400, 'Markup has to be 0 or more.');
    if (b.takealotApi !== undefined && !/^https:\/\/api\.takealot\.com\/rest\/v-[\d-]+$/.test(b.takealotApi)) throw httpError(400, 'The Takealot API address has to look like https://api.takealot.com/rest/v-1-19-0');
    const pricing = (c) => JSON.stringify([c.zarToUsd, c.markupPercent, c.rounding, c.useListPrice, ...Object.keys(SOURCE_NAMES).map((s) => c.vendorMarkups[s] ?? null)]);
    const before = pricing(getConfig());
    setSetting('scraper', next);
    const patch = Object.fromEntries(['zarToUsd', 'markupPercent', 'vendorMarkups', 'rounding', 'useListPrice', 'takealotApi', 'vendors', 'demoFallback'].filter((k) => b[k] !== undefined).map((k) => [k, b[k]]));
    updateConfig(patch);
    let repriced = 0;
    let backup = null;
    if (pricing(getConfig()) !== before) {
      backup = backupLinked();
      repriced = repriceLinked();
    }
    log(req, 'saved scraper settings', repriced ? `${repriced} prices updated` : null);
    res.json({ repriced, backup });
  });
  r.get('/scraper/matches', need('scraper'), (req, res) => {
    const out = list({ select: 'id,name,price,sale_price,images,match', from: 'products', where: ["link_status='review'"], columns: { id: 'id', score: "json_extract(match,'$.score')" }, defaultSort: 'score', search: ['name'] }, req.query);
    out.rows = out.rows.map((p) => ({ ...p, image: parse(p.images, [])[0] ?? null, match: parse(p.match, {}) }));
    res.json(out);
  });
  r.post('/scraper/matches', need('scraper'), (req, res) => {
    let n = 0;
    tx(() => {
      for (const id of (req.body.ids ?? []).map(Number)) {
        const p = get("SELECT * FROM products WHERE id=? AND link_status='review'", id);
        if (!p) continue;
        if (req.body.accept) acceptMatch(p, parse(p.match, {})); else update('products', id, { link_status: 'rejected', match: null });
        n++;
      }
    });
    log(req, `${req.body.accept ? 'accepted' : 'rejected'} ${n} matches`);
    res.json({ changed: n });
  });

  // ---- Marketplace ---------------------------------------------------------
  r.get('/stores', need('marketplace'), (req, res) => {
    const where = [];
    const args = [];
    if (req.query.status) { where.push('s.status=?'); args.push(String(req.query.status)); }
    if (req.query.type) { where.push('s.type=?'); args.push(String(req.query.type)); }
    res.json(list({ select: 's.id,s.name,s.slug,s.type,s.status,s.owner_name,s.email,s.phone,s.city,s.sells,s.logo,s.color,s.commission_percent,s.created_at,(SELECT COUNT(*) FROM products p WHERE p.store_id=s.id) products', from: 'stores s', where, args, columns: { id: 's.id', name: 's.name COLLATE NOCASE', status: 's.status', created_at: 's.created_at', products: 'products' }, search: ['s.name', 's.owner_name', 's.email', 's.phone'] }, req.query));
  });
  const findStore = (id) => get('SELECT * FROM stores WHERE id=?', Number(id)) ?? (() => { throw httpError(404, 'That store no longer exists.'); })();
  r.get('/stores/:id', need('marketplace'), (req, res) => {
    const s = findStore(req.params.id);
    res.json({ ...s, balance: storeBalance(s.id), products: count('SELECT COUNT(*) FROM products WHERE store_id=?', s.id), published: count("SELECT COUNT(*) FROM products WHERE store_id=? AND status='published'", s.id), orders: count('SELECT COUNT(DISTINCT order_id) FROM order_items i JOIN orders o ON o.id=i.order_id WHERE i.store_id=? AND o.finished=1', s.id), login: get('SELECT email,last_login_at FROM users WHERE store_id=?', s.id) ?? null });
  });
  r.put('/stores/:id', need('marketplace'), (req, res) => {
    const s = findStore(req.params.id);
    res.json(saveStore(s, req.body, { admin: true }) ?? { ok: true });
    log(req, 'edited store', s.name);
  });
  r.post('/stores', need('marketplace'), wrap(async (req, res) => {
    const id = await openStore(req.body, 'approved');
    log(req, 'created store', req.body.store);
    res.json({ id });
  }));
  r.post('/stores/:id/status', need('marketplace'), (req, res) => {
    const s = findStore(req.params.id);
    const { status } = req.body;
    if (s.type === 'platform') throw httpError(400, "The house store can't be changed.");
    if (!['approved', 'rejected', 'suspended'].includes(status)) throw httpError(400, 'Unknown store status.');
    if (status === 'rejected' && !S(req.body.note)) throw httpError(400, 'Tell the vendor why, so they know what to fix.');
    update('stores', s.id, { status, review_note: S(req.body.note, 1000), reviewed_at: new Date().toISOString() });
    log(req, `${status} vendor`, s.name);
    res.json({ ok: true });
  });
  r.get('/withdrawals', need('marketplace'), (req, res) => {
    const where = req.query.status ? ['w.status=?'] : [];
    res.json(list({ select: 'w.*, s.name store', from: 'withdrawals w JOIN stores s ON s.id=w.store_id', where, args: req.query.status ? [String(req.query.status)] : [], columns: { id: 'w.id', amount: 'w.amount', store: 's.name', status: 'w.status', created_at: 'w.created_at' }, search: ['s.name'] }, req.query));
  });
  r.put('/withdrawals/:id', need('marketplace'), (req, res) => {
    const w = get('SELECT * FROM withdrawals WHERE id=?', Number(req.params.id));
    if (!w || !['approved', 'paid', 'rejected'].includes(req.body.status)) throw httpError(400, 'Unknown payout status.');
    if (['paid', 'rejected'].includes(w.status)) throw httpError(409, `This payout is already ${w.status}.`);
    update('withdrawals', w.id, { status: req.body.status, note: S(req.body.note, 500) });
    log(req, `marked payout ${req.body.status}`, `$${w.amount.toFixed(2)}`);
    res.json({ ok: true });
  });

  // ---- Payments ------------------------------------------------------------
  r.get('/payments', need('payments'), (req, res) => {
    const where = req.query.status ? ['p.status=?'] : [];
    const out = list({ select: 'p.*', from: 'payments p', where, args: req.query.status ? [String(req.query.status)] : [], columns: { id: 'p.id', charge_id: 'p.charge_id', payer: 'p.payer', amount: 'p.amount', method: 'p.method', status: 'p.status', created_at: 'p.created_at' }, search: ['p.charge_id', 'p.payer'] }, req.query);
    const names = Object.fromEntries(getSetting('payments').methods.map((m) => [m.id, m.name]));
    out.rows = out.rows.map((p) => ({ ...p, method: names[p.method] ?? p.method, order_code: orderCode(p.order_id) }));
    res.json(out);
  });
  r.put('/payments/:id', need('payments'), (req, res) => {
    const p = get('SELECT * FROM payments WHERE id=?', Number(req.params.id));
    if (!p) throw httpError(404, 'That payment no longer exists.');
    setPaymentStatus(findOrder(p.order_id), req.body.status, req.user);
    log(req, `marked payment ${req.body.status}`, p.charge_id);
    res.json({ ok: true });
  });
  const methodView = () => {
    const p = getSetting('payments');
    return { default: p.default, methods: p.methods.map((m) => ({ ...m, saved: Object.keys(p.secrets[m.id] ?? {}) })) };
  };
  r.get('/payment-methods', need('payments'), (_req, res) => res.json(methodView()));
  r.put('/payment-methods', need('payments'), (req, res) => {
    const p = getSetting('payments');
    const b = req.body;
    if (Array.isArray(b.order)) p.methods.sort((x, y) => b.order.indexOf(x.id) - b.order.indexOf(y.id));
    const m = p.methods.find((x) => x.id === b.id);
    if (m) {
      for (const k of ['name', 'description', 'instructions']) if (b[k] !== undefined) m[k] = S(b[k], 2000) ?? '';
      if (!m.name) throw httpError(400, 'Enter a name customers will see.');
      if (b.enabled !== undefined) {
        if (b.enabled && !m.offline) throw httpError(409, `${m.name} isn't connected to checkout yet, so it can't be turned on.`);
        m.enabled = !!b.enabled;
      }
      for (const f of m.fields ?? []) if (S(b.secrets?.[f], 500)) (p.secrets[m.id] ??= {})[f] = S(b.secrets[f], 500);
    }
    if (b.default) p.default = p.methods.find((x) => x.id === b.default && x.enabled)?.id ?? (() => { throw httpError(400, 'Turn this method on before making it the default.'); })();
    if (!p.methods.find((x) => x.id === p.default)?.enabled) p.default = p.methods.find((x) => x.enabled)?.id ?? null;
    setSetting('payments', p);
    log(req, 'edited payment methods', m?.name);
    res.json(methodView());
  });

  // ---- Settings ------------------------------------------------------------
  const SETTING_MODULE = { general: 'design', design: 'design', plugins: 'design', marketplace: 'marketplace', intelligence: 'insights' };
  r.use('/settings/:key', (req, res, next) => (Object.hasOwn(SETTING_MODULE, req.params.key) ? need(SETTING_MODULE[req.params.key])(req, res, next) : next(httpError(404, 'Unknown settings.'))));
  r.get('/settings/:key', (req, res) => res.json(getSetting(req.params.key)));
  r.put('/settings/:key', (req, res) => {
    const { key } = req.params;
    const cur = getSetting(key);
    const next = {};
    for (const [k, v] of Object.entries(cur)) {
      const given = req.body[k];
      if (given === undefined) continue;
      if (k === 'sections') {
        const known = new Map(v.map((x) => [x.id, x]));
        const ordered = (Array.isArray(given) ? given : []).filter((x) => known.has(x.id));
        if (ordered.length !== v.length) throw httpError(400, 'The section list is incomplete. Reload and try again.');
        next[k] = ordered.map((x) => ({ ...known.get(x.id), on: !!x.on }));
      } else if (typeof v === 'boolean') next[k] = !!given;
      else if (typeof v === 'number' || (v === null && k === 'freeDeliveryOver') || k === 'freeDeliveryOver') {
        next[k] = given === '' || given === null ? (k === 'freeDeliveryOver' ? null : v) : Number(given);
        if (next[k] !== null && !(next[k] >= 0)) throw httpError(400, 'Numbers have to be 0 or more.');
      } else next[k] = String(given ?? '').slice(0, 50_000);
      if (/^(primary|accent|background)$/.test(k) && !/^#[0-9a-f]{6}$/i.test(next[k])) throw httpError(400, 'Colours have to look like #161B3E.');
    }
    if (next.commissionPercent > 100 || next.holdoutPercent > 100) throw httpError(400, "A percentage can't be more than 100.");
    log(req, `saved ${key} settings`);
    res.json(setSetting(key, next));
  });

  // ---- Insights ------------------------------------------------------------
  r.get('/report', need('dashboard'), (req, res) => res.json(report(req.query.days)));
  r.get('/intelligence', need('insights'), (req, res) => res.json(intelligence(req.query.days)));
  r.get('/insights', need('insights'), (_req, res) => res.json(insights()));

  // ---- Media ---------------------------------------------------------------
  r.get('/media', need('media'), (req, res) => {
    const folder = cleanFolder(req.query.folder);
    const out = list({ select: 'm.*, s.name store', from: 'media m LEFT JOIN stores s ON s.id=m.store_id', where: ["m.folder=?", "m.mime<>'folder'"], args: [folder], columns: { id: 'm.id', name: 'm.name COLLATE NOCASE', size: 'm.size' }, search: ['m.name'] }, { per: 60, ...req.query });
    const prefix = folder ? `${folder}/` : '';
    const folders = [...new Set(all('SELECT DISTINCT folder FROM media WHERE folder LIKE ?', `${prefix}%`).map((x) => x.folder.slice(prefix.length).split('/')[0]).filter((f, i, l) => f && l[i]))];
    res.json({ ...out, folder, folders: folders.sort(), rows: out.rows.map((m) => ({ ...m, url: `/uploads/${m.file}` })) });
  });
  r.post('/media', need('media'), express.raw({ type: () => true, limit: '10mb' }), (req, res) => res.json(saveUpload(req.body, { name: req.query.name, folder: req.query.folder })));
  r.post('/media/folder', need('media'), (req, res) => {
    const folder = cleanFolder(`${req.body.parent || ''}/${req.body.name || ''}`);
    if (!folder || folder === cleanFolder(req.body.parent)) throw httpError(400, 'Enter a folder name with letters or numbers.');
    if (!get('SELECT id FROM media WHERE folder=?', folder)) insert('media', { folder, name: '', file: `folder:${folder}`, mime: 'folder', size: 0 });
    res.json({ folder });
  });
  r.post('/media/delete', need('media'), (req, res) => {
    const rows = all("SELECT * FROM media WHERE mime<>'folder' AND id IN (SELECT value FROM json_each(?))", JSON.stringify((req.body.ids ?? []).map(Number)));
    rows.forEach(deleteUpload);
    log(req, `deleted ${rows.length} media files`);
    res.json({ changed: rows.length });
  });

  // ---- Platform administration ----------------------------------------------
  r.get('/users', need('system'), (req, res) => res.json(list({ select: 'u.id,u.name,u.email,u.status,u.role_id,u.last_login_at,u.created_at,r.name role', from: 'users u JOIN roles r ON r.id=u.role_id', columns: { id: 'u.id', name: 'u.name COLLATE NOCASE', created_at: 'u.created_at', role: 'r.name', last_login_at: 'u.last_login_at' }, search: ['u.name', 'u.email'] }, req.query)));
  const isOwner = (req) => req.user.locked === 1;
  const saveUser = wrap(async (req, res) => {
    const id = Number(req.params.id) || null;
    const old = id && get('SELECT u.*, r.locked FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=?', id);
    if (id && !old) throw httpError(404, 'That user no longer exists.');
    const row = { ...validIdentity(req.body), status: req.body.status === 'disabled' ? 'disabled' : 'active' };
    const role = get('SELECT * FROM roles WHERE id=?', Number(req.body.role_id));
    if (!role) throw httpError(400, 'Choose a role.');
    if ((role.locked || old?.locked) && !isOwner(req)) throw httpError(403, 'Only an owner can add or change owners.');
    if (old?.locked && (!role.locked || row.status !== 'active') && !otherOwners(id)) throw httpError(400, 'Keep at least one active owner.');
    if (get('SELECT id FROM users WHERE email=? AND id<>?', row.email, id ?? 0)) throw httpError(409, 'That email address is already used.');
    if (req.body.password || !id) row.password_hash = await hashPassword(req.body.password);
    row.role_id = role.id;
    if (id) {
      update('users', id, row);
      if ((row.password_hash || row.status !== 'active') && id !== req.user.id) run('DELETE FROM sessions WHERE user_id=?', id);
    } else insert('users', row);
    log(req, `${id ? 'edited' : 'created'} user`, row.email);
    res.json({ ok: true });
  });
  r.post('/users', need('system'), saveUser);
  r.put('/users/:id', need('system'), saveUser);
  r.delete('/users/:id', need('system'), (req, res) => {
    const id = Number(req.params.id);
    const u = get('SELECT u.*, r.locked FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=?', id);
    if (!u) throw httpError(404, 'That user no longer exists.');
    if (id === req.user.id) throw httpError(400, "You can't delete your own account.");
    if (u.locked && !isOwner(req)) throw httpError(403, 'Only an owner can remove owners.');
    run('DELETE FROM users WHERE id=?', id);
    log(req, 'deleted user', u.email);
    res.json({ ok: true });
  });
  r.get('/roles', need('system'), (_req, res) => res.json({ modules: MODULES, roles: all('SELECT r.*, (SELECT COUNT(*) FROM users u WHERE u.role_id=r.id) users FROM roles r ORDER BY r.id').map((x) => ({ ...x, permissions: parse(x.permissions, {}) })) }));
  const saveRole = (req, res) => {
    if (!isOwner(req)) throw httpError(403, 'Only an owner can change roles.');
    const id = Number(req.params.id) || null;
    if (id && get('SELECT locked FROM roles WHERE id=?', id)?.locked) throw httpError(400, 'The Owner role always has full access.');
    const name = S(req.body.name, 60);
    if (!name) throw httpError(400, 'Enter a role name.');
    if (get('SELECT id FROM roles WHERE name=? COLLATE NOCASE AND id<>?', name, id ?? 0)) throw httpError(409, 'A role with that name already exists.');
    const row = { name, description: S(req.body.description, 200), permissions: cleanPermissions(req.body.permissions) };
    if (id) update('roles', id, row); else insert('roles', row);
    log(req, `${id ? 'edited' : 'created'} role`, name);
    res.json({ ok: true });
  };
  r.post('/roles', need('system'), saveRole);
  r.put('/roles/:id', need('system'), saveRole);
  r.delete('/roles/:id', need('system'), (req, res) => {
    const x = get('SELECT * FROM roles WHERE id=?', Number(req.params.id));
    if (!isOwner(req) || !x || x.locked) throw httpError(403, "This role can't be deleted.");
    if (count('SELECT COUNT(*) FROM users WHERE role_id=?', x.id)) throw httpError(409, 'Move its users to another role first.');
    run('DELETE FROM roles WHERE id=?', x.id);
    res.json({ ok: true });
  });
  r.get('/activity', need('system'), (req, res) => res.json(list({ select: '*', from: 'activity', columns: { id: 'id', user_name: 'user_name', created_at: 'created_at' }, search: ['user_name', 'action', 'subject'] }, req.query)));
  const backups = () => readdirSync(DB_BACKUP_DIR).filter((f) => f.endsWith('.db')).map((name) => { const s = statSync(join(DB_BACKUP_DIR, name)); return { name, size: s.size, created_at: s.mtime.toISOString() }; }).sort((a, b) => b.name.localeCompare(a.name));
  const backupPath = (req) => {
    if (!isOwner(req)) throw httpError(403, 'Only an owner can use backups.');
    if (!backups().some((b) => b.name === req.params.name)) throw httpError(404, 'That backup no longer exists.');
    return join(DB_BACKUP_DIR, req.params.name);
  };
  r.get('/backups', need('system'), (_req, res) => res.json({ backups: backups() }));
  r.post('/backups', need('system'), (req, res) => {
    const file = join(DB_BACKUP_DIR, `megadeals-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
    if (!existsSync(file)) db.prepare('VACUUM INTO ?').run(file);
    log(req, 'created a database backup');
    res.json({ backups: backups() });
  });
  r.get('/backups/:name', need('system'), (req, res) => { const p = backupPath(req); log(req, 'downloaded a backup', req.params.name); res.download(p); });
  r.delete('/backups/:name', need('system'), (req, res) => { rmSync(backupPath(req)); log(req, 'deleted a backup', req.params.name); res.json({ ok: true }); });
}

/** Used by the public application form (pending) and by staff adding a vendor (approved). */
export async function openStore(body, status) {
  const identity = validIdentity({ name: body.owner, email: body.email });
  const name = S(body.store, 80);
  if (!name) throw httpError(400, 'Enter a store name.');
  if (!S(body.phone, 40) || !/\d{6,}/.test(String(body.phone).replace(/\D/g, ''))) throw httpError(400, 'Enter a phone number we can reach you on.');
  const taken = () => { if (get('SELECT id FROM users WHERE email=?', identity.email)) throw httpError(409, 'That email address already has an account. Sign in instead.'); };
  taken();
  const password_hash = await hashPassword(body.password);
  return tx(() => {
    taken();
    if (get('SELECT id FROM stores WHERE name=? COLLATE NOCASE', name)) throw httpError(409, 'That store name is taken. Choose another.');
    const id = insert('stores', { slug: uniqueStoreSlug(name), name, status, owner_name: identity.name, email: identity.email, phone: S(body.phone, 40), address: S(body.address, 300), city: S(body.city, 80), business_reg: S(body.business_reg, 80), sells: S(body.sells, 300), description: S(body.description, 2000), reviewed_at: status === 'approved' ? new Date().toISOString() : null });
    insert('users', { ...identity, password_hash, store_id: id });
    return id;
  });
}

export function saveStore(s, body, { admin = false } = {}) {
  const row = {};
  for (const [k, max] of [['name', 80], ['phone', 40], ['address', 300], ['city', 80], ['description', 2000], ['sells', 300], ['payout_method', 60], ['payout_details', 500], ['logo', 500], ['cover', 500]]) if (body[k] !== undefined) row[k] = S(body[k], max);
  if ('name' in row && !row.name) throw httpError(400, 'Enter a store name.');
  if (row.name && get('SELECT id FROM stores WHERE name=? COLLATE NOCASE AND id<>?', row.name, s.id)) throw httpError(409, 'That store name is taken. Choose another.');
  for (const k of ['logo', 'cover']) if (row[k] && !/^(https:\/\/|\/uploads\/[\w.-]+$)/.test(row[k])) throw httpError(400, 'Upload an image or use an https:// link.');
  if (/^#[0-9a-f]{6}$/i.test(body.color || '')) row.color = body.color;
  if (admin && body.commission_percent !== undefined && s.id !== PLATFORM_STORE) {
    row.commission_percent = body.commission_percent === '' || body.commission_percent === null ? null : Number(body.commission_percent);
    if (row.commission_percent !== null && !(row.commission_percent >= 0 && row.commission_percent <= 100)) throw httpError(400, 'Commission has to be between 0 and 100%.');
  }
  if (admin) for (const k of ['owner_name', 'business_reg']) if (body[k] !== undefined) row[k] = S(body[k], 120);
  update('stores', s.id, row);
}
