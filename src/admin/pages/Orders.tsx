import React, { useEffect, useState } from 'react';
import { post } from '../api';
import { Link, useRouter } from '../app';
import { Badge, Btn, DataTable, PageHead, Sel, useList } from '../ui';

const fmt = (n: number) => `$${Number(n).toFixed(2)}`;

export function OrdersTable({ incomplete = false }: { incomplete?: boolean }) {
  const { go } = useRouter();
  const [status, setStatus] = useState('');
  const [pay, setPay] = useState('');
  const list = useList(`/api/admin/orders${incomplete ? '?incomplete=1' : ''}`, { sort: 'created_at' });
  useEffect(() => { list.patch({ status, payment_status: pay }); }, [status, pay]);
  return (
    <DataTable
      list={list}
      onRow={(r) => go(`/admin/ecommerce/orders/${r.id}`)}
      searchPlaceholder="Search code, name, email, phone…"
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
      bulk={[
        { label: 'Delete', confirm: 'Permanently delete the selected orders?', action: async (ids) => { await post('/api/admin/orders/bulk/delete', { ids }); } },
      ]}
      columns={[
        { key: 'code', label: 'Order', sort: 'id', render: (r) => <b>{(r as never as { code: string }).code}</b> },
        { key: 'name', label: 'Customer', sort: 'name', render: (r) => { const o = r as never as { name: string; email: string; phone: string }; return <div><div style={{ fontWeight: 600 }}>{o.name || '—'}</div><div className="small muted">{o.email || o.phone || ''}</div></div>; } },
        { key: 'items', label: 'Items', align: 'right', render: (r) => (r as never as { items: number }).items },
        { key: 'total', label: 'Total', sort: 'total', align: 'right', render: (r) => <span className="mono">{fmt((r as never as { total: number }).total)}</span> },
        ...(incomplete ? [] : [
          { key: 'payment_status', label: 'Payment', sort: 'payment_status' as never, render: (r: unknown) => <Badge v={(r as never as { payment_status: string }).payment_status} /> },
          { key: 'status', label: 'Status', sort: 'status' as never, render: (r: unknown) => <Badge v={(r as never as { status: string }).status} /> },
          { key: 'payment_method', label: 'Method', render: (r: unknown) => <span className="small">{(r as never as { payment_method: string }).payment_method ?? '—'}</span> },
        ]),
        { key: 'created_at', label: 'Placed', sort: 'created_at', width: 155, render: (r) => <span className="small muted">{new Date(((r as never as { created_at: string }).created_at + 'Z').replace(' ', 'T')).toLocaleString()}</span> },
      ]}
    />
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
