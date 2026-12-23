import { all, count, get, getSetting, insert, parse, PLATFORM_STORE, run, setSetting, slugify, tx, update } from './db.js';
import { getConfig } from '../config.js';
import { autoPrice } from './prices.js';
import { adapterId, imagesFor, matchScore, SOURCE_NAMES, SOURCES } from './sources.js';
import { allowGameLaunch } from './game-browser.js';
import { decodeProductId } from '../conceal.js';

/**
 * The importer behind Global Space Web. It only ever touches products in the platform store:
 * independent vendors' products are never matched, refreshed or repriced here.
 */
const state = { running: false, stop: false, startedAt: null, now: null };
const nowSql = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

// One request slot per retailer, so a slow or blocked one doesn't hold the others back.
const nextSlot = {};
async function pace(source) {
  const gap = 60_000 / Math.max(1, getSetting('scraper').requestsPerMinute);
  const at = Math.max(Date.now(), nextSlot[source] ?? 0);
  nextSlot[source] = at + gap;
  const wait = at - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
}

// A retailer that blocks us is left alone for a while instead of being hammered.
const PAUSE_MS = 15 * 60_000;
const paused = () => getSetting('internal').paused ?? {};
const isPaused = (source) => (paused()[source]?.until ?? 0) > Date.now();
const enabled = (source) => getConfig().vendors[source]?.enabled !== false && !isPaused(source);
const isBlock = (e) => ['blocked', 'needs-human'].includes(e.status) || [403, 412, 429].includes(e.httpStatus) || [403, 412, 429].includes(e.status);
function pause(source, e) {
  setSetting('internal', { paused: { ...paused(), [source]: { until: Date.now() + PAUSE_MS, reason: e.message } } });
}

function problem(source, item, text, productId = null) {
  insert('scrape_problems', { source, item, problem: text, product_id: productId });
  run('DELETE FROM scrape_problems WHERE id <= (SELECT MAX(id) FROM scrape_problems) - 1000');
}
const itemCode = (source, id) => (source === 'takealot' ? `PLID${id}` : id);

/** Creates or updates the product for a retailer item. Returns 'new' or 'seen'. */
export function upsertProduct(source, p, { categoryId = null, linkId = null, details = false } = {}) {
  const s = getSetting('scraper');
  const existing = get('SELECT * FROM products WHERE source=? AND source_id=?', source, p.id);
  if (existing) {
    applyRefresh(existing, p, { details });
    return { id: existing.id, result: 'seen' };
  }
  if (p.priceZAR == null) return { id: null, result: 'skipped' };
  const row = { source, source_id: p.id, source_price_zar: p.priceZAR, source_list_zar: p.listPriceZAR ?? null, price_factor: 1, sale_factor: null };
  const id = insert('products', {
    ...row, ...autoPrice(row), store_id: PLATFORM_STORE, name: p.title, slug: slugify(p.title), sku: itemCode(source, p.id), brand: p.brand || null,
    description: p.description || p.subtitle || null, in_stock: p.inStock !== false, status: s.publishImported ? 'published' : 'draft', category_id: categoryId,
    images: imagesFor(p, s), attributes: p.attributes ?? {}, rating: p.rating || null, reviews: p.reviews || null, source_url: p.url,
    link_status: 'linked', link_id: linkId, checked_at: nowSql(), details_at: details || p.complete ? nowSql() : null,
  });
  if (p.variants) saveVariants(get('SELECT * FROM products WHERE id=?', id), p.variants);
  return { id, result: 'new' };
}

function applyRefresh(product, p, { details = false } = {}) {
  const s = getSetting('scraper');
  const full = details || p.complete;
  const next = {
    source_price_zar: p.priceZAR ?? product.source_price_zar, source_list_zar: p.priceZAR == null ? product.source_list_zar : p.listPriceZAR ?? null,
    in_stock: p.inStock !== false && p.priceZAR != null, link_status: 'linked', link_error: null, checked_at: nowSql(), source_url: p.url || product.source_url,
    rating: p.rating || product.rating, reviews: p.reviews || product.reviews,
  };
  if (s.overwriteNames) next.name = p.title;
  if (full && (s.overwriteDescriptions || !product.details_at)) next.description = p.description || product.description || p.subtitle || null;
  if (full) {
    next.details_at = nowSql();
    // Pictures chosen by hand stay; the single listing picture is replaced by the full gallery once.
    // Hand-picked pictures stay — but an empty gallery is never a choice, it's missing data. Heal it.
    if ((!product.details_at || !parse(product.images, []).length) && p.rawImages?.length) next.images = imagesFor(p, s);
    if (!product.brand && p.brand) next.brand = p.brand;
  }
  if (!product.price_fixed) Object.assign(next, autoPrice({ ...product, ...next }) ?? {});
  tx(() => {
    update('products', product.id, next);
    if (p.variants) saveVariants({ ...product, ...next }, p.variants);
  });
}

function saveVariants(product, variants) {
  const old = new Map(all('SELECT * FROM product_variants WHERE product_id=?', product.id).map((v) => [v.options, v]));
  for (const v of variants) {
    const key = JSON.stringify(v.options);
    const prev = old.get(key);
    old.delete(key);
    const row = {
      sku: v.sku ?? prev?.sku ?? null, in_stock: v.inStock, source_price_zar: v.priceZAR ?? prev?.source_price_zar ?? null, source_list_zar: v.priceZAR == null ? prev?.source_list_zar ?? null : v.listPriceZAR ?? null,
      price_factor: prev?.price_factor ?? product.price_factor, sale_factor: prev ? prev.sale_factor : product.sale_factor, price_fixed: prev?.price_fixed ?? product.price_fixed,
    };
    if (!row.price_fixed && row.source_price_zar != null) Object.assign(row, autoPrice({ ...row, source: product.source }));
    if (row.price_fixed && !prev) Object.assign(row, { price: product.price, sale_price: product.sale_price });
    if (prev) update('product_variants', prev.id, row);
    else insert('product_variants', { ...row, product_id: product.id, options: key });
  }
  for (const v of old.values()) run('DELETE FROM product_variants WHERE id=?', v.id);
}

function markGone(product) {
  update('products', product.id, { link_status: 'unavailable', in_stock: false, checked_at: nowSql(), details_at: product.details_at ?? nowSql(), link_error: `No longer on ${SOURCE_NAMES[product.source]}` });
  run('UPDATE product_variants SET in_stock=0 WHERE product_id=?', product.id);
  problem(product.source, itemCode(product.source, product.source_id), `No longer on ${SOURCE_NAMES[product.source]}`, product.id);
}

async function importPage(link, tally) {
  const src = SOURCES[link.source];
  run("UPDATE scrape_links SET status='running' WHERE id=?", link.id);
  const opts = { categoryId: link.category_id, linkId: link.id };
  if (link.kind === 'product') {
    await pace(link.source);
    const p = await src.product(link.ref, { pace: () => pace(link.source), maxOptions: getSetting('scraper').maxOptions });
    if (!p) throw new Error(`No longer on ${SOURCE_NAMES[link.source]}`);
    const { result } = upsertProduct(link.source, p, { ...opts, details: true });
    if (result === 'skipped') throw new Error('The retailer shows no price for this product');
    if (result === 'new') tally.imported++;
    update('scrape_links', link.id, { found: 1, total: 1, imported: 1, status: 'done', error: null });
    return;
  }
  await pace(link.source);
  const page = await src.list(link.ref, link.cursor);
  tally.pages++;
  const room = link.max_products ? link.max_products - link.found : Infinity;
  const products = page.products.slice(0, room);
  let saved = 0;
  tx(() => {
    for (const p of products) {
      const { result } = upsertProduct(link.source, p, opts);
      if (result === 'new') tally.imported++;
      if (result !== 'skipped') saved++;
    }
  });
  const found = link.found + products.length;
  const done = !page.next || !page.products.length || (link.max_products && found >= link.max_products);
  update('scrape_links', link.id, { found, imported: link.imported + saved, total: page.total ?? found, cursor: page.next, status: done ? 'done' : 'queued', error: null, attempts: 0 });
}

async function runLink(link, tally) {
  try {
    await importPage(link, tally);
  } catch (e) {
    tally.errors++;
    if (isBlock(e)) {
      pause(link.source, e);
      update('scrape_links', link.id, { status: 'queued', error: e.message });
    } else {
      const attempts = link.attempts + 1;
      update('scrape_links', link.id, { attempts, status: attempts >= 3 || /No longer|no price/.test(e.message) ? 'error' : 'queued', error: e.message });
    }
    problem(link.source, link.kind === 'product' ? itemCode(link.source, link.ref) : `Import #${link.id}`, e.message);
  }
}

async function refreshSome(source, products, tally) {
  const src = SOURCES[source];
  try {
    if (src.refresh) {
      await pace(source);
      const found = await src.refresh(products.map((p) => p.source_id));
      for (const p of products) {
        if (found.has(p.source_id)) applyRefresh(p, found.get(p.source_id));
        else markGone(p);
        tally.refreshed++;
      }
      return;
    }
    const [p] = products;
    await pace(source);
    const fresh = await src.product(p.source_id, { pace: () => pace(source), maxOptions: getSetting('scraper').maxOptions });
    if (fresh) applyRefresh(p, fresh, { details: true });
    else markGone(p);
    tally.refreshed++;
  } catch (e) {
    tally.errors++;
    if (isBlock(e)) pause(source, e);
    // A failed check keeps the last known price. It goes to the back of the queue.
    for (const p of products) update('products', p.id, { link_error: e.message, checked_at: nowSql() });
    problem(source, products.length === 1 ? itemCode(source, products[0].source_id) : `${products.length} products`, e.message, products.length === 1 ? products[0].id : null);
  }
}

async function matchOne(p, source, tally) {
  const s = getSetting('scraper');
  try {
    await pace(source);
    const page = source === 'takealot'
      ? await SOURCES.takealot.list(new URLSearchParams({ qsearch: p.name.slice(0, 120) }).toString())
      : await SOURCES[source].list((await SOURCES[source].parse(searchUrl(source, p.name))).ref);
    const best = page.products.map((c) => ({ c, score: matchScore(p.name, c.title) })).sort((a, b) => b.score - a.score)[0];
    tally.matched++;
    if (!best || best.score < s.ignoreBelowScore) return update('products', p.id, { link_status: 'nomatch', checked_at: nowSql(), match: null });
    const match = { source, score: best.score, id: best.c.id, title: best.c.title, priceZAR: best.c.priceZAR, listPriceZAR: best.c.listPriceZAR ?? null, url: best.c.url, image: imagesFor(best.c, s)[0] ?? null, inStock: best.c.inStock };
    if (best.score >= s.autoLinkScore) acceptMatch(p, match);
    else update('products', p.id, { link_status: 'review', match, checked_at: nowSql() });
  } catch (e) {
    tally.errors++;
    if (isBlock(e)) pause(source, e);
    else update('products', p.id, { link_status: 'error', link_error: e.message, checked_at: nowSql() });
    problem(source, `Product ${p.id}`, e.message, p.id);
  }
}
const searchUrl = (source, term) => new URL({ woolworths: 'https://www.woolworths.co.za/cat?Ntt=', mrp: 'https://www.mrp.com/en_za/search?q=', game: 'https://www.game.co.za/l/search/?t=' }[source] + encodeURIComponent(term));

export function acceptMatch(p, m) {
  if (get('SELECT id FROM products WHERE source=? AND source_id=?', m.source, m.id)) return update('products', p.id, { link_status: 'rejected', match: null, link_error: 'That retailer product is already in the catalogue', checked_at: nowSql() });
  const row = { source: m.source, source_id: m.id, source_price_zar: m.priceZAR, source_list_zar: m.listPriceZAR, price_factor: 1, sale_factor: null };
  // details_at stays set so the retailer's gallery doesn't replace our own pictures.
  update('products', p.id, { ...row, ...(p.price_fixed ? {} : autoPrice(row) ?? {}), in_stock: m.inStock !== false, source_url: m.url, link_status: 'linked', match: null, link_error: null, checked_at: nowSql(), details_at: parse(p.images, []).length ? nowSql() : null });
}

const dueSql = "source_id IS NOT NULL AND link_status IN ('linked','unavailable') AND (checked_at IS NULL OR checked_at < datetime('now', ?))";
const work = {
  link: (source) => get("SELECT * FROM scrape_links WHERE source=? AND status IN ('queued','running') ORDER BY kind='product' DESC, id LIMIT 1", source),
  details: (source) => get("SELECT * FROM products WHERE source=? AND link_status='linked' AND details_at IS NULL AND link_error IS NULL ORDER BY id LIMIT 1", source),
  // Discontinued products are only re-checked once a week.
  due: (source, hours, n) => all(`SELECT * FROM products WHERE source=? AND ${dueSql} AND (link_status='linked' OR checked_at < datetime('now','-7 days')) ORDER BY checked_at LIMIT ?`, source, `-${hours} hours`, n),
  unmatched: (source) => get("SELECT * FROM products WHERE store_id=? AND link_status='pending' AND COALESCE(json_extract(match,'$.want'),'takealot')=? ORDER BY id LIMIT 1", PLATFORM_STORE, source),
};

/** Works through imports, matches, missing details and price refreshes until time runs out. */
export async function runBatch(ms, trigger = 'auto') {
  if (state.running) return false;
  if (trigger === 'manual') allowGameLaunch(); // only a human's click may open the headed Game window
  Object.assign(state, { running: true, stop: false, startedAt: Date.now() });
  const end = Date.now() + ms;
  const tally = { imported: 0, pages: 0, matched: 0, refreshed: 0, errors: 0 };
  const lane = async (source) => {
    while (Date.now() < end && !state.stop && enabled(source)) {
      const s = getSetting('scraper');
      const link = work.link(source);
      if (link) { await runLink(link, tally); continue; }
      const pending = s.matchExisting && work.unmatched(source);
      if (pending) { await matchOne(pending, source, tally); continue; }
      const bare = work.details(source);
      if (bare) { await refreshSome(source, [bare], tally); continue; }
      const due = s.refreshLinked ? work.due(source, s.refreshHours, SOURCES[source].refresh ? 50 : 1) : [];
      if (!due.length) return;
      await refreshSome(source, due, tally);
    }
  };
  try {
    await Promise.all(Object.keys(SOURCES).map(lane));
  } finally {
    state.running = false;
    if (trigger !== 'auto' || Object.values(tally).some(Boolean)) setSetting('internal', { lastRun: { at: new Date().toISOString(), trigger, ms: Date.now() - state.startedAt, ...tally } });
  }
  return tally;
}

export function startScheduler() {
  run("UPDATE scrape_links SET status='queued' WHERE status='running'");
  setInterval(() => {
    if (getSetting('scraper').autoRun) runBatch(50_000).catch((e) => console.error('[scraper]', e));
  }, 60_000).unref();
}

export function retryErrors() {
  setSetting('internal', { paused: {} });
  run("UPDATE scrape_links SET status='queued', error=NULL, attempts=0 WHERE status='error'");
  run("UPDATE products SET link_status='pending', link_error=NULL WHERE link_status='error'");
  run("UPDATE products SET link_error=NULL, checked_at=NULL WHERE link_status='linked' AND link_error IS NOT NULL");
}

export function scraperStatus() {
  const by = Object.fromEntries(all('SELECT link_status s, COUNT(*) n FROM products WHERE store_id=? GROUP BY link_status', PLATFORM_STORE).map((r) => [r.s, r.n]));
  const s = getSetting('scraper');
  const internal = getSetting('internal');
  const single = count("SELECT COUNT(*) FROM products WHERE source='takealot' AND link_status='linked'");
  const batched = count("SELECT COUNT(*) FROM products WHERE source IN ('woolworths','mrp') AND link_status='linked'");
  const waiting = by.pending ?? 0;
  return {
    counts: {
      linked: by.linked ?? 0, waiting, review: by.review ?? 0, nomatch: by.nomatch ?? 0, unavailable: by.unavailable ?? 0, rejected: by.rejected ?? 0,
      queued: count("SELECT COUNT(*) FROM scrape_links WHERE status IN ('queued','running')"),
      errors: (by.error ?? 0) + count("SELECT COUNT(*) FROM scrape_links WHERE status='error'") + count("SELECT COUNT(*) FROM products WHERE link_status='linked' AND link_error IS NOT NULL"),
      details: count("SELECT COUNT(*) FROM products WHERE link_status='linked' AND details_at IS NULL"),
    },
    fullPassHours: (single + waiting + batched / 50) / s.requestsPerMinute / 60,
    running: state.running, lastRun: internal.lastRun ?? null,
    sources: Object.keys(SOURCES).map((id) => ({ id, name: SOURCE_NAMES[id], enabled: getConfig().vendors[id]?.enabled !== false, linked: count("SELECT COUNT(*) FROM products WHERE source=? AND link_status='linked'", id), paused: isPaused(id) ? internal.paused[id] : null })),
  };
}

/** Last look at the retailer before money changes hands. */
export async function checkAvailable(product) {
  const src = SOURCES[product.source];
  if (!src) { markGone(product); return false; }
  const fresh = await src.product(product.source_id, { maxOptions: 0 });
  if (!fresh) { markGone(product); return false; }
  // Option stock is only known per combination, so keep what the last full refresh found.
  const hasVariants = count('SELECT COUNT(*) FROM product_variants WHERE product_id=?', product.id) > 0;
  if (!hasVariants) applyRefresh(product, fresh);
  return fresh.inStock !== false;
}

/**
 * The catalogue flywheel: customer searches that reach live retailer listings
 * seed the local catalogue as a side effect. Listing data (title/price/image)
 * costs no extra API calls — details hydrate later through the normal queue.
 * mrp is skipped: its catalogue ids are department-scoped and live results
 * don't carry the department, so those still import on demand at order time.
 */
const LIVE_PREFIX = { takealot: 'tal-', woolworths: 'ww-' };
export function autoImportLive(source, list, cap = 12) {
  const pre = LIVE_PREFIX[source];
  if (!pre || !Array.isArray(list)) return;
  let n = 0;
  for (const p of list) {
    if (n >= cap) break;
    if (!p?.id?.startsWith(pre) || p.priceZAR == null) continue;
    n++;
    try {
      upsertProduct(source, {
        id: p.id.slice(pre.length), title: p.title, brand: null,
        priceZAR: p.priceZAR, listPriceZAR: p.listPriceZAR ?? null,
        rawImages: p.image ? [p.image] : [], url: p.url,
        inStock: p.inStock !== false, rating: p.rating ?? null, reviews: p.reviews ?? null,
      });
    } catch { /* import is best-effort — never break a customer search over it */ }
  }
}

/** Finds the catalogue product for a storefront item, importing it first if it's new. */
export async function productForStorefront(publicId) {
  publicId = decodeProductId(publicId);
  const prefix = Object.entries({ takealot: 'tal-', woolworths: 'ww-', mrp: 'mrp-', game: 'game-' }).find(([, p]) => String(publicId).startsWith(p));
  if (!prefix) return null;
  const [source, p] = prefix;
  const raw = String(publicId).slice(p.length);
  if (!/^[\w-]{1,60}$/.test(raw)) return null;
  const ids = source === 'mrp' ? ['fashion', 'home', 'sport'].map((d) => `${d}:${raw}`) : [raw];
  for (const id of ids) {
    const hit = get('SELECT * FROM products WHERE source=? AND source_id=?', source, id);
    if (hit) return hit;
  }
  for (const id of ids) {
    const found = await SOURCES[source].product(id, { maxOptions: getSetting('scraper').maxOptions });
    if (found && found.priceZAR != null) return get('SELECT * FROM products WHERE id=?', upsertProduct(source, found, { details: true }).id);
  }
  return null;
}

/** Catalogue prices and visibility win over the live rule for anything already imported. */
export function overlayCatalogue(products) {
  const bySource = {};
  for (const p of products) if (!p.demo && SOURCES[p.vendor]) (bySource[p.vendor] ??= []).push(p.id);
  const known = new Map();
  for (const [source, ids] of Object.entries(bySource)) {
    const raw = ids.map((id) => id.slice(id.indexOf('-') + 1));
    const keys = source === 'mrp' ? raw.flatMap((r) => ['fashion', 'home', 'sport'].map((d) => `${d}:${r}`)) : raw;
    for (const row of all("SELECT id,source_id,status,price,sale_price,link_status FROM products WHERE source=? AND source_id IN (SELECT value FROM json_each(?))", source, JSON.stringify(keys))) known.set(adapterId(source, row.source_id), row);
  }
  return products.flatMap((p) => {
    const row = known.get(p.id);
    if (!row) return [p];
    if (row.status !== 'published') return [];
    const onSale = row.sale_price != null && row.sale_price < row.price;
    return [{ ...p, catalogueId: row.id, priceUSD: onSale ? row.sale_price : row.price, listPriceUSD: onSale ? row.price : null, listPriceZAR: null, discountPercent: onSale ? Math.round((1 - row.sale_price / row.price) * 100) : null }];
  });
}
