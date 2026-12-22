import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { all, count, get, httpError, PLATFORM_STORE, PRICE_BACKUP_DIR, run, tx } from './db.js';
import { getConfig } from '../config.js';
import { ROUNDING, roundPrice, usdBeforeRounding } from '../pricing.js';

/**
 * Selling price of a retailer-linked product, or of one of its variants.
 * price_factor / sale_factor carry any manual or bulk adjustment, so "+10%" survives
 * every refresh and still follows the retailer. sale_factor: null = automatic, 0 = never on sale.
 */
export function autoPrice(p, config = getConfig()) {
  const base = usdBeforeRounding(p.source_price_zar, p.source, config);
  if (base == null) return null;
  const hasList = config.useListPrice && p.source_list_zar > p.source_price_zar;
  const round = (v) => roundPrice(v, config.rounding);
  const price = round((hasList ? usdBeforeRounding(p.source_list_zar, p.source, config) : base) * p.price_factor);
  const sale = p.sale_factor != null ? (p.sale_factor > 0 ? round(base * p.sale_factor) : null) : hasList ? round(base * p.price_factor) : null;
  return { price, sale_price: sale != null && sale < price ? sale : null };
}

/** Works out the factors that make autoPrice() reproduce a price somebody chose. */
export function factorsFor(p, price, salePrice, config = getConfig()) {
  const base = usdBeforeRounding(p.source_price_zar, p.source, config);
  if (!base) return {};
  const hasList = config.useListPrice && p.source_list_zar > p.source_price_zar;
  const regular = hasList ? usdBeforeRounding(p.source_list_zar, p.source, config) : base;
  return { price_factor: price / regular, sale_factor: salePrice != null ? salePrice / base : hasList ? 0 : null };
}

const LINKED = "p.source_id IS NOT NULL AND p.source_price_zar IS NOT NULL AND p.link_status IN ('linked','unavailable')";

/** Re-applies the pricing rule to stored retailer prices. No requests needed. */
export function repriceLinked(productId = null) {
  const config = getConfig();
  const only = productId ? 'AND p.id=?' : '';
  const args = productId ? [productId] : [];
  let changed = 0;
  tx(() => {
    for (const p of all(`SELECT p.* FROM products p WHERE ${LINKED} AND p.price_fixed=0 ${only}`, ...args)) {
      const n = autoPrice(p, config);
      if (n && (n.price !== p.price || n.sale_price !== p.sale_price)) {
        run("UPDATE products SET price=?, sale_price=?, updated_at=datetime('now') WHERE id=?", n.price, n.sale_price, p.id);
        changed++;
      }
    }
    for (const v of all(`SELECT v.*, p.source FROM product_variants v JOIN products p ON p.id=v.product_id WHERE ${LINKED} AND v.price_fixed=0 AND v.source_price_zar IS NOT NULL ${only}`, ...args)) {
      const n = autoPrice(v, config);
      if (n) run('UPDATE product_variants SET price=?, sale_price=? WHERE id=?', n.price, n.sale_price, v.id);
    }
  });
  return changed;
}
export const linkedCount = () => count(`SELECT COUNT(*) FROM products p WHERE ${LINKED} AND p.price_fixed=0`);

// ---- Bulk price updater ----------------------------------------------------

const ACTIONS = ['percent', 'amount', 'set', 'sale', 'clear_sale', 'reset', 'csv'];
const num = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v));

const CATEGORY_TREE = `p.category_id IN (WITH RECURSIVE c(id) AS (SELECT ? UNION SELECT r.id FROM records r JOIN c ON json_extract(r.data,'$.parent_id')=c.id WHERE r.type='product-category') SELECT id FROM c)`;

function scope(o) {
  const where = [];
  const args = [];
  const add = (sql, ...a) => { where.push(sql); args.push(...a); };
  const required = (v, message) => { if (v == null || String(v).trim() === '') throw httpError(400, message); return v; };
  if (o.scope === 'store') add('p.store_id=?', Number(required(o.storeId, 'Choose a store.')));
  else if (!o.includeVendors) add('p.store_id=?', PLATFORM_STORE);
  if (o.scope === 'category') add(CATEGORY_TREE, Number(required(o.categoryId, 'Choose a category.')));
  if (o.scope === 'brand') add('p.brand=? COLLATE NOCASE', String(required(o.brand, 'Enter a brand.')).trim());
  if (o.scope === 'source') add('p.source=?', String(required(o.source, 'Choose a retailer.')));
  if (o.scope === 'name') add('instr(lower(p.name), lower(?))>0', String(required(o.name, 'Enter a word to look for in product names.')).trim());
  if (o.scope === 'range') {
    if (num(o.min) == null && num(o.max) == null) throw httpError(400, 'Enter a minimum or maximum price.');
    if (num(o.min) != null) add('p.price>=?', num(o.min));
    if (num(o.max) != null) add('p.price<=?', num(o.max));
  }
  if (o.scope === 'ids') {
    const ids = JSON.stringify(String(required(o.ids, 'Enter at least one product ID or SKU.')).split(/[\s,]+/).filter(Boolean));
    add('(CAST(p.id AS TEXT) IN (SELECT value FROM json_each(?)) OR p.sku IN (SELECT value FROM json_each(?)))', ids, ids);
  }
  return { where: where.length ? where.join(' AND ') : '1=1', args };
}

export function parseCsv(text) {
  const [head, ...lines] = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  const split = (l) => l.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
  const cols = split(head || '').map((c) => c.toLowerCase());
  if (!cols.includes('product_id') || !cols.includes('price')) throw httpError(400, 'The CSV needs a header row: product_id,price,sale_price');
  return lines.map((l, i) => {
    const cells = split(l);
    const row = Object.fromEntries(cols.map((c, j) => [c, cells[j] ?? '']));
    const price = num(row.price);
    const sale = num(row.sale_price);
    if (!num(row.product_id) || price == null || price < 0 || (row.sale_price && (sale == null || sale < 0))) throw httpError(400, `Line ${i + 2} of the CSV has an invalid product_id or price.`);
    return { product_id: Number(row.product_id), variation_id: num(row.variation_id), price, sale_price: sale, price_factor: num(row.price_factor), sale_factor: num(row.sale_factor), price_fixed: num(row.price_fixed) ? 1 : 0 };
  });
}

function nextPrice(row, o, config) {
  const value = num(o.value);
  const round = (v) => Math.max(0, roundPrice(v, o.rounding));
  let { price, sale_price: sale } = row;
  if (o.action === 'percent' || o.action === 'amount') {
    const change = (v) => round(o.action === 'percent' ? v * (1 + value / 100) : v + value);
    if (o.target !== 'sale') price = change(price);
    if (o.target !== 'regular' && sale != null) sale = change(sale);
  } else if (o.action === 'set') {
    if (o.target !== 'sale') price = round(value);
    if (o.target !== 'regular') sale = round(value);
  } else if (o.action === 'sale') sale = round(price * (1 - value / 100));
  else if (o.action === 'clear_sale') sale = null;
  else if (o.action === 'reset') ({ price, sale_price: sale } = autoPrice({ ...row, price_factor: 1, sale_factor: null }, config) ?? { price, sale_price: sale });
  // A sale price at or above the regular price isn't a sale.
  return { price, sale_price: sale != null && sale < price ? sale : null };
}

const PRODUCT_ROW = 'p.*, p.id pid, NULL vid';
const VARIANT_ROW = 'v.*, p.name, p.source, p.id pid, v.id vid';
const VARIANTS = 'product_variants v JOIN products p ON p.id=v.product_id';

function plan(o) {
  if (!ACTIONS.includes(o.action)) throw httpError(400, 'Choose what you want to do.');
  if (o.action === 'csv') {
    const changes = [];
    let missing = 0;
    for (const r of parseCsv(o.csv)) {
      const cur = r.variation_id ? get(`SELECT ${VARIANT_ROW} FROM ${VARIANTS} WHERE v.id=? AND p.id=?`, r.variation_id, r.product_id) : get(`SELECT ${PRODUCT_ROW} FROM products p WHERE p.id=?`, r.product_id);
      if (!cur) missing++;
      else changes.push({
        cur, next: { price: r.price, sale_price: r.sale_price != null && r.sale_price < r.price ? r.sale_price : null },
        restore: r.price_factor != null ? { price_factor: r.price_factor, sale_factor: r.sale_factor, price_fixed: r.price_fixed } : null,
      });
    }
    return { changes, missing };
  }
  const value = num(o.value);
  if (!['clear_sale', 'reset'].includes(o.action)) {
    if (value == null) throw httpError(400, 'Enter a number.');
    if (o.action === 'percent' && value <= -100) throw httpError(400, 'A decrease has to be less than 100%.');
    if (o.action === 'sale' && (value <= 0 || value >= 100)) throw httpError(400, 'Enter a discount between 0 and 100%.');
    if (o.action === 'set' && value <= 0) throw httpError(400, 'Enter a price above 0.');
  }
  if (!Object.hasOwn(ROUNDING, o.rounding)) throw httpError(400, 'Choose a rounding option.');
  const config = getConfig();
  const s = scope(o);
  const extra = o.action === 'reset' ? `AND ${LINKED}` : '';
  const rows = [
    ...all(`SELECT ${PRODUCT_ROW} FROM products p WHERE ${s.where} ${extra} ORDER BY p.id`, ...s.args),
    ...all(`SELECT ${VARIANT_ROW} FROM ${VARIANTS} WHERE v.price IS NOT NULL AND ${s.where} ${extra} ORDER BY v.id`, ...s.args),
  ];
  return { changes: rows.map((cur) => ({ cur, next: nextPrice(cur, o, config) })), missing: 0 };
}

const differs = ({ cur, next, restore }, o) =>
  next.price !== cur.price || next.sale_price !== cur.sale_price || (o.action === 'reset' && (cur.price_factor !== 1 || cur.sale_factor != null || cur.price_fixed === 1)) ||
  (!!restore && (restore.price_factor !== cur.price_factor || restore.sale_factor !== cur.sale_factor || restore.price_fixed !== cur.price_fixed));
const isLinked = (c) => !!c.source && c.source_price_zar != null;

export function previewBulk(o) {
  const { changes, missing } = plan(o);
  const changing = changes.filter((c) => differs(c, o));
  return {
    products: changes.filter((c) => !c.cur.vid).length,
    variations: changes.filter((c) => c.cur.vid).length,
    changing: changing.length, missing,
    zero: changing.filter((c) => c.next.price <= 0).length,
    linked: changing.filter((c) => isLinked(c.cur)).length,
    sample: changing.slice(0, 15).map(({ cur, next }) => ({ id: cur.pid, name: cur.name, variation: cur.vid ? Object.values(JSON.parse(cur.options)).join(' / ') : null, price: cur.price, sale_price: cur.sale_price, new_price: next.price, new_sale_price: next.sale_price })),
  };
}

export function applyBulk(o) {
  const { changes, missing } = plan(o);
  const changing = changes.filter((c) => differs(c, o));
  if (!changing.length) throw httpError(400, 'Nothing would change with these settings.');
  if (changing.some((c) => c.next.price <= 0)) throw httpError(400, 'Some prices would drop to $0.00. Use a smaller change or fewer products.');
  const config = getConfig();
  const backup = writeBackup(changing.map((c) => c.cur));
  tx(() => {
    for (const { cur, next, restore } of changing) {
      const f = restore ?? { price_factor: cur.price_factor, sale_factor: cur.sale_factor, price_fixed: cur.price_fixed };
      if (o.action === 'reset') Object.assign(f, { price_factor: 1, sale_factor: null, price_fixed: 0 });
      else if (!restore && isLinked(cur)) Object.assign(f, factorsFor(cur, next.price, next.sale_price, config), { price_fixed: o.follow === 'fixed' ? 1 : 0 });
      const values = [next.price, next.sale_price, f.price_factor, f.sale_factor, f.price_fixed];
      if (cur.vid) run('UPDATE product_variants SET price=?,sale_price=?,price_factor=?,sale_factor=?,price_fixed=? WHERE id=?', ...values, cur.vid);
      else run("UPDATE products SET price=?,sale_price=?,price_factor=?,sale_factor=?,price_fixed=?,updated_at=datetime('now') WHERE id=?", ...values, cur.pid);
    }
  });
  return { updated: changing.length, missing, backup };
}

function writeBackup(rows) {
  const name = `prices-${new Date().toISOString().replace(/[:.]/g, '-')}.csv`;
  const lines = rows.map((r) => [r.pid, r.price, r.sale_price ?? '', r.vid ?? '', r.price_factor, r.sale_factor ?? '', r.price_fixed].join(','));
  writeFileSync(join(PRICE_BACKUP_DIR, name), ['product_id,price,sale_price,variation_id,price_factor,sale_factor,price_fixed', ...lines].join('\n'), { flag: 'wx' });
  return name;
}
/** Saves every price the pricing rule controls, before the rule itself changes. */
export function backupLinked() {
  const rows = [
    ...all(`SELECT ${PRODUCT_ROW} FROM products p WHERE ${LINKED} AND p.price_fixed=0`),
    ...all(`SELECT ${VARIANT_ROW} FROM ${VARIANTS} WHERE ${LINKED} AND v.price_fixed=0 AND v.price IS NOT NULL`),
  ];
  return rows.length ? writeBackup(rows) : null;
}

export const listBackups = () =>
  readdirSync(PRICE_BACKUP_DIR).filter((f) => f.endsWith('.csv')).map((name) => {
    const s = statSync(join(PRICE_BACKUP_DIR, name));
    return { name, size: s.size, created_at: s.mtime.toISOString() };
  }).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 50);
export function readBackup(name) {
  if (!listBackups().some((b) => b.name === name)) throw httpError(404, 'That backup no longer exists.');
  return readFileSync(join(PRICE_BACKUP_DIR, name), 'utf8');
}
