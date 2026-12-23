import React, { useEffect, useState } from 'react';
import { api, post, put, upload } from '../api';
import { Link, useRouter } from '../app';
import { Badge, Btn, Card, CardHead, Field, In, KV, PageHead, Sel, Spinner, useToast } from '../ui';
import Icon from '../icons';
import { VENDOR_COLORS, VENDOR_NAMES } from './Products';

const fmt = (n: number | null) => (n == null ? '—' : `$${Number(n).toFixed(2)}`);

interface Lookups {
  stores: { id: number; name: string; type: string }[];
  categories: { id: number; title: string; parent_id: number | null }[];
  brands: string[]; collections: { id: number; title: string }[]; labels: { id: number; title: string }[];
  sources: { id: string; name: string }[];
}

function catOptions(cats: Lookups['categories']) {
  const byParent = new Map<number | null, typeof cats>();
  cats.forEach((c) => byParent.set(c.parent_id, [...(byParent.get(c.parent_id) ?? []), c]));
  const out: [string, string][] = [];
  const walk = (parent: number | null, depth: number) => (byParent.get(parent) ?? []).sort((a, b) => a.title.localeCompare(b.title)).forEach((c) => {
    out.push([String(c.id), `${'— '.repeat(depth)}${c.title}`]);
    walk(c.id, depth + 1);
  });
  walk(null, 0);
  return out;
}

export default function ProductEdit({ id }: { id: number | null }) {
  const toast = useToast();
  const { go } = useRouter();
  const [p, setP] = useState<Record<string, unknown> | null>(null);
  const [lookups, setLookups] = useState<Lookups | null>(null);
  const [busy, setBusy] = useState(false);
  const [newImg, setNewImg] = useState('');
  const [attrKey, setAttrKey] = useState('');
  const [attrVal, setAttrVal] = useState('');

  useEffect(() => { api<Lookups>('/api/admin/lookups').then(setLookups); }, []);
  useEffect(() => {
    if (id) api<Record<string, never>>(`/api/admin/products/${id}`).then((x) => setP(x)).catch((e) => toast(e.message, true));
    else setP({ name: '', price: '', sale_price: '', sku: '', brand: '', description: '', quantity: '', in_stock: true, status: 'published', category_id: '', images: [], tags: [], collections: [], labels: [], attributes: {}, store_id: '', variants: [], auto_match: false, match_source: 'takealot' } as never);
  }, [id]);
  if (!p || !lookups) return <Spinner />;
  const linked = !!(p as { source?: string }).source;
  const storeIsPlatform = Number((p as { store_id?: number }).store_id) === lookups.stores.find((s) => s.type === 'platform')?.id || !(p as { store_id?: number }).store_id;
  const set = (k: string, v: unknown) => setP((x) => ({ ...x, [k]: v }) as never);

  const save = async (then?: () => void) => {
    setBusy(true);
    try {
      const body: Record<string, unknown> = { ...p };
      for (const k of ['price', 'sale_price', 'quantity']) if (body[k] === '') body[k] = k === 'quantity' ? null : body[k];
      if (!id) {
        const r = await post<{ id: number }>('/api/admin/products', body);
        toast('Product created');
        go(`/admin/ecommerce/products/${r.id}`);
      } else {
        await put(`/api/admin/products/${id}`, body);
        toast('Product saved');
        then ? then() : api<Record<string, never>>(`/api/admin/products/${id}`).then((x) => setP(x));
      }
    } catch (e) { toast(e instanceof Error ? e.message : 'Save failed', true); } finally { setBusy(false); }
  };

  const images = (p.images as unknown as string[]) ?? [];
  const attributes = (p.attributes as unknown as Record<string, string>) ?? {};
  const variants = (p.variants as unknown as { id?: number; options: Record<string, string>; sku: string; price: number | null; in_stock: boolean; source_price_zar?: number | null }[]) ?? [];

  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, <Link key="p" to="/admin/ecommerce/products">Products</Link>]} title={id ? `Edit: ${(p.name as string) || 'product'}` : 'New product'}>
        <Btn kind="ghost" icon="back" onClick={() => go('/admin/ecommerce/products')}>Back</Btn>
        <Btn icon="check" disabled={busy} onClick={() => save()}>{busy ? 'Saving…' : 'Save'}</Btn>
      </PageHead>

      {linked ? (
        <div className="alertbox info" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="vendor-color" style={{ background: VENDOR_COLORS[(p as { source: string }).source], flexShrink: 0 }} />
          <span style={{ flex: 1 }}>
            Linked to <b>{VENDOR_NAMES[(p as { source: string }).source]}</b> — the scraper refreshes its price, stock and availability.
            Cost there: <b className="mono">R{(p as { source_price_zar?: number }).source_price_zar ?? '—'}</b>
            {(p as { source_list_zar?: number }).source_list_zar ? <> (list R{(p as { source_list_zar?: number }).source_list_zar})</> : null}
            {' '}→ sells at <b className="mono">{fmt((p as { price?: number }).price ?? null)}</b>
            {(p as { link_status?: string }).link_status ? <> · <Badge v={(p as { link_status: string }).link_status} /></> : null}
            {(p as { price_fixed?: number }).price_fixed ? <> · <Badge v="review" text="frozen — ignores refreshes" /></> : null}
          </span>
          {(p as { source_url?: string }).source_url ? <a href={(p as { source_url: string }).source_url} target="_blank" rel="noreferrer"><Btn kind="ghost" sm icon="external">Retailer page</Btn></a> : null}
        </div>
      ) : null}
      {(p as { link_error?: string }).link_error ? <div className="alertbox err"><Icon name="alert" size={16} /> {(p as { link_error: string }).link_error}</div> : null}

      <div className="grid" style={{ gridTemplateColumns: '2fr 1fr', alignItems: 'start' }}>
        <div className="grid" style={{ gap: 16 }}>
          <Card>
            <CardHead title="Basics" />
            <div className="card-b">
              <Field label="Name"><In value={(p.name as string) ?? ''} onChange={(e) => set('name', e.target.value)} /></Field>
              <div className="row2">
                <Field label="Price (USD)"><In type="number" step="any" value={String((p.price as number | string) ?? '')} onChange={(e) => set('price', e.target.value === '' ? '' : +e.target.value)} /></Field>
                <Field label="Sale price" hint="Leave empty for no sale."><In type="number" step="any" value={(p.sale_price as number) ?? ''} onChange={(e) => set('sale_price', e.target.value === '' ? null : +e.target.value)} /></Field>
              </div>
              {linked ? (
                <Field label="Price behaviour" hint="How this price interacts with the automatic pricing rule.">
                  <Sel value={(p.price_mode as string) ?? ((p.price_fixed as number) ? 'fixed' : 'follow')} onChange={(e) => set('price_mode', e.target.value)} options={[
                    ['follow', 'Adjusted — keep my price but follow the retailer'], ['fixed', 'Frozen — ignore the retailer entirely'], ['auto', 'Reset — back to the pure pricing rule'],
                  ]} />
                </Field>
              ) : null}
              <div className="row2">
                <Field label="SKU"><In value={(p.sku as string) ?? ''} onChange={(e) => set('sku', e.target.value)} disabled={linked} /></Field>
                <Field label="Brand"><input className="in" list="brand-list" value={(p.brand as string) ?? ''} onChange={(e) => set('brand', e.target.value)} /><datalist id="brand-list">{lookups.brands.slice(0, 300).map((b) => <option key={b} value={b} />)}</datalist></Field>
              </div>
              <div className="row2">
                <Field label="Quantity tracked" hint="Empty = unlimited stock."><In type="number" value={(p.quantity as number) ?? ''} onChange={(e) => set('quantity', e.target.value)} /></Field>
                <Field label="In stock"><div style={{ paddingTop: 7 }}><label className="chk"><input type="checkbox" checked={!!(p.in_stock as number | boolean)} onChange={(e) => set('in_stock', e.target.checked)} /><span>Available to buy</span></label></div></Field>
              </div>
              <Field label="Description"><textarea className="ta" rows={8} value={(p.description as string) ?? ''} onChange={(e) => set('description', e.target.value)} /></Field>
            </div>
          </Card>

          <Card>
            <CardHead title={`Options & variations (${variants.length})`} sub={linked ? 'Managed by the scraper — prices refresh with the retailer' : 'e.g. Size: M, Colour: Red — each with its own price'} />
            <div className="card-b">
              {variants.map((v, i) => (
                <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '5px 0', borderBottom: '1px solid #f1f5f9' }}>
                  <div style={{ flex: 2, fontSize: 13 }}><b>{Object.entries(v.options).map(([k, x]) => `${k}: ${x}`).join(' · ') || '(no options)'}</b>{v.sku ? <span className="small muted"> · {v.sku}</span> : null}</div>
                  {!linked ? (
                    <>
                      <In style={{ width: 100 }} type="number" step="any" placeholder="price" value={v.price ?? ''} onChange={(e) => { const nv = [...variants]; nv[i] = { ...v, price: e.target.value === '' ? null : +e.target.value }; set('variants', nv); }} />
                      <label className="chk" style={{ padding: 0 }}><input type="checkbox" checked={v.in_stock !== false} onChange={(e) => { const nv = [...variants]; nv[i] = { ...v, in_stock: e.target.checked }; set('variants', nv); }} /><span className="small">in stock</span></label>
                      <Btn kind="danger-ghost" sm icon="trash" onClick={() => set('variants', variants.filter((_, j) => j !== i))} />
                    </>
                  ) : (
                    <>
                      {v.source_price_zar ? <span className="small muted mono">R{v.source_price_zar}</span> : null}
                      <span className="mono small">{fmt(v.price ?? (p.price as number))}</span>
                      {!v.in_stock ? <Badge v="unavailable" text="out" /> : null}
                    </>
                  )}
                </div>
              ))}
              {!linked ? <Btn kind="ghost" sm icon="plus" onClick={() => {
                const nv = [...variants, { options: { Option: '' }, sku: '', price: null, in_stock: true }];
                set('variants', nv);
              }}>Add variation</Btn> : null}
              {!linked && variants.length ? (
                <div className="small muted" style={{ marginTop: 8 }}>
                  Name the options before saving: use the format <span className="mono">Size: M</span> — edit below.
                  {variants.map((v, i) => (
                    <div key={i} style={{ display: 'flex', gap: 6, marginTop: 5 }}>
                      <In style={{ width: 130 }} placeholder="Name (Size)" value={Object.keys(v.options)[0] ?? ''} onChange={(e) => {
                        const nv = [...variants];
                        const val = Object.values(v.options)[0] ?? '';
                        nv[i] = { ...v, options: { [e.target.value]: val } };
                        set('variants', nv);
                      }} />
                      <In style={{ width: 130 }} placeholder="Value (M)" value={Object.values(v.options)[0] ?? ''} onChange={(e) => {
                        const nv = [...variants];
                        const key = Object.keys(v.options)[0] ?? 'Option';
                        nv[i] = { ...v, options: { [key]: e.target.value } };
                        set('variants', nv);
                      }} />
                      <In style={{ width: 130 }} placeholder="SKU" value={v.sku ?? ''} onChange={(e) => { const nv = [...variants]; nv[i] = { ...v, sku: e.target.value }; set('variants', nv); }} />
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </Card>

          <Card>
            <CardHead title="Specifications" sub="Shown as the spec table on the product page" />
            <div className="card-b">
              {Object.entries(attributes).map(([k, v]) => (
                <div key={k} style={{ display: 'flex', gap: 8, padding: '4px 0', alignItems: 'center' }}>
                  <In style={{ width: 200 }} value={k} disabled />
                  <In value={v} onChange={(e) => set('attributes', { ...attributes, [k]: e.target.value })} />
                  <Btn kind="danger-ghost" sm icon="trash" onClick={() => { const n = { ...attributes }; delete n[k]; set('attributes', n); }} />
                </div>
              ))}
              <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                <In style={{ width: 200 }} placeholder="Spec name" value={attrKey} onChange={(e) => setAttrKey(e.target.value)} />
                <In placeholder="Value" value={attrVal} onChange={(e) => setAttrVal(e.target.value)} />
                <Btn kind="ghost" sm icon="plus" disabled={!attrKey.trim()} onClick={() => { set('attributes', { ...attributes, [attrKey.trim()]: attrVal.trim() }); setAttrKey(''); setAttrVal(''); }} />
              </div>
            </div>
          </Card>
        </div>

        <div className="grid" style={{ gap: 16 }}>
          <Card>
            <CardHead title="Publishing" />
            <div className="card-b">
              <Field label="Status">
                <Sel value={(p.status as string) ?? 'published'} onChange={(e) => set('status', e.target.value)} options={[['published', 'Published'], ['draft', 'Draft'], ['pending', 'Pending review']]} />
              </Field>
              {!linked && !id ? null : null}
              {!linked ? (
                <Field label="Store" hint="House store products can be matched to the retailers; vendor products are their own responsibility.">
                  <Sel value={String((p.store_id as number) ?? '')} onChange={(e) => set('store_id', +e.target.value)} disabled={linked}>
                    {lookups.stores.map((s) => <option key={s.id} value={s.id}>{s.name}{s.type === 'platform' ? ' ★ (house store)' : ''}</option>)}
                  </Sel>
                </Field>
              ) : null}
              {!linked && storeIsPlatform ? (
                <>
                  <label className="chk"><input type="checkbox" checked={!!(p.auto_match as boolean)} onChange={(e) => set('auto_match', e.target.checked)} />
                    <span><b>Find this product on the retailers</b><small>The scraper searches for it and links the best match — prices then update themselves.</small></span></label>
                  {(p.auto_match as boolean) ? (
                    <Field label="Search on">
                      <Sel value={(p.match_source as string) ?? 'takealot'} onChange={(e) => set('match_source', e.target.value)} options={[['takealot', 'Takealot'], ['woolworths', 'Woolworths'], ['mrp', 'Mr Price']]} />
                    </Field>
                  ) : null}
                </>
              ) : null}
              <Field label="Category">
                <Sel value={String((p.category_id as number) ?? '')} onChange={(e) => set('category_id', +e.target.value || null)}>
                  <option value="">— none —</option>
                  {catOptions(lookups.categories).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </Sel>
              </Field>
              <Field label="Tags" hint="Comma separated.">
                <In value={((p.tags as unknown as string[]) ?? []).join(', ')} onChange={(e) => set('tags', e.target.value.split(',').map((x) => x.trim()).filter(Boolean))} />
              </Field>
              {lookups.collections.length ? (
                <Field label="Collections">
                  <div>{lookups.collections.map((c) => (
                    <label key={c.id} className="chk"><input type="checkbox" checked={((p.collections as unknown as number[]) ?? []).includes(c.id)} onChange={(e) => set('collections', e.target.checked ? [...((p.collections as unknown as number[]) ?? []), c.id] : ((p.collections as unknown as number[]) ?? []).filter((x) => x !== c.id))} /><span className="small">{c.title}</span></label>
                  ))}</div>
                </Field>
              ) : null}
              {lookups.labels.length ? (
                <Field label="Labels">
                  <div>{lookups.labels.map((c) => (
                    <label key={c.id} className="chk"><input type="checkbox" checked={((p.labels as unknown as number[]) ?? []).includes(c.id)} onChange={(e) => set('labels', e.target.checked ? [...((p.labels as unknown as number[]) ?? []), c.id] : ((p.labels as unknown as number[]) ?? []).filter((x) => x !== c.id))} /><span className="small">{c.title}</span></label>
                  ))}</div>
                </Field>
              ) : null}
            </div>
          </Card>
          <Card>
            <CardHead title={`Images (${images.length})`} />
            <div className="card-b">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                {images.map((u, i) => (
                  <div key={i} style={{ position: 'relative' }}>
                    <img src={u} alt="" style={{ width: 74, height: 74, objectFit: 'contain', border: '1px solid var(--border)', borderRadius: 6, background: '#fff' }} />
                    <button onClick={() => set('images', images.filter((_, j) => j !== i))} style={{ position: 'absolute', top: -6, right: -6, background: '#fff', border: '1px solid var(--border)', borderRadius: '50%', width: 20, height: 20, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="x" size={11} /></button>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <In placeholder="https:// image URL" value={newImg} onChange={(e) => setNewImg(e.target.value)} />
                <Btn kind="ghost" sm icon="plus" disabled={!/^https:\/\//.test(newImg)} onClick={() => { set('images', [...images, newImg]); setNewImg(''); }} />
              </div>
              <div style={{ marginTop: 8 }}>
                <label className="btn ghost sm" style={{ cursor: 'pointer' }}>
                  <Icon name="upload" size={14} /> Upload
                  <input type="file" accept="image/*" hidden onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try { const r = await upload('/api/admin/media', f); set('images', [...images, r.url]); toast('Uploaded'); } catch (err) { toast(err instanceof Error ? err.message : 'Upload failed', true); }
                    e.target.value = '';
                  }} />
                </label>
              </div>
              {linked ? <div className="hint" style={{ marginTop: 8 }}>Your images beat the retailer's — once a product has its own gallery the scraper never replaces them.</div> : null}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
