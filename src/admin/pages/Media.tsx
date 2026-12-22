import React, { useEffect, useState } from 'react';
import { api, post, upload } from '../api';
import { Link } from '../app';
import { Btn, Card, Confirm, Field, In, Modal, PageHead, useToast } from '../ui';
import Icon from '../icons';

interface Item { id: number; name: string; url: string; mime: string; size: number; created_at: string; store: string | null }

export default function Media() {
  const toast = useToast();
  const [folder, setFolder] = useState('');
  const [data, setData] = useState<{ rows: Item[]; total: number; folders: string[]; folder: string } | null>(null);
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [newFolder, setNewFolder] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const load = () => api<typeof data>(`/api/admin/media?folder=${encodeURIComponent(folder)}&q=${encodeURIComponent(q)}&page=${page}`).then((x) => { setData(x); setSel(new Set()); }).catch(() => {});
  useEffect(() => { load(); }, [folder, page]);
  useEffect(() => { const t = setTimeout(load, 350); return () => clearTimeout(t); }, [q]);
  const crumbs = folder ? folder.split('/') : [];
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>]} title="Media">
        <Btn kind="ghost" icon="folder" onClick={() => setNewFolder(true)}>New folder</Btn>
        <label className="btn" style={{ cursor: 'pointer' }}>
          <Icon name="upload" size={15} /> Upload
          <input type="file" multiple hidden onChange={async (e) => {
            const files = [...(e.target.files ?? [])];
            let n = 0;
            for (const f of files) {
              try { await upload(`/api/admin/media?folder=${encodeURIComponent(folder)}`, f); n++; } catch { /* continue */ }
            }
            toast(n ? `${n} file${n > 1 ? 's' : ''} uploaded` : 'Uploads failed', !n);
            e.target.value = '';
            load();
          }} />
        </label>
      </PageHead>
      <Card>
        <div className="toolbar">
          <div className="small" style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
            <a style={{ cursor: 'pointer', fontWeight: 600 }} onClick={() => { setFolder(''); setPage(1); }}>Media</a>
            {crumbs.map((c, i) => (
              <React.Fragment key={i}>
                <span className="muted">/</span>
                <a style={{ cursor: 'pointer', fontWeight: 600 }} onClick={() => { setFolder(crumbs.slice(0, i + 1).join('/')); setPage(1); }}>{c}</a>
              </React.Fragment>
            ))}
          </div>
          <div className="spacer" />
          {sel.size ? <Btn kind="danger-ghost" sm icon="trash" onClick={() => setConfirmDel(true)}>Delete {sel.size}</Btn> : null}
          <input className="in" style={{ width: 200 }} placeholder="Search files…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          <Btn kind="ghost" sm icon="reload" onClick={load} />
        </div>
        <div style={{ padding: 14, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 12 }}>
          {data?.folders.map((f) => (
            <div key={f} onClick={() => { setFolder(folder ? `${folder}/${f}` : f); setPage(1); }} style={{ cursor: 'pointer', textAlign: 'center', padding: 10, borderRadius: 8, border: '1px solid var(--border)' }}>
              <Icon name="folder" size={38} stroke={1.2} style={{ color: '#f59e0b' }} />
              <div className="small" style={{ marginTop: 6, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>{f}</div>
            </div>
          ))}
          {data?.rows.map((m) => (
            <div key={m.id} onClick={() => setSel((s) => { const n = new Set(s); n.has(m.id) ? n.delete(m.id) : n.add(m.id); return n; })}
              style={{ cursor: 'pointer', border: `1px solid ${sel.has(m.id) ? 'var(--blue)' : 'var(--border)'}`, borderRadius: 8, padding: 8, textAlign: 'center', position: 'relative', background: sel.has(m.id) ? '#eff6ff' : '#fff' }}
              title={`${m.name} — ${Math.round(m.size / 1024)} KB`}>
              {/^image\//.test(m.mime) || /\.(png|jpe?g|webp|gif|svg)/i.test(m.url)
                ? <img src={m.url} alt={m.name} style={{ width: '100%', height: 84, objectFit: 'contain' }} loading="lazy" />
                : <Icon name="file" size={44} stroke={1.1} style={{ color: '#94a3b8', margin: '18px 0' }} />}
              <div className="small" style={{ marginTop: 5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 11 }}>{m.name}</div>
              <div className="small muted" style={{ fontSize: 10 }}>{Math.max(1, Math.round(m.size / 1024))} KB</div>
            </div>
          ))}
        </div>
        {data && !data.rows.length && !data.folders.length ? <div className="empty">This folder is empty — upload something.</div> : null}
        {data && data.total > data.rows.length ? (
          <div className="pager"><span>{data.total} files</span><div className="spacer" />
            <Btn kind="ghost" sm icon="chevL" disabled={page <= 1} onClick={() => setPage(page - 1)} />
            <span>{page}</span>
            <Btn kind="ghost" sm icon="chevR" onClick={() => setPage(page + 1)} />
          </div>
        ) : null}
      </Card>
      {newFolder ? <Modal title="New folder" onClose={() => setNewFolder(false)} footer={<>
        <Btn kind="ghost" onClick={() => setNewFolder(false)}>Cancel</Btn>
        <Btn onClick={async () => {
          const name = (document.getElementById('folder-name') as HTMLInputElement).value;
          try { await post('/api/admin/media/folder', { parent: folder, name }); toast('Folder created'); setNewFolder(false); load(); } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); }
        }}>Create</Btn>
      </>}>
        <Field label="Folder name"><In id="folder-name" placeholder="e.g. banners" autoFocus /></Field>
      </Modal> : null}
      {confirmDel ? <Confirm title="Delete files" message={`Permanently delete ${sel.size} file${sel.size > 1 ? 's' : ''}?`} onCancel={() => setConfirmDel(false)} onConfirm={async () => {
        try { await post('/api/admin/media/delete', { ids: [...sel] }); toast('Deleted'); } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); }
        setConfirmDel(false); load();
      }} /> : null}
    </>
  );
}
