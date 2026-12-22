import React from 'react';
import { post } from '../api';
import { Link } from '../app';
import { DataTable, PageHead, useList } from '../ui';

export default function Newsletters() {
  const list = useList('/api/admin/records/newsletter', { sort: 'created_at', per: 30 });
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, 'Content']} title="Newsletter subscribers" />
      <DataTable list={list} searchPlaceholder="Search emails…"
        bulk={[{ label: 'Delete', confirm: 'Remove the selected subscribers?', action: async (ids) => { await post('/api/admin/records/newsletter/bulk/delete', { ids }); } }]}
        columns={[
          { key: 'title', label: 'Email', sort: 'title', render: (r) => <b>{r.title as string}</b> },
          { key: 'name', label: 'Name', render: (r) => <span className="small">{(r as never as { name: string }).name ?? '—'}</span> },
          { key: 'created_at', label: 'Subscribed', sort: 'created_at', width: 150, render: (r) => <span className="small muted">{new Date(((r as never as { created_at: string }).created_at + 'Z').replace(' ', 'T')).toLocaleString()}</span> },
        ]} />
    </>
  );
}
