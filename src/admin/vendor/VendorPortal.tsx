import React, { useEffect, useState } from 'react';
import { api, post, put, upload } from '../api';
import { useRouter, useAuth, Link } from '../app';
import { Badge, Btn, Card, CardHead, DataTable, Field, In, KV, Modal, PageHead, Sel, Spinner, Stat, Ta, useList, useToast } from '../ui';
import Icon from '../icons';

const fmt = (n: number | null) => (n == null ? '—' : `$${Number(n).toFixed(2)}`);
const when = (v: string) => new Date((v + 'Z').replace(' ', 'T')).toLocaleString();

interface Summary {
  store: Record<string, never>; balance: { available: number; pending: number; paid: number };
  commission: number; minWithdrawal: number; reviewProducts: boolean;
  products: number; published: number; orders: number;
}

function useSummary() {
  const [s, setS] = useState<Summary | null>(null);
  const load = () => api<Summary>('/api/vendor/summary').then(setS).catch(() => {});
  useEffect(() => { load(); }, []);
  return { s, reload: load };
}

function Dashboard() {
  const { s } = useSummary();
  if (!s) return <Spinner />;
  return (
    <>
      <PageHead crumbs={['Vendor portal']} title={`Welcome, ${s.store.name}`} />
      <div className="stat-grid" style={{ marginBottom: 16 }}>
        <Stat label="Available balance" value={fmt(s.balance.available)} color="#16a34a" icon="wallet" />
        <Stat label="In pending orders" value={fmt(s.balance.pending)} color="#d97706" icon="clock" />
        <Stat label="Products" value={s.products} color="#2563eb" icon="box" />
        <Stat label="Orders" value={s.orders} color="#7c3aed" icon="cart" />
      </div>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <Card>
          <CardHead title="Your terms" />
          <div className="card-b">
            <KV items={[
              ['Commission', `${s.commission}% of each sale`],
              ['Minimum payout', fmt(s.minWithdrawal)],
              ['Product review', s.reviewProducts ? 'Our team approves products before they go live' : 'Your products go live immediately'],
              ['Payout method', (s.store.payout_method as never) ?? 'not set — add it under Store profile'],
            ]} />
          </div>
        </Card>
        <Card>
          <CardHead title="Quick actions" />
          <div className="card-b" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link to="/vendor/products/new"><Btn icon="plus">Add a product</Btn></Link>
            <Link to="/vendor/payouts"><Btn kind="ghost" icon="wallet">Request payout</Btn></Link>
            <Link to="/vendor/store"><Btn kind="ghost" icon="store">Store profile</Btn></Link>
          </div>
        </Card>
      </div>
    </>
  );
}

function Products() {
  const { go } = useRouter();
  const list = useList('/api/vendor/products', { sort: 'created_at' });
  return (
    <>
      <PageHead crumbs={['Vendor portal']} title="Products">
        <Btn icon="plus" onClick={() => go('/vendor/products/new')}>Add product</Btn>
      </PageHead>
      <DataTable list={list} onRow={(r) => go(`/vendor/products/${r.id}`)} searchPlaceholder="Search your products…"
        bulk={[
          { label: 'Publish', action: async (ids) => { await post('/api/vendor/products/bulk', { ids, action: 'published' }); } },
          { label: 'Move to drafts', action: async (ids) => { await post('/api/vendor/products/bulk', { ids, action: 'draft' }); } },
          { label: 'Delete', confirm: 'Delete the selected products?', action: async (ids) => { await post('/api/vendor/products/bulk', { ids, action: 'delete' }); } },
        ]}
        columns={[
          { key: 'name', label: 'Product', sort: 'name', render: (r) => { const p = r as never as { name: string; image: string | null; sku: string }; return <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>{p.image ? <img src={p.image} className="imgbox" alt="" loading="lazy" /> : <div className="imgbox" />}<div><div style={{ fontWeight: 600 }}>{p.name}</div><div className="small muted">{p.sku ?? ''}</div></div></div>; } },
          { key: 'price', label: 'Price', sort: 'price', align: 'right', render: (r) => { const p = r as never as { price: number; sale_price: number | null }; return <span className="mono">{p.sale_price != null ? <><s className="muted" style={{ marginRight: 4 }}>{fmt(p.price)}</s>{fmt(p.sale_price)}</> : fmt(p.price)}</span>; } },
          { key: 'in_stock', label: 'Stock', render: (r) => (r as never as { in_stock: number }).in_stock ? 'in stock' : <Badge v="unavailable" text="out" /> },
          { key: 'status', label: 'Status', sort: 'status', render: (r) => <Badge v={(r as never as { status: string }).status} /> },
          { key: 'created_at', label: 'Added', sort: 'created_at', width: 105, render: (r) => <span className="small muted">{new Date(((r as never as { created_at: string }).created_at + 'Z').replace(' ', 'T')).toLocaleDateString()}</span> },
        ]} />
    </>
  );
}

function ProductEdit({ id }: { id: number | null }) {
  const toast = useToast();
  const { go } = useRouter();
  const [p, setP] = useState<Record<string, never> | null>(null);
  const [cats, setCats] = useState<{ id: number; title: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [newImg, setNewImg] = useState('');
  useEffect(() => { api<{ categories: { id: number; title: string }[] }>('/api/vendor/categories').then((r) => setCats(r.categories)); }, []);
  useEffect(() => {
    if (id) api<Record<string, never>>(`/api/vendor/products/${id}`).then(setP).catch((e) => toast(e.message, true));
    else setP({ name: '', price: '', sale_price: '', sku: '', brand: '', description: '', quantity: '', in_stock: true, status: 'published', category_id: '', images: [], tags: [] } as never);
  }, [id]);
  if (!p) return <Spinner />;
  const set = (k: string, v: unknown) => setP((x) => ({ ...x, [k]: v }) as never);
  const images = (p.images as unknown as string[]) ?? [];
  return (
    <>
      <PageHead crumbs={[<Link key="p" to="/vendor/products">Products</Link>]} title={id ? 'Edit product' : 'New product'}>
        <Btn icon="check" disabled={busy} onClick={async () => {
          setBusy(true);
          try {
            if (id) { await put(`/api/vendor/products/${id}`, p); toast('Saved'); }
            else { const r = await post<{ id: number }>('/api/vendor/products', p); toast('Product created'); go(`/vendor/products/${r.id}`); return; }
          } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); } finally { setBusy(false); }
        }}>Save</Btn>
      </PageHead>
      <div className="grid" style={{ gridTemplateColumns: '2fr 1fr', alignItems: 'start' }}>
        <Card>
          <div className="card-b">
            <Field label="Name"><In value={(p.name as string) ?? ''} onChange={(e) => set('name', e.target.value)} /></Field>
            <div className="row2">
              <Field label="Price (USD)"><In type="number" step="any" value={String((p.price as number | string) ?? '')} onChange={(e) => set('price', e.target.value === '' ? '' : +e.target.value)} /></Field>
              <Field label="Sale price"><In type="number" step="any" value={(p.sale_price as number) ?? ''} onChange={(e) => set('sale_price', e.target.value === '' ? null : +e.target.value)} /></Field>
            </div>
            <div className="row2">
              <Field label="SKU"><In value={(p.sku as string) ?? ''} onChange={(e) => set('sku', e.target.value)} /></Field>
              <Field label="Brand"><In value={(p.brand as string) ?? ''} onChange={(e) => set('brand', e.target.value)} /></Field>
            </div>
            <div className="row2">
              <Field label="Quantity"><In type="number" value={(p.quantity as number) ?? ''} onChange={(e) => set('quantity', e.target.value)} /></Field>
              <Field label="In stock"><div style={{ paddingTop: 7 }}><label className="chk"><input type="checkbox" checked={!!(p.in_stock as number | boolean)} onChange={(e) => set('in_stock', e.target.checked)} /><span>Available</span></label></div></Field>
            </div>
            <Field label="Description"><Ta rows={7} value={(p.description as string) ?? ''} onChange={(e) => set('description', e.target.value)} /></Field>
          </div>
        </Card>
        <div className="grid" style={{ gap: 16 }}>
          <Card>
            <CardHead title="Publishing" />
            <div className="card-b">
              <Field label="Status"><Sel value={(p.status as string) ?? 'published'} onChange={(e) => set('status', e.target.value)} options={[['published', 'Published'], ['draft', 'Draft']]} /></Field>
              <Field label="Category"><Sel value={String((p.category_id as number) ?? '')} onChange={(e) => set('category_id', +e.target.value || null)}><option value="">— none —</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</Sel></Field>
              <Field label="Tags" hint="Comma separated"><In value={((p.tags as unknown as string[]) ?? []).join(', ')} onChange={(e) => set('tags', e.target.value.split(',').map((x) => x.trim()).filter(Boolean))} /></Field>
            </div>
          </Card>
          <Card>
            <CardHead title={`Images (${images.length})`} />
            <div className="card-b">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                {images.map((u, i) => (
                  <div key={i} style={{ position: 'relative' }}>
                    <img src={u} alt="" style={{ width: 68, height: 68, objectFit: 'contain', border: '1px solid var(--border)', borderRadius: 6 }} />
                    <button onClick={() => set('images', images.filter((_, j) => j !== i))} style={{ position: 'absolute', top: -6, right: -6, background: '#fff', border: '1px solid var(--border)', borderRadius: '50%', width: 19, height: 19, cursor: 'pointer' }}><Icon name="x" size={10} /></button>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                <In placeholder="https:// image URL" value={newImg} onChange={(e) => setNewImg(e.target.value)} />
                <Btn kind="ghost" sm icon="plus" disabled={!/^https:\/\//.test(newImg)} onClick={() => { set('images', [...images, newImg]); setNewImg(''); }} />
              </div>
              <label className="btn ghost sm" style={{ cursor: 'pointer' }}>
                <Icon name="upload" size={14} /> Upload
                <input type="file" accept="image/*" hidden onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try { const r = await upload('/api/vendor/media', f); set('images', [...images, r.url]); toast('Uploaded'); } catch (err) { toast(err instanceof Error ? err.message : 'Upload failed', true); }
                  e.target.value = '';
                }} />
              </label>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

function Orders() {
  const list = useList('/api/vendor/orders', { sort: 'created_at' });
  const [open, setOpen] = useState<Record<string, never> | null>(null);
  return (
    <>
      <PageHead crumbs={['Vendor portal']} title="Orders" />
      <div className="alertbox info">You see your own lines and the delivery address — the platform handles payment and delivery coordination.</div>
      <DataTable list={list} onRow={(r) => setOpen(r as never)} columns={[
        { key: 'code', label: 'Order', sort: 'id', render: (r) => <b>{(r as never as { code: string }).code}</b> },
        { key: 'name', label: 'Customer', render: (r) => { const o = r as never as { name: string; city: string }; return <div>{o.name}<div className="small muted">{o.city ?? ''}</div></div>; } },
        { key: 'total', label: 'Your items', align: 'right', render: (r) => <span className="mono">{fmt((r as never as { total: number }).total)}</span> },
        { key: 'earns', label: 'You earn', align: 'right', render: (r) => <span className="mono" style={{ fontWeight: 700, color: 'var(--green)' }}>{fmt((r as never as { earns: number }).earns)}</span> },
        { key: 'status', label: 'Status', render: (r) => <Badge v={(r as never as { status: string }).status} /> },
        { key: 'created_at', label: 'Placed', sort: 'created_at', width: 150, render: (r) => <span className="small muted">{when((r as never as { created_at: string }).created_at)}</span> },
      ]} />
      {open ? (
        <Modal title={`Order ${open.code}`} onClose={() => setOpen(null)}>
          <KV items={[['Customer', open.name as never], ['Phone', open.phone as never], ['Address', `${open.address ?? ''}, ${open.city ?? ''}`], ['Status', <Badge key="s" v={open.status as never} />]]} />
          <table className="tbl" style={{ marginTop: 12 }}>
            <thead><tr><th>Item</th><th style={{ textAlign: 'right' }}>Qty</th><th style={{ textAlign: 'right' }}>Price</th></tr></thead>
            <tbody>
              {((open.items as unknown as { name: string; qty: number; price: number; options: Record<string, string> | null }[]) ?? []).map((i, x) => (
                <tr key={x}>
                  <td>{i.name}{i.options ? <div className="small muted">{Object.entries(i.options).map(([k, v]) => `${k}: ${v}`).join(', ')}</div> : null}</td>
                  <td style={{ textAlign: 'right' }}>{i.qty}</td>
                  <td style={{ textAlign: 'right' }} className="mono">{fmt(i.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Modal>
      ) : null}
    </>
  );
}

function Payouts() {
  const toast = useToast();
  const { s, reload } = useSummary();
  const list = useList('/api/vendor/withdrawals', { sort: 'created_at' });
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  if (!s) return <Spinner />;
  return (
    <>
      <PageHead crumbs={['Vendor portal']} title="Payouts" />
      <div className="grid" style={{ gridTemplateColumns: 'minmax(320px, 400px) 1fr', alignItems: 'start' }}>
        <Card>
          <CardHead title="Request a payout" sub={`Available: ${fmt(s.balance.available)}`} />
          <div className="card-b">
            {!s.store.payout_method ? <div className="alertbox warn"><Icon name="alert" size={15} /><span>Add your payout details under <Link to="/vendor/store">Store profile</Link> first.</span></div> : null}
            <Field label={`Amount (min ${fmt(s.minWithdrawal)})`}><In type="number" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
            <Btn icon="wallet" disabled={busy || !amount || !s.store.payout_method} onClick={async () => {
              setBusy(true);
              try { await post('/api/vendor/withdrawals', { amount: +amount }); toast('Payout requested'); setAmount(''); list.reload(); reload(); } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); } finally { setBusy(false); }
            }}>Request</Btn>
            <div className="hint" style={{ marginTop: 8 }}>Paid to <b>{(s.store.payout_method as never) ?? '—'}</b>: {(s.store.payout_details as never) ?? ''}</div>
          </div>
        </Card>
        <DataTable list={list} columns={[
          { key: 'id', label: 'ID', sort: 'id', width: 70 },
          { key: 'amount', label: 'Amount', sort: 'amount', align: 'right', render: (r) => <span className="mono" style={{ fontWeight: 700 }}>{fmt((r as never as { amount: number }).amount)}</span> },
          { key: 'status', label: 'Status', render: (r) => <Badge v={(r as never as { status: string }).status} /> },
          { key: 'note', label: 'Note', render: (r) => <span className="small muted">{(r as never as { note: string }).note ?? ''}</span> },
          { key: 'created_at', label: 'Requested', sort: 'created_at', width: 150, render: (r) => <span className="small muted">{when((r as never as { created_at: string }).created_at)}</span> },
        ]} />
      </div>
    </>
  );
}

function StoreProfile() {
  const toast = useToast();
  const { s, reload } = useSummary();
  const [v, setV] = useState<Record<string, string> | null>(null);
  const { me } = useAuth();
  useEffect(() => { if (s) setV({ name: s.store.name ?? '', phone: s.store.phone ?? '', address: s.store.address ?? '', city: s.store.city ?? '', description: s.store.description ?? '', sells: s.store.sells ?? '', payout_method: s.store.payout_method ?? '', payout_details: s.store.payout_details ?? '', logo: s.store.logo ?? '', cover: s.store.cover ?? '' }); }, [s]);
  if (!v || !s) return <Spinner />;
  const rejected = s.store.status === 'rejected';
  const pending = s.store.status === 'pending';
  return (
    <>
      <PageHead crumbs={['Vendor portal']} title="Store profile">
        <Btn icon="check" onClick={async () => {
          try {
            if (rejected) await post('/api/vendor-reapply', v);
            else await put('/api/vendor/store', v);
            toast(rejected ? 'Re-application sent' : 'Profile saved');
            reload();
          } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); }
        }}>{rejected ? 'Save & re-apply' : 'Save'}</Btn>
      </PageHead>
      {rejected ? <div className="alertbox err"><Icon name="alert" size={16} /><span><b>Application rejected:</b> {(s.store.review_note as never) ?? ''} — fix the details below and re-apply.</span></div> : null}
      {pending ? <div className="alertbox warn"><Icon name="clock" size={16} /><span>Your application is being reviewed — you'll be able to publish once approved.</span></div> : null}
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', alignItems: 'start' }}>
        <Card>
          <CardHead title="Public store" />
          <div className="card-b">
            <Field label="Store name"><In value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
            <div className="row2">
              <Field label="Phone"><In value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} /></Field>
              <Field label="City"><In value={v.city} onChange={(e) => setV({ ...v, city: e.target.value })} /></Field>
            </div>
            <Field label="Address"><In value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} /></Field>
            <Field label="What you sell"><In value={v.sells} onChange={(e) => setV({ ...v, sells: e.target.value })} /></Field>
            <Field label="Description"><Ta rows={4} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
          </div>
        </Card>
        <Card>
          <CardHead title="Payout details" sub="Where your earnings go" />
          <div className="card-b">
            <Field label="Method"><Sel value={v.payout_method} onChange={(e) => setV({ ...v, payout_method: e.target.value })}><option value="">— choose —</option>{['EcoCash', 'Bank transfer', 'InnBucks', 'Cash'].map((m) => <option key={m} value={m}>{m}</option>)}</Sel></Field>
            <Field label="Account / wallet details"><Ta rows={3} value={v.payout_details} onChange={(e) => setV({ ...v, payout_details: e.target.value })} placeholder="Account number, branch, or wallet number" /></Field>
            <Field label="Logo URL" hint="https:// link"><In value={v.logo} onChange={(e) => setV({ ...v, logo: e.target.value })} /></Field>
            <Field label="Cover image URL"><In value={v.cover} onChange={(e) => setV({ ...v, cover: e.target.value })} /></Field>
          </div>
        </Card>
      </div>
    </>
  );
}

export default function VendorPortal({ path }: { path: string }) {
  const { me } = useAuth();
  const status = me.user?.storeStatus;
  const productMatch = path.match(/^\/vendor\/products\/(new|\d+)$/);
  return (
    <>
      {status === 'suspended' ? <div className="alertbox err"><Icon name="ban" size={16} /><span>This store is suspended. Contact the marketplace team.</span></div> : null}
      {path === '/vendor' || path === '/vendor/' ? <Dashboard />
        : path === '/vendor/products' ? <Products />
        : productMatch ? <ProductEdit id={productMatch[1] === 'new' ? null : +productMatch[1]} />
        : path === '/vendor/orders' ? <Orders />
        : path === '/vendor/payouts' ? <Payouts />
        : path === '/vendor/store' ? <StoreProfile />
        : <Dashboard />}
    </>
  );
}
