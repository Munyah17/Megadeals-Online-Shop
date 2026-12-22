import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { Link } from '../app';
import { Badge, Card, CardHead, PageHead, Sel, Spinner, Stat } from '../ui';
import { Bars } from './Dashboard';

interface Report {
  days: number; orders: number; revenue: number; paid: number; average: number; newCustomers: number;
  series: { day: string; orders: number; revenue: number }[];
  products: { id: number; name: string; qty: number; revenue: number }[];
  stores: { id: number; name: string; type: string; revenue: number; commission: number }[];
  statuses: { status: string; n: number }[];
}
const fmt = (n: number) => `$${Number(n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function Report() {
  const [days, setDays] = useState(30);
  const [r, setR] = useState<Report | null>(null);
  useEffect(() => { setR(null); api<Report>(`/api/admin/report?days=${days}`).then(setR); }, [days]);
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, 'Ecommerce']} title="Report">
        <Sel style={{ width: 140 }} value={String(days)} onChange={(e) => setDays(+e.target.value)} options={[['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days']]} />
      </PageHead>
      {!r ? <Spinner /> : (
        <>
          <div className="stat-grid" style={{ marginBottom: 16 }}>
            <Stat label="Revenue" value={fmt(r.revenue)} color="#2563eb" icon="wallet" />
            <Stat label="Collected" value={fmt(r.paid)} color="#16a34a" icon="card" />
            <Stat label="Orders" value={r.orders} color="#0d9488" icon="cart" />
            <Stat label="New customers" value={r.newCustomers} color="#d97706" icon="users" />
          </div>
          <div className="grid" style={{ gridTemplateColumns: '2fr 1fr', marginBottom: 16 }}>
            <Card>
              <CardHead title="Revenue per day" sub={`${fmt(r.average)} average order`} />
              <div className="card-b"><Bars data={r.series} height={150} /></div>
            </Card>
            <Card>
              <CardHead title="Orders by status" />
              <div className="card-b">
                {r.statuses.map((s) => (
                  <div key={s.status} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f1f5f9', fontSize: 13 }}>
                    <Badge v={s.status} /><b>{s.n}</b>
                  </div>
                ))}
                {!r.statuses.length ? <div className="empty small">No orders in this period.</div> : null}
              </div>
            </Card>
          </div>
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <Card>
              <CardHead title="Top products" />
              <div className="card-b flush">
                <table className="tbl">
                  <thead><tr><th>Product</th><th style={{ textAlign: 'right' }}>Sold</th><th style={{ textAlign: 'right' }}>Revenue</th></tr></thead>
                  <tbody>
                    {r.products.map((p) => (
                      <tr key={p.id}>
                        <td><div style={{ fontWeight: 600, maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div></td>
                        <td style={{ textAlign: 'right' }}>{p.qty}</td>
                        <td style={{ textAlign: 'right' }} className="mono">{fmt(p.revenue)}</td>
                      </tr>
                    ))}
                    {!r.products.length ? <tr><td colSpan={3}><div className="empty small">No sales yet.</div></td></tr> : null}
                  </tbody>
                </table>
              </div>
            </Card>
            <Card>
              <CardHead title="Stores" sub="Commission is your cut of vendor sales" />
              <div className="card-b flush">
                <table className="tbl">
                  <thead><tr><th>Store</th><th style={{ textAlign: 'right' }}>Revenue</th><th style={{ textAlign: 'right' }}>Commission</th></tr></thead>
                  <tbody>
                    {r.stores.map((s) => (
                      <tr key={s.id}>
                        <td><div style={{ fontWeight: 600 }}>{s.name}{s.type === 'platform' ? ' ★' : ''}</div></td>
                        <td style={{ textAlign: 'right' }} className="mono">{fmt(s.revenue)}</td>
                        <td style={{ textAlign: 'right' }} className="mono">{s.type === 'platform' ? '—' : fmt(s.commission)}</td>
                      </tr>
                    ))}
                    {!r.stores.length ? <tr><td colSpan={3}><div className="empty small">No sales yet.</div></td></tr> : null}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </>
      )}
    </>
  );
}
