import React, { useEffect, useState } from 'react';
import { api, put } from '../api';
import { Link, useRouter } from '../app';
import { Badge, Btn, Card, CardHead, DataTable, Field, In, Modal, PageHead, Sel, Ta, useList, useToast } from '../ui';

const fmt = (n: number) => `$${Number(n).toFixed(2)}`;

function Transactions() {
  const toast = useToast();
  const { go } = useRouter();
  const [status, setStatus] = useState('');
  const list = useList(`/api/admin/payments${status ? `?status=${status}` : ''}`, { sort: 'created_at' }, [status]);
  return (
    <DataTable list={list} filters={(
      <Sel style={{ width: 140 }} value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="">All statuses</option>
        {['pending', 'completed', 'failed', 'refunded', 'canceled'].map((s) => <option key={s} value={s}>{s}</option>)}
      </Sel>
    )} columns={[
      { key: 'charge_id', label: 'Reference', sort: 'charge_id', render: (r) => <span className="mono small">{(r as never as { charge_id: string }).charge_id}</span> },
      { key: 'order_code', label: 'Order', render: (r) => <a style={{ cursor: 'pointer', fontWeight: 600 }} onClick={() => go(`/admin/ecommerce/orders/${(r as never as { order_id: number }).order_id}`)}>{(r as never as { order_code: string }).order_code}</a> },
      { key: 'payer', label: 'Payer', sort: 'payer' },
      { key: 'amount', label: 'Amount', sort: 'amount', align: 'right', render: (r) => <span className="mono" style={{ fontWeight: 700 }}>{fmt((r as never as { amount: number }).amount)}</span> },
      { key: 'method', label: 'Method', render: (r) => <span className="small">{(r as never as { method: string }).method}</span> },
      {
        key: 'status', label: 'Status', sort: 'status', render: (r) => {
          const p = r as never as { id: number; status: string };
          return (
            <Sel style={{ width: 125, padding: '4px 24px 4px 8px', fontSize: 12 }} value={p.status} onChange={async (e) => {
              try { await put(`/api/admin/payments/${p.id}`, { status: e.target.value }); toast('Payment updated'); list.reload(); } catch (err) { toast(err instanceof Error ? err.message : 'Failed', true); }
            }}>
              {['pending', 'completed', 'failed', 'refunded', 'canceled'].map((s) => <option key={s} value={s}>{s}</option>)}
            </Sel>
          );
        },
      },
      { key: 'created_at', label: 'Created', sort: 'created_at', width: 150, render: (r) => <span className="small muted">{new Date(((r as never as { created_at: string }).created_at + 'Z').replace(' ', 'T')).toLocaleString()}</span> },
    ]} />
  );
}

interface Method { id: string; name: string; description: string; instructions: string; offline?: boolean; enabled: boolean; fields?: string[]; saved: string[] }

function Methods() {
  const toast = useToast();
  const [data, setData] = useState<{ default: string | null; methods: Method[] } | null>(null);
  const [edit, setEdit] = useState<Method | null>(null);
  const load = () => api<typeof data>('/api/admin/payment-methods').then((x) => setData(x as never));
  useEffect(() => { load(); }, []);
  if (!data) return <div className="center"><span className="spin" /></div>;
  return (
    <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
      {data.methods.map((m) => (
        <Card key={m.id}>
          <div className="card-b">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <b style={{ fontSize: 14.5 }}>{m.name}</b>
              {data.default === m.id ? <Badge v="linked" text="default" /> : null}
              {m.offline ? <Badge v="none" text="manual" /> : <Badge v="review" text="online" />}
              <div className="spacer" />
              <label className="chk" style={{ padding: 0 }} title={m.offline ? '' : 'Online methods connect when their keys are integrated at checkout'}>
                <input type="checkbox" checked={m.enabled} onChange={async (e) => {
                  try { await put('/api/admin/payment-methods', { id: m.id, enabled: e.target.checked }); toast(`${m.name} ${e.target.checked ? 'on' : 'off'}`); load(); } catch (err) { toast(err instanceof Error ? err.message : 'Failed', true); }
                }} />
                <span className="small">{m.enabled ? 'On' : 'Off'}</span>
              </label>
            </div>
            <div className="small muted" style={{ marginBottom: 10, minHeight: 18 }}>{m.description}</div>
            {m.fields ? <div className="small" style={{ marginBottom: 10 }}>{m.fields.map((f) => <span key={f} className="chip">{f}{m.saved?.includes(f) ? ' ✓' : ''}</span>)}</div> : null}
            <div style={{ display: 'flex', gap: 6 }}>
              <Btn kind="ghost" sm icon="edit" onClick={() => setEdit(m)}>Configure</Btn>
              {m.enabled && data.default !== m.id ? <Btn kind="ghost" sm onClick={async () => { try { await put('/api/admin/payment-methods', { default: m.id }); toast(`${m.name} is now the default`); load(); } catch (err) { toast(err instanceof Error ? err.message : 'Failed', true); } }}>Make default</Btn> : null}
            </div>
          </div>
        </Card>
      ))}
      {edit ? <MethodModal m={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} /> : null}
    </div>
  );
}

function MethodModal({ m, onClose, onSaved }: { m: Method; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [v, setV] = useState({ name: m.name, description: m.description ?? '', instructions: m.instructions ?? '', secrets: {} as Record<string, string> });
  return (
    <Modal title={`Configure ${m.name}`} onClose={onClose} footer={<>
      <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
      <Btn onClick={async () => {
        try { await put('/api/admin/payment-methods', { id: m.id, ...v }); toast('Saved'); onSaved(); } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); }
      }}>Save</Btn>
    </>}>
      <Field label="Name customers see"><In value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
      <Field label="Description"><In value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
      {m.offline ? <Field label="Payment instructions" hint="Shown to the customer after checkout — e.g. your bank account or EcoCash number."><Ta rows={4} value={v.instructions} onChange={(e) => setV({ ...v, instructions: e.target.value })} /></Field> : null}
      {m.fields?.map((f) => (
        <Field key={f} label={f} hint={m.saved.includes(f) ? 'Saved — paste a new value to replace.' : undefined}>
          <In type="password" value={v.secrets[f] ?? ''} onChange={(e) => setV({ ...v, secrets: { ...v.secrets, [f]: e.target.value } })} placeholder={m.saved.includes(f) ? '(saved)' : ''} autoComplete="off" />
        </Field>
      ))}
    </Modal>
  );
}

export default function Payments({ tab }: { tab: string }) {
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>]} title={tab === 'methods' ? 'Payment methods' : 'Transactions'} />
      {tab === 'methods' ? <Methods /> : <Transactions />}
    </>
  );
}
