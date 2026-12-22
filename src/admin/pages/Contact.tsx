import React, { useState } from 'react';
import { post, put } from '../api';
import { Link } from '../app';
import { Badge, Btn, DataTable, Field, Modal, PageHead, Ta, useList, useToast } from '../ui';

export default function Contact() {
  const toast = useToast();
  const list = useList('/api/admin/records/contact', { sort: 'created_at', per: 20 });
  const [open, setOpen] = useState<Record<string, never> | null>(null);
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>]} title="Contact messages" />
      <DataTable list={list} onRow={(r) => setOpen(r as never)} searchPlaceholder="Search messages…"
        bulk={[{ label: 'Delete', confirm: 'Delete the selected messages?', action: async (ids) => { await post('/api/admin/records/contact/bulk/delete', { ids }); } }]}
        columns={[
          { key: 'title', label: 'From', sort: 'title', render: (r) => { const c = r as never as { title: string; email: string; phone: string }; return <div><div style={{ fontWeight: 600 }}>{c.title}</div><div className="small muted">{c.email ?? c.phone ?? ''}</div></div>; } },
          { key: 'subject', label: 'Subject', render: (r) => <span className="small">{(r as never as { subject: string }).subject ?? '—'}</span> },
          { key: 'message', label: 'Message', render: (r) => <span className="small muted" style={{ display: 'block', maxWidth: 380, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{(r as never as { message: string }).message}</span> },
          { key: 'status', label: 'Status', render: (r) => <Badge v={(r as never as { status: string }).status} /> },
          { key: 'created_at', label: 'Received', sort: 'created_at', width: 150, render: (r) => <span className="small muted">{new Date(((r as never as { created_at: string }).created_at + 'Z').replace(' ', 'T')).toLocaleString()}</span> },
        ]} />
      {open ? <MessageModal row={open} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); list.reload(); }} /> : null}
    </>
  );
}

function MessageModal({ row, onClose, onSaved }: { row: Record<string, never>; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [reply, setReply] = useState((row.reply as string) ?? '');
  return (
    <Modal title={`Message from ${row.title}`} onClose={onClose} wide footer={<>
      <Btn kind="ghost" onClick={onClose}>Close</Btn>
      <Btn onClick={async () => {
        try { await put(`/api/admin/records/contact/${row.id}`, { title: row.title, reply, status: 'read' }); toast('Marked as read'); onSaved(); } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); }
      }}>Save & mark read</Btn>
    </>}>
      <div className="kv" style={{ marginBottom: 12 }}>
        <dt>Name</dt><dd>{row.title as never}</dd>
        <dt>Email</dt><dd>{(row.email as never) ?? '—'}</dd>
        <dt>Phone</dt><dd>{(row.phone as never) ?? '—'}</dd>
        <dt>Subject</dt><dd>{(row.subject as never) ?? '—'}</dd>
      </div>
      <div className="card" style={{ padding: 12, marginBottom: 14, background: '#f8fafc' }}><div style={{ whiteSpace: 'pre-wrap', fontSize: 13.5 }}>{row.message as never}</div></div>
      <Field label="Internal reply note" hint="Kept here for the team — replies themselves go by email or phone."><Ta rows={3} value={reply} onChange={(e) => setReply(e.target.value)} /></Field>
    </Modal>
  );
}
