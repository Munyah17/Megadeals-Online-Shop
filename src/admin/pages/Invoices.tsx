import React from 'react';
import { post } from '../api';
import { Link, useRouter } from '../app';
import { Badge, Btn, DataTable, PageHead, useList, useToast } from '../ui';

const fmt = (n: number) => `$${Number(n).toFixed(2)}`;

export default function Invoices() {
  const toast = useToast();
  const { go } = useRouter();
  const list = useList('/api/admin/invoices', { sort: 'created_at' });
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, 'Ecommerce']} title="Invoices">
        <Btn kind="ghost" icon="reload" onClick={async () => { const r = await post<{ created: number }>('/api/admin/invoices/generate'); toast(r.created ? `${r.created} invoices generated` : 'Every order already has an invoice'); list.reload(); }}>Generate missing</Btn>
      </PageHead>
      <DataTable list={list} onRow={(r) => go(`/admin/ecommerce/orders/${(r as never as { order_id: number }).order_id}`)} columns={[
        { key: 'code', label: 'Invoice', sort: 'id', render: (r) => <b>{(r as never as { code: string }).code}</b> },
        { key: 'order_code', label: 'Order', render: (r) => <span>{(r as never as { order_code: string }).order_code}</span> },
        { key: 'name', label: 'Customer', sort: 'name' },
        { key: 'total', label: 'Total', sort: 'total', align: 'right', render: (r) => <span className="mono">{fmt((r as never as { total: number }).total)}</span> },
        { key: 'status', label: 'Payment', sort: 'status', render: (r) => <Badge v={(r as never as { status: string }).status} /> },
        { key: 'created_at', label: 'Issued', sort: 'created_at', width: 150, render: (r) => <span className="small muted">{new Date(((r as never as { created_at: string }).created_at + 'Z').replace(' ', 'T')).toLocaleString()}</span> },
      ]} />
    </>
  );
}
