import React, { useEffect, useState } from 'react';
import { api, post } from '../api';
import { Link, useRouter } from '../app';
import { Badge, Btn, DataTable, Field, In, Modal, PageHead, Sel, Ta, useDebounced, useList, useToast } from '../ui';

const fmt = (n: number) => `$${Number(n).toFixed(2)}`;

type OrderRow = {
  id: number; code: string; name: string; email: string | null; phone: string | null;
  total: number; tax: number; items: number; payment_method: string | null;
  payment_status: string; status: string; created_at: string;
};

function downloadCsv(rows: OrderRow[]) {
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['ID', 'Order', 'Name', 'Email', 'Phone', 'Amount', 'Tax amount', 'Payment method', 'Payment status', 'Status', 'Placed'];
  const lines = rows.map((o) => [o.id, o.code, o.name, o.email, o.phone, o.total.toFixed(2), (o.tax ?? 0).toFixed(2), o.payment_method, o.payment_status, o.status, o.created_at].map(esc).join(','));
  const blob = new Blob([[head.map(esc).join(','), ...lines].join('\r\n')], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

type PickedItem = { id: number; variantId?: number; name: string; price: number; qty: number; variants: { id: number; name: string }[] };
type ProductHit = { id: number; name: string; price: number; sale_price: number | null; variants: number };

function CreateOrder({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { go } = useRouter();
  const toast = useToast();
  const [f, setF] = useState({ name: '', email: '', phone: '', address: '', city: '', note: '' });
  const [deliveryMethod, setDeliveryMethod] = useState<'delivery' | 'pickup'>('delivery');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [methods, setMethods] = useState<{ id: string; name: string }[]>([]);
  const [items, setItems] = useState<PickedItem[]>([]);
  const [prodQ, setProdQ] = useState('');
  const dq = useDebounced(prodQ);
  const [hits, setHits] = useState<ProductHit[]>([]);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  useEffect(() => {
    api<{ default: string; methods: { id: string; name: string; enabled?: boolean; offline?: boolean }[] }>('/api/admin/payment-methods')
      .then((d) => { const m = d.methods.filter((x) => x.enabled && x.offline); setMethods(m); setPaymentMethod(d.default); })
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!dq.trim()) { setHits([]); return; }
    api<{ rows: ProductHit[] }>(`/api/admin/products?q=${encodeURIComponent(dq)}&per=8`).then((d) => setHits(d.rows)).catch(() => setHits([]));
  }, [dq]);

  const addItem = async (p: ProductHit) => {
    setProdQ(''); setHits([]);
    let variants: { id: number; name: string }[] = [];
    if (p.variants) {
      const d = await api<{ variants: { id: number; options: Record<string, string> }[] }>(`/api/admin/products/${p.id}`).catch(() => null);
      variants = (d?.variants ?? []).map((v) => ({ id: v.id, name: Object.values(v.options ?? {}).join(' / ') || `#${v.id}` }));
    }
    setItems((l) => [...l, { id: p.id, variantId: variants[0]?.id, name: p.name, price: p.sale_price ?? p.price, qty: 1, variants }]);
  };

  const submit = async () => {
    setBusy(true);
    try {
      const o = await post<{ id: number; code: string }>('/api/admin/orders', { ...f, deliveryMethod, paymentMethod, items: items.map((i) => ({ id: i.id, variantId: i.variantId, qty: i.qty })) });
      toast(`Order ${o.code} created`); onCreated(); go(`/admin/ecommerce/orders/${o.id}`);
    } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); }
    finally { setBusy(false); }
  };

  return (
    <Modal title="Create order" onClose={onClose} wide footer={
      <>
        <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
        <div className="spacer" />
        <Btn icon="plus" disabled={busy || !items.length} onClick={submit}>{busy ? 'Creating…' : 'Create order'}</Btn>
      </>
    }>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Field label="Customer name"><In value={f.name} onChange={set('name')} /></Field>
        <Field label="Phone"><In value={f.phone} onChange={set('phone')} /></Field>
        <Field label="Email"><In value={f.email} onChange={set('email')} type="email" /></Field>
        <Field label="Payment method">
          <Sel value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
            {methods.length ? methods.map((m) => <option key={m.id} value={m.id}>{m.name}</option>) : <option value={paymentMethod}>{paymentMethod}</option>}
          </Sel>
        </Field>
        <Field label="Delivery method">
          <Sel value={deliveryMethod} onChange={(e) => setDeliveryMethod(e.target.value as 'delivery' | 'pickup')} options={[['delivery', 'Delivery'], ['pickup', 'Pickup']]} />
        </Field>
        <Field label="City">{deliveryMethod === 'delivery' ? <In value={f.city} onChange={set('city')} /> : <In disabled value="—" />}</Field>
        {deliveryMethod === 'delivery' ? <Field label="Address"><In value={f.address} onChange={set('address')} /></Field> : null}
        <Field label="Note"><Ta value={f.note} onChange={set('note')} rows={2} /></Field>
      </div>

      <Field label="Add products">
        <div style={{ position: 'relative' }}>
          <In placeholder="Search products by name or SKU…" value={prodQ} onChange={(e) => setProdQ(e.target.value)} />
          {hits.length ? (
            <div className="card" style={{ position: 'absolute', zIndex: 5, top: '100%', left: 0, right: 0, maxHeight: 220, overflowY: 'auto', marginTop: 4 }}>
              {hits.map((p) => (
                <div key={p.id} style={{ padding: '8px 12px', cursor: 'pointer', display: 'flex', gap: 8, alignItems: 'center' }} onClick={() => addItem(p)}>
                  <span style={{ flex: 1 }}>{p.name}</span>
                  <span className="mono small muted">{fmt(p.sale_price ?? p.price)}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </Field>
      {items.length ? (
        <table className="tbl" style={{ marginTop: 8 }}>
          <thead><tr><th>Product</th><th style={{ width: 110 }}>Option</th><th style={{ width: 70 }}>Qty</th><th style={{ width: 40 }} /></tr></thead>
          <tbody>
            {items.map((it, i) => (
              <tr key={i}>
                <td>{it.name} <span className="muted small mono">{fmt(it.price)}</span></td>
                <td>{it.variants.length ? (
                  <Sel value={it.variantId} onChange={(e) => setItems((l) => l.map((x, j) => j === i ? { ...x, variantId: Number(e.target.value) } : x))}>
                    {it.variants.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                  </Sel>
                ) : '—'}</td>
                <td><In type="number" min={1} max={99} value={it.qty} onChange={(e) => setItems((l) => l.map((x, j) => j === i ? { ...x, qty: Math.max(1, Number(e.target.value) || 1) } : x))} style={{ width: 60 }} /></td>
                <td><Btn kind="danger-ghost" sm icon="trash" onClick={() => setItems((l) => l.filter((_, j) => j !== i))} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </Modal>
  );
}

export function OrdersTable({ incomplete = false }: { incomplete?: boolean }) {
  const { go } = useRouter();
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [pay, setPay] = useState('');
  const [creating, setCreating] = useState(false);
  const list = useList<OrderRow>(`/api/admin/orders${incomplete ? '?incomplete=1' : ''}`, { sort: 'created_at' });
  useEffect(() => { list.patch({ status, payment_status: pay }); }, [status, pay]);

  const exportCsv = async () => {
    const qs = new URLSearchParams();
    if (status) qs.set('status', status);
    if (pay) qs.set('payment_status', pay);
    if (list.query.q) qs.set('q', String(list.query.q));
    if (incomplete) qs.set('incomplete', '1');
    const all: OrderRow[] = [];
    for (let page = 1; page <= 20; page++) {
      const d = await api<{ rows: OrderRow[]; total: number }>(`/api/admin/orders?per=200&page=${page}&${qs}`).catch((e) => { toast(e.message, true); return null; });
      if (!d) return;
      all.push(...d.rows);
      if (all.length >= d.total) break;
    }
    downloadCsv(all);
    toast(`Exported ${all.length} orders`);
  };

  const del = async (o: OrderRow) => {
    if (!window.confirm(`Permanently delete order ${o.code}?`)) return;
    try { await post('/api/admin/orders/bulk/delete', { ids: [o.id] }); toast(`Deleted ${o.code}`); list.reload(); }
    catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); }
  };

  return (
    <>
      <DataTable
        list={list}
        onRow={(r) => go(`/admin/ecommerce/orders/${r.id}`)}
        searchPlaceholder="Search…"
        filters={!incomplete ? (
          <>
            <Sel style={{ width: 140 }} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {['pending', 'processing', 'completed', 'canceled'].map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
            </Sel>
            <Sel style={{ width: 150 }} value={pay} onChange={(e) => setPay(e.target.value)}>
              <option value="">All payments</option>
              {['pending', 'completed', 'failed', 'refunded', 'canceled'].map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
            </Sel>
          </>
        ) : undefined}
        actions={<>
          {!incomplete ? <Btn icon="plus" sm onClick={() => setCreating(true)}>Create</Btn> : null}
          <Btn kind="ghost" sm icon="download" onClick={exportCsv}>Export</Btn>
        </>}
        bulk={[
          { label: 'Delete', confirm: 'Permanently delete the selected orders?', action: async (ids) => { await post('/api/admin/orders/bulk/delete', { ids }); } },
        ]}
        columns={[
          { key: 'id', label: 'ID', sort: 'id', width: 60, render: (r) => <span className="mono">{r.id}</span> },
          { key: 'email', label: 'Email', sort: 'name', render: (r) => (
            <div>
              <div style={{ fontWeight: 600 }}>{r.name || '—'}</div>
              {r.email ? <div className="small" style={{ color: '#2563eb' }}>{r.email}</div> : null}
              {r.phone ? <div className="small muted">{r.phone}</div> : null}
            </div>
          ) },
          { key: 'total', label: 'Amount', sort: 'total', align: 'right', render: (r) => <span className="mono">{fmt(r.total)}</span> },
          { key: 'payment_method', label: 'Payment method', sort: 'payment_method', render: (r) => <span className="small">{r.payment_method ?? '—'}</span> },
          { key: 'payment_status', label: 'Payment status', sort: 'payment_status', render: (r) => <Badge v={r.payment_status} /> },
          { key: 'status', label: 'Status', sort: 'status', render: (r) => <Badge v={r.status} /> },
          { key: 'tax', label: 'Tax amount', sort: 'tax', align: 'right', render: (r) => <span className="mono">{fmt(r.tax ?? 0)}</span> },
          { key: 'ops', label: 'Operations', width: 90, render: (r) => (
            <div style={{ display: 'flex', gap: 4 }} onClick={(e) => e.stopPropagation()}>
              <Btn sm icon="edit" title="Edit" onClick={() => go(`/admin/ecommerce/orders/${r.id}`)} />
              <Btn kind="danger" sm icon="trash" title="Delete" onClick={() => del(r)} />
            </div>
          ) },
        ]}
      />
      {creating ? <CreateOrder onClose={() => setCreating(false)} onCreated={() => list.reload()} /> : null}
    </>
  );
}

export default function Orders() {
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, 'Ecommerce']} title="Orders" />
      <OrdersTable />
    </>
  );
}
