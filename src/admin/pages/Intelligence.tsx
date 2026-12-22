import React, { useEffect, useState } from 'react';
import { api, put } from '../api';
import { Link } from '../app';
import { Badge, Btn, Card, CardHead, Field, In, PageHead, Sel, Spinner, Stat, useToast } from '../ui';
import Records from './Records';

interface Intel {
  days: number; today: number; holdoutPercent: number;
  personalised: Group; holdout: Group;
  strategies: { placement: string; strategy: string; views: number; clicks: number; carts: number; orders: number }[];
  searches: { term: string; n: number; results: number }[];
  empty: { term: string; n: number }[];
  categories: { title: string; n: number }[];
  pairs: { a: string; b: string; n: number }[];
  hours: { d: number; h: number; n: number }[];
}
interface Group { visits: number; orders: number; conversion: number; average: number; revenue: number; profitPerVisit: number }
const fmt = (n: number) => `$${Number(n ?? 0).toFixed(2)}`;
const pct = (n: number) => `${Number(n ?? 0).toFixed(1)}%`;

function DashboardTab() {
  const [days, setDays] = useState(30);
  const [d, setD] = useState<Intel | null>(null);
  useEffect(() => { setD(null); api<Intel>(`/api/admin/intelligence?days=${days}`).then(setD); }, [days]);
  if (!d) return <Spinner />;
  const lift = d.holdout.conversion > 0 ? ((d.personalised.conversion - d.holdout.conversion) / d.holdout.conversion) * 100 : 0;
  const heat = new Map(d.hours.map((x) => [`${x.d}-${x.h}`, x.n]));
  const maxHeat = Math.max(1, ...d.hours.map((x) => x.n));
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
        <Sel style={{ width: 140 }} value={String(days)} onChange={(e) => setDays(+e.target.value)} options={[['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days']]} />
      </div>
      <div className="alertbox info">
        The engine personalises the shop for every visitor and keeps <b>{d.holdoutPercent}%</b> on the plain version as a control group — the honest way to prove what personalisation earns. <b>{d.today}</b> signals so far today.
      </div>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: 16 }}>
        {([['Personalised', d.personalised, '#2563eb'], ['Holdout (control)', d.holdout, '#64748b']] as const).map(([label, g, color]) => (
          <Card key={label}>
            <CardHead title={label} />
            <div className="card-b">
              <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                {[['Visits', g.visits], ['Orders', g.orders], ['Conversion', pct(g.conversion)], ['Avg order', fmt(g.average)], ['Revenue', fmt(g.revenue)], ['Profit / visit', fmt(g.profitPerVisit)]].map(([l, v]) => (
                  <div key={l as string} className="stat mini" style={{ borderTop: `3px solid ${color}` }}><div className="n" style={{ fontSize: 17 }}>{v}</div><div className="l">{l}</div></div>
                ))}
              </div>
            </div>
          </Card>
        ))}
      </div>
      {lift ? <div className="alertbox info" style={{ marginBottom: 16 }}>Personalisation converts <b>{lift > 0 ? '+' : ''}{lift.toFixed(0)}%</b> {lift > 0 ? 'better' : 'worse'} than the control group over this period.</div> : null}
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: 16 }}>
        <Card>
          <CardHead title="Top searches" sub="What shoppers type" />
          <div className="card-b flush">
            <table className="tbl">
              <tbody>
                {d.searches.map((s, i) => <tr key={i}><td><b>{s.term}</b></td><td style={{ textAlign: 'right' }}>{s.n}×</td><td style={{ textAlign: 'right' }} className="small muted">{s.results} results</td></tr>)}
                {!d.searches.length ? <tr><td><div className="empty small">No searches tracked yet.</div></td></tr> : null}
              </tbody>
            </table>
          </div>
        </Card>
        <Card>
          <CardHead title="Searches with no results" sub="Stock these and you win the sale" />
          <div className="card-b flush">
            <table className="tbl">
              <tbody>
                {d.empty.map((s, i) => <tr key={i}><td><b>{s.term}</b></td><td style={{ textAlign: 'right' }}>{s.n}×</td></tr>)}
                {!d.empty.length ? <tr><td><div className="empty small">Nothing — every search finds something.</div></td></tr> : null}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <Card>
          <CardHead title="Bought together" sub="Pairs in the same order — cross-sell candidates" />
          <div className="card-b flush">
            <table className="tbl">
              <tbody>
                {d.pairs.map((p, i) => (
                  <tr key={i}><td><span style={{ fontWeight: 600 }}>{p.a}</span> <span className="muted">+</span> <span style={{ fontWeight: 600 }}>{p.b}</span></td><td style={{ textAlign: 'right' }}>{p.n} orders</td></tr>
                ))}
                {!d.pairs.length ? <tr><td><div className="empty small">Needs more orders to learn from.</div></td></tr> : null}
              </tbody>
            </table>
          </div>
        </Card>
        <Card>
          <CardHead title="When shoppers visit" sub="Day × hour, local time" />
          <div className="card-b" style={{ overflowX: 'auto' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '30px repeat(24, 1fr)', gap: 2, minWidth: 560 }}>
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day, dIdx) => (
                <React.Fragment key={day}>
                  <div className="small muted" style={{ fontSize: 10 }}>{day}</div>
                  {Array.from({ length: 24 }, (_, h) => {
                    const n = heat.get(`${dIdx}-${h}`) ?? 0;
                    return <div key={h} title={`${day} ${h}:00 — ${n} events`} style={{ height: 14, borderRadius: 2, background: n ? `rgba(37,99,235,${0.15 + 0.85 * (n / maxHeat)})` : '#f1f5f9' }} />;
                  })}
                </React.Fragment>
              ))}
            </div>
          </div>
        </Card>
      </div>
      {d.strategies.length ? (
        <Card style={{ marginTop: 16 }}>
          <CardHead title="Recommendation strategies" sub="Which placements and strategies earn their keep" />
          <div className="card-b flush">
            <table className="tbl">
              <thead><tr><th>Placement</th><th>Strategy</th><th style={{ textAlign: 'right' }}>Views</th><th style={{ textAlign: 'right' }}>Clicks</th><th style={{ textAlign: 'right' }}>Carts</th><th style={{ textAlign: 'right' }}>Orders</th></tr></thead>
              <tbody>
                {d.strategies.map((s, i) => (
                  <tr key={i}><td>{s.placement}</td><td><Badge v="linked" text={s.strategy} /></td><td style={{ textAlign: 'right' }}>{s.views}</td><td style={{ textAlign: 'right' }}>{s.clicks}</td><td style={{ textAlign: 'right' }}>{s.carts}</td><td style={{ textAlign: 'right' }}>{s.orders}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}
    </>
  );
}

function SettingsTab() {
  const toast = useToast();
  const [v, setV] = useState<{ holdoutPercent: number; trackSignals: boolean; keepDays: number } | null>(null);
  useEffect(() => { api<typeof v>('/api/admin/settings/intelligence').then((x) => setV(x as never)); }, []);
  if (!v) return <Spinner />;
  return (
    <Card style={{ maxWidth: 560 }}>
      <CardHead title="Intelligence settings" />
      <div className="card-b">
        <label className="chk" style={{ marginBottom: 12 }}><input type="checkbox" checked={v.trackSignals} onChange={(e) => setV({ ...v, trackSignals: e.target.checked })} />
          <span><b>Track shopper signals</b><small>Views, searches and clicks that power the analytics. Turn off for maximum privacy.</small></span></label>
        <Field label="Holdout %" hint="Share of visitors kept on the unpersonalised shop as the control group."><In type="number" value={String(v.holdoutPercent)} onChange={(e) => setV({ ...v, holdoutPercent: +e.target.value })} /></Field>
        <Field label="Keep signals for (days)" hint="Older signals are pruned automatically."><In type="number" value={String(v.keepDays)} onChange={(e) => setV({ ...v, keepDays: +e.target.value })} /></Field>
        <Btn icon="check" onClick={async () => {
          try { await put('/api/admin/settings/intelligence', v); toast('Saved'); } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); }
        }}>Save</Btn>
      </div>
    </Card>
  );
}

export default function Intelligence({ tab }: { tab?: string }) {
  if (tab === 'offers') return <Records type="offer" title="Offers" crumb="Intelligence" singular="offer" fields={[
    { key: 'percent', label: 'Discount %', kind: 'number', half: true },
    { key: 'segment', label: 'Segment', kind: 'select', options: [['all', 'Everyone'], ['new', 'New visitors'], ['returning', 'Returning customers'], ['abandoned', 'Abandoned carts']], half: true },
    { key: 'placement', label: 'Placement', kind: 'select', options: [['banner', 'Top banner'], ['popup', 'Pop-up'], ['checkout', 'Checkout']], half: true },
    { key: 'message', label: 'Message' },
    { key: 'starts', label: 'Starts', half: true },
    { key: 'ends', label: 'Ends', half: true },
  ]} />;
  if (tab === 'settings') return (<><PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, 'Intelligence']} title="Intelligence settings" /><SettingsTab /></>);
  return (<><PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>]} title="Intelligence Engine" /><DashboardTab /></>);
}
