import React, { useEffect, useState } from 'react';
import { api, del, post, put } from '../api';
import { Link } from '../app';
import { Badge, Btn, Card, CardHead, Confirm, Field, In, Modal, PageHead, Spinner, Ta, useToast } from '../ui';
import Icon from '../icons';

interface Role { id: number; name: string; description: string; locked: number; users: number; permissions: Record<string, string> }
const MODULE_LABELS: Record<string, string> = {
  dashboard: 'Dashboard', products: 'Products & catalogue', pricing: 'Bulk price updater', scraper: 'Product scraper', orders: 'Orders',
  customers: 'Customers', marketplace: 'Marketplace & vendors', payments: 'Payments', content: 'Content', design: 'Design & settings',
  insights: 'Intelligence & insights', media: 'Media library', system: 'Users, roles & backups',
};

export default function Roles() {
  const toast = useToast();
  const [data, setData] = useState<{ modules: string[]; roles: Role[] } | null>(null);
  const [edit, setEdit] = useState<Role | null | false>(false);
  const [remove, setRemove] = useState<Role | null>(null);
  const load = () => api<typeof data>('/api/admin/roles').then((x) => setData(x as never));
  useEffect(() => { load(); }, []);
  if (!data) return <Spinner />;
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, 'Platform']} title="Roles & permissions">
        <Btn icon="plus" onClick={() => setEdit(null)}>New role</Btn>
      </PageHead>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
        {data.roles.map((r) => (
          <Card key={r.id}>
            <div className="card-b">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <b style={{ fontSize: 14.5 }}>{r.name}</b>
                {r.locked ? <Badge v="linked" text="owner" /> : null}
                <div className="spacer" />
                <span className="small muted">{r.users} user{r.users === 1 ? '' : 's'}</span>
              </div>
              <div className="small muted" style={{ minHeight: 18, marginBottom: 10 }}>{r.description || '—'}</div>
              <div style={{ display: 'flex', gap: 6 }}>
                {!r.locked ? <Btn kind="ghost" sm icon="edit" onClick={() => setEdit(r)}>Permissions</Btn> : <span className="small muted">Full access to everything — always.</span>}
                {!r.locked && !r.users ? <Btn kind="danger-ghost" sm icon="trash" onClick={() => setRemove(r)} /> : null}
              </div>
            </div>
          </Card>
        ))}
      </div>
      {edit !== false ? <RoleModal role={edit as Role | null} modules={data.modules} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); load(); }} /> : null}
      {remove ? <Confirm title="Delete role" message={`Delete the role “${remove.name}”?`} onCancel={() => setRemove(null)} onConfirm={async () => {
        try { await del(`/api/admin/roles/${remove.id}`); toast('Deleted'); setRemove(null); load(); } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); }
      }} /> : null}
    </>
  );
}

function RoleModal({ role, modules, onClose, onSaved }: { role: Role | null; modules: string[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [v, setV] = useState({ name: role?.name ?? '', description: role?.description ?? '', permissions: { ...(role?.permissions ?? {}) } as Record<string, string> });
  const [busy, setBusy] = useState(false);
  const cycle = (m: string) => {
    const cur = v.permissions[m];
    const next = cur === 'manage' ? 'view' : cur === 'view' ? 'none' : 'manage';
    setV((x) => ({ ...x, permissions: { ...x.permissions, [m]: next } }));
  };
  return (
    <Modal title={role ? `Edit role: ${role.name}` : 'New role'} onClose={onClose} wide footer={<>
      <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
      <Btn disabled={busy || !v.name.trim()} onClick={async () => {
        setBusy(true);
        try {
          if (role) await put(`/api/admin/roles/${role.id}`, v); else await post('/api/admin/roles', v);
          toast('Role saved'); onSaved();
        } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); } finally { setBusy(false); }
      }}>Save</Btn>
    </>}>
      <div className="row2">
        <Field label="Name"><In value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
        <Field label="Description"><In value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
      </div>
      <Field label="Permissions" hint="Click to cycle: no access → view → manage. Reads need view, writes need manage." />
      <table className="tbl">
        <thead><tr><th>Section</th><th style={{ textAlign: 'right' }}>Access</th></tr></thead>
        <tbody>
          {modules.map((m) => {
            const lvl = v.permissions[m] ?? 'none';
            return (
              <tr key={m}>
                <td>{MODULE_LABELS[m] ?? m}</td>
                <td style={{ textAlign: 'right' }}>
                  <button className={`badge b-${lvl === 'manage' ? 'green' : lvl === 'view' ? 'blue' : 'gray'}`} style={{ cursor: 'pointer', border: 'none', padding: '4px 12px' }} onClick={() => cycle(m)}>
                    {lvl === 'none' ? 'no access' : lvl}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Modal>
  );
}
