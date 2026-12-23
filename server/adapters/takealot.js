import { fetchJsonResilient, VendorError } from './base.js';
import { getConfig } from '../config.js';

const api = () => getConfig().takealotApi;
const SECTIONS = 'products,filters,facets,sort_options,breadcrumbs,context';

export default {
  id: 'takealot',
  name: 'Global Space Web',
  color: '#0B79BF',

  async search(query, { after, limit = 24, category } = {}) {
    try {
      const params = new URLSearchParams({ search: query || '' });
      if (after) params.set('after', after);
      if (category) params.set('filter', `Type:${category}`);
      // Takealot ignores page-size hints and returns ~30 per call — follow its
      // cursor chain until we satisfy the requested limit (bounded: latency).
      const results = [];
      let next = null, total = null, pages = 0;
      do {
        const data = await fetchJsonResilient(`${api()}/searches/${SECTIONS}?${params}`);
        const section = data?.sections?.products;
        results.push(...(section?.results ?? []));
        next = section?.paging?.next_is_after || null;
        total = section?.paging?.total_num_found ?? total;
        if (next) params.set('after', next);
      } while (next && results.length < limit && ++pages < 7);
      // No slice: the cursor points past everything fetched, so slicing here would
      // drop the overflow products from pagination entirely. Limit is a minimum.
      const products = results.map(normalize).filter(Boolean);
      return { products, next, total };
    } catch (e) {
      throw toVendorError(e);
    }
  },

  async browse(opts = {}) {
    return this.search('', opts);
  },

  async categories() {
    const data = await fetchJsonResilient(`${api()}/searches/facets?search=`);
    const results = data?.sections?.facets?.results ?? [];
    const dept = results.find(
      (f) => f?.facet?.discrete_facet?.display_name === 'Department'
    )?.facet?.discrete_facet;
    return (dept?.entries ?? []).map((e) => ({
      id: String(e.value),
      name: e.display_value,
      count: e.num_docs,
    }));
  },
};

function normalize(r) {
  const pv = r?.product_views;
  const core = pv?.core;
  if (!core?.title || !core?.id) return null;
  const prices = pv?.buybox_summary?.prices;
  const priceZAR = Array.isArray(prices) && prices.length ? Math.min(...prices) : null;
  const listingPrice = Number(pv?.buybox_summary?.listing_price);
  const savingEntry = (pv?.badges?.entries || []).find((b) => b?.type === 'saving');
  const discountPercent = savingEntry?.value ? parseInt(savingEntry.value, 10) || null : null;
  const listPriceZAR = Number.isFinite(listingPrice) && listingPrice > priceZAR
    ? listingPrice
    : priceZAR && discountPercent ? priceZAR / (1 - discountPercent / 100) : null;
  const rawImg = pv?.gallery?.images?.[0] || null;
  const image = rawImg ? rawImg.replace('{size}', 'pdpxl') : null;
  const stock = pv?.stock_availability_summary;
  return {
    id: `tal-${core.id}`,
    vendor: 'takealot',
    title: core.title,
    subtitle: core.subtitle || null,
    priceZAR,
    listPriceZAR,
    discountPercent: discountPercent ?? (listPriceZAR && priceZAR ? Math.round((1 - priceZAR / listPriceZAR) * 100) : null),
    currency: 'ZAR',
    image,
    url: `https://www.takealot.com/${core.slug}/PLID${core.id}`,
    inStock: stock?.is_in_stock ?? null,
    stockLabel: stock?.status || null,
    rating: core.star_rating ?? null,
    reviews: core.reviews ?? null,
  };
}

function toVendorError(e) {
  if (e.httpStatus === 403 || e.httpStatus === 429) return new VendorError('takealot', 'Rate-limited or blocked by Takealot', 'blocked');
  if (e.httpStatus) return new VendorError('takealot', `Takealot API returned HTTP ${e.httpStatus}`, `http_${e.httpStatus}`);
  return new VendorError('takealot', `Takealot unreachable: ${e.message}`, 'network');
}
