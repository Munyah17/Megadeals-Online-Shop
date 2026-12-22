import React, { useState } from 'react';
import { put } from '../api';
import { Link, useRouter } from '../app';
import { DataTable, PageHead, Sel, useList, useToast } from '../ui';

export default function Shipments() {
  const toast = useToast();
  const { go } = useRouter();
  const [status, setStatus] = useState('');
  const list = useList(`/api/admin/shipments${status ? `?status=${status}` : ''}`, { sort: 'created_at' }, [status]);
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, 'Ecommerce']} title="Shipments" />
      <DataTable list={list} filters={(
        <Sel style={{ width: 140 }} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {['pending', 'picked', 'delivering', 'delivered', 'canceled'].map((s) => <option key={s} value={s}>{s}</option>)}
        </Sel>
      )} columns={[
        { key: 'id', label: 'ID', sort: 'id', width: 70 },
        { key: 'code', label: 'Order', render: (r) => <a style={{ fontWeight: 700, cursor: 'pointer' }} onClick={() => go(`/admin/ecommerce/orders/${(r as never as { order_id: number }).order_id}`)}>{(r as never as { code: string }).code}</a> },
        { key: 'name', label: 'Customer', sort: 'name', render: (r) => { const x = r as never as { name: string; city: string }; return <div>{x.name}<div className="small muted">{x.city ?? ''}</div></div>; } },
        { key: 'carrier', label: 'Carrier', render: (r) => <span className="small">{(r as never as { carrier: string }).carrier ?? '—'}</span> },
        { key: 'tracking', label: 'Tracking', render: (r) => <span className="mono small">{(r as never as { tracking: string }).tracking ?? '—'}</span> },
        {
          key: 'status', label: 'Status', sort: 'status', render: (r) => {
            const x = r as never as { id: number; status: string };
            return (
              <Sel style={{ width: 125, padding: '4px 24px 4px 8px', fontSize: 12 }} value={x.status} onChange={async (e) => {
                try { await put(`/api/admin/shipments/${x.id}`, { status: e.target.value }); toast('Updated'); list.reload(); } catch (err) { toast(err instanceof Error ? err.message : 'Failed', true); }
              }}>
                {['pending', 'picked', 'delivering', 'delivered', 'canceled'].map((s) => <option key={s} value={s}>{s}</option>)}
              </Sel>
            );
          },
        },
        { key: 'created_at', label: 'Created', sort: 'created_at', width: 150, render: (r) => <span className="small muted">{new Date(((r as never as { created_at: string }).created_at + 'Z').replace(' ', 'T')).toLocaleString()}</span> },
      ]} />
    </>
  );
}
