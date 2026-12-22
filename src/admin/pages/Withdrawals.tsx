import React, { useState } from 'react';
import { put } from '../api';
import { Link } from '../app';
import { DataTable, PageHead, Sel, useList, useToast } from '../ui';

const fmt = (n: number) => `$${Number(n).toFixed(2)}`;

export default function Withdrawals() {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const list = useList(`/api/admin/withdrawals${status ? `?status=${status}` : ''}`, { sort: 'created_at' }, [status]);
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, 'Marketplace']} title="Payouts" />
      <DataTable list={list} filters={(
        <Sel style={{ width: 140 }} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {['pending', 'approved', 'paid', 'rejected'].map((s) => <option key={s} value={s}>{s}</option>)}
        </Sel>
      )} columns={[
        { key: 'id', label: 'ID', sort: 'id', width: 70 },
        { key: 'store', label: 'Store', sort: 'store', render: (r) => <b>{(r as never as { store: string }).store}</b> },
        { key: 'amount', label: 'Amount', sort: 'amount', align: 'right', render: (r) => <span className="mono" style={{ fontWeight: 700 }}>{fmt((r as never as { amount: number }).amount)}</span> },
        { key: 'method', label: 'Method', render: (r) => { const w = r as never as { method: string; details: string }; return <div className="small">{w.method}<div className="muted">{w.details}</div></div>; } },
        {
          key: 'status', label: 'Status', sort: 'status', render: (r) => {
            const w = r as never as { id: number; status: string };
            const terminal = ['paid', 'rejected'].includes(w.status);
            return terminal ? <span className={`badge b-${w.status === 'paid' ? 'green' : 'red'}`}>{w.status}</span> : (
              <Sel style={{ width: 125, padding: '4px 24px 4px 8px', fontSize: 12 }} value={w.status} onChange={async (e) => {
                try { await put(`/api/admin/withdrawals/${w.id}`, { status: e.target.value }); toast('Updated'); list.reload(); } catch (err) { toast(err instanceof Error ? err.message : 'Failed', true); }
              }}>
                {['pending', 'approved', 'paid', 'rejected'].map((s) => <option key={s} value={s}>{s}</option>)}
              </Sel>
            );
          },
        },
        { key: 'created_at', label: 'Requested', sort: 'created_at', width: 150, render: (r) => <span className="small muted">{new Date(((r as never as { created_at: string }).created_at + 'Z').replace(' ', 'T')).toLocaleString()}</span> },
      ]} />
    </>
  );
}
