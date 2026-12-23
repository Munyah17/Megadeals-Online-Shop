import express from 'express';
import { timingSafeEqual } from 'node:crypto';
import { all, count, cronKey, get, getSetting, httpError, insert, list, log, parse, UPLOAD_DIR } from './db.js';
import { announceSetup, authRoutes, needVendor, rateLimit, session, startSession } from './auth.js';
import { adminRoutes, openStore, saveStore } from './routes.js';
import { createOrder, orderCode, storeBalance } from './orders.js';
import { bulkProducts, getProduct, listProducts, ownProducts, saveProduct, saveUpload, deleteUpload } from './catalogue.js';
import { runBatch, startScheduler } from './scraper.js';
import { pruneEvents, track } from './insights.js';
import { proxyImage } from '../conceal.js';

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const S = (v, max = 300) => String(v ?? '').trim().slice(0, max) || null;
const firstPartyPath = (v) => {
  const path = S(v);
  return path && path.startsWith('/') && !path.startsWith('//') && !/^\/(api|admin|vendor)(\/|$)/.test(path) ? path : null;
};
const HOUR = 3600_000;

/** Everything behind the admin portal, the vendor portal and the storefront's store features. */
export function mountPortal(app) {
  app.use('/uploads', express.static(UPLOAD_DIR, { index: false, maxAge: '30d', immutable: true, setHeaders: (res) => { res.set('X-Content-Type-Options', 'nosniff'); res.set('Content-Security-Policy', "default-src 'none'"); } }));
  app.use(session);
  authRoutes(app, wrap);
  adminRoutes(app, wrap);
  vendorRoutes(app);
  publicRoutes(app);
}

export function startPortal() {
  announceSetup();
  startScheduler();
  pruneEvents();
  setInterval(pruneEvents, 6 * HOUR).unref();
}

export function errorHandler(err, _req, res, _next) {
  if (res.headersSent) return;
  const status = err.expose && err.httpStatus ? err.httpStatus : err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 413 ? 'That file is too big. The limit is 10 MB.' : status === 500 ? 'Something went wrong on the server. Try again.' : err.message });
}

function publicRoutes(app) {
  // What the storefront needs to draw itself
  app.get('/api/site', (_req, res) => {
    const { customCss, ...design } = getSetting('design');
    const p = getSetting('payments');
    const m = getSetting('marketplace');
    res.json({
      general: getSetting('general'), design: { ...design, customCss }, plugins: getSetting('plugins'), vendors: { applicationsOpen: m.applicationsOpen, commissionPercent: m.commissionPercent },
      paymentMethods: p.methods.filter((x) => x.enabled && x.offline).map((x) => ({ id: x.id, name: x.name, description: x.description, default: x.id === p.default })),
    });
  });
  const PUBLIC_TYPES = ['page', 'post', 'post-category', 'faq', 'faq-category', 'slider', 'slide', 'ad', 'menu', 'product-category', 'brand', 'country', 'state', 'city'];
  app.get('/api/content/:type', (req, res) => {
    if (!PUBLIC_TYPES.includes(req.params.type)) throw httpError(404, 'Unknown content type.');
    res.json({ items: all("SELECT * FROM records WHERE type=? AND status='published' ORDER BY COALESCE(json_extract(data,'$.position'),0)+0, id LIMIT 500", req.params.type).map((r) => ({ ...parse(r.data, {}), id: r.id, title: r.title, slug: r.slug })) });
  });

  app.get('/api/stores', (_req, res) => res.json({ stores: all("SELECT s.id,s.slug,s.name,s.type,s.description,s.logo,s.cover,s.color,s.city,(SELECT COUNT(*) FROM products p WHERE p.store_id=s.id AND p.status='published') products FROM stores s WHERE s.status='approved' ORDER BY s.type='vendor', s.name") }));
  app.get('/api/stores/:slug', (req, res) => {
    const s = get("SELECT id,slug,name,type,description,logo,cover,color,city FROM stores WHERE slug=? AND status='approved'", req.params.slug);
    if (!s) throw httpError(404, 'That store no longer exists.');
    res.json({ store: s, ...ownProducts({ storeIds: [s.id], offset: Math.max(0, Math.trunc(Number(req.query.after)) || 0), limit: 24 }) });
  });
  app.get('/api/products/:id', (req, res) => {
    const p = getProduct(String(req.params.id).replace(/^own-/, ''));
    if (p.status !== 'published' || get('SELECT status FROM stores WHERE id=?', p.store_id).status !== 'approved') throw httpError(404, 'That product is no longer for sale.');
    res.json({
      id: p.id, name: p.name, description: p.description, brand: p.brand, price: p.price, sale_price: p.sale_price, in_stock: !!p.in_stock, images: Array.isArray(p.images) ? p.images.map(proxyImage) : p.images, attributes: p.attributes, rating: p.rating, store: { id: p.store_id, name: p.store },
      variants: p.variants.map((v) => ({ id: v.id, options: v.options, price: v.price ?? p.price, sale_price: v.price != null ? v.sale_price : p.sale_price, in_stock: !!v.in_stock })),
    });
  });

  app.post('/api/vendors/apply', wrap(async (req, res) => {
    rateLimit(`apply:${req.ip}`, 5, HOUR);
    if (!getSetting('marketplace').applicationsOpen) throw httpError(403, "We aren't taking new vendors right now.");
    if (!req.body.agree) throw httpError(400, 'Accept the vendor terms to continue.');
    const id = await openStore(req.body, 'pending');
    startSession(res, get('SELECT id FROM users WHERE store_id=?', id).id);
    log({ ip: req.ip }, 'received a vendor application', S(req.body.store, 80));
    res.json({ ok: true });
  }));

  app.post('/api/orders', wrap(async (req, res) => { rateLimit(`order:${req.ip}`, 20, HOUR); res.json(await createOrder(req.body, { ip: req.ip })); }));
  // Saved when checkout starts, so unfinished orders can be followed up
  app.post('/api/orders/draft', wrap(async (req, res) => { rateLimit(`draft:${req.ip}`, 20, HOUR); const o = await createOrder(req.body, { ip: req.ip, draft: true }); res.json({ id: o.id }); }));

  app.post('/api/track', (req, res) => {
    rateLimit(`track:${req.ip}`, 600, HOUR);
    const type = String(req.body.type);
    if (!['view', 'impression', 'click', 'cart', 'purchase'].includes(type)) throw httpError(400, 'Unknown event type.');
    const path = type === 'view' ? firstPartyPath(req.body.path) : S(req.body.path);
    if (type === 'view' && !path) throw httpError(400, 'Only storefront page paths can be recorded as visits.');
    track({ type, path, title: S(req.body.title), visitor: S(req.body.visitor, 64), variant: ['personalised', 'holdout'].includes(req.body.variant) ? req.body.variant : null, placement: S(req.body.placement, 60), strategy: S(req.body.strategy, 60) });
    res.status(204).end();
  });
  app.post('/api/newsletter', (req, res) => {
    rateLimit(`news:${req.ip}`, 10, HOUR);
    const email = S(req.body.email, 200)?.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) throw httpError(400, 'Enter a valid email address.');
    if (!get("SELECT id FROM records WHERE type='newsletter' AND title=?", email)) insert('records', { type: 'newsletter', title: email, data: { name: S(req.body.name, 120) } });
    res.json({ ok: true });
  });
  app.post('/api/contact', (req, res) => {
    rateLimit(`contact:${req.ip}`, 10, HOUR);
    const d = { email: S(req.body.email, 200), phone: S(req.body.phone, 40), subject: S(req.body.subject, 200), message: S(req.body.message, 5000) };
    if (!S(req.body.name, 120) || !d.message || !(d.email || d.phone)) throw httpError(400, 'Enter your name, a message and a way to reach you.');
    insert('records', { type: 'contact', title: S(req.body.name, 120), status: 'unread', data: d });
    res.json({ ok: true });
  });

  // For hosts that put the server to sleep: a cron job can wake it and run a batch
  app.post('/api/cron/scrape', wrap(async (req, res) => {
    rateLimit(`cron:${req.ip}`, 120, HOUR);
    const given = Buffer.from(String(req.get('x-cron-key') || ''));
    const want = Buffer.from(cronKey());
    if (given.length !== want.length || !timingSafeEqual(given, want)) throw httpError(403, 'Wrong cron key.');
    res.json({ result: await runBatch(50_000, 'cron') });
  }));
}

function vendorRoutes(app) {
  const r = express.Router();
  app.use('/api/vendor', r);
  r.use(needVendor);
  const id = (req) => req.user.store_id;

  r.get('/summary', (req, res) => {
    const s = get('SELECT * FROM stores WHERE id=?', id(req));
    const m = getSetting('marketplace');
    res.json({
      store: s, balance: storeBalance(s.id), commission: s.commission_percent ?? m.commissionPercent, minWithdrawal: m.minWithdrawal, reviewProducts: m.reviewProducts,
      products: count('SELECT COUNT(*) FROM products WHERE store_id=?', s.id), published: count("SELECT COUNT(*) FROM products WHERE store_id=? AND status='published'", s.id),
      orders: count('SELECT COUNT(DISTINCT i.order_id) FROM order_items i JOIN orders o ON o.id=i.order_id WHERE i.store_id=? AND o.finished=1', s.id),
    });
  });
  // Rejected vendors may fix their details and ask again; that's the only write allowed before approval
  app.post('/api/vendor-reapply', (req, res) => {
    const s = req.user?.store_id && get('SELECT * FROM stores WHERE id=?', req.user.store_id);
    if (s?.status !== 'rejected') throw httpError(409, "This store isn't waiting for changes.");
    rateLimit(`reapply:${s.id}`, 5, 24 * HOUR);
    saveStore(s, req.body);
    insert('activity', { user_id: req.user.id, user_name: req.user.name, action: 'applied again as a vendor', subject: s.name, ip: req.ip });
    get("UPDATE stores SET status='pending' WHERE id=? RETURNING id", s.id);
    res.json({ ok: true });
  });
  r.put('/store', (req, res) => { saveStore(get('SELECT * FROM stores WHERE id=?', id(req)), req.body); res.json({ ok: true }); });
  r.get('/categories', (_req, res) => res.json({ categories: all("SELECT id,title,data FROM records WHERE type='product-category' AND status='published' ORDER BY title").map((c) => ({ id: c.id, title: c.title, parent_id: parse(c.data, {}).parent_id ?? null })) }));

  const publishAs = () => (getSetting('marketplace').reviewProducts ? 'pending' : 'published');
  r.get('/products', (req, res) => res.json(listProducts(req.query, id(req))));
  r.get('/products/:id', (req, res) => res.json(getProduct(req.params.id, id(req))));
  r.post('/products', (req, res) => { const n = saveProduct(req.body, { storeId: id(req), status: publishAs() }); log(req, 'created product', S(req.body.name)); res.json({ id: n }); });
  r.put('/products/:id', (req, res) => { saveProduct(req.body, { id: req.params.id, storeId: id(req), status: publishAs() }); res.json({ ok: true }); });
  r.post('/products/bulk', (req, res) => {
    if (req.body.action === 'published' && publishAs() === 'pending') throw httpError(403, 'New products are checked by our team before they go live.');
    res.json({ changed: bulkProducts(req.body.ids, req.body.action, id(req)) });
  });

  // Vendors see their own lines and where to deliver, not other stores' items or the order total
  r.get('/orders', (req, res) => {
    const out = list({ select: 'o.id,o.name,o.phone,o.address,o.city,o.delivery_method,o.status,o.payment_status,o.created_at', from: 'orders o', where: ['o.finished=1', 'EXISTS (SELECT 1 FROM order_items i WHERE i.order_id=o.id AND i.store_id=?)'], args: [id(req)], columns: { id: 'o.id', created_at: 'o.created_at', status: 'o.status' }, search: ['o.name'] }, req.query);
    out.rows = out.rows.map((o) => {
      const items = all('SELECT name,options,qty,price,commission FROM order_items WHERE order_id=? AND store_id=?', o.id, id(req)).map((i) => ({ ...i, options: parse(i.options, null) }));
      return { ...o, code: orderCode(o.id), items, total: items.reduce((n, i) => n + i.qty * i.price, 0), earns: items.reduce((n, i) => n + i.qty * i.price - i.commission, 0) };
    });
    res.json(out);
  });

  r.get('/withdrawals', (req, res) => res.json(list({ select: '*', from: 'withdrawals', where: ['store_id=?'], args: [id(req)], columns: { id: 'id', created_at: 'created_at' } }, req.query)));
  r.post('/withdrawals', (req, res) => {
    const s = get('SELECT * FROM stores WHERE id=?', id(req));
    const amount = Math.round(Number(req.body.amount) * 100) / 100;
    const min = getSetting('marketplace').minWithdrawal;
    if (!s.payout_method || !s.payout_details) throw httpError(400, 'Add your payout details under Store profile first.');
    if (!(amount > 0) || amount < min) throw httpError(400, `The smallest payout is $${Number(min).toFixed(2)}.`);
    if (amount > storeBalance(s.id).available) throw httpError(400, "That's more than your available balance.");
    insert('withdrawals', { store_id: s.id, amount, method: s.payout_method, details: s.payout_details });
    res.json({ ok: true });
  });

  r.post('/media', express.raw({ type: () => true, limit: '10mb' }), (req, res) => {
    rateLimit(`upload:${id(req)}`, 300, HOUR);
    const slug = get('SELECT slug FROM stores WHERE id=?', id(req)).slug;
    res.json(saveUpload(req.body, { name: req.query.name, folder: `stores/${slug}`, storeId: id(req) }));
  });
  r.delete('/media/:id', (req, res) => {
    const m = get('SELECT * FROM media WHERE id=? AND store_id=?', Number(req.params.id), id(req));
    if (m) deleteUpload(m);
    res.json({ ok: true });
  });
}
