import React from 'react';
import { put } from '../api';
import { Link, useRouter } from '../app';
import { Badge, DataTable, PageHead, Sel, useList, useToast } from '../ui';

const fmt = (n: number) => `$${Number(n ?? 0).toFixed(2)}`;

export default function OrderReturns() {
  const toast = useToast();
  const { go } = useRouter();
  const list = useList('/api/admin/returns', { sort: 'created_at' });
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, 'Ecommerce']} title="Order returns" />
      <DataTable list={list} columns={[
        { key: 'id', label: 'ID', sort: 'id', width: 70 },
        { key: 'code', label: 'Order', render: (r) => <a style={{ fontWeight: 700, cursor: 'pointer' }} onClick={() => go(`/admin/ecommerce/orders/${(r as never as { order_id: number }).order_id}`)}>{(r as never as { code: string }).code}</a> },
        { key: 'name', label: 'Customer', render: (r) => (r as never as { name: string }).name },
        { key: 'reason', label: 'Reason', render: (r) => <span className="small">{(r as never as { reason: string }).reason}</span> },
        { key: 'amount', label: 'Refund', sort: 'amount', align: 'right', render: (r) => <span className="mono">{fmt((r as never as { amount: number }).amount)}</span> },
        {
          key: 'status', label: 'Status', sort: 'status', render: (r) => {
            const x = r as never as { id: number; status: string };
            return (
              <Sel style={{ width: 120, padding: '4px 24px 4px 8px', fontSize: 12 }} value={x.status} onChange={async (e) => {
                try { await put(`/api/admin/returns/${x.id}`, { status: e.target.value }); toast('Updated'); list.reload(); } catch (err) { toast(err instanceof Error ? err.message : 'Failed', true); }
              }}>
                {['pending', 'approved', 'completed', 'rejected'].map((s) => <option key={s} value={s}>{s}</option>)}
              </Sel>
            );
          },
        },
        { key: 'created_at', label: 'Requested', sort: 'created_at', width: 150, render: (r) => <span className="small muted">{new Date(((r as never as { created_at: string }).created_at + 'Z').replace(' ', 'T')).toLocaleString()}</span> },
      ]} />
    </>
  );
}
