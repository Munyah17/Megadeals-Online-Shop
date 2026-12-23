import { fetchJson, VendorError } from './base.js';

// MRP site search runs on Klevu (public storefront keys used by mrp.com itself).
const HOST = 'https://eucs26.ksearchnet.com/cs/v2/search';
const API_KEY = 'klevu-16248778139348607'; // mrp.com fashion catalogue
const DIVISIONS = {
  home: { key: 'klevu-16248783802068607', name: 'MRP Home' },
  sport: { key: 'klevu-16248787981808607', name: 'MRP Sport' },
};
const FASHION_CATS = ['Ladies', 'Mens', 'Kids', 'Baby', 'Cellular'];

export default {
  id: 'mrp',
  name: 'Global Space Web',
  color: '#E31837',

  async search(query, { after, limit = 24 } = {}) {
    const offset = after ? Number(after) : 0;
    try {
      const data = await fetchJson(HOST, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context: { apiKeys: [API_KEY] },
          recordQueries: [
            {
              id: 'search',
              typeOfRequest: 'SEARCH',
              settings: {
                query: { term: query || '' },
                typeOfRecords: ['KLEVU_PRODUCT'],
                limit,
                offset,
              },
            },
          ],
        }),
      });
      const res = data?.queryResults?.find((q) => q.id === 'search');
      const products = (res?.records ?? []).map(normalize).filter(Boolean);
      const total = res?.meta?.totalResultsFound ?? null;
      const next = total && offset + limit < total ? String(offset + limit) : null;
      return { products, next, total };
    } catch (e) {
      throw toVendorError(e);
    }
  },

  // category: "Ladies" (fashion catalogue) or "home" / "sport" (other divisions)
  async browse({ category, after, limit = 24 } = {}) {
    const offset = after ? Number(after) : 0;
    const division = DIVISIONS[category];
    const apiKey = division ? division.key : API_KEY;
    // CATNAV navigates a category; empty SEARCH = whole catalogue
    const typeOfRequest = division || !category ? 'SEARCH' : 'CATNAV';
    const term = division || !category ? '' : category;
    try {
      const data = await fetchJson(HOST, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context: { apiKeys: [apiKey] },
          recordQueries: [
            {
              id: 'browse',
              typeOfRequest,
              settings: {
                query: { term },
                typeOfRecords: ['KLEVU_PRODUCT'],
                limit,
                offset,
              },
            },
          ],
        }),
      });
      const res = data?.queryResults?.find((q) => q.id === 'browse');
      const products = (res?.records ?? []).map(normalize).filter(Boolean);
      const total = res?.meta?.totalResultsFound ?? null;
      const next = total && offset + limit < total ? String(offset + limit) : null;
      return { products, next, total };
    } catch (e) {
      throw toVendorError(e);
    }
  },

  async categories() {
    return [
      ...FASHION_CATS.map((c) => ({ id: c, name: c })),
      ...Object.entries(DIVISIONS).map(([id, d]) => ({ id, name: d.name })),
    ];
  },
};

function normalize(r) {
  if (!r?.name || !r?.id) return null;
  const price = Number(r.salePrice ?? r.price ?? r.startPrice);
  const was = Number(r.startPrice ?? r.basePrice);
  const listPriceZAR = Number.isFinite(was) && was > price ? was : null;
  return {
    id: `mrp-${r.id}`,
    vendor: 'mrp',
    title: r.name,
    subtitle: [r.mrp_colour_group, r.mrp_colour].filter(Boolean)[0] || null,
    priceZAR: Number.isFinite(price) ? price : null,
    listPriceZAR,
    discountPercent: listPriceZAR ? Math.round((1 - price / listPriceZAR) * 100) : null,
    currency: 'ZAR',
    image: r.imageUrl ? r.imageUrl.replace('$preset$', 'w=480&fmt=auto') : null,
    url: r.url || null,
    inStock: r.inStock === 'yes' ? true : r.inStock ? false : null,
    rating: null,
    reviews: null,
  };
}

function toVendorError(e) {
  if (e.httpStatus === 403 || e.httpStatus === 429) return new VendorError('mrp', 'Rate-limited by MRP search', 'blocked');
  if (e.httpStatus) return new VendorError('mrp', `MRP search returned HTTP ${e.httpStatus}`, `http_${e.httpStatus}`);
  return new VendorError('mrp', `MRP unreachable: ${e.message}`, 'network');
}
