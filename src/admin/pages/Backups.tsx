import React, { useEffect, useState } from 'react';
import { api, del, post } from '../api';
import { Link } from '../app';
import { Btn, Card, CardHead, Confirm, PageHead, Spinner, useToast } from '../ui';
import Icon from '../icons';

interface Backup { name: string; size: number; created_at: string }

export default function Backups() {
  const toast = useToast();
  const [rows, setRows] = useState<Backup[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [remove, setRemove] = useState<string | null>(null);
  const load = () => api<{ backups: Backup[] }>('/api/admin/backups').then((r) => setRows(r.backups));
  useEffect(() => { load(); }, []);
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, 'Platform']} title="Database backups">
        <Btn icon="database" disabled={busy} onClick={async () => {
          setBusy(true);
          try { await post('/api/admin/backups'); toast('Backup created'); load(); } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); } finally { setBusy(false); }
        }}>{busy ? 'Writing…' : 'Backup now'}</Btn>
      </PageHead>
      <div className="alertbox info"><Icon name="info" size={16} /><span>A backup is the entire database — products, orders, vendors, settings — as one file. Download copies somewhere safe; only owners can use this page. Price-only CSV snapshots live in the <Link to="/admin/ecommerce/bulk-prices">Bulk Price Updater</Link>.</span></div>
      <Card>
        <CardHead title="Backup files" />
        {!rows ? <Spinner /> : (
          <div className="card-b flush">
            <table className="tbl">
              <thead><tr><th>File</th><th>Size</th><th>Created</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
              <tbody>
                {rows.map((b) => (
                  <tr key={b.name}>
                    <td className="mono small">{b.name}</td>
                    <td className="small muted">{(b.size / 1024 / 1024).toFixed(1)} MB</td>
                    <td className="small muted">{new Date(b.created_at).toLocaleString()}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                        <Btn kind="ghost" sm icon="download" onClick={() => window.open(`/api/admin/backups/${encodeURIComponent(b.name)}`, '_blank')}>Download</Btn>
                        <Btn kind="danger-ghost" sm icon="trash" onClick={() => setRemove(b.name)} />
                      </div>
                    </td>
                  </tr>
                ))}
                {!rows.length ? <tr><td colSpan={4}><div className="empty">No backups yet — press Backup now.</div></td></tr> : null}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {remove ? <Confirm title="Delete backup" message={<>Delete <span className="mono small">{remove}</span> permanently?</>} onCancel={() => setRemove(null)} onConfirm={async () => {
        try { await del(`/api/admin/backups/${encodeURIComponent(remove)}`); toast('Deleted'); setRemove(null); load(); } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); }
      }} /> : null}
    </>
  );
}
