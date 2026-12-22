import React, { useEffect } from 'react';
import { Link, useRouter } from '../app';
import { Badge, DataTable, PageHead, useList } from '../ui';

export default function Applications() {
  const { go } = useRouter();
  const list = useList('/api/admin/stores?status=pending&type=vendor', { sort: 'created_at', per: 20 });
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, 'Marketplace']} title="Vendor applications" />
      <div className="alertbox info">Independent sellers asking to join. Approve to give them a vendor portal and a public store; reject with a note and they can fix their details and apply again. Manual approval is by design.</div>
      <DataTable list={list} onRow={(r) => go(`/admin/marketplace/stores/${r.id}`)} searchPlaceholder="Search store, owner…" columns={[
        { key: 'name', label: 'Store', sort: 'name', render: (r) => { const s = r as never as { name: string; sells: string }; return <div><div style={{ fontWeight: 600 }}>{s.name}</div><div className="small muted">{s.sells ?? ''}</div></div>; } },
        { key: 'owner_name', label: 'Owner', render: (r) => { const s = r as never as { owner_name: string; email: string; phone: string }; return <div><div>{s.owner_name}</div><div className="small muted">{s.email} · {s.phone}</div></div>; } },
        { key: 'city', label: 'City' },
        { key: 'status', label: 'Status', render: (r) => <Badge v="pending" /> },
        { key: 'created_at', label: 'Applied', sort: 'created_at', width: 150, render: (r) => <span className="small muted">{new Date(((r as never as { created_at: string }).created_at + 'Z').replace(' ', 'T')).toLocaleString()}</span> },
      ]} />
    </>
  );
}
