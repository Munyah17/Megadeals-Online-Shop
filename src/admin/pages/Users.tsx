import React, { useEffect, useState } from 'react';
import { api, del, post, put } from '../api';
import { Link } from '../app';
import { Badge, Btn, Confirm, DataTable, Field, In, Modal, PageHead, Sel, useList, useToast } from '../ui';

interface Role { id: number; name: string; locked: number }

export default function Users() {
  const toast = useToast();
  const list = useList('/api/admin/users', { sort: 'created_at' });
  const [roles, setRoles] = useState<Role[]>([]);
  const [edit, setEdit] = useState<Record<string, never> | null | false>(false);
  const [remove, setRemove] = useState<Record<string, never> | null>(null);
  useEffect(() => { api<{ roles: Role[] }>('/api/admin/roles').then((r) => setRoles(r.roles)).catch(() => {}); }, []);
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, 'Platform']} title="Users">
        <Btn icon="plus" onClick={() => setEdit(null)} disabled={!roles.length}>Add user</Btn>
      </PageHead>
      <DataTable list={list} onRow={(r) => setEdit(r as never)} columns={[
        { key: 'name', label: 'Name', sort: 'name', render: (r) => { const u = r as never as { name: string; email: string }; return <div><div style={{ fontWeight: 600 }}>{u.name}</div><div className="small muted">{u.email}</div></div>; } },
        { key: 'role', label: 'Role', sort: 'role', render: (r) => <Badge v="linked" text={(r as never as { role: string }).role} /> },
        { key: 'status', label: 'Status', render: (r) => <Badge v={(r as never as { status: string }).status === 'disabled' ? 'disabled' : 'active'} text={(r as never as { status: string }).status} /> },
        { key: 'last_login_at', label: 'Last sign-in', render: (r) => { const u = r as never as { last_login_at: string | null }; return <span className="small muted">{u.last_login_at ? new Date((u.last_login_at + 'Z').replace(' ', 'T')).toLocaleString() : 'never'}</span>; } },
        { key: 'created_at', label: 'Created', sort: 'created_at', width: 105, render: (r) => <span className="small muted">{new Date(((r as never as { created_at: string }).created_at + 'Z').replace(' ', 'T')).toLocaleDateString()}</span> },
        { key: 'x', label: '', width: 50, render: (r) => <Btn kind="danger-ghost" sm icon="trash" onClick={(e) => { e.stopPropagation(); setRemove(r as never); }} /> },
      ]} />
      {edit !== false ? <UserModal row={edit as never} roles={roles} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); list.reload(); }} /> : null}
      {remove ? <Confirm title="Delete user" message={<>Remove <b>{remove.name}</b> ({remove.email})? Their sessions end immediately.</>} onCancel={() => setRemove(null)} onConfirm={async () => {
        try { await del(`/api/admin/users/${remove.id}`); toast('User deleted'); setRemove(null); list.reload(); } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); }
      }} /> : null}
    </>
  );
}

function UserModal({ row, roles, onClose, onSaved }: { row: Record<string, never> | null; roles: Role[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [v, setV] = useState({ name: row?.name ?? '', email: row?.email ?? '', password: '', role_id: row?.role_id ?? roles.find((r) => !r.locked)?.id ?? roles[0]?.id, status: row?.status ?? 'active' });
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={row ? `Edit: ${row.name}` : 'Add user'} onClose={onClose} footer={<>
      <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
      <Btn disabled={busy} onClick={async () => {
        setBusy(true);
        try {
          if (row) await put(`/api/admin/users/${row.id}`, v); else await post('/api/admin/users', v);
          toast('Saved'); onSaved();
        } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); } finally { setBusy(false); }
      }}>Save</Btn>
    </>}>
      <Field label="Name"><In value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
      <Field label="Email"><In type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} /></Field>
      <Field label={row ? 'New password' : 'Password'} hint={row ? 'Empty = keep the current one. Changing it signs out their other devices.' : 'At least 8 characters.'}>
        <In type="password" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} autoComplete="new-password" />
      </Field>
      <div className="row2">
        <Field label="Role"><Sel value={String(v.role_id)} onChange={(e) => setV({ ...v, role_id: +e.target.value })}>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Sel></Field>
        <Field label="Status"><Sel value={v.status} onChange={(e) => setV({ ...v, status: e.target.value })} options={[['active', 'Active'], ['disabled', 'Disabled']]} /></Field>
      </div>
    </Modal>
  );
}
