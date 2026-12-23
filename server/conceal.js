/**
 * Public-boundary concealment. Supplier identities are the platform's trade
 * secrets: nothing that leaves this server may reveal where products are
 * sourced from. This module is the single place that encodes outgoing data
 * and decodes it when browsers send ids back.
 *
 * Aliases are deterministic and meaningless: g1/g2/g3 for vendors, p1/p2/p3
 * product-id prefixes. There is nothing to reverse-engineer — the letters
 * and numbers are arbitrary.
 */

const VENDOR_OUT = { takealot: 'g1', woolworths: 'g2', mrp: 'g3' };
const VENDOR_IN = Object.fromEntries(Object.entries(VENDOR_OUT).map(([k, v]) => [v, k]));

const ID_OUT = { 'tal-': 'p1-', 'ww-': 'p2-', 'mrp-': 'p3-', 'game-': 'p4-' };
const ID_IN = Object.fromEntries(Object.entries(ID_OUT).map(([k, v]) => [v, k]));

export const encodeVendor = (id) => VENDOR_OUT[id] ?? id;
export const decodeVendor = (id) => VENDOR_IN[id] ?? id;

export const encodeProductId = (id) => {
  const s = String(id ?? '');
  for (const [raw, alias] of Object.entries(ID_OUT)) if (s.startsWith(raw)) return alias + s.slice(raw.length);
  return s;
};
export const decodeProductId = (id) => {
  const s = String(id ?? '');
  for (const [alias, raw] of Object.entries(ID_IN)) if (s.startsWith(alias)) return raw + s.slice(alias.length);
  return s;
};

/** Category refs are vendor-scoped: "takealot:12" -> "g1:12" and back. */
export const encodeCategoryRef = (ref) => {
  const s = String(ref ?? '');
  if (!s.includes(':')) return s;
  const [v, ...rest] = s.split(':');
  return `${encodeVendor(v)}:${rest.join(':')}`;
};
export const decodeCategoryRef = (ref) => {
  const s = String(ref ?? '');
  if (!s.includes(':')) return s;
  const [v, ...rest] = s.split(':');
  return `${decodeVendor(v)}:${rest.join(':')}`;
};

// ---- Image proxying ---------------------------------------------------------
// Product images are hosted on supplier CDNs. If browsers load them directly,
// the network tab itself confesses the sourcing model. Every public image is
// rewritten through /api/img/<key> and streamed by this server instead.

/** Hosts product images legitimately come from (server-side knowledge only). */
const IMAGE_HOSTS = new Set([
  'media.takealot.com',
  'assets.woolworthsstatic.co.za',
  'cdn.media.amplience.net',
  'www.game.co.za',
]);

export const imgKey = (url) => Buffer.from(String(url)).toString('base64url');
export const imgUrl = (key) => Buffer.from(String(key), 'base64url').toString();

export const proxyImage = (url) => {
  if (!url || typeof url !== 'string' || !/^https?:\/\//.test(url)) return url;
  try {
    if (!IMAGE_HOSTS.has(new URL(url).host)) return url; // already neutral (e.g. our own uploads)
  } catch { return url; }
  return `/api/img/${imgKey(url)}`;
};
export const imageUrlAllowed = (url) => {
  try { return IMAGE_HOSTS.has(new URL(url).host); } catch { return false; }
};

/** Fields browsers may never see, even emptied: their names alone whisper ZAR. */
const STRIP_KEYS = ['priceZAR', 'listPriceZAR', 'currency', 'url', 'markupPercent'];

/** Last step before any product object is serialized to a browser. */
export function concealProduct(p) {
  if (!p || typeof p !== 'object') return p;
  const out = {};
  for (const [k, v] of Object.entries(p)) {
    if (STRIP_KEYS.includes(k)) continue;
    out[k] = v;
  }
  out.id = encodeProductId(out.id);
  if (out.vendor) out.vendor = encodeVendor(out.vendor);
  if (out.image) out.image = proxyImage(out.image);
  if (Array.isArray(out.images)) out.images = out.images.map(proxyImage);
  return out;
}

/** vendorMeta keyed by supplier id -> keyed by alias; store-* keys pass through. */
export function concealVendorMeta(meta) {
  const out = {};
  for (const [k, v] of Object.entries(meta || {})) out[encodeVendor(k)] = v;
  return out;
}
