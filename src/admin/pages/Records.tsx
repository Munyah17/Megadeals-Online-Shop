import React, { useEffect, useState } from 'react';
import { api, post, put } from '../api';
import { Link } from '../app';
import { Badge, Btn, Card, CardHead, Confirm, DataTable, Field, In, Modal, PageHead, Sel, Ta, useList, useToast } from '../ui';

/**
 * One CRUD implementation for every "records" content type:
 * categories, tags, brands, pages, FAQs, sliders, locations, blog…
 * Each page supplies its field layout; the server supplies the data.
 */
export interface FieldDef {
  key: string; label: string; kind?: 'text' | 'textarea' | 'number' | 'checkbox' | 'select' | 'color';
  options?: [string, string][]; hint?: string; half?: boolean; required?: boolean;
}

interface Props {
  type: string; title: string; crumb: string;
  fields: FieldDef[];
  columns?: { key: string; label: string; render?: (row: Record<string, never>) => React.ReactNode; sort?: string }[];
  statusOptions?: [string, string][];
  parentable?: boolean; // product-category: parent select
  children?: React.ReactNode; // extra toolbar content
  transformIn?: (row: Record<string, never>) => Record<string, never>;
  singular?: string;
}

export const recordStatus = (v: string) => <Badge v={v} />;

export default function Records({ type, title, crumb, fields, columns, statusOptions = [['published', 'Published'], ['draft', 'Draft']], parentable, transformIn, singular }: Props) {
  const toast = useToast();
  const list = useList(`/api/admin/records/${type}`, { per: 20 });
  const [edit, setEdit] = useState<Record<string, never> | null | false>(false);
  const [remove, setRemove] = useState<Record<string, unknown> | null>(null);
  const [parents, setParents] = useState<{ id: number; title: string }[]>([]);
  useEffect(() => {
    if (parentable) api<{ rows: { id: number; title: string }[] }>(`/api/admin/records/${type}?per=200`).then((r) => setParents(r.rows)).catch(() => {});
  }, [parentable]);

  const cols = [
    { key: 'id', label: 'ID', width: 62, sort: 'id' },
    ...(columns ?? [{ key: 'title', label: 'Name', sort: 'title', render: (r: Record<string, never>) => <b>{r.title as string}</b> }]),
    { key: 'status', label: 'Status', width: 100, render: (r: Record<string, never>) => recordStatus(r.status as string) },
    { key: 'created_at', label: 'Created', sort: 'created_at', width: 105, render: (r: Record<string, never>) => <span className="small muted">{new Date(((r.created_at as string) + 'Z').replace(' ', 'T')).toLocaleDateString()}</span> },
  ];
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, crumb]} title={title}>
        <Btn icon="plus" onClick={() => setEdit(null)}>New {singular ?? title.replace(/s$/, '').toLowerCase()}</Btn>
      </PageHead>
      <DataTable
        list={list}
        onRow={(r) => setEdit(r as never)}
        bulk={[{ label: 'Delete', confirm: `Delete the selected ${title.toLowerCase()}?`, action: async (ids) => { await post(`/api/admin/records/${type}/bulk/delete`, { ids }); } }]}
        columns={cols}
      />
      {edit !== false ? (
        <RecordModal
          type={type} row={edit as Record<string, never> | null} fields={fields} statusOptions={statusOptions} parents={parentable ? parents : undefined}
          transformIn={transformIn}
          onClose={() => setEdit(false)} onSaved={() => { setEdit(false); list.reload(); }}
        />
      ) : null}
      {remove ? <Confirm title="Delete" message={`Delete “${remove.title}”?`} onCancel={() => setRemove(null)} onConfirm={async () => {
        await post(`/api/admin/records/${type}/bulk/delete`, { ids: [(remove as { id: number }).id] }); toast('Deleted'); setRemove(null); list.reload();
      }} /> : null}
    </>
  );
}

export function RecordModal({ type, row, fields, statusOptions, parents, transformIn, onClose, onSaved }: {
  type: string; row: Record<string, never> | null; fields: FieldDef[]; statusOptions: [string, string][];
  parents?: { id: number; title: string }[]; transformIn?: Props['transformIn']; onClose: () => void; onSaved: () => void;
}) {
  const toast = useToast();
  const [v, setV] = useState<Record<string, unknown>>(() => {
    const base: Record<string, unknown> = { title: row?.title ?? '', status: row?.status ?? 'published' };
    for (const f of fields) base[f.key] = row?.[f.key] ?? (f.kind === 'checkbox' ? false : f.kind === 'number' ? '' : '');
    return transformIn ? transformIn(base as never) : base;
  });
  const [busy, setBusy] = useState(false);
  const set = (k: string, val: unknown) => setV((x) => ({ ...x, [k]: val }));
  return (
    <Modal title={row ? `Edit: ${row.title}` : 'New'} onClose={onClose} wide footer={<>
      <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
      <Btn disabled={busy || !String(v.title ?? '').trim()} onClick={async () => {
        setBusy(true);
        try {
          const body: Record<string, unknown> = { ...v };
          if (row) await put(`/api/admin/records/${type}/${row.id}`, body);
          else await post(`/api/admin/records/${type}`, body);
          toast('Saved'); onSaved();
        } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); } finally { setBusy(false); }
      }}>Save</Btn>
    </>}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 14px' }}>
        <div style={{ gridColumn: '1 / -1' }}><Field label="Name"><In value={String(v.title ?? '')} onChange={(e) => set('title', e.target.value)} autoFocus /></Field></div>
        {parents ? (
          <Field label="Parent">
            <Sel value={String(v.parent_id ?? '')} onChange={(e) => set('parent_id', +e.target.value || null)}>
              <option value="">— top level —</option>
              {parents.filter((p) => p.id !== row?.id).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </Sel>
          </Field>
        ) : null}
        {fields.map((f) => (
          <div key={f.key} style={f.half ? undefined : { gridColumn: '1 / -1' }}>
            <Field label={f.label} hint={f.hint}>
              {f.kind === 'textarea' ? <Ta rows={4} value={String(v[f.key] ?? '')} onChange={(e) => set(f.key, e.target.value)} />
                : f.kind === 'number' ? <In type="number" step="any" value={String(v[f.key] ?? '')} onChange={(e) => set(f.key, e.target.value === '' ? '' : +e.target.value)} />
                : f.kind === 'checkbox' ? <div style={{ paddingTop: 6 }}><label className="chk"><input type="checkbox" checked={!!v[f.key]} onChange={(e) => set(f.key, e.target.checked)} /><span /></label></div>
                : f.kind === 'select' ? <Sel value={String(v[f.key] ?? '')} onChange={(e) => set(f.key, e.target.value)} options={f.options} />
                : f.kind === 'color' ? <input type="color" value={String(v[f.key] || '#206bc4')} onChange={(e) => set(f.key, e.target.value)} style={{ width: 60, height: 34, border: '1px solid var(--border)', borderRadius: 6, cursor: 'pointer' }} />
                : <In value={String(v[f.key] ?? '')} onChange={(e) => set(f.key, e.target.value)} />}
            </Field>
          </div>
        ))}
        <Field label="Status"><Sel value={String(v.status)} onChange={(e) => set('status', e.target.value)} options={statusOptions} /></Field>
      </div>
    </Modal>
  );
}
