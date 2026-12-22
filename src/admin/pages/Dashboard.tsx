import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { Link } from '../app';
import { Badge, Btn, Card, CardHead, PageHead, Spinner, Stat } from '../ui';

interface Dash {
  orders: number; products: number; customers: number; reviews: number;
  pages: { title: string; path: string; views: number }[];
  recent: { id: number; name: string; total: number; status: string; created_at: string; code: string }[];
  scraper: { counts: Record<string, number>; running: boolean } | null;
}
interface Report { orders: number; revenue: number; paid: number; average: number; series: { day: string; orders: number; revenue: number }[] }

const fmt = (n: number) => `$${Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function Bars({ data, height = 120 }: { data: { day: string; revenue: number }[]; height?: number }) {
  if (!data.length) return <div className="empty small">No sales in this period yet.</div>;
  const max = Math.max(...data.map((d) => d.revenue), 1);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height, padding: '4px 2px' }}>
      {data.map((d) => (
        <div key={d.day} title={`${d.day}: ${fmt(d.revenue)}`} style={{ flex: 1, background: '#60a5fa', borderRadius: 2, minWidth: 3, height: `${Math.max(1.5, (d.revenue / max) * 100)}%`, opacity: .85 }} />
      ))}
    </div>
  );
}

export default function Dashboard() {
  const [d, setD] = useState<Dash | null>(null);
  const [rep, setRep] = useState<Report | null>(null);
  useEffect(() => {
    api<Dash>('/api/admin/dashboard').then(setD).catch(() => {});
    api<Report>('/api/admin/report?days=30').then(setRep).catch(() => {});
  }, []);
  if (!d) return <Spinner />;
  const sc = d.scraper?.counts;
  return (
    <>
      <PageHead crumbs={['Dashboard']} title="Dashboard" />
      <div className="stat-grid" style={{ marginBottom: 16 }}>
        <Stat label="Revenue — 30 days" value={fmt(rep?.revenue ?? 0)} color="#2563eb" icon="wallet" />
        <Stat label="Orders — 30 days" value={rep?.orders ?? '…'} color="#0d9488" icon="cart" />
        <Stat label="Products" value={d.products} color="#7c3aed" icon="box" />
        <Stat label="Customers" value={d.customers} color="#d97706" icon="users" />
      </div>
      {sc ? (
        <div className="card" style={{ marginBottom: 16, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <b style={{ fontSize: 13.5 }}>Scraper</b>
          {d.scraper!.running ? <span className="badge b-blue"><span className="spin" style={{ width: 10, height: 10, borderWidth: 1.5 }} /> running</span> : <Badge v="none" text="idle" />}
          <span className="small muted"><b>{sc.linked}</b> linked · <b>{sc.queued}</b> links queued{sc.review ? <> · <b>{sc.review}</b> matches to review</> : null}{sc.errors ? <span style={{ color: 'var(--red)' }}> · <b>{sc.errors}</b> errors</span> : null}</span>
          <div className="spacer" />
          <Link to="/admin/ecommerce/scraper"><Btn kind="ghost" sm>Open scraper</Btn></Link>
          {sc.review ? <Link to="/admin/ecommerce/scraper/matches"><Btn sm>Review matches</Btn></Link> : null}
        </div>
      ) : null}
      <div className="grid" style={{ gridTemplateColumns: '2fr 1fr', marginBottom: 16 }}>
        <Card>
          <CardHead title="Revenue, last 30 days" sub={rep ? `${fmt(rep.revenue)} total · ${fmt(rep.average)} average order` : undefined} />
          <div className="card-b">{rep ? <Bars data={rep.series} /> : <Spinner />}</div>
        </Card>
        <Card>
          <CardHead title="Most visited today" sub="What shoppers look at" />
          <div className="card-b flush">
            <table className="tbl">
              <tbody>
                {d.pages.slice(0, 8).map((p, i) => (
                  <tr key={i}>
                    <td><div style={{ fontWeight: 600, maxWidth: 210, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.title}</div><div className="small muted">{p.path}</div></td>
                    <td style={{ textAlign: 'right' }}><b>{p.views}</b></td>
                  </tr>
                ))}
                {!d.pages.length ? <tr><td><div className="empty small">No visits tracked yet today.</div></td></tr> : null}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
      <Card>
        <CardHead title="Recent orders"><Link to="/admin/ecommerce/orders"><Btn kind="ghost" sm>View all</Btn></Link></CardHead>
        <div className="card-b flush">
          <table className="tbl">
            <thead><tr><th>Order</th><th>Customer</th><th style={{ textAlign: 'right' }}>Total</th><th>Status</th><th>Placed</th></tr></thead>
            <tbody>
              {d.recent.map((o) => (
                <tr key={o.id}>
                  <td><Link to={`/admin/ecommerce/orders/${o.id}`} style={{ fontWeight: 700 }}>{o.code}</Link></td>
                  <td>{o.name}</td>
                  <td style={{ textAlign: 'right' }} className="mono">{fmt(o.total)}</td>
                  <td><Badge v={o.status} /></td>
                  <td className="small muted">{new Date((o.created_at + 'Z').replace(' ', 'T')).toLocaleString()}</td>
                </tr>
              ))}
              {!d.recent.length ? <tr><td colSpan={5}><div className="empty">No orders yet — they'll appear here as soon as customers start buying.</div></td></tr> : null}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
