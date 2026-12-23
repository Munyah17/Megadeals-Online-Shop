import React, { useEffect, useState } from 'react';
import { api, post, put } from '../api';
import { Link, useRouter } from '../app';
import { Badge, Btn, Card, CardHead, Field, In, KV, Modal, PageHead, Sel, Spinner, useToast } from '../ui';
import Icon from '../icons';

const fmt = (n: number | null) => (n == null ? '—' : `$${Number(n).toFixed(2)}`);
const when = (v: string) => new Date((v + 'Z').replace(' ', 'T')).toLocaleString();

export default function OrderDetail({ id }: { id: number }) {
  const toast = useToast();
  const { go } = useRouter();
  const [o, setO] = useState<never | null>(null);
  const [comment, setComment] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [shipOpen, setShipOpen] = useState(false);
  const [feeOpen, setFeeOpen] = useState(false);
  const [retOpen, setRetOpen] = useState(false);
  const load = () => api(`/api/admin/orders/${id}`).then((x) => setO(x as never)).catch((e) => toast(e.message, true));
  useEffect(() => { load(); }, [id]);
  if (!o) return <Spinner />;
  const order = o as never as Record<string, never>;
  const upd = async (body: Record<string, unknown>, msg = 'Order updated') => {
    try { await put(`/api/admin/orders/${id}`, body); toast(msg); load(); } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); }
  };
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, <Link key="o" to="/admin/ecommerce/orders">Orders</Link>]} title={`Order ${order.code}`}>
        {order.status !== 'canceled' ? <Btn kind="danger-ghost" icon="ban" onClick={() => confirm(`Cancel order ${order.code}? Stock is returned.`) && upd({ status: 'canceled' }, 'Order canceled')}>Cancel order</Btn> : null}
      </PageHead>
      <div className="grid" style={{ gridTemplateColumns: '2fr 1fr', alignItems: 'start' }}>
        <div className="grid" style={{ gap: 16 }}>
          <Card>
            <CardHead title="Items" sub={`${(order.items as never[]).length} lines`}>
              <Badge v={order.status as never} /> <Badge v={order.payment_status as never} /> <Badge v={(order.shipping_status as never) || 'not shipped'} />
            </CardHead>
            <div className="card-b flush">
              <table className="tbl">
                <thead><tr><th>Product</th><th>Store</th><th style={{ textAlign: 'right' }}>Price</th><th style={{ textAlign: 'right' }}>Qty</th><th style={{ textAlign: 'right' }}>Total</th></tr></thead>
                <tbody>
                  {(order.items as never[]).map((i) => {
                    const it = i as never as { id: number; name: string; options: Record<string, string> | null; price: number; qty: number; store: string; image: string | null; sku: string; source_url: string | null; commission: number };
                    return (
                      <tr key={it.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                            {it.image ? <img src={it.image} className="imgbox" alt="" /> : <div className="imgbox" />}
                            <div>
                              <div style={{ fontWeight: 600 }}>{it.name}</div>
                              <div className="small muted">{it.sku ?? ''}{it.options ? ` · ${Object.entries(it.options).map(([k, v]) => `${k}: ${v}`).join(', ')}` : ''}</div>
                              {it.source_url ? <a href={it.source_url} target="_blank" rel="noreferrer" className="small">retailer listing ↗</a> : null}
                            </div>
                          </div>
                        </td>
                        <td className="small">{it.store ?? '—'}{it.commission ? <div className="small muted">commission {fmt(it.commission)}</div> : null}</td>
                        <td style={{ textAlign: 'right' }} className="mono">{fmt(it.price)}</td>
                        <td style={{ textAlign: 'right' }}>{it.qty}</td>
                        <td style={{ textAlign: 'right' }} className="mono">{fmt(it.price * it.qty)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div style={{ padding: '12px 16px', display: 'grid', gap: 5, justifyItems: 'end', fontSize: 13 }}>
                <div>Subtotal <b className="mono" style={{ marginLeft: 18 }}>{fmt(order.subtotal as never)}</b></div>
                {(order.discount as never as number) ? <div>Discount{(order.discount_code as never) ? ` (${order.discount_code})` : ''} <b className="mono" style={{ marginLeft: 18 }}>−{fmt(order.discount as never)}</b></div> : null}
                {(order.delivery_method as never) === 'pickup'
                  ? <div>Pickup <b className="mono" style={{ marginLeft: 18 }}>free</b></div>
                  : <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      Delivery
                      {(order.shipping as never as number) > 0
                        ? <b className="mono" style={{ marginLeft: 18 }}>{fmt(order.shipping as never)}</b>
                        : <span className="small" style={{ color: 'var(--warn, #b7791f)', fontWeight: 600 }}>fee to be confirmed</span>}
                      {order.payment_status === 'pending' ? <Btn kind="ghost" sm onClick={() => setFeeOpen(true)}>{(order.shipping as never as number) > 0 ? 'Edit fee' : 'Set fee'}</Btn> : null}
                    </div>}
                {(order.tax as never as number) ? <div>Tax <b className="mono" style={{ marginLeft: 18 }}>{fmt(order.tax as never)}</b></div> : null}
                <div style={{ fontSize: 16, borderTop: '1px solid var(--border)', paddingTop: 6 }}>Total <b className="mono" style={{ marginLeft: 18 }}>{fmt(order.total as never)}</b></div>
              </div>
            </div>
          </Card>

          <Card>
            <CardHead title="History & notes" />
            <div className="card-b">
              <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                <input className="in" placeholder="Add a note — visible to staff only" value={comment} onChange={(e) => setComment(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && comment.trim() && (upd({ comment }, 'Note added'), setComment(''))} />
                <Btn disabled={!comment.trim()} onClick={() => { upd({ comment }, 'Note added'); setComment(''); }}>Add</Btn>
              </div>
              {(order.history as never[]).map((h) => {
                const hh = h as never as { id: number; text: string; user_name: string; created_at: string };
                return (
                  <div key={hh.id} style={{ display: 'flex', gap: 10, padding: '7px 0', borderBottom: '1px solid #f1f5f9', fontSize: 13 }}>
                    <span className="avatar" style={{ width: 24, height: 24, fontSize: 11 }}>{(hh.user_name || 'S')[0]}</span>
                    <div style={{ flex: 1 }}>
                      {hh.text} <span className="muted small">— {hh.user_name || 'System'}</span>
                      <div className="small muted">{when(hh.created_at)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <Card>
              <CardHead title="Shipments">
                {order.status !== 'canceled' ? <Btn kind="ghost" sm icon="plus" onClick={() => setShipOpen(true)}>Add</Btn> : null}
              </CardHead>
              <div className="card-b">
                {(order.shipments as never[]).length ? (order.shipments as never[]).map((x) => {
                  const s = x as never as { id: number; carrier: string; tracking: string; status: string; created_at: string };
                  return (
                    <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', fontSize: 13 }}>
                      <Icon name="truck" size={16} />
                      <div style={{ flex: 1 }}><b>{s.carrier || 'Delivery'}</b>{s.tracking ? <span className="muted"> · {s.tracking}</span> : null}<div className="small muted">{when(s.created_at)}</div></div>
                      <Sel style={{ width: 130, padding: '4px 24px 4px 8px', fontSize: 12 }} value={s.status} onChange={async (e) => { await put(`/api/admin/shipments/${s.id}`, { status: e.target.value }); toast('Shipment updated'); load(); }}>
                        {['pending', 'picked', 'delivering', 'delivered', 'canceled'].map((x2) => <option key={x2} value={x2}>{x2}</option>)}
                      </Sel>
                    </div>
                  );
                }) : <div className="empty small">No shipments yet.</div>}
              </div>
            </Card>
            <Card>
              <CardHead title="Returns">
                {order.status !== 'canceled' ? <Btn kind="ghost" sm icon="plus" onClick={() => setRetOpen(true)}>New return</Btn> : null}
              </CardHead>
              <div className="card-b">
                {(order.returns as never[]).length ? (order.returns as never[]).map((x) => {
                  const rr = x as never as { id: number; reason: string; amount: number; status: string; created_at: string };
                  return (
                    <div key={rr.id} style={{ padding: '6px 0', fontSize: 13 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <b>{fmt(rr.amount)}</b><span className="muted small">{rr.reason}</span>
                        <div className="spacer" />
                        <Sel style={{ width: 120, padding: '4px 24px 4px 8px', fontSize: 12 }} value={rr.status} onChange={async (e) => { await put(`/api/admin/returns/${rr.id}`, { status: e.target.value }); toast('Return updated'); load(); }}>
                          {['pending', 'approved', 'completed', 'rejected'].map((x2) => <option key={x2} value={x2}>{x2}</option>)}
                        </Sel>
                      </div>
                    </div>
                  );
                }) : <div className="empty small">No returns.</div>}
              </div>
            </Card>
          </div>
        </div>

        <div className="grid" style={{ gap: 16 }}>
          <Card>
            <CardHead title="Customer"><Btn kind="ghost" sm icon="edit" onClick={() => setEditOpen(true)} /></CardHead>
            <div className="card-b">
              <KV items={[
                ['Name', order.name as never], ['Email', order.email as never], ['Phone', order.phone as never],
                ['Address', order.address as never], ['City', order.city as never], ['Note', order.note as never],
                ['Fulfilment', ((order.delivery_method as never) === 'pickup' ? 'Pickup — customer collects' : 'Delivery — courier') as never],
                ['Placed', when(order.created_at as never)], ['Payment method', (order.payment_method_name as never) ?? '—'],
                ['Their orders', order.customerOrders as never],
              ]} />
            </div>
          </Card>
          <Card>
            <CardHead title="Update statuses" />
            <div className="card-b">
              <Field label="Order status">
                <Sel value={order.status as never} onChange={(e) => upd({ status: e.target.value })} options={[['pending', 'Pending'], ['processing', 'Processing'], ['completed', 'Completed'], ['canceled', 'Canceled']]} />
              </Field>
              <Field label="Payment status" hint={order.payment ? `Reference ${(order.payment as never as { charge_id: string }).charge_id}` : undefined}>
                <Sel value={order.payment_status as never} onChange={(e) => upd({ payment_status: e.target.value })} options={[['pending', 'Pending'], ['completed', 'Completed'], ['failed', 'Failed'], ['refunded', 'Refunded'], ['canceled', 'Canceled']]} />
              </Field>
              {order.invoice ? <div className="small muted">Invoice <b>INV-{(order.invoice as never as { id: number }).id}</b> exists for this order.</div> : null}
            </div>
          </Card>
          <Btn kind="ghost" icon="back" onClick={() => go('/admin/ecommerce/orders')}>Back to orders</Btn>
        </div>
      </div>

      {editOpen ? <EditCustomer order={order} onClose={() => setEditOpen(false)} onSaved={() => { setEditOpen(false); load(); }} /> : null}
      {shipOpen ? <Modal title="Add shipment" onClose={() => setShipOpen(false)} footer={<>
        <Btn kind="ghost" onClick={() => setShipOpen(false)}>Cancel</Btn>
        <Btn onClick={async () => {
          const carrier = (document.getElementById('ship-carrier') as HTMLInputElement).value;
          const tracking = (document.getElementById('ship-tracking') as HTMLInputElement).value;
          await post(`/api/admin/orders/${id}/shipments`, { carrier, tracking });
          toast('Shipment added'); setShipOpen(false); load();
        }}>Add</Btn>
      </>}>
        <Field label="Carrier"><In id="ship-carrier" placeholder="e.g. Courier, own delivery" /></Field>
        <Field label="Tracking reference"><In id="ship-tracking" placeholder="optional" /></Field>
      </Modal> : null}
      {retOpen ? <ReturnModal id={id} total={order.total as never as number} onClose={() => setRetOpen(false)} onSaved={() => { setRetOpen(false); load(); }} /> : null}
      {feeOpen ? <Modal title="Set the delivery fee" onClose={() => setFeeOpen(false)} footer={<>
        <Btn kind="ghost" onClick={() => setFeeOpen(false)}>Cancel</Btn>
        <Btn onClick={async () => {
          const fee = (document.getElementById('delivery-fee') as HTMLInputElement).value;
          await upd({ shipping: Number(fee) }, 'Delivery fee saved — the customer can now pay the full total');
          setFeeOpen(false);
        }}>Save fee</Btn>
      </>}>
        <Field label="Courier fee ($)" hint="Quote the real courier cost for this order, then confirm it with the customer before they pay. The order total updates automatically.">
          <In id="delivery-fee" type="number" step="any" defaultValue={String(order.shipping ?? '')} placeholder="e.g. 5" />
        </Field>
      </Modal> : null}
    </>
  );
}

function EditCustomer({ order, onClose, onSaved }: { order: Record<string, never>; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ name: order.name ?? '', email: order.email ?? '', phone: order.phone ?? '', address: order.address ?? '', city: order.city ?? '', note: order.note ?? '' });
  return (
    <Modal title="Edit customer details" onClose={onClose} footer={<>
      <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
      <Btn onClick={async () => {
        try { await put(`/api/admin/orders/${order.id}`, f); toast('Saved'); onSaved(); } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); }
      }}>Save</Btn>
    </>}>
      {(['name', 'email', 'phone', 'address', 'city'] as const).map((k) => (
        <Field key={k} label={k[0].toUpperCase() + k.slice(1)}><In value={f[k] as string} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>
      ))}
      <Field label="Note"><In value={f.note as string} onChange={(e) => setF({ ...f, note: e.target.value } as typeof f)} /></Field>
    </Modal>
  );
}
function ReturnModal({ id, total, onClose, onSaved }: { id: number; total: number; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ reason: '', amount: total });
  return (
    <Modal title="New return" onClose={onClose} footer={<>
      <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
      <Btn disabled={!f.reason.trim()} onClick={async () => {
        try { await post(`/api/admin/orders/${id}/returns`, f); toast('Return recorded'); onSaved(); } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); }
      }}>Save</Btn>
    </>}>
      <Field label="Reason"><In value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} placeholder="e.g. wrong size, damaged on arrival" /></Field>
      <Field label={`Refund amount (max ${fmt(total)})`}><In type="number" step="any" value={String(f.amount)} onChange={(e) => setF({ ...f, amount: +e.target.value })} /></Field>
    </Modal>
  );
}
