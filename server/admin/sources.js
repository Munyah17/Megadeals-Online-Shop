import { fetchJson, fetchJsonResilient, fetchText } from '../adapters/base.js';
import { gameApi } from './game-browser.js';
import { getConfig } from '../config.js';
import { httpError } from './db.js';

/**
 * What the scraper needs from each retailer, on top of the live-search adapters:
 *   parse(url)          -> { kind: 'list' | 'product', ref }   (throws when the link isn't usable)
 *   list(ref, cursor)   -> { products, next, total }           one listing page
 *   product(ref)        -> product | null                      null = no longer sold
 *   refresh(ids)        -> Map(id -> product)                  batch lookup, missing = no longer sold
 */
export const SOURCE_NAMES = { takealot: 'Takealot', game: 'Game', woolworths: 'Woolworths', mrp: 'Mr Price' };
const HOSTS = [[/(^|\.)takealot\.com$/, 'takealot'], [/(^|\.)woolworths\.co\.za$/, 'woolworths'], [/(^|\.)(mrp|mrphome|mrpsport)\.com$/, 'mrp'], [/(^|\.)game\.co\.za$/, 'game']];

export async function parseLink(raw) {
  let url;
  try { url = new URL(raw.trim()); } catch { throw httpError(400, `"${raw.slice(0, 80)}" isn't a full link. Start it with https://`); }
  const source = HOSTS.find(([re]) => re.test(url.hostname))?.[1];
  if (!source) throw httpError(400, `${url.hostname} isn't supported. Use Takealot, Game, Woolworths or Mr Price links.`);
  return { source, url: url.href, ...(await SOURCES[source].parse(url)) };
}

const gone = (e) => e.httpStatus === 404 || e.httpStatus === 410;
const uniq = (l) => [...new Set(l.filter(Boolean))];

// ---- Takealot --------------------------------------------------------------

const tal = () => getConfig().takealotApi;
const talImage = (u, size) => u?.replace('{size}', size);

const takealot = {
  parse(url) {
    const plid = url.pathname.match(/PLID(\d+)/i)?.[1];
    if (plid) return { kind: 'product', ref: plid };
    const q = new URLSearchParams();
    for (const [k, v] of url.searchParams) if (['qsearch', 'filter', 'sort'].includes(k)) q.append(k, v);
    const [department, ...rest] = url.pathname.split('/').filter(Boolean);
    const last = rest.at(-1);
    if (department && department !== 'all') q.set('department_slug', department);
    if (/-\d+$/.test(last || '')) q.set('category_slug', last);
    if (!q.has('qsearch') && !q.has('filter') && !q.has('department_slug')) throw httpError(400, 'That Takealot link needs a category, a search or a product in it.');
    return { kind: 'list', ref: q.toString() };
  },
  async list(ref, cursor) {
    const q = new URLSearchParams(ref);
    if (cursor) q.set('after', cursor);
    const data = await fetchJsonResilient(`${tal()}/searches/products,context?${q}`, { timeoutMs: 20000 });
    const s = data?.sections?.products;
    const products = (s?.results ?? []).map(({ product_views: v }) => {
      if (!v?.core?.id || !v.core.title) return null;
      const b = v.buybox_summary ?? {};
      const price = b.prices?.length ? Math.min(...b.prices) : null;
      return {
        id: String(v.core.id), title: v.core.title, subtitle: v.core.subtitle, brand: v.core.brand, priceZAR: price,
        listPriceZAR: b.listing_price > price ? b.listing_price : null,
        rawImages: v.gallery?.images ?? [], url: `https://www.takealot.com/${v.core.slug}/PLID${v.core.id}`,
        inStock: v.stock_availability_summary?.is_in_stock ?? true, rating: v.core.star_rating, reviews: v.core.reviews,
      };
    }).filter(Boolean);
    return { products, next: products.length ? s?.paging?.next_is_after || null : null, total: s?.paging?.total_num_found ?? null };
  },
  /** `pace` waits for a request slot, `maxOptions` caps the colour x size lookups. */
  async product(id, { pace = async () => {}, maxOptions = 40 } = {}) {
    let d;
    try { d = await fetchJsonResilient(`${tal()}/product-details/PLID${id}?platform=desktop`, { timeoutMs: 20000 }); } catch (e) { if (gone(e)) return null; throw e; }
    if (!d?.core?.title) return null;
    const main = offer(d);
    const out = {
      id: String(id), title: d.core.title, subtitle: d.core.subtitle, brand: d.core.brand, ...main,
      rawImages: d.gallery?.images ?? [], url: d.desktop_href || `https://www.takealot.com/${d.core.slug}/PLID${id}`, description: cleanHtml(d.description?.html), rating: d.core.star_rating, reviews: d.core.reviews,
      categories: (d.breadcrumbs?.items ?? []).map((b) => b.name),
    };
    if (d.variants?.selectors?.length && maxOptions > 0) {
      out.variants = await variantsOf(d, pace, maxOptions);
      const priced = out.variants.filter((v) => v.inStock && v.priceZAR);
      if (out.variants.length) out.inStock = priced.length > 0;
      if (priced.length) {
        const cheapest = priced.reduce((a, b) => (b.priceZAR < a.priceZAR ? b : a));
        out.priceZAR = cheapest.priceZAR;
        out.listPriceZAR = cheapest.listPriceZAR;
      }
    }
    return out;
  },
};

function offer(d) {
  const item = d.buybox?.items?.find((i) => i.is_selected) ?? d.buybox?.items?.[0];
  const price = Number(item?.price) || null;
  return {
    priceZAR: price, listPriceZAR: item?.listing_price > price ? item.listing_price : null, sku: item?.sku ? String(item.sku) : null,
    inStock: !!price && (item?.is_add_to_cart_available === true || !!d.variants?.selectors?.some((s) => !s.options?.some((o) => o.is_selected) && s.options?.some((o) => o.is_enabled))),
  };
}

/** Walks colour, then size, and so on. Every combination costs one request. */
async function variantsOf(root, pace, max) {
  const out = [];
  const host = new URL(tal()).host;
  async function walk(d, depth, chosen) {
    const sel = d.variants?.selectors?.[depth];
    if (!sel) return void out.push({ options: chosen, ...offer(d) });
    for (const o of sel.options ?? []) {
      if (out.length >= max) return;
      const name = typeof o.value === 'object' ? o.value?.name ?? o.value?.value : o.value;
      const options = { ...chosen, [sel.title || sel.selector_type]: String(name ?? o.id) };
      if (o.is_enabled === false) { out.push({ options, priceZAR: null, listPriceZAR: null, sku: null, inStock: false }); continue; }
      if (o.is_selected) { await walk(d, depth + 1, options); continue; }
      if (!o.href || new URL(o.href).host !== host) continue;
      await pace();
      let next;
      try { next = await fetchJsonResilient(o.href, { timeoutMs: 20000 }); } catch (e) { if (gone(e)) continue; throw e; }
      await walk(next, depth + 1, options);
    }
  }
  await walk(root, 0, {});
  return out;
}

// ---- Woolworths ------------------------------------------------------------

const WW_KEY = 'key_tw9hKe0fkfgEf36D';
const wwUrl = (path, params) => `https://ac.cnstrc.com/${path}?${new URLSearchParams({ key: WW_KEY, i: 'megadeals-scraper', ...params })}`;
let wwMenu = null;
async function wwCategories() {
  if (wwMenu?.expires > Date.now()) return wwMenu.map;
  const { ok, status, body } = await fetchText('https://www.woolworths.co.za/', { timeoutMs: 25000 });
  const m = ok && body.match(/window\.__INITIAL_STATE__\s*=\s*([\s\S]*?)<\/script>/);
  if (!m) throw httpError(502, `Couldn't read the Woolworths category menu (HTTP ${status}). Try again in a few minutes.`);
  const map = new Map();
  const walk = (items) => (items ?? []).forEach((it) => {
    const l = it.int_link?.[0];
    if (l?.url && l.search_ext_id) map.set(l.url, l.search_ext_id.replace(/\|$/, ''));
    walk(it.sub_cats);
  });
  walk(JSON.parse(m[1].trim().replace(/;$/, ''))?.header?.composableMegamenu);
  wwMenu = { map, expires: Date.now() + 3600_000 };
  return map;
}
const wwItem = (r) => {
  const d = r?.data;
  if (!r?.value || !d?.id) return null;
  const price = [d.p60, d.p30, d.p10].find((p) => p > 0) ?? null;
  const was = [d.p60_wp, d.p30_wp, d.p10_wp].find((p) => p > 0) ?? null;
  return {
    id: String(d.id), title: r.value, brand: d.brand, priceZAR: price, listPriceZAR: was > price ? was : null, rawImages: uniq([d.image_url, ...(d.altimgs ?? [])]),
    url: `https://www.woolworths.co.za/${String(d.url || '').replace(/^\/+/, '')}`, inStock: true, rating: d.ratings || null, reviews: d.reviews || null, description: d.description && d.description !== r.value ? cleanHtml(d.description) : null, complete: true,
  };
};
const woolworths = {
  async parse(url) {
    const id = url.pathname.match(/\/A-(\w+)/)?.[1];
    if (id) return { kind: 'product', ref: id };
    const term = url.searchParams.get('Ntt') || url.searchParams.get('q') || url.searchParams.get('query') || url.searchParams.get('searchTerm');
    if (term) return { kind: 'list', ref: `search/${encodeURIComponent(term)}` };
    const group = (await wwCategories()).get(url.pathname.replace(/\/$/, ''));
    if (!group) throw httpError(400, "That Woolworths link isn't in their category menu. Use a category from the top menu, a search or a product link.");
    return { kind: 'list', ref: `browse/group_id/${group}` };
  },
  async list(ref, cursor) {
    const page = Number(cursor) || 1;
    const r = (await fetchJson(wwUrl(ref, { page, num_results_per_page: 100, section: 'Products' }), { timeoutMs: 20000 }))?.response;
    const products = (r?.results ?? []).map(wwItem).filter(Boolean);
    return { products, total: r?.total_num_results ?? null, next: products.length && page * 100 < r.total_num_results ? String(page + 1) : null };
  },
  async product(id) { return (await this.refresh([id])).get(String(id)) ?? null; },
  async refresh(ids) {
    const q = new URLSearchParams({ key: WW_KEY, i: 'megadeals-scraper', num_results_per_page: 100 });
    ids.forEach((i) => q.append('ids', i));
    const r = (await fetchJson(`https://ac.cnstrc.com/browse/items?${q}`, { timeoutMs: 20000 }))?.response;
    if (!Array.isArray(r?.results)) throw new Error('Woolworths sent an unexpected reply');
    return new Map(r.results.map(wwItem).filter(Boolean).map((p) => [p.id, p]));
  },
};

// ---- Mr Price --------------------------------------------------------------

const MRP_KEYS = { fashion: 'klevu-16248778139348607', home: 'klevu-16248783802068607', sport: 'klevu-16248787981808607' };
const MRP_NAMES = { fashion: 'Mr Price', home: 'Mr Price Home', sport: 'Mr Price Sport' };
async function klevu(division, typeOfRequest, settings) {
  const data = await fetchJson('https://eucs26.ksearchnet.com/cs/v2/search', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, timeoutMs: 20000,
    body: JSON.stringify({ context: { apiKeys: [MRP_KEYS[division]] }, recordQueries: [{ id: 'q', typeOfRequest, settings: { typeOfRecords: ['KLEVU_PRODUCT'], ...settings } }] }),
  });
  const r = data?.queryResults?.[0];
  if (!Array.isArray(r?.records)) throw new Error('Mr Price sent an unexpected reply');
  return r;
}
const mrpItem = (division) => (r) => {
  const price = Number(r.salePrice || r.price || r.startPrice) || null;
  const was = Number(r.basePrice || r.startPrice) || null;
  return r?.id && r.name ? {
    id: `${division}:${r.id}`, title: r.name, brand: MRP_NAMES[division], priceZAR: price, listPriceZAR: was > price ? was : null,
    rawImages: uniq([r.imageUrl, r.imageHover]).map((u) => u.replace('$preset$', 'w=800&fmt=auto')), url: r.url, inStock: r.inStock === 'yes', description: cleanHtml(r.shortDesc) || null,
    attributes: Object.fromEntries([['Colour', r.mrp_colour]].filter(([, v]) => v)), complete: true,
  } : null;
};
const mrp = {
  async parse(url) {
    const division = /mrphome/.test(url.hostname) ? 'home' : /mrpsport/.test(url.hostname) ? 'sport' : 'fashion';
    const term = url.searchParams.get('q');
    if (term) return { kind: 'list', ref: JSON.stringify([division, 'SEARCH', term]) };
    const parts = url.pathname.split('/').filter((p) => p && p !== 'en_za');
    if (!parts.length) return { kind: 'list', ref: JSON.stringify([division, 'SEARCH', '']) };
    if (parts.length === 1 && /-\d{6,}$/.test(parts[0])) return { kind: 'product', ref: `${division}:url:${parts[0]}` };
    const path = parts.map((p) => p.replace(/-/g, ' ')).join(';');
    for (const term of uniq([path, parts.slice(-1)[0].replace(/-/g, ' ')])) {
      if ((await klevu(division, 'CATNAV', { query: { term }, limit: 1 })).meta.totalResultsFound > 0) return { kind: 'list', ref: JSON.stringify([division, 'CATNAV', term]) };
    }
    throw httpError(400, "Couldn't find that Mr Price category. Try a broader category, or a search link with ?q= in it.");
  },
  async list(ref, cursor) {
    const [division, type, term] = JSON.parse(ref);
    const offset = Number(cursor) || 0;
    const r = await klevu(division, type, { query: { term }, limit: 100, offset });
    const total = r.meta?.totalResultsFound ?? null;
    return { products: r.records.map(mrpItem(division)).filter(Boolean), total, next: r.records.length && offset + 100 < total ? String(offset + 100) : null };
  },
  async product(ref) {
    const [division, id, slug] = ref.split(':');
    if (id !== 'url') return (await this.refresh([ref])).get(ref) ?? null;
    const r = await klevu(division, 'SEARCH', { query: { term: slug.replace(/-\d+$/, '').replace(/-/g, ' ') }, limit: 100 });
    const hit = r.records.find((x) => x.url?.endsWith(`/${slug}`));
    return hit ? mrpItem(division)(hit) : null;
  },
  async refresh(ids) {
    const out = new Map();
    for (const division of Object.keys(MRP_KEYS)) {
      const values = ids.filter((i) => i.startsWith(`${division}:`)).map((i) => i.slice(division.length + 1));
      if (!values.length) continue;
      const r = await klevu(division, 'SEARCH', { query: { term: '*' }, limit: 100, groupCondition: { groupOperator: 'ANY_OF', conditions: [{ key: 'id', valueOperator: 'INCLUDE', singleSelect: false, values }] } });
      for (const p of r.records.map(mrpItem(division)).filter(Boolean)) if (values.includes(p.id.slice(division.length + 1))) out.set(p.id, p);
    }
    return out;
  },
};


// ---- Game ------------------------------------------------------------------
// game.co.za is a SAP Commerce (OCC) storefront behind PerimeterX. All API
// calls go through game-browser.js: a persistent, human-paced headed browser
// whose in-page fetch() carries valid PX telemetry.

const GAME_ORIGIN = 'https://www.game.co.za';

/** Media URLs arrive either root-relative or on a beta CDN host; both serve from the main origin. */
const gameImage = (u) => {
  if (!u) return null;
  try {
    const url = new URL(u, GAME_ORIGIN);
    return GAME_ORIGIN + url.pathname + url.search;
  } catch { return null; }
};

const unslug = (s) => s && String(s).replace(/-/g, ' ').replace(/\s+/g, ' ').trim();

function gameNormalize(p) {
  if (!p?.code || !p?.name) return null;
  const price = Number(p.price?.value) || null;
  const images = (p.images ?? [])
    .map((i) => gameImage(i?.url))
    .filter(Boolean)
    // Default-*-WF-null is Game's own "no image" placeholder — treat as no image at all
    .filter((u) => !u.includes('/medias/Default-'));
  // zoom/product shots before thumbnails, drop duplicates
  const rank = (u) => (u.includes('zoom') ? 0 : u.includes('Product') ? 1 : u.includes('Thumbnail') ? 2 : 1);
  const rawImages = uniq(images).sort((a, b) => rank(a) - rank(b));
  const attrs = {};
  for (const c of p.classifications ?? []) {
    for (const f of c?.features ?? []) {
      if (f?.name && f?.value && !attrs[f.name]) attrs[f.name] = String(f.value).replace(/\s+/g, ' ').trim();
    }
  }
  const stock = p.stock ?? {};
  return {
    id: String(p.code), title: p.name, brand: p.brand || null, priceZAR: price,
    listPriceZAR: null, rawImages,
    url: p.url ? GAME_ORIGIN + p.url : `${GAME_ORIGIN}/p/${p.code}`,
    inStock: stock.stockLevelStatus ? stock.stockLevelStatus === 'inStock' : (stock.stockLevel ?? 0) > 0 || p.purchasable === true,
    description: cleanHtml(p.description) || null,
    categories: uniq([unslug(p.categoryL1), unslug(p.categoryL2), unslug(p.categoryL3)]),
    attributes: Object.keys(attrs).length ? attrs : undefined,
    rating: p.averageRating ?? null, reviews: p.numberOfReviews ?? null,
    complete: true,
  };
}

const game = {
  parse(url) {
    const product = url.pathname.match(/\/p\/(\d{6,})/)?.[1];
    if (product) return { kind: 'product', ref: product };
    const cat = url.pathname.match(/\/l\/c\/([\w-]+)/)?.[1];
    if (cat) return { kind: 'list', ref: `cat:${cat}` };
    if (/\/l\/search/.test(url.pathname) || url.searchParams.has('q') || url.searchParams.has('t')) {
      const raw = url.searchParams.get('t') || url.searchParams.get('q') || '';
      // q arrives as "hdmi cable:relevance:facet:value" — the free text leads
      const text = decodeURIComponent(raw).split(':')[0].trim();
      if (!text) throw httpError(400, 'That Game search link has no search words in it.');
      return { kind: 'list', ref: `search:${text}` };
    }
    throw httpError(400, "That Game link isn't usable. Copy a product page link, a search results link (/l/search?...) or a category link ending in /l/c/....");
  },
  async list(ref, cursor) {
    const page = Number(cursor) || 0;
    const [kind, value] = [ref.slice(0, ref.indexOf(':')), ref.slice(ref.indexOf(':') + 1)];
    const data = kind === 'cat' ? await gameApi.category(value, page) : await gameApi.search(value, page);
    if (!Array.isArray(data?.products)) throw new Error('Game sent an unexpected reply');
    const products = data.products.map(gameNormalize).filter(Boolean);
    const pg = data.pagination ?? {};
    const more = pg.totalPages != null ? page + 1 < pg.totalPages : products.length > 0;
    return { products, total: pg.totalResults ?? null, next: products.length && more ? String(page + 1) : null };
  },
  async product(id) {
    let d;
    try { d = await gameApi.product(id); } catch (e) { if (gone(e)) return null; throw e; }
    if (!d?.code) return null;
    const out = gameNormalize(d);
    if (!out) return null;
    // zoom images on the PDP are the highest resolution available
    const zoom = uniq((d.zoomImages ?? []).map((i) => gameImage(i?.url)).filter(Boolean));
    if (zoom.length) out.rawImages = uniq([...zoom, ...out.rawImages]);
    if (d.ean) out.sku = String(d.ean);
    return out;
  },
  async refresh(ids) {
    const out = new Map();
    for (const id of ids) {
      const p = await this.product(id).catch((e) => { if (gone(e)) return null; throw e; });
      if (p) out.set(String(id), p);
    }
    return out;
  },
};

export const SOURCES = { takealot, woolworths, mrp, game };
export const adapterId = (source, id) => ({ takealot: 'tal', woolworths: 'ww', mrp: 'mrp', game: 'game' })[source] + '-' + (source === 'mrp' ? id.split(':')[1] : id);

export function imagesFor(p, settings) {
  return uniq(p.rawImages ?? []).slice(0, settings.imagesPerProduct).map((u) => talImage(u, settings.imageSize));
}

/** Keeps simple formatting, drops scripts, styles, attributes and everything else. */
export function cleanHtml(html) {
  if (!html) return null;
  const out = String(html)
    .replace(/<(script|style|iframe|object|svg|noscript)[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\s*(\/?)\s*([a-z0-9]+)[^>]*>/gi, (_, close, tag) => (/^(p|br|ul|ol|li|b|strong|i|em|h2|h3|h4)$/i.test(tag) ? `<${close}${tag.toLowerCase()}>` : ' '))
    .replace(/<(?!\/?(?:p|br|ul|ol|li|b|strong|i|em|h2|h3|h4)>)/g, '&lt;')
    .replace(/[ \t]{2,}/g, ' ').trim();
  return out.slice(0, 20000) || null;
}

const tokens = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9.]+/g, ' ').split(' ').map((t) => t.replace(/^\.+|\.+$/g, '')).filter(Boolean);
/** 0-100 name similarity. Differing sizes or model numbers cost extra: "32 inch" isn't "55 inch". */
export function matchScore(a, b) {
  const x = new Set(tokens(a));
  const y = new Set(tokens(b));
  if (!x.size || !y.size) return 0;
  const shared = [...x].filter((t) => y.has(t)).length;
  const dice = (2 * shared) / (x.size + y.size);
  const digits = (s) => [...s].filter((t) => /\d/.test(t));
  const clash = digits(x).some((t) => !y.has(t)) && digits(y).some((t) => !x.has(t));
  return Math.round(100 * dice * (clash ? 0.7 : 1));
}
