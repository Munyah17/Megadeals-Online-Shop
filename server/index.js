import express from 'express';
import cors from 'cors';
import { ADAPTERS, VENDOR_META } from './adapters/index.js';
import { concealProduct, concealVendorMeta, encodeVendor, decodeVendor, decodeCategoryRef, imgUrl, imageUrlAllowed } from './conceal.js';
import { getConfig, updateConfig } from './config.js';
import { applyPricing } from './pricing.js';
import { cached } from './cache.js';
import { demoProducts } from './demo.js';
import { errorHandler, mountPortal, startPortal } from './admin/public.js';
import { can } from './admin/auth.js';
import { ownProducts, storeVendorMeta } from './admin/catalogue.js';
import { DATA_DIR } from './admin/db.js';
import { autoImportLive, overlayCatalogue } from './admin/scraper.js';
import { track } from './admin/insights.js';

const app = express();
app.use(cors());
app.use(express.json());
mountPortal(app);

// Short TTLs in dev so local changes show almost immediately; keep prod defaults long.
const IS_DEV = process.env.NODE_ENV !== 'production';
const CACHE_TTL = IS_DEV ? 5_000 : 60_000;
const CAT_TTL = IS_DEV ? 30_000 : 600_000;
const HEALTH_TTL = IS_DEV ? 15_000 : 120_000;

app.get('/api/health', (_req, res) => res.json({ ok: true }));

// Browsers receive ONLY vendor display meta. Everything else in getConfig() —
// exchange rate, markups, per-vendor margins, supplier API endpoints, vendor
// toggles — is the sourcing business model and stays server-side.
const publicConfig = () => ({ vendorMeta: concealVendorMeta({ ...VENDOR_META, ...storeVendorMeta() }) });
app.get('/api/config', (_req, res) => res.json(publicConfig()));

// Pricing is owned by the admin portal (scraper settings); only staff may change it.
app.put('/api/config', (req, res, next) => {
  if (!can(req, 'scraper', 'manage')) return next(Object.assign(new Error('Sign in to the admin to change pricing.'), { httpStatus: 401, expose: true }));
  const next_ = updateConfig(req.body || {});
  res.json({ ...next_, vendorMeta: VENDOR_META });
});

// Round-robin interleave so one big catalogue doesn't swamp the rest.
function interleave(byVendor) {
  const out = [];
  const queues = Object.values(byVendor).filter((q) => q.length);
  let idx = 0;
  while (queues.length) {
    const q = queues[idx % queues.length];
    out.push(q.shift());
    if (!q.length) queues.splice(idx % queues.length, 1);
    else idx++;
  }
  return out;
}

async function runVendorQueries(req, fnName, cachePrefix) {
  const config = getConfig();
  const requested = req.query.vendors
    ? String(req.query.vendors).split(',').map((x) => decodeVendor(x.trim()))
    : Object.keys(ADAPTERS);
  const active = requested.filter((id) => ADAPTERS[id] && config.vendors[id]?.enabled !== false);

  // category filter is vendor-scoped: "takealot:12" applies only to that vendor
  const catFilter = decodeCategoryRef(String(req.query.category || ''));
  const [catVendor, catId] = catFilter.includes(':') ? catFilter.split(':') : [null, catFilter || null];

  let cursors = {};
  try {
    cursors = req.query.after ? JSON.parse(Buffer.from(String(req.query.after), 'base64url').toString()) : {};
  } catch { /* ignore bad cursor */ }

  const targets = active.filter((id) => !catVendor || id === catVendor);
  const settled = await Promise.allSettled(
    targets.map((id) => {
      const args = fnName === 'search'
        ? [req.query.q, { after: cursors[id], limit: 120, category: catVendor === id ? catId : null }]
        : [{ after: cursors[id], limit: 120, category: catVendor === id ? catId : null }];
      return cached(`${cachePrefix}:${id}:${catId || ''}:${cursors[id] || ''}:${req.query.q || ''}`, CACHE_TTL, () =>
        ADAPTERS[id][fnName](...args),
        IS_DEV ? 5_000 : 20_000 // negative cache so a 429 doesn't get re-hammered by parallel calls
      );
    })
  );

  const byVendor = {};
  const vendorStatus = {};
  const nextCursors = {};

  settled.forEach((outcome, i) => {
    const id = targets[i];
    if (outcome.status === 'fulfilled') {
      const { products: list, next, total } = outcome.value;
      if (fnName === 'search' && req.query.q) {
        try { autoImportLive(id, list); } catch { /* never let seeding break a search */ }
      }
      byVendor[id] = list.map((p) => applyPricing(p, id, config));
      if (next) nextCursors[id] = next;
      vendorStatus[id] = { ok: true, count: list.length, total, demo: false };
    } else {
      const err = outcome.reason;
      const fallback = config.demoFallback ? demoProducts(id, req.query.q) : [];
      byVendor[id] = fallback.map((p) => applyPricing(p, id, config));
      vendorStatus[id] = {
        ok: false,
        error: err?.message || 'Vendor unavailable',
        code: err?.status || 'error',
        needsHuman: err?.status === 'needs-human',
        demo: fallback.length > 0,
        count: fallback.length,
      };
    }
  });

  let products;
  const sort = String(req.query.sort || 'interleave');
  if (sort === 'price' || sort === 'price-desc') {
    products = Object.values(byVendor).flat();
    products.sort((a, b) => {
      const va = a.priceUSD ?? a.priceZAR ?? 0;
      const vb = b.priceUSD ?? b.priceZAR ?? 0;
      return sort === 'price' ? va - vb : vb - va;
    });
  } else {
    products = interleave(byVendor);
  }

  const next = Object.keys(nextCursors).length
    ? Buffer.from(JSON.stringify(nextCursors)).toString('base64url')
    : null;

  return { products, vendorStatus, next };
}

/** Catalogue prices win over the live rule for anything already imported, and
 *  independent vendors' published products join the first page of results. */
function withStorefrontExtras(req, products, q) {
  const merged = overlayCatalogue(products);
  if (req.query.after) return merged;
  const own = ownProducts({ q: q || '', limit: 6 }).products;
  if (!own.length) return merged;
  const out = [...merged];
  own.forEach((p, i) => out.splice(Math.min(out.length, (i + 1) * 4), 0, p));
  return out;
}

// GET /api/search?q=tv&after=<cursor>
// Catalogue-first: when the local catalogue covers a query well, customers are
// served entirely from our own database — no retailer API exposure, instant,
// complete. Live listings only supplement sparse coverage, and those very
// listings feed the catalogue (autoImportLive) so coverage keeps growing.
app.get('/api/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ error: 'Missing query param "q"' });
  const offset = /^\d+$/.test(String(req.query.after || '')) ? Number(req.query.after) : 0;
  const local = ownProducts({ q, limit: 24, offset });
  if (!req.query.after) track({ type: 'search', path: q.toLowerCase(), title: q, value: local.total, visitor: String(req.query.visitor || '').slice(0, 64) || null, variant: ['personalised', 'holdout'].includes(req.query.variant) ? req.query.variant : null });
  if (local.total >= 12 || offset) {
    return res.json({ query: q, products: local.products.map(concealProduct), next: local.next });
  }
  // Sparse local coverage — supplement with live listings, deduplicated.
  const { products, vendorStatus, next } = await runVendorQueries(req, 'search', 's');
  const merged = overlayCatalogue(products);
  const dupes = new Set(merged.map((p) => p.catalogueId).filter(Boolean));
  const prepend = local.products.filter((p) => !dupes.has(p.catalogueId));
  res.json({ query: q, products: [...prepend, ...merged].map(concealProduct), next });
});

// GET /api/browse?vendors=&category=takealot:12&after=&sort=price
app.get('/api/browse', async (req, res) => {
  const { products, vendorStatus, next } = await runVendorQueries(req, 'browse', 'b');
  const out = withStorefrontExtras(req, products, '');
  if (!req.query.after && req.query.category && req.query.track === '1') track({ type: 'category', path: String(req.query.category), title: String(req.query.categoryName || req.query.category).slice(0, 200), visitor: String(req.query.visitor || '').slice(0, 64) || null, variant: ['personalised', 'holdout'].includes(req.query.variant) ? req.query.variant : null });
  res.json({ products: out.map(concealProduct), next });
});

// GET /api/categories — per-vendor department/category lists
app.get('/api/categories', async (_req, res) => {
  const config = getConfig();
  const ids = Object.keys(ADAPTERS).filter((id) => config.vendors[id]?.enabled !== false);
  const settled = await Promise.allSettled(
    ids.map((id) => cached(`cats:${id}`, CAT_TTL, () => ADAPTERS[id].categories()))
  );
  const out = {};
  settled.forEach((s, i) => {
    out[encodeVendor(ids[i])] = {
      ok: s.status === 'fulfilled',
      categories: s.status === 'fulfilled' ? s.value : [],
    };
  });
  res.json(out);
});

// Product images are streamed through here so browsers never connect to
// supplier CDNs — the network tab would otherwise confess the sourcing model.
// Every fetched image is cached to disk permanently, so upstream is hit once
// per image, ever. Game media is bot-guarded: when a plain fetch comes back as
// HTML, the warm browser session downloads it instead.
import { createHash } from 'node:crypto';
import { mkdirSync, existsSync as exSync, readFileSync, writeFileSync } from 'node:fs';
const IMG_CACHE = join(DATA_DIR, 'imgcache');
const imgInflight = new Map();

async function fetchUpstreamImage(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const upstream = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'image/*' } });
    if (!upstream.ok) return null;
    const type = upstream.headers.get('content-type') || '';
    if (!type.startsWith('image/')) return null;
    const buf = Buffer.from(await upstream.arrayBuffer());
    if (!buf.length || buf.length > 3 * 1024 * 1024) return null;
    return { buf, type };
  } catch { return null; } finally { clearTimeout(timer); }
}

async function loadImage(url) {
  const plain = await fetchUpstreamImage(url);
  if (plain) return plain;
  if (!url.includes('game.co.za')) return null;
  try {
    const { fetchGameImage } = await import('./admin/game-browser.js');
    const got = await fetchGameImage(url);
    if (!got?.data) return null;
    return { buf: Buffer.from(got.data, 'base64'), type: got.type };
  } catch { return null; }
}

app.get('/api/img/:key', async (req, res) => {
  const url = imgUrl(req.params.key);
  if (!/^https:\/\//.test(url) || !imageUrlAllowed(url)) return res.status(404).end();
  const hash = createHash('sha1').update(url).digest('hex');
  const cachedPath = join(IMG_CACHE, hash);
  const metaPath = cachedPath + '.type';
  if (exSync(cachedPath) && exSync(metaPath)) {
    res.set('Content-Type', readFileSync(metaPath, 'utf8'));
    res.set('Cache-Control', 'public, max-age=604800');
    return res.send(readFileSync(cachedPath));
  }
  if (!imgInflight.has(url)) {
    imgInflight.set(url, loadImage(url).finally(() => imgInflight.delete(url)));
  }
  const got = await imgInflight.get(url);
  if (!got) return res.status(404).end();
  try {
    mkdirSync(IMG_CACHE, { recursive: true });
    writeFileSync(cachedPath, got.buf);
    writeFileSync(metaPath, got.type);
  } catch { /* cache is best-effort */ }
  res.set('Content-Type', got.type);
  res.set('Cache-Control', 'public, max-age=604800');
  res.send(got.buf);
});

// Production: serve the built storefront and admin portal from the same server.
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const DIST = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
if (existsSync(DIST)) {
  app.use(express.static(DIST, { index: false }));
  app.get(/^\/(admin|vendor)(\/.*)?$/, (_req, res) => res.sendFile(join(DIST, 'admin.html')));
  app.get(/^\/(?!api\/|uploads\/).*/, (_req, res) => res.sendFile(join(DIST, 'index.html')));
}

app.use(errorHandler);

const PORT = Number(process.env.PORT) || 4000;
app.listen(PORT, () => console.log(`[api] MegaDeals API on http://localhost:${PORT}`));
startPortal();
