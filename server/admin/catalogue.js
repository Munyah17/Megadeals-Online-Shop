import { randomBytes } from 'node:crypto';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { all, count, get, httpError, insert, list, parse, PLATFORM_STORE, run, slugify, tx, update, UPLOAD_DIR } from './db.js';
import { cleanHtml } from './sources.js';
import { factorsFor, repriceLinked } from './prices.js';
import { livePrice } from './orders.js';

export const PRODUCT_STATUSES = ['published', 'draft', 'pending'];
const FROM = "products p JOIN stores s ON s.id=p.store_id LEFT JOIN records c ON c.id=p.category_id";
const COLUMNS = { id: 'p.id', name: 'p.name COLLATE NOCASE', price: 'COALESCE(p.sale_price,p.price)', status: 'p.status', store: 's.name', sku: 'p.sku', created_at: 'p.created_at', quantity: 'p.in_stock' };

export function listProducts(query, storeId = null) {
  const where = [];
  const args = [];
  const add = (sql, ...a) => { where.push(sql); args.push(...a); };
  if (storeId) add('p.store_id=?', storeId);
  else if (Number(query.store)) add('p.store_id=?', Number(query.store));
  if (query.type === 'vendor') add("s.type='vendor'");
  if (PRODUCT_STATUSES.includes(query.status)) add('p.status=?', query.status);
  if (Number(query.category)) add('p.category_id=?', Number(query.category));
  if (query.source) add('p.source=?', String(query.source));
  if (query.link) add('p.link_status=?', String(query.link));
  if (query.stock === 'in') add('p.in_stock=1');
  if (query.stock === 'out') add('p.in_stock=0');
  const out = list({
    select: "p.id,p.name,p.sku,p.price,p.sale_price,p.quantity,p.in_stock,p.status,p.images,p.source,p.source_url,p.link_status,p.created_at,p.price_fixed,p.price_factor,p.store_id,s.name store,s.type store_type,c.title category,(SELECT COUNT(*) FROM product_variants v WHERE v.product_id=p.id) variants",
    from: FROM, where, args, columns: COLUMNS, search: ['p.name', 'p.sku', 'p.source_id'],
  }, query);
  out.rows = out.rows.map(({ images, ...r }) => ({ ...r, image: parse(images, [])[0] ?? null }));
  return out;
}

export function getProduct(id, storeId = null) {
  const p = get('SELECT p.*, s.name store, s.type store_type FROM products p JOIN stores s ON s.id=p.store_id WHERE p.id=?', Number(id));
  if (!p || (storeId && p.store_id !== storeId)) throw httpError(404, 'That product no longer exists.');
  for (const k of ['images', 'tags', 'collections', 'labels']) p[k] = parse(p[k], []);
  p.attributes = parse(p.attributes, {});
  p.match = parse(p.match, null);
  p.variants = all('SELECT * FROM product_variants WHERE product_id=? ORDER BY id', p.id).map((v) => ({ ...v, options: parse(v.options, {}) }));
  return p;
}

const isImage = (u) => typeof u === 'string' && u.length < 1000 && (/^https:\/\//.test(u) || /^\/uploads\/[\w.-]+$/.test(u));
const price = (v, label, optional) => {
  if (optional && (v == null || v === '')) return null;
  const n = Number(v);
  if (v === '' || v == null || !Number.isFinite(n) || n < 0 || n > 1e7) throw httpError(400, `Enter a valid ${label}.`);
  return Math.round(n * 100) / 100;
};
const strings = (v, max = 30) => (Array.isArray(v) ? v : []).map((x) => String(x).trim().slice(0, 60)).filter(Boolean).slice(0, max);

/** One save path for the admin and the vendor portal. Vendors can't reach other stores or retailer links. */
export function saveProduct(body, { id = null, storeId = null, status = null } = {}) {
  const old = id ? getProduct(id, storeId) : null;
  const name = String(body.name ?? old?.name ?? '').trim().slice(0, 250);
  if (!name) throw httpError(400, 'Enter a product name.');
  const row = { name, slug: slugify(name), updated_at: new Date().toISOString().slice(0, 19).replace('T', ' ') };
  const newPrice = price(body.price ?? old?.price, 'price');
  const newSale = price(body.sale_price === undefined ? old?.sale_price : body.sale_price, 'sale price', true);
  if (newSale != null && newSale >= newPrice) throw httpError(400, 'The sale price has to be lower than the price.');
  Object.assign(row, { price: newPrice, sale_price: newSale });
  if (body.sku !== undefined) row.sku = String(body.sku || '').trim().slice(0, 80) || null;
  if (body.brand !== undefined) row.brand = String(body.brand || '').trim().slice(0, 80) || null;
  if (body.description !== undefined) row.description = cleanHtml(body.description);
  if (body.quantity !== undefined) {
    row.quantity = body.quantity === '' || body.quantity == null ? null : Math.trunc(Number(body.quantity));
    if (row.quantity != null && !(row.quantity >= 0 && row.quantity <= 1e6)) throw httpError(400, 'Enter a valid quantity.');
  }
  if (body.in_stock !== undefined) row.in_stock = !!body.in_stock;
  if (row.quantity === 0) row.in_stock = false;
  if (body.images !== undefined) row.images = (Array.isArray(body.images) ? body.images : []).filter(isImage).slice(0, 12);
  if (body.tags !== undefined) row.tags = strings(body.tags);
  if (body.category_id !== undefined) {
    row.category_id = Number(body.category_id) || null;
    if (row.category_id && !get("SELECT id FROM records WHERE id=? AND type='product-category'", row.category_id)) throw httpError(400, 'That category no longer exists.');
  }
  if (body.attributes && typeof body.attributes === 'object') row.attributes = Object.fromEntries(Object.entries(body.attributes).slice(0, 30).map(([k, v]) => [String(k).slice(0, 60), String(v).slice(0, 200)]));
  if (storeId) {
    row.store_id = storeId;
    if (status) row.status = body.status === 'draft' ? 'draft' : status;
  } else {
    if (body.collections !== undefined) row.collections = (body.collections ?? []).map(Number).filter(Boolean);
    if (body.labels !== undefined) row.labels = (body.labels ?? []).map(Number).filter(Boolean);
    if (PRODUCT_STATUSES.includes(body.status)) row.status = body.status;
    if (!old) row.store_id = Number(body.store_id) || PLATFORM_STORE;
    else if (body.store_id !== undefined && !old.source) row.store_id = Number(body.store_id) || old.store_id;
    if (row.store_id && !get('SELECT id FROM stores WHERE id=?', row.store_id)) throw httpError(400, 'That store no longer exists.');
    // Only the house store is matched to retailers.
    if (!old?.source && (row.store_id ?? old?.store_id) === PLATFORM_STORE && body.auto_match !== undefined) {
      const wants = ['takealot', 'woolworths', 'mrp', 'game'].includes(body.match_source) ? body.match_source : 'takealot';
      row.link_status = body.auto_match ? 'pending' : 'none';
      row.match = body.auto_match ? { want: wants } : null;
    }
    if (old?.source) {
      const mode = ['auto', 'follow', 'fixed'].includes(body.price_mode) ? body.price_mode : null;
      const changed = newPrice !== old.price || newSale !== old.sale_price;
      if (mode === 'auto') Object.assign(row, { price_factor: 1, sale_factor: null, price_fixed: 0 });
      else if (changed || mode) Object.assign(row, changed ? factorsFor(old, newPrice, newSale) : {}, { price_fixed: mode === 'fixed' ? 1 : 0 });
    }
  }
  return tx(() => {
    const saved = old ? (update('products', old.id, row), old.id) : insert('products', row);
    if (body.variants !== undefined && !old?.source) saveManualVariants(saved, body.variants);
    if (old?.source && row.price_factor !== undefined) {
      run('UPDATE product_variants SET price_factor=?, sale_factor=?, price_fixed=? WHERE product_id=?', row.price_factor, row.sale_factor ?? null, row.price_fixed, old.id);
      if (row.price_fixed) run('UPDATE product_variants SET price=?, sale_price=? WHERE product_id=?', newPrice, newSale, old.id);
      repriceLinked(old.id);
    }
    return saved;
  });
}

function saveManualVariants(productId, variants) {
  const rows = (Array.isArray(variants) ? variants : []).slice(0, 100).map((v) => {
    const options = Object.fromEntries(Object.entries(v.options ?? {}).map(([k, x]) => [String(k).trim().slice(0, 40), String(x).trim().slice(0, 60)]).filter(([k, x]) => k && x));
    if (!Object.keys(options).length) throw httpError(400, 'Every option needs a name and a value, like Size: M.');
    const p = price(v.price, 'price for every option', true);
    return { id: Number(v.id) || null, product_id: productId, options, sku: String(v.sku || '').slice(0, 80) || null, price: p, sale_price: null, in_stock: v.in_stock !== false && v.in_stock !== 0 };
  });
  const keep = rows.map((r) => r.id).filter(Boolean);
  run('DELETE FROM product_variants WHERE product_id=? AND id NOT IN (SELECT value FROM json_each(?))', productId, JSON.stringify(keep));
  for (const { id, ...r } of rows) {
    if (id && get('SELECT id FROM product_variants WHERE id=? AND product_id=?', id, productId)) update('product_variants', id, r);
    else insert('product_variants', r);
  }
}

export function bulkProducts(ids, action, storeId = null) {
  const list = (Array.isArray(ids) ? ids : []).map(Number).filter(Boolean).slice(0, 500);
  if (!list.length) throw httpError(400, 'Select at least one product.');
  const own = `id IN (SELECT value FROM json_each(?)) ${storeId ? 'AND store_id=?' : ''}`;
  const args = [JSON.stringify(list), ...(storeId ? [storeId] : [])];
  if (action === 'delete') return Number(run(`DELETE FROM products WHERE ${own}`, ...args).changes);
  if (!['published', 'draft'].includes(action)) throw httpError(400, 'Unknown action.');
  return Number(run(`UPDATE products SET status=? WHERE ${own}`, action, ...args).changes);
}

// ---- Storefront feed for products that don't come from a retailer ------------

const toCard = (p) => {
  const now = livePrice(p);
  const onSale = now < p.price;
  return {
    id: `own-${p.id}`, catalogueId: p.id, vendor: `store-${p.store_id}`, store: { id: p.store_id, slug: p.store_slug, name: p.store },
    title: p.name, subtitle: p.brand, priceUSD: now, listPriceUSD: onSale ? p.price : null, priceZAR: null, listPriceZAR: null, discountPercent: onSale ? Math.round((1 - now / p.price) * 100) : null,
    currency: 'USD', image: parse(p.images, [])[0] ?? null, url: null, inStock: !!p.in_stock, stockLabel: null, rating: p.rating, reviews: p.reviews,
  };
};
// Catalogue-first: every published product is storefront-visible — scraped
// imports AND vendor items alike. Duplicates against live retailer listings
// are handled at merge time in the search pipeline, not by hiding the catalogue.
const OWN = `p.status='published' AND s.status='approved'`;

export function ownProducts({ q = '', storeIds = null, offset = 0, limit = 12 } = {}) {
  const words = String(q).toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
  const where = [OWN, ...words.map(() => "instr(lower(p.name||' '||COALESCE(p.brand,'')||' '||p.tags), ?)>0")];
  const args = [...words];
  if (storeIds) { where.push('p.store_id IN (SELECT value FROM json_each(?))'); args.push(JSON.stringify(storeIds)); }
  const from = `products p JOIN stores s ON s.id=p.store_id WHERE ${where.join(' AND ')}`;
  const total = count(`SELECT COUNT(*) FROM ${from}`, ...args);
  const rows = all(`SELECT p.*, s.name store, s.slug store_slug FROM ${from} ORDER BY p.in_stock DESC, p.id DESC LIMIT ? OFFSET ?`, ...args, limit, offset);
  return { products: rows.map(toCard), total, next: offset + rows.length < total ? String(offset + rows.length) : null };
}
export const storeVendorMeta = () =>
  Object.fromEntries(all(`SELECT s.id,s.name,s.color,s.slug FROM stores s WHERE s.status='approved' AND EXISTS (SELECT 1 FROM products p WHERE p.store_id=s.id AND ${OWN})`).map((s) => [`store-${s.id}`, { id: `store-${s.id}`, name: s.name, color: s.color, slug: s.slug, independent: s.id !== PLATFORM_STORE }]));

// ---- Uploads -----------------------------------------------------------------

const TYPES = [
  ['png', 'image/png', (b) => b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))],
  ['jpg', 'image/jpeg', (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ['webp', 'image/webp', (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP'],
  ['gif', 'image/gif', (b) => /^GIF8[79]a$/.test(b.toString('latin1', 0, 6))],
];
/** The file's contents decide its type; the uploaded name is only ever a label. */
export function saveUpload(buffer, { name, folder = '', storeId = null }) {
  const type = Buffer.isBuffer(buffer) && TYPES.find(([, , test]) => test(buffer));
  if (!type) throw httpError(400, 'Upload a PNG, JPG, WebP or GIF image.');
  const file = `${randomBytes(12).toString('hex')}.${type[0]}`;
  writeFileSync(join(UPLOAD_DIR, file), buffer, { flag: 'wx' });
  const id = insert('media', { folder: cleanFolder(folder), name: String(name || file).slice(0, 150), file, mime: type[1], size: buffer.length, store_id: storeId });
  return { id, url: `/uploads/${file}` };
}
export const cleanFolder = (f) => String(f || '').split('/').map((x) => slugify(x)).filter((x, i, l) => l[i] && x !== 'item').join('/').slice(0, 200);
export function deleteUpload(row) {
  run('DELETE FROM media WHERE id=?', row.id);
  rmSync(join(UPLOAD_DIR, row.file), { force: true });
}
