import React, { useEffect, useState } from 'react';
import { api, del, post, put } from '../api';
import { Link, useRouter } from '../app';
import { Badge, Btn, Card, CardHead, Confirm, copy, DataTable, Field, In, KV, Modal, PageHead, Sel, Spinner, Ta, useToast } from '../ui';
import Icon from '../icons';

interface Lane { id: string; name: string; enabled: boolean; linked: number; paused: { until: number; reason: string } | null }
interface Status {
  counts: Record<string, number>; fullPassHours: number; running: boolean;
  lastRun: { at: string; trigger: string; ms: number; imported: number; pages: number; matched: number; refreshed: number; errors: number } | null;
  sources: Lane[];
}
interface Settings {
  autoRun: boolean; autoLinkScore: number; ignoreBelowScore: number; refreshHours: number; requestsPerMinute: number;
  matchExisting: boolean; refreshLinked: boolean; overwriteNames: boolean; overwriteDescriptions: boolean; checkBeforeOrder: boolean;
  imageSize: string; imagesPerProduct: number; maxOptions: number; publishImported: boolean;
  zarToUsd: number; markupPercent: number; vendorMarkups: Record<string, number | null>; rounding: string; useListPrice: boolean;
  takealotApi: string; vendors: Record<string, { enabled: boolean }>; demoFallback: boolean;
}
interface LinkRow { id: number; source: string; url: string; kind: string; total: number | null; found: number; imported: number; status: string; error: string | null; attempts: number; max_products: number | null; category: string | null; created_at: string }
interface Problem { id: number; source: string; item: string; problem: string; product_id: number | null; created_at: string }
interface Overview { status: Status; settings: Settings; automatic: number; cronKey: string | null; links: LinkRow[]; problems: Problem[] }

const VENDOR_COLORS: Record<string, string> = { takealot: '#0b79bf', woolworths: '#111', mrp: '#e3007e', game: '#ed1c24' };
const when = (v: string) => new Date(v.includes('T') ? v : v.replace(' ', 'T') + 'Z').toLocaleString();

function useOverview() {
  const [data, setData] = useState<Overview | null>(null);
  const load = () => api<Overview>('/api/admin/scraper').then(setData).catch(() => {});
  useEffect(() => { load(); const t = setInterval(load, 6000); return () => clearInterval(t); }, []);
  return { data, reload: load };
}

// ---------------- overview tab ----------------
function OverviewTab({ data, reload }: { data: Overview; reload: () => void }) {
  const toast = useToast();
  const { status } = data;
  const c = status.counts;
  const tiles: [string, number, string][] = [
    ['Linked & refreshing', c.linked, '#16a34a'], ['Import links in queue', c.queued, '#2563eb'], ['Waiting to be matched', c.waiting, '#7c3aed'],
    ['Matches to review', c.review, '#d97706'], ['Need more detail', c.details, '#0891b2'], ['No match found', c.nomatch, '#64748b'],
    ['Unavailable at retailer', c.unavailable, '#dc2626'], ['Errors', c.errors, '#b91c1c'],
  ];
  return (
    <>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 16 }}>
        {status.sources.map((s) => (
          <div key={s.id} className="card" style={{ padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="vendor-color" style={{ background: VENDOR_COLORS[s.id] }} />
              <b>{s.name}</b>
              <div className="spacer" />
              {!s.enabled ? <Badge v="disabled" /> : s.paused ? <Badge v="blocked" text="paused" /> : <Badge v="ok" text="ready" />}
            </div>
            <div className="small muted" style={{ marginTop: 8, lineHeight: 1.5 }}>
              {s.paused ? <span style={{ color: 'var(--red)' }}>{s.paused.reason} — resumes {new Date(s.paused.until).toLocaleTimeString()}</span>
                : !s.enabled ? 'Turned off in settings'
                : `${s.linked} products linked`}
            </div>
          </div>
        ))}
      </div>

      <div className="grid" style={{ gridTemplateColumns: '2fr 1fr' }}>
        <Card>
          <CardHead title="Pipeline">
            {status.running
              ? <span className="badge b-blue"><span className="spin" style={{ width: 10, height: 10, borderWidth: 1.5 }} /> Running now</span>
              : <Btn sm icon="bolt" onClick={async () => { const r = await post<{ started: boolean }>('/api/admin/scraper/run'); toast(r.started ? 'Scraper started' : 'Already running'); setTimeout(reload, 800); }}>Run now</Btn>}
            {c.errors ? <Btn sm kind="ghost" icon="reload" onClick={async () => { await post('/api/admin/scraper/retry'); toast('Errors re-queued, pauses lifted'); reload(); }}>Retry errors</Btn> : null}
          </CardHead>
          <div className="card-b">
            <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
              {tiles.map(([l, v, color]) => (
                <div key={l} className="stat mini" style={{ borderTop: `3px solid ${color}` }}>
                  <div className="n">{v}</div>
                  <div className="l">{l}</div>
                </div>
              ))}
            </div>
            {status.lastRun ? (
              <div className="small muted" style={{ marginTop: 14, lineHeight: 1.6 }}>
                Last run {when(status.lastRun.at)} ({status.lastRun.trigger}, {Math.round(status.lastRun.ms / 1000)}s):
                {' '}{status.lastRun.imported} imported, {status.lastRun.pages} pages, {status.lastRun.refreshed} prices refreshed, {status.lastRun.matched} matched
                {status.lastRun.errors ? <span style={{ color: 'var(--red)' }}>, {status.lastRun.errors} errors</span> : null}.
                {' '}A full pass over every linked product takes about <b>{status.fullPassHours < 1 ? `${Math.round(status.fullPassHours * 60)} minutes` : `${status.fullPassHours.toFixed(1)} hours`}</b> at the current rate.
              </div>
            ) : <div className="small muted" style={{ marginTop: 14 }}>The scraper hasn't run yet. Press Run now, or turn on automatic running in Settings.</div>}
            <div className="small muted" style={{ marginTop: 8 }}>
              <b>{data.automatic}</b> linked products follow the pricing rule automatically.
            </div>
          </div>
        </Card>
        <Card>
          <CardHead title="Recent problems" sub="What the retailers are telling us" />
          <div className="card-b" style={{ maxHeight: 300, overflowY: 'auto', padding: '8px 16px' }}>
            {data.problems.length ? data.problems.map((p) => (
              <div key={p.id} style={{ padding: '7px 0', borderBottom: '1px solid #f1f5f9', fontSize: 12.5 }}>
                <span className="vendor-color" style={{ background: VENDOR_COLORS[p.source], marginRight: 6 }} />
                <b>{p.item}</b>{p.product_id ? <> · <Link to={`/admin/ecommerce/products/${p.product_id}`}>product {p.product_id}</Link></> : null}
                <div className="muted" style={{ marginTop: 1 }}>{p.problem}</div>
                <div className="muted" style={{ fontSize: 10.5 }}>{when(p.created_at)}</div>
              </div>
            )) : <div className="empty small">No problems — everything is flowing.</div>}
          </div>
        </Card>
      </div>
    </>
  );
}

// ---------------- links tab ----------------
function LinksTab({ data, reload }: { data: Overview; reload: () => void }) {
  const toast = useToast();
  const [links, setLinks] = useState('');
  const [max, setMax] = useState('');
  const [cat, setCat] = useState('');
  const [cats, setCats] = useState<{ id: number; title: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [delLink, setDelLink] = useState<LinkRow | null>(null);
  const [result, setResult] = useState<{ added: number; failed: { url: string; error: string }[] } | null>(null);
  useEffect(() => { api<{ categories: { id: number; title: string; parent_id: number | null }[] }>('/api/admin/lookups').then((r) => setCats(r.categories)); }, []);
  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(360px, 430px) 1fr', alignItems: 'start' }}>
      <Card>
        <CardHead title="Add scrape links" sub="One URL per line, straight from your browser" />
        <div className="card-b">
          <div className="alertbox info"><Icon name="info" size={16} /><span>Any Takealot, Woolworths or Mr Price link works — a search, a category, a brand page, or a single product. The engine detects the retailer itself and imports in batches until the link is exhausted.</span></div>
          <Field label="Links"><Ta rows={7} value={links} onChange={(e) => setLinks(e.target.value)} placeholder={'https://www.takealot.com/all?_sb=1&_r=1&_si=…\nhttps://www.game.co.za/l/search/?t=hdmi cable\nhttps://www.woolworths.co.za/cat/Food/_/N-…\nhttps://www.takealot.com/some-product/PLID12345'} /></Field>
          <div className="row2">
            <Field label="Stop after (optional)" hint="Max products per link. Empty = the whole listing."><In type="number" value={max} onChange={(e) => setMax(e.target.value)} placeholder="e.g. 50" /></Field>
            <Field label="File under category">
              <Sel value={cat} onChange={(e) => setCat(e.target.value)}>
                <option value="">— none —</option>
                {cats.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </Sel>
            </Field>
          </div>
          <Btn icon="plus" disabled={busy || !links.trim()} onClick={async () => {
            setBusy(true);
            setResult(null);
            try {
              const r = await post<{ added: number; failed: { url: string; error: string }[] }>('/api/admin/scraper/links', { links, max: max || undefined, categoryId: cat || undefined });
              setResult(r);
              if (r.added) { setLinks(''); toast(`${r.added} link${r.added > 1 ? 's' : ''} queued`); }
              if (r.failed.length && !r.added) toast('No usable links', true);
              reload();
            } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); } finally { setBusy(false); }
          }}>{busy ? 'Checking links…' : 'Queue for scraping'}</Btn>
          {result ? (
            <div style={{ marginTop: 12 }}>
              {result.failed.map((f, i) => (
                <div key={i} className="alertbox err" style={{ marginBottom: 6 }}><Icon name="alert" size={15} /><span><b className="mono" style={{ fontSize: 11 }}>{f.url.slice(0, 60)}</b><br />{f.error}</span></div>
              ))}
              {result.added ? <div className="alertbox info" style={{ marginBottom: 0 }}><Icon name="check" size={15} />{result.added} queued — they'll import on the next run. Press <b>Run now</b> on the Overview tab to start immediately.</div> : null}
            </div>
          ) : null}
        </div>
      </Card>
      <Card>
        <CardHead title="Queued & tracked links" sub={`Newest first — categories keep re-importing new arrivals`}><Btn kind="ghost" sm icon="reload" onClick={reload} /></CardHead>
        <div className="card-b flush">
          <table className="tbl">
            <thead><tr><th>Link</th><th>Kind</th><th>Progress</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {data.links.map((l) => (
                <tr key={l.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <span className="vendor-color" style={{ background: VENDOR_COLORS[l.source] }} />
                      <div style={{ minWidth: 0 }}>
                        <a href={l.url} target="_blank" rel="noreferrer" className="small" style={{ display: 'block', maxWidth: 330, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.url}</a>
                        <div className="small muted">#{l.id}{l.category ? ` · filed under ${l.category}` : ''}{l.max_products ? ` · max ${l.max_products}` : ''}</div>
                      </div>
                    </div>
                  </td>
                  <td><Badge v={l.kind === 'product' ? 'review' : 'linked'} text={l.kind} /></td>
                  <td className="small">
                    {l.kind === 'product' ? '—' : <>{l.found}{l.total ? `/${l.total}` : ''} found · {l.imported} in</>}
                    {l.total && l.found ? <div className="progress" style={{ width: 90, marginTop: 4 }}><div style={{ width: `${Math.min(100, (100 * l.found) / l.total)}%` }} /></div> : null}
                  </td>
                  <td><span title={l.error ?? ''}><Badge v={l.status} text={l.status === 'error' ? `error${l.attempts ? ` ×${l.attempts}` : ''}` : l.status} /></span>{l.error ? <div className="small muted" style={{ maxWidth: 180 }}>{l.error}</div> : null}</td>
                  <td style={{ textAlign: 'right' }}><Btn kind="danger-ghost" sm icon="trash" title="Remove link (imported products stay)" onClick={() => setDelLink(l)} /></td>
                </tr>
              ))}
              {!data.links.length ? <tr><td colSpan={5}><div className="empty">Nothing queued yet — paste links on the left.</div></td></tr> : null}
            </tbody>
          </table>
        </div>
      </Card>
      {delLink ? <Confirm title="Remove link" danger message={<>Stop scraping <span className="mono small">{delLink.url.slice(0, 90)}</span>? Products already imported are kept.</>}
        onCancel={() => setDelLink(null)} onConfirm={async () => {
          try { await del(`/api/admin/scraper/links/${delLink.id}`); toast('Link removed'); setDelLink(null); reload(); } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); }
        }} /> : null}
    </div>
  );
}

// ---------------- matches tab ----------------
function MatchesTab() {
  const toast = useToast();
  const [rows, setRows] = useState<never[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const load = (p = page) => api<{ rows: never[]; total: number }>(`/api/admin/scraper/matches?page=${p}&per=12`).then((r) => { setRows(r.rows); setTotal(r.total); });
  useEffect(() => { load(1); }, []);
  const decide = async (ids: number[], accept: boolean) => {
    await post('/api/admin/scraper/matches', { ids, accept });
    toast(accept ? 'Match accepted — product is now linked' : 'Match rejected');
    setRows((rs) => rs!.filter((r) => !ids.includes((r as { id: number }).id)));
    setTotal((t) => t - ids.length);
  };
  if (!rows) return <Spinner />;
  return (
    <Card>
      <CardHead title="Matches waiting for review" sub="The engine found these retailer products but isn't confident enough to link them itself" />
      <div className="card-b flush">
        {!rows.length ? <div className="empty">Nothing to review — the queue is clear.</div> : (
          <table className="tbl">
            <thead><tr><th>Our product</th><th></th><th>Retailer match</th><th style={{ textAlign: 'right' }}>Score</th><th style={{ textAlign: 'right' }}>Decision</th></tr></thead>
            <tbody>
              {rows.map((r) => {
                const m = r as never as { id: number; name: string; price: number; image: string | null; match: { source: string; score: number; title: string; priceZAR: number | null; url: string; image: string | null } };
                return (
                  <tr key={m.id}>
                    <td style={{ width: '32%' }}>
                      <div style={{ display: 'flex', gap: 9, alignItems: 'center' }}>
                        {m.image ? <img src={m.image} className="imgbox" alt="" /> : <div className="imgbox" />}
                        <div><Link to={`/admin/ecommerce/products/${m.id}`} style={{ fontWeight: 600 }}>{m.name}</Link><div className="small muted">selling at ${m.price?.toFixed(2)}</div></div>
                      </div>
                    </td>
                    <td style={{ color: '#94a3b8' }}><Icon name="chevR" size={16} /></td>
                    <td style={{ width: '36%' }}>
                      <div style={{ display: 'flex', gap: 9, alignItems: 'center' }}>
                        {m.match.image ? <img src={m.match.image} className="imgbox" alt="" /> : <div className="imgbox" />}
                        <div style={{ minWidth: 0 }}>
                          <a href={m.match.url} target="_blank" rel="noreferrer" style={{ fontWeight: 600, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.match.title}</a>
                          <div className="small muted"><span className="vendor-color" style={{ background: VENDOR_COLORS[m.match.source], marginRight: 5 }} />{m.match.source}{m.match.priceZAR ? ` · R${m.match.priceZAR}` : ''}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}><Badge v={m.match.score >= 75 ? 'linked' : 'review'} text={`${m.match.score}%`} /></td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end' }}>
                        <Btn kind="success" sm icon="check" onClick={() => decide([m.id], true)}>Accept</Btn>
                        <Btn kind="danger-ghost" sm icon="x" onClick={() => decide([m.id], false)}>Reject</Btn>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {total > rows.length ? (
          <div className="pager"><span>{total} in the queue</span><div className="spacer" />
            <Btn kind="ghost" sm icon="chevL" disabled={page <= 1} onClick={() => { setPage(page - 1); load(page - 1); }} />
            <span>{page}</span>
            <Btn kind="ghost" sm icon="chevR" onClick={() => { setPage(page + 1); load(page + 1); }} />
          </div>
        ) : null}
      </div>
    </Card>
  );
}

// ---------------- settings tab ----------------
function SettingsTab({ data, reload }: { data: Overview; reload: () => void }) {
  const toast = useToast();
  const [v, setV] = useState<Settings>(data.settings);
  const [busy, setBusy] = useState(false);
  const s = v;
  const set = (k: string, val: unknown) => setV((x) => ({ ...x, [k]: val }) as Settings);
  const num = (id: keyof Settings) => Number(s[id]);
  const host = location.origin;
  const cronLine = `curl -X POST -H "x-cron-key: ${data.cronKey ?? '…'}" ${host}/api/cron/scrape`;
  const save = async () => {
    setBusy(true);
    try {
      const body: Record<string, unknown> = {
        autoRun: s.autoRun, autoLinkScore: num('autoLinkScore'), ignoreBelowScore: num('ignoreBelowScore'), refreshHours: num('refreshHours'),
        requestsPerMinute: num('requestsPerMinute'), imagesPerProduct: num('imagesPerProduct'), maxOptions: num('maxOptions'),
        matchExisting: s.matchExisting, refreshLinked: s.refreshLinked, overwriteNames: s.overwriteNames, overwriteDescriptions: s.overwriteDescriptions,
        checkBeforeOrder: s.checkBeforeOrder, publishImported: s.publishImported, imageSize: s.imageSize,
        zarToUsd: num('zarToUsd'), markupPercent: num('markupPercent'), vendorMarkups: s.vendorMarkups, rounding: s.rounding, useListPrice: s.useListPrice,
        takealotApi: s.takealotApi, vendors: s.vendors, demoFallback: s.demoFallback,
      };
      const r = await put<{ repriced: number; backup: string | null }>('/api/admin/scraper/settings', body);
      toast(r.repriced ? `Saved — ${r.repriced} linked prices re-applied (backup ${r.backup})` : 'Settings saved');
      reload();
    } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); } finally { setBusy(false); }
  };
  return (
    <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', alignItems: 'start' }}>
      <div className="grid" style={{ gap: 16 }}>
        <Card>
          <CardHead title="Pricing rule" sub="The lifeline — how a rand price becomes your selling price" />
          <div className="card-b">
            <div className="alertbox info" style={{ marginBottom: 12 }}><Icon name="info" size={15} /><span className="mono" style={{ fontSize: 12 }}>USD = ZAR ÷ rate × (1 + markup%) — then rounded. Changing anything here instantly re-prices every linked product (a backup is saved first).</span></div>
            <div className="row3">
              <Field label="Rand per $1" hint="ZAR/USD exchange rate"><In type="number" step="any" value={String(s.zarToUsd)} onChange={(e) => set('zarToUsd', +e.target.value)} /></Field>
              <Field label="Default markup %" hint="Your margin on the retailer price"><In type="number" step="any" value={String(s.markupPercent)} onChange={(e) => set('markupPercent', +e.target.value)} /></Field>
              <Field label="Round prices">
                <Sel value={s.rounding} onChange={(e) => set('rounding', e.target.value)} options={[['cent', 'Cents — $12.34'], ['whole', 'Whole — $12'], ['up99', 'Up to .99 — $12.99'], ['up95', 'Up to .95 — $12.95'], ['up5', 'Up to next $5 — $15']]} />
              </Field>
            </div>
            <div className="row3">
              {(['takealot', 'woolworths', 'mrp', 'game'] as const).map((vd) => (
                <Field key={vd} label={<span style={{ textTransform: 'capitalize' }}>{{ takealot: 'Takealot', woolworths: 'Woolworths', mrp: 'Mr Price', game: 'Game' }[vd]} markup %</span>}>
                  <In type="number" step="any" placeholder={`${s.markupPercent} (default)`} value={s.vendorMarkups?.[vd] ?? ''} onChange={(e) => set('vendorMarkups', { ...s.vendorMarkups, [vd]: e.target.value === '' ? null : +e.target.value })} />
                </Field>
              ))}
              <div />
            </div>
            <label className="chk"><input type="checkbox" checked={!!s.useListPrice} onChange={(e) => set('useListPrice', e.target.checked)} />
              <span><b>Use list price</b><small>The retailer's crossed-out price becomes your regular price, making the real price look like a discount. Turn off to sell at a plain markup.</small></span></label>
          </div>
        </Card>
        <Card>
          <CardHead title="Scraping behaviour" />
          <div className="card-b">
            <label className="chk" style={{ marginBottom: 8 }}><input type="checkbox" checked={!!s.autoRun} onChange={(e) => set('autoRun', e.target.checked)} />
              <span><b>Run automatically</b><small>Every minute the server spends up to 50 seconds importing, matching and refreshing in the background.</small></span></label>
            <div className="row2">
              <Field label="Requests / minute / retailer" hint="Politeness throttle. Lower this if a retailer starts blocking you."><In type="number" value={String(s.requestsPerMinute)} onChange={(e) => set('requestsPerMinute', +e.target.value)} /></Field>
              <Field label="Refresh prices every (hours)" hint="How fresh each linked price is kept."><In type="number" value={String(s.refreshHours)} onChange={(e) => set('refreshHours', +e.target.value)} /></Field>
            </div>
            <div className="row2">
              <Field label="Images per product"><In type="number" value={String(s.imagesPerProduct)} onChange={(e) => set('imagesPerProduct', +e.target.value)} /></Field>
              <Field label="Max option combinations" hint="Colour × size lookups per product. 0 skips variants."><In type="number" value={String(s.maxOptions)} onChange={(e) => set('maxOptions', +e.target.value)} /></Field>
            </div>
            <Field label="Image quality">
              <Sel value={s.imageSize} onChange={(e) => set('imageSize', e.target.value)} options={[['pdpl', 'Large (pdpl)'], ['pdpxl', 'Extra large (pdpxl)'], ['zoom', 'Zoom — biggest']]} />
            </Field>
          </div>
        </Card>
      </div>
      <div className="grid" style={{ gap: 16 }}>
        <Card>
          <CardHead title="Matching & linking" />
          <div className="card-b">
            <div className="row2">
              <Field label="Auto-link score" hint="Matches this confident (of 100) link themselves."><In type="number" value={String(s.autoLinkScore)} onChange={(e) => set('autoLinkScore', +e.target.value)} /></Field>
              <Field label="Ignore below" hint="Weaker matches are discarded; between the two they wait for your review."><In type="number" value={String(s.ignoreBelowScore)} onChange={(e) => set('ignoreBelowScore', +e.target.value)} /></Field>
            </div>
            <label className="chk"><input type="checkbox" checked={!!s.publishImported} onChange={(e) => set('publishImported', e.target.checked)} />
              <span><b>Publish imports immediately</b><small>Off = imports land as drafts for you to check first.</small></span></label>
            <label className="chk"><input type="checkbox" checked={!!s.matchExisting} onChange={(e) => set('matchExisting', e.target.checked)} />
              <span><b>Match existing unlinked products</b><small>Products you added by hand in the house store get searched for on the retailers.</small></span></label>
            <label className="chk"><input type="checkbox" checked={!!s.refreshLinked} onChange={(e) => set('refreshLinked', e.target.checked)} />
              <span><b>Refresh linked products</b><small>Keep prices, stock and availability in step with the retailer.</small></span></label>
            <label className="chk"><input type="checkbox" checked={!!s.overwriteNames} onChange={(e) => set('overwriteNames', e.target.checked)} />
              <span><b>Let the retailer overwrite names</b><small>Usually off — your edited names win.</small></span></label>
            <label className="chk"><input type="checkbox" checked={!!s.overwriteDescriptions} onChange={(e) => set('overwriteDescriptions', e.target.checked)} />
              <span><b>Let the retailer overwrite descriptions</b><small>Usually off — your edited descriptions win. Empty ones are always filled.</small></span></label>
            <label className="chk"><input type="checkbox" checked={!!s.checkBeforeOrder} onChange={(e) => set('checkBeforeOrder', e.target.checked)} />
              <span><b>Re-check stock before taking an order</b><small>One last look at the retailer before money changes hands.</small></span></label>
          </div>
        </Card>
        <Card>
          <CardHead title="Retailers" />
          <div className="card-b">
            {(['takealot', 'woolworths', 'mrp', 'game'] as const).map((vd) => (
              <label key={vd} className="chk"><input type="checkbox" checked={s.vendors?.[vd]?.enabled !== false} onChange={(e) => set('vendors', { ...s.vendors, [vd]: { enabled: e.target.checked } })} />
                <span><span className="vendor-color" style={{ background: VENDOR_COLORS[vd], marginRight: 2 }} /> <b>{{ takealot: 'Takealot', woolworths: 'Woolworths', mrp: 'Mr Price', game: 'Game' }[vd]}</b></span></label>
            ))}
            <Field label="Takealot API version" hint="Only change this if Takealot retires the current one."><In value={s.takealotApi} onChange={(e) => set('takealotApi', e.target.value)} /></Field>
            <label className="chk"><input type="checkbox" checked={!!s.demoFallback} onChange={(e) => set('demoFallback', e.target.checked)} />
              <span><b>Show demo products when a retailer is unreachable</b><small>Storefront-only safety net. The admin catalogue is never affected.</small></span></label>
          </div>
        </Card>
        {data.cronKey ? (
          <Card>
            <CardHead title="External cron" sub="For hosts that put the server to sleep" />
            <div className="card-b">
              <div className="darkbox" style={{ marginBottom: 8 }}>{cronLine}</div>
              <Btn kind="ghost" sm icon="copy" onClick={() => copy(cronLine, toast)}>Copy</Btn>
              <div className="hint" style={{ marginTop: 8 }}>The key is only visible to users with manage access. Call it at most once a minute; the settings above govern what each run does.</div>
            </div>
          </Card>
        ) : null}
      </div>
      <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
        <Btn icon="check" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save settings'}</Btn>
      </div>
    </div>
  );
}

// ---------------- page ----------------
export default function Scraper({ initialTab }: { initialTab?: string }) {
  const [tab, setTab] = useState(initialTab ?? 'overview');
  const { data, reload } = useOverview();
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, 'Ecommerce']} title="Product Scraper" />
      <div className="alertbox info">
        <Icon name="info" size={16} />
        <span>Everything the scraper imports publishes under the platform's own store, <b>Global Space Web</b>, priced by the rule in Settings. Independent vendors publish their own products by hand — this engine never touches them.</span>
      </div>
      <div className="tabs">
        {[['overview', 'Overview'], ['links', 'Scrape links'], ['matches', `Matches${data?.status.counts.review ? ` (${data.status.counts.review})` : ''}`], ['settings', 'Settings']].map(([k, l]) => (
          <button key={k} className={`tab${tab === k ? ' on' : ''}`} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {!data ? <Spinner /> : tab === 'overview' ? <OverviewTab data={data} reload={reload} /> : tab === 'links' ? <LinksTab data={data} reload={reload} /> : tab === 'matches' ? <MatchesTab /> : <SettingsTab data={data} reload={reload} />}
    </>
  );
}
