import React, { useEffect, useState } from 'react';
import { api, post, put } from '../api';
import { Link, useRouter } from '../app';
import { Badge, Btn, Card, CardHead, Confirm, DataTable, Field, In, KV, Modal, PageHead, Sel, Spinner, Ta, useList, useToast } from '../ui';
import Icon from '../icons';

const fmt = (n: number | null) => (n == null ? '—' : `$${Number(n).toFixed(2)}`);

export function StoreForm({ row, onClose, onSaved }: { row: Record<string, never> | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [v, setV] = useState({
    store: row?.name ?? '', owner: row?.owner_name ?? '', email: row?.email ?? '', phone: row?.phone ?? '',
    city: row?.city ?? '', address: row?.address ?? '', sells: row?.sells ?? '', description: row?.description ?? '',
    password: '', commission_percent: row?.commission_percent ?? '', business_reg: row?.business_reg ?? '',
    payout_method: row?.payout_method ?? '', payout_details: row?.payout_details ?? '', color: row?.color ?? '#206bc4',
  });
  const [busy, setBusy] = useState(false);
  const set = (k: string, val: string) => setV((x) => ({ ...x, [k]: val }));
  return (
    <Modal title={row ? `Edit store: ${row.name}` : 'Add a vendor manually'} onClose={onClose} wide footer={<>
      <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
      <Btn disabled={busy} onClick={async () => {
        setBusy(true);
        try {
          if (row) {
            await put(`/api/admin/stores/${row.id}`, { name: v.store, owner_name: v.owner, phone: v.phone, city: v.city, address: v.address, sells: v.sells, description: v.description, commission_percent: v.commission_percent === '' ? null : +v.commission_percent, business_reg: v.business_reg, payout_method: v.payout_method, payout_details: v.payout_details, color: v.color });
          } else {
            await post('/api/admin/stores', { store: v.store, owner: v.owner, email: v.email, phone: v.phone, city: v.city, address: v.address, sells: v.sells, description: v.description, password: v.password });
          }
          toast('Store saved'); onSaved();
        } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); } finally { setBusy(false); }
      }}>Save</Btn>
    </>}>
      <div className="row2">
        <Field label="Store name"><In value={v.store} onChange={(e) => set('store', e.target.value)} /></Field>
        <Field label="Owner name"><In value={v.owner} onChange={(e) => set('owner', e.target.value)} /></Field>
      </div>
      {!row ? (
        <>
          <div className="row2">
            <Field label="Email" hint="Their sign-in for the vendor portal."><In type="email" value={v.email} onChange={(e) => set('email', e.target.value)} /></Field>
            <Field label="Password" hint="At least 8 characters — share it with them."><In type="password" value={v.password} onChange={(e) => set('password', e.target.value)} /></Field>
          </div>
        </>
      ) : null}
      <div className="row2">
        <Field label="Phone"><In value={v.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
        <Field label="City"><In value={v.city} onChange={(e) => set('city', e.target.value)} /></Field>
      </div>
      <Field label="Address"><In value={v.address} onChange={(e) => set('address', e.target.value)} /></Field>
      <div className="row2">
        <Field label="What do they sell?"><In value={v.sells} onChange={(e) => set('sells', e.target.value)} /></Field>
        <Field label="Business registration"><In value={v.business_reg} onChange={(e) => set('business_reg', e.target.value)} /></Field>
      </div>
      <Field label="Description"><Ta rows={3} value={v.description} onChange={(e) => set('description', e.target.value)} /></Field>
      {row ? (
        <>
          <div className="row3">
            <Field label="Commission %" hint="Empty = marketplace default."><In type="number" step="any" value={String(v.commission_percent)} onChange={(e) => set('commission_percent', e.target.value)} /></Field>
            <Field label="Payout method"><In value={v.payout_method} onChange={(e) => set('payout_method', e.target.value)} placeholder="EcoCash, bank…" /></Field>
            <Field label="Brand colour"><input type="color" value={v.color} onChange={(e) => set('color', e.target.value)} style={{ width: 60, height: 34, border: '1px solid var(--border)', borderRadius: 6 }} /></Field>
          </div>
          <Field label="Payout details"><In value={v.payout_details} onChange={(e) => set('payout_details', e.target.value)} placeholder="Account number / wallet" /></Field>
        </>
      ) : null}
    </Modal>
  );
}

export default function Stores({ detailId }: { detailId?: number }) {
  const { go } = useRouter();
  const list = useList('/api/admin/stores', { sort: 'created_at' });
  const [edit, setEdit] = useState<Record<string, never> | null | false>(false);
  const [type, setType] = useState('');
  useEffect(() => { list.patch({ type }); }, [type]);
  if (detailId) return <StoreDetail id={detailId} />;
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, 'Marketplace']} title="Stores">
        <Btn icon="plus" onClick={() => setEdit(null)}>Add vendor</Btn>
      </PageHead>
      <DataTable
        list={list}
        onRow={(r) => go(`/admin/marketplace/stores/${r.id}`)}
        searchPlaceholder="Search store, owner, email…"
        filters={(
          <Sel style={{ width: 140 }} value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>
            <option value="platform">House store</option>
            <option value="vendor">Independent</option>
          </Sel>
        )}
        columns={[
          { key: 'name', label: 'Store', sort: 'name', render: (r) => { const s = r as never as { name: string; type: string; color: string; city: string }; return <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span className="vendor-color" style={{ background: s.color || '#206bc4' }} /><div><div style={{ fontWeight: 600 }}>{s.name}{s.type === 'platform' ? ' ★' : ''}</div><div className="small muted">{s.city ?? ''}</div></div></div>; } },
          { key: 'owner_name', label: 'Owner', render: (r) => { const s = r as never as { owner_name: string; email: string }; return <div><div>{s.owner_name ?? '—'}</div><div className="small muted">{s.email ?? ''}</div></div>; } },
          { key: 'products', label: 'Products', sort: 'products', align: 'right' },
          { key: 'type', label: 'Type', render: (r) => <Badge v={(r as never as { type: string }).type === 'platform' ? 'linked' : 'review'} text={(r as never as { type: string }).type} /> },
          { key: 'status', label: 'Status', sort: 'status', render: (r) => <Badge v={(r as never as { status: string }).status} /> },
          { key: 'created_at', label: 'Joined', sort: 'created_at', width: 105, render: (r) => <span className="small muted">{new Date(((r as never as { created_at: string }).created_at + 'Z').replace(' ', 'T')).toLocaleDateString()}</span> },
        ]}
      />
      {edit !== false ? <StoreForm row={edit as never} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); list.reload(); }} /> : null}
    </>
  );
}

function StoreDetail({ id }: { id: number }) {
  const toast = useToast();
  const { go } = useRouter();
  const [s, setS] = useState<Record<string, never> | null>(null);
  const [edit, setEdit] = useState(false);
  const [reject, setReject] = useState(false);
  const [note, setNote] = useState('');
  const load = () => api<Record<string, never>>(`/api/admin/stores/${id}`).then(setS).catch((e) => toast(e.message, true));
  useEffect(() => { load(); }, [id]);
  if (!s) return <Spinner />;
  const bal = s.balance as { available: number; pending: number; paid: number } | undefined;
  const isPlatform = s.type === 'platform';
  const act = async (status: string, body: Record<string, unknown> = {}) => {
    try { await post(`/api/admin/stores/${id}/status`, { status, ...body }); toast(`Store ${status}`); load(); } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); }
  };
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, <Link key="s" to="/admin/marketplace/stores">Stores</Link>]} title={s.name as never}>
        {s.status === 'pending' ? <><Btn kind="success" icon="check" onClick={() => act('approved')}>Approve</Btn><Btn kind="danger-ghost" icon="x" onClick={() => setReject(true)}>Reject</Btn></> : null}
        {s.status === 'approved' && !isPlatform ? <Btn kind="danger-ghost" icon="ban" onClick={() => confirm(`Suspend ${s.name}? Their products disappear from the shop.`) && act('suspended')}>Suspend</Btn> : null}
        {s.status === 'suspended' ? <Btn kind="success" icon="check" onClick={() => act('approved')}>Reinstate</Btn> : null}
        {!isPlatform ? <Btn kind="ghost" icon="edit" onClick={() => setEdit(true)}>Edit</Btn> : null}
      </PageHead>
      {s.status === 'rejected' && s.review_note ? <div className="alertbox err"><Icon name="alert" size={16} /><span><b>Rejected:</b> {s.review_note as never}</span></div> : null}
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', alignItems: 'start' }}>
        <Card>
          <CardHead title="Store details"><Badge v={s.status as never} /> <Badge v={s.type as never} /></CardHead>
          <div className="card-b">
            <KV items={[
              ['Owner', s.owner_name as never], ['Email', s.email as never], ['Phone', s.phone as never],
              ['City', s.city as never], ['Address', s.address as never], ['Sells', s.sells as never],
              ['Business reg.', s.business_reg as never], ['Description', s.description as never],
              ['Payout method', s.payout_method as never], ['Payout details', s.payout_details as never],
              ['Commission', s.commission_percent != null ? `${s.commission_percent}%` : 'marketplace default'],
              ['Joined', new Date(((s.created_at as string) + 'Z').replace(' ', 'T')).toLocaleString()],
              ['Portal login', s.login ? `${(s.login as { email: string }).email}${(s.login as { last_login_at: string }).last_login_at ? ` — last in ${new Date(((s.login as { last_login_at: string }).last_login_at + 'Z').replace(' ', 'T')).toLocaleString()}` : ' — never signed in'}` : '—'],
            ]} />
          </div>
        </Card>
        <div className="grid" style={{ gap: 16 }}>
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
            {[['Products', s.products], ['Published', s.published], ['Orders', s.orders]].map(([l, v]) => (
              <div key={l as string} className="stat mini"><div className="n">{v as React.ReactNode}</div><div className="l">{l}</div></div>
            ))}
          </div>
          {bal ? (
            <Card>
              <CardHead title="Balance" sub="What this vendor has earned" />
              <div className="card-b">
                <KV items={[['Available to withdraw', fmt(bal.available)], ['In pending orders', fmt(bal.pending)], ['Paid out', fmt(bal.paid)]]} />
              </div>
            </Card>
          ) : null}
          {isPlatform ? (
            <div className="alertbox info"><Icon name="info" size={16} /><span>This is the house store — <b>Global Space Web</b>. Everything the scraper imports lives here. It can't be suspended or edited like a vendor.</span></div>
          ) : null}
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <Btn kind="ghost" onClick={() => go(`/admin/ecommerce/products?store=${id}`)}>View their products</Btn>
            <Btn kind="ghost" onClick={() => go('/admin/ecommerce/orders')}>View orders</Btn>
          </div>
        </div>
      </div>
      {edit ? <StoreForm row={s} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); load(); }} /> : null}
      {reject ? <Modal title="Reject application" onClose={() => setReject(false)} footer={<>
        <Btn kind="ghost" onClick={() => setReject(false)}>Cancel</Btn>
        <Btn kind="danger" disabled={!note.trim()} onClick={() => { act('rejected', { note }); setReject(false); }}>Reject</Btn>
      </>}>
        <Field label="Tell them why" hint="They see this message and can fix their details and re-apply.">
          <Ta rows={4} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. We need a working phone number and a clearer description of what you sell." />
        </Field>
      </Modal> : null}
    </>
  );
}
