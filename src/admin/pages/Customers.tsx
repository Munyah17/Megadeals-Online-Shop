import React, { useState } from 'react';
import { post, put } from '../api';
import { Link } from '../app';
import { Badge, Btn, DataTable, Field, In, Modal, PageHead, useList, useToast } from '../ui';

const fmt = (n: number) => `$${Number(n).toFixed(2)}`;

export default function Customers() {
  const toast = useToast();
  const list = useList('/api/admin/customers', { sort: 'created_at' });
  const [edit, setEdit] = useState<Record<string, never> | null | false>(false);
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, 'Ecommerce']} title="Customers">
        <Btn icon="plus" onClick={() => setEdit(null)}>Add customer</Btn>
      </PageHead>
      <DataTable
        list={list}
        onRow={(r) => setEdit(r as never)}
        searchPlaceholder="Search name, email, phone…"
        bulk={[{ label: 'Delete', confirm: 'Delete the selected customers? Their orders are kept.', action: async (ids) => { await post('/api/admin/customers/bulk/delete', { ids }); } }]}
        columns={[
          { key: 'name', label: 'Name', sort: 'name', render: (r) => { const c = r as never as { name: string; email: string; phone: string }; return <div><div style={{ fontWeight: 600 }}>{c.name}</div><div className="small muted">{c.email ?? c.phone ?? ''}</div></div>; } },
          { key: 'city', label: 'City', render: (r) => <span className="small">{(r as never as { city: string }).city ?? '—'}</span> },
          { key: 'orders', label: 'Orders', sort: 'orders', align: 'right', render: (r) => (r as never as { orders: number }).orders },
          { key: 'spent', label: 'Total spent', sort: 'spent', align: 'right', render: (r) => <span className="mono">{fmt((r as never as { spent: number }).spent)}</span> },
          { key: 'status', label: 'Status', render: (r) => <Badge v={(r as never as { status: string }).status === 'blocked' ? 'blocked' : 'active'} text={(r as never as { status: string }).status} /> },
          { key: 'created_at', label: 'Since', sort: 'created_at', width: 105, render: (r) => <span className="small muted">{new Date(((r as never as { created_at: string }).created_at + 'Z').replace(' ', 'T')).toLocaleDateString()}</span> },
        ]}
      />
      {edit !== false ? <CustomerModal row={edit as never} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); list.reload(); }} /> : null}
    </>
  );
}

function CustomerModal({ row, onClose, onSaved }: { row: Record<string, never> | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [v, setV] = useState({ name: row?.name ?? '', email: row?.email ?? '', phone: row?.phone ?? '', address: row?.address ?? '', city: row?.city ?? '', status: row?.status ?? 'active' });
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={row ? `Edit: ${row.name}` : 'Add customer'} onClose={onClose} footer={<>
      <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
      <Btn disabled={busy || !v.name.trim()} onClick={async () => {
        setBusy(true);
        try {
          if (row) await put(`/api/admin/customers/${row.id}`, v); else await post('/api/admin/customers', v);
          toast('Saved'); onSaved();
        } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); } finally { setBusy(false); }
      }}>Save</Btn>
    </>}>
      <Field label="Name"><In value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
      <div className="row2">
        <Field label="Email"><In type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} /></Field>
        <Field label="Phone"><In value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} /></Field>
      </div>
      <div className="row2">
        <Field label="Address"><In value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} /></Field>
        <Field label="City"><In value={v.city} onChange={(e) => setV({ ...v, city: e.target.value })} /></Field>
      </div>
      <Field label="Status">
        <div className="row2"><label className="chk"><input type="radio" name="cst" checked={v.status === 'active'} onChange={() => setV({ ...v, status: 'active' })} /><span>Active</span></label>
        <label className="chk"><input type="radio" name="cst" checked={v.status === 'blocked'} onChange={() => setV({ ...v, status: 'blocked' })} /><span>Blocked</span></label></div>
      </Field>
    </Modal>
  );
}
