import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { Link, useRouter } from '../app';
import { Badge, Btn, Card, CardHead, PageHead, Spinner } from '../ui';
import Icon from '../icons';

interface Insights {
  checks: { level: string; n: number; title: string; text: string; to: string; action: string }[];
  margins: { source: string; n: number; margin: number; average: number }[];
  bands: { band: string; n: number }[];
  discounts: { id: number; name: string; price: number; sale_price: number; off: number }[];
  adjusted: number;
}
const fmt = (n: number) => `$${Number(n ?? 0).toFixed(2)}`;
const LEVELS: Record<string, [string, string]> = { high: ['#dc2626', 'b-red'], medium: ['#d97706', 'b-amber'], low: ['#2563eb', 'b-blue'] };

export default function AiInsights({ pro }: { pro?: boolean }) {
  const { go } = useRouter();
  const [d, setD] = useState<Insights | null>(null);
  useEffect(() => { api<Insights>('/api/admin/insights').then(setD); }, []);
  if (!d) return <Spinner />;
  const high = d.checks.filter((c) => c.level === 'high').length;
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>]} title={pro ? 'AI Insights Pro' : 'AI Insights'} />
      <div className="alertbox info">
        <Icon name="brain" size={16} />
        <span>Continuous checks over your own data — pricing mistakes, stale listings, neglected orders — each with a one-click path to fix it. {high ? <b>{high} need attention now.</b> : 'Nothing urgent right now.'}</span>
      </div>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: 16 }}>
        <Card>
          <CardHead title="Health checks" sub={`${d.checks.length} findings`} />
          <div className="card-b" style={{ padding: '8px 16px' }}>
            {d.checks.length ? d.checks.map((c, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: LEVELS[c.level]?.[0] ?? '#64748b', flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 13.5 }}>{c.title} <span className="muted small">({c.n})</span></div>
                  <div className="small muted">{c.text}</div>
                </div>
                <Btn kind="ghost" sm onClick={() => go(c.to)}>{c.action}</Btn>
              </div>
            )) : <div className="empty">All clear — nothing needs attention.</div>}
          </div>
        </Card>
        <div className="grid" style={{ gap: 16 }}>
          <Card>
            <CardHead title="Margin by retailer" sub="Your markup that actually survives to the selling price" />
            <div className="card-b flush">
              <table className="tbl">
                <thead><tr><th>Retailer</th><th style={{ textAlign: 'right' }}>Products</th><th style={{ textAlign: 'right' }}>Avg margin</th><th style={{ textAlign: 'right' }}>Avg price</th></tr></thead>
                <tbody>
                  {d.margins.map((m) => (
                    <tr key={m.source}>
                      <td><b>{m.source}</b></td>
                      <td style={{ textAlign: 'right' }}>{m.n}</td>
                      <td style={{ textAlign: 'right' }}><span style={{ color: m.margin >= 5 ? 'var(--green)' : 'var(--red)', fontWeight: 700 }}>{m.margin}%</span></td>
                      <td style={{ textAlign: 'right' }} className="mono">{fmt(m.average)}</td>
                    </tr>
                  ))}
                  {!d.margins.length ? <tr><td colSpan={4}><div className="empty small">No linked products yet — the scraper will fill this in.</div></td></tr> : null}
                </tbody>
              </table>
            </div>
          </Card>
          <Card>
            <CardHead title="Catalogue by price band" />
            <div className="card-b">
              {d.bands.map((b) => {
                const max = Math.max(...d.bands.map((x) => x.n), 1);
                return (
                  <div key={b.band} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 7 }}>
                    <span className="small" style={{ width: 90 }}>{b.band}</span>
                    <div style={{ flex: 1 }} className="progress"><div style={{ width: `${(100 * b.n) / max}%` }} /></div>
                    <b className="small" style={{ width: 40, textAlign: 'right' }}>{b.n}</b>
                  </div>
                );
              })}
              {!d.bands.length ? <div className="empty small">No published products yet.</div> : null}
            </div>
          </Card>
        </div>
      </div>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <Card>
          <CardHead title="Deepest discounts live now" />
          <div className="card-b flush">
            <table className="tbl">
              <tbody>
                {d.discounts.map((x) => (
                  <tr key={x.id}>
                    <td><Link to={`/admin/ecommerce/products/${x.id}`} style={{ fontWeight: 600 }}>{x.name}</Link></td>
                    <td style={{ textAlign: 'right' }} className="mono"><s className="muted">{fmt(x.price)}</s> {fmt(x.sale_price)}</td>
                    <td style={{ textAlign: 'right' }}><Badge v="failed" text={`−${x.off}%`} /></td>
                  </tr>
                ))}
                {!d.discounts.length ? <tr><td><div className="empty small">Nothing on sale right now.</div></td></tr> : null}
              </tbody>
            </table>
          </div>
        </Card>
        <Card>
          <CardHead title="Pricing adjustments" />
          <div className="card-b">
            <div style={{ fontSize: 15, lineHeight: 1.7 }}>
              <b>{d.adjusted}</b> scraper-linked products carry a manual or bulk adjustment — they follow the retailer's price but with your change baked in.
              <div className="small muted" style={{ marginTop: 6 }}>Use the <Link to="/admin/ecommerce/bulk-prices">Bulk Price Updater</Link> to change them wholesale, or reset everything back to the pure pricing rule from there.</div>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
