import React from 'react';
import { Link } from '../app';
import { DataTable, PageHead, useList } from '../ui';

export default function Activity() {
  const list = useList('/api/admin/activity', { sort: 'created_at', per: 30 });
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, 'Platform']} title="Activity logs" />
      <DataTable list={list} searchPlaceholder="Search user or action…" columns={[
        { key: 'id', label: 'ID', sort: 'id', width: 70 },
        { key: 'user_name', label: 'Who', sort: 'user_name', render: (r) => <b>{(r as never as { user_name: string }).user_name ?? 'System'}</b> },
        { key: 'action', label: 'Action', render: (r) => <span style={{ fontWeight: 500 }}>{(r as never as { action: string }).action}</span> },
        { key: 'subject', label: 'Subject', render: (r) => <span className="small muted" style={{ display: 'block', maxWidth: 420, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{(r as never as { subject: string }).subject ?? ''}</span> },
        { key: 'ip', label: 'IP', render: (r) => <span className="mono small muted">{(r as never as { ip: string }).ip ?? ''}</span> },
        { key: 'created_at', label: 'When', sort: 'created_at', width: 155, render: (r) => <span className="small muted">{new Date(((r as never as { created_at: string }).created_at + 'Z').replace(' ', 'T')).toLocaleString()}</span> },
      ]} />
    </>
  );
}
