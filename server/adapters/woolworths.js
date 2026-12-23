import { fetchJson, fetchText, VendorError } from './base.js';

// Woolworths site search runs on Constructor.io (public key embedded in their site JS).
const KEY = 'key_tw9hKe0fkfgEf36D';
const API = 'https://ac.cnstrc.com';
const SESSION = () => `qs-${Math.random().toString(36).slice(2, 10)}`;
let _catCache = null;

export default {
  id: 'woolworths',
  name: 'Global Space Web',
  color: '#1a1a1a',

  async search(query, { after, limit = 24 } = {}) {
    const page = after ? Number(after) : 1;
    try {
      const params = new URLSearchParams({
        key: KEY,
        num_results_per_page: String(limit),
        section: 'Products',
        page: String(page),
        i: SESSION(),
      });
      const data = await fetchJson(`${API}/search/${encodeURIComponent(query)}?${params}`);
      const res = data?.response;
      const products = (res?.results ?? []).map(normalize).filter(Boolean);
      const total = res?.total_num_results ?? null;
      const next = total && page * limit < total ? String(page + 1) : null;
      return { products, next, total };
    } catch (e) {
      throw toVendorError(e);
    }
  },

  // category = Constructor group_id (catXXXXXXX / ncatXXXXXXX).
  // No category → fan in across top-level departments (WW has no "all" root).
  async browse({ category, after, limit = 24 } = {}) {
    if (category) {
      const page = after ? Number(after) : 1;
      try {
        const data = await fetchJson(`${API}/browse/group_id/${encodeURIComponent(category)}?${new URLSearchParams({
          key: KEY, num_results_per_page: String(limit), page: String(page), i: SESSION(),
        })}`);
        const res = data?.response;
        const products = (res?.results ?? []).map(normalize).filter(Boolean);
        const total = res?.total_num_results ?? null;
        const next = total && page * limit < total ? String(page + 1) : null;
        return { products, next, total };
      } catch (e) {
        throw toVendorError(e);
      }
    }

    const cats = (await this.categories()).filter((c) => !c.depth).slice(0, 8);
    const per = Math.max(2, Math.ceil(limit / Math.max(cats.length, 1)));
    const pages = after ? JSON.parse(after) : {};
    const settled = await Promise.allSettled(
      cats.map((c) =>
        fetchJson(`${API}/browse/group_id/${encodeURIComponent(c.id)}?${new URLSearchParams({
          key: KEY, num_results_per_page: String(per), page: String(pages[c.id] || 1), i: SESSION(),
        })}`)
      )
    );
    const products = [];
    const nextPages = {};
    let total = 0;
    settled.forEach((s, i) => {
      if (s.status !== 'fulfilled') return;
      const res = s.value?.response;
      products.push(...(res?.results ?? []).map(normalize).filter(Boolean));
      total += res?.total_num_results ?? 0;
      if ((res?.total_num_results ?? 0) > (pages[cats[i].id] || 1) * per) {
        nextPages[cats[i].id] = (pages[cats[i].id] || 1) + 1;
      }
    });
    return {
      products: products.slice(0, limit),
      next: Object.keys(nextPages).length ? JSON.stringify(nextPages) : null,
      total,
    };
  },

  // Woolworths bakes its megamenu (with Constructor group ids) into __INITIAL_STATE__
  async categories() {
    if (_catCache && _catCache.expires > Date.now()) return _catCache.value;
    const cats = await this._fetchCategories();
    _catCache = { value: cats, expires: Date.now() + 600_000 };
    return cats;
  },

  async _fetchCategories() {
    const { ok, status, body } = await fetchText('https://www.woolworths.co.za/', { timeoutMs: 20000 });
    if (!ok) throw new VendorError('woolworths', `Woolworths menu fetch HTTP ${status}`, `http_${status}`);
    const m = body.match(/window\.__INITIAL_STATE__\s*=\s*([\s\S]*?)<\/script>/);
    if (!m) throw new VendorError('woolworths', 'No __INITIAL_STATE__ in Woolworths page', 'parse');
    const data = JSON.parse(m[1].trim().replace(/;$/, ''));
    const menu = data?.header?.composableMegamenu ?? [];
    const out = [];
    const walk = (items, depth) => {
      for (const it of items) {
        const link = it?.int_link?.[0];
        const gid = link?.search_ext_id?.replace(/\|$/, '');
        if (it?.name && gid) out.push({ id: gid, name: depth ? `— ${it.name}` : it.name, depth });
        if (depth === 0) walk(it.sub_cats ?? [], depth + 1);
      }
    };
    walk(menu, 0);
    return out;
  },
};

function normalize(r) {
  const d = r?.data;
  if (!r?.value || !d?.id) return null;
  const priceZAR = [d.p60, d.p30, d.p10].find((p) => Number.isFinite(p) && p > 0) ?? null;
  const path = String(d.url || '');
  return {
    id: `ww-${d.id}`,
    vendor: 'woolworths',
    title: r.value,
    subtitle: d.brand || null,
    priceZAR,
    currency: 'ZAR',
    image: d.image_url || null,
    url: `https://www.woolworths.co.za/${path.replace(/^\/+/, '')}`,
    inStock: true,
    rating: d.ratings ?? null,
    reviews: d.reviews ?? null,
  };
}

function toVendorError(e) {
  if (e.httpStatus === 403 || e.httpStatus === 429) return new VendorError('woolworths', 'Rate-limited by Woolworths search', 'blocked');
  if (e.httpStatus) return new VendorError('woolworths', `Woolworths search returned HTTP ${e.httpStatus}`, `http_${e.httpStatus}`);
  return new VendorError('woolworths', `Woolworths unreachable: ${e.message}`, 'network');
}
