import React, { useEffect, useState } from 'react';
import { api, post } from '../api';
import { Link } from '../app';
import { Badge, Btn, Card, CardHead, Confirm, Field, In, PageHead, Sel, useToast } from '../ui';
import Icon from '../icons';

interface Sample { id: number; name: string; variation: string | null; price: number; sale_price: number | null; new_price: number; new_sale_price: number | null }
interface Preview { products: number; variations: number; changing: number; missing: number; zero: number; linked: number; sample: Sample[] }
interface Backup { name: string; size: number; created_at: string }
interface Lookups { stores: { id: number; name: string; type: string }[]; categories: { id: number; title: string; parent_id: number | null }[]; brands: string[]; sources: { id: string; name: string }[] }

const fmt = (n: number | null) => (n == null ? '—' : `$${Number(n).toFixed(2)}`);
const when = (v: string) => new Date(v).toLocaleString();

const ACTIONS: [string, string, string][] = [
  ['percent', 'Change by a percentage', '+10 raises everything a tenth; −5 discounts.'],
  ['amount', 'Change by a fixed amount', '+2 adds two dollars; −2 subtracts.'],
  ['set', 'Set one price everywhere', 'Dangerous — every product gets the same price.'],
  ['sale', 'Put on sale (% off)', 'Keeps the regular price and sets a sale price below it.'],
  ['clear_sale', 'End all sales', 'Removes sale prices in the selection.'],
  ['reset', 'Reset to the automatic pricing rule', 'Undo every manual and bulk adjustment on scraper-linked products.'],
];

export default function BulkPrices() {
  const toast = useToast();
  const [lookups, setLookups] = useState<Lookups | null>(null);
  const [backups, setBackups] = useState<Backup[]>([]);
  const [scope, setScope] = useState('all');
  const [o, setO] = useState({ storeId: '', categoryId: '', brand: '', source: '', name: '', min: '', max: '', ids: '', includeVendors: false });
  const [act, setAct] = useState({ action: 'percent', value: 10, target: 'both', rounding: 'cent', follow: 'follow' });
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [restoreFile, setRestoreFile] = useState<string | null>(null);
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState('');

  useEffect(() => {
    api<Lookups>('/api/admin/lookups').then(setLookups);
    api<{ backups: Backup[] }>('/api/admin/pricing/backups').then((r) => setBackups(r.backups));
  }, []);

  const body = () => ({
    scope, includeVendors: o.includeVendors,
    storeId: o.storeId || undefined, categoryId: o.categoryId || undefined, brand: o.brand || undefined, source: o.source || undefined,
    name: o.name || undefined, min: o.min || undefined, max: o.max || undefined, ids: o.ids || undefined,
    action: act.action, value: act.value, target: act.target, rounding: act.rounding, follow: act.follow,
  });

  const runPreview = async () => {
    setBusy(true);
    setPreview(null);
    try {
      const p = await post<Preview>('/api/admin/pricing/preview', body());
      setPreview(p);
      if (!p.changing) toast('Nothing would change with these settings', true);
    } catch (e) { toast(e instanceof Error ? e.message : 'Preview failed', true); } finally { setBusy(false); }
  };

  const apply = async () => {
    setBusy(true);
    try {
      const r = await post<{ updated: number; missing: number; backup: string }>('/api/admin/pricing/apply', body());
      toast(`${r.updated} prices updated — backup saved as ${r.backup}`);
      setPreview(null);
      setConfirming(false);
      api<{ backups: Backup[] }>('/api/admin/pricing/backups').then((x) => setBackups(x.backups));
    } catch (e) { toast(e instanceof Error ? e.message : 'Apply failed', true); } finally { setBusy(false); }
  };

  const catOptions = (cats: Lookups['categories']) => {
    const byParent = new Map<number | null, typeof cats>();
    cats.forEach((c) => byParent.set(c.parent_id, [...(byParent.get(c.parent_id) ?? []), c]));
    const out: [string, string][] = [];
    const walk = (parent: number | null, depth: number) => (byParent.get(parent) ?? []).sort((a, b) => a.title.localeCompare(b.title)).forEach((c) => {
      out.push([String(c.id), `${'— '.repeat(depth)}${c.title}`]);
      walk(c.id, depth + 1);
    });
    walk(null, 0);
    return out;
  };

  const scopeSummary = () => {
    if (!lookups) return '';
    const base = scope === 'all' ? (o.includeVendors ? 'every product in every store' : 'every product in Global Space Web')
      : scope === 'store' ? `products in ${lookups.stores.find((s) => String(s.id) === o.storeId)?.name ?? '…'}`
      : scope === 'category' ? `products in “${lookups.categories.find((c) => String(c.id) === o.categoryId)?.title ?? '…'}” and its child categories`
      : scope === 'brand' ? `products branded “${o.brand}”`
      : scope === 'source' ? `products linked to ${lookups.sources.find((s) => s.id === o.source)?.name}`
      : scope === 'name' ? `products with “${o.name}” in the name`
      : scope === 'range' ? `products priced ${o.min ? `from $${o.min}` : ''}${o.min && o.max ? ' ' : ''}${o.max ? `up to $${o.max}` : ''}`
      : 'the products you listed';
    const action = act.action === 'percent' ? `${act.value >= 0 ? '+' : ''}${act.value}%`
      : act.action === 'amount' ? `${act.value >= 0 ? '+' : ''}$${act.value}`
      : act.action === 'set' ? `set to $${act.value}`
      : act.action === 'sale' ? `${act.value}% off sale`
      : act.action === 'clear_sale' ? 'sale prices removed' : 'reset to the automatic rule';
    return `${base} → ${action}`;
  };

  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, 'Ecommerce']} title="Bulk Price Updater" />
      <div className="grid" style={{ gridTemplateColumns: 'minmax(370px, 430px) 1fr', alignItems: 'start' }}>
        <div className="grid" style={{ gap: 16 }}>
          <Card>
            <CardHead title="1 · Which products?" />
            <div className="card-b">
              <Field label="Selection">
                <Sel value={scope} onChange={(e) => { setScope(e.target.value); setPreview(null); }} options={[
                  ['all', 'Everything in the house store'], ['store', 'A specific store'], ['category', 'A category (children included)'],
                  ['brand', 'One brand'], ['source', 'Everything from one retailer'], ['name', 'Names containing a word'],
                  ['range', 'A price range'], ['ids', 'A list of product IDs / SKUs'],
                ]} />
              </Field>
              {scope === 'all' ? (
                <label className="chk"><input type="checkbox" checked={o.includeVendors} onChange={(e) => setO({ ...o, includeVendors: e.target.checked })} />
                  <span><b>Include independent vendors' products</b><small>Off by default — vendors manage their own prices. Tick only for deliberate marketplace-wide changes.</small></span></label>
              ) : null}
              {scope === 'store' && lookups ? (
                <Field label="Store"><Sel value={o.storeId} onChange={(e) => setO({ ...o, storeId: e.target.value })}><option value="">— choose —</option>{lookups.stores.map((s) => <option key={s.id} value={s.id}>{s.name}{s.type === 'platform' ? ' (house store)' : ''}</option>)}</Sel></Field>
              ) : null}
              {scope === 'category' && lookups ? (
                <Field label="Category" hint="Everything inside child categories is included automatically.">
                  <Sel value={o.categoryId} onChange={(e) => setO({ ...o, categoryId: e.target.value })}><option value="">— choose —</option>{catOptions(lookups.categories).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Sel>
                </Field>
              ) : null}
              {scope === 'brand' && lookups ? (
                <Field label="Brand"><input className="in" list="brand-list" value={o.brand} onChange={(e) => setO({ ...o, brand: e.target.value })} placeholder="Start typing…" /><datalist id="brand-list">{lookups.brands.slice(0, 300).map((b) => <option key={b} value={b} />)}</datalist></Field>
              ) : null}
              {scope === 'source' && lookups ? (
                <Field label="Retailer"><Sel value={o.source} onChange={(e) => setO({ ...o, source: e.target.value })}><option value="">— choose —</option>{lookups.sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Sel></Field>
              ) : null}
              {scope === 'name' ? <Field label="Word in the name"><In value={o.name} onChange={(e) => setO({ ...o, name: e.target.value })} placeholder="e.g. headphones" /></Field> : null}
              {scope === 'range' ? (
                <div className="row2">
                  <Field label="Min price ($)"><In type="number" step="any" value={o.min} onChange={(e) => setO({ ...o, min: e.target.value })} /></Field>
                  <Field label="Max price ($)"><In type="number" step="any" value={o.max} onChange={(e) => setO({ ...o, max: e.target.value })} /></Field>
                </div>
              ) : null}
              {scope === 'ids' ? <Field label="IDs or SKUs" hint="Separated by spaces, commas or new lines."><textarea className="ta" rows={3} value={o.ids} onChange={(e) => setO({ ...o, ids: e.target.value })} placeholder={'102 114 87\nPLID72991810'} /></Field> : null}
            </div>
          </Card>
          <Card>
            <CardHead title="2 · What change?" />
            <div className="card-b">
              <Field label="Action">
                <Sel value={act.action} onChange={(e) => { setAct({ ...act, action: e.target.value }); setPreview(null); }} options={ACTIONS.map(([v, l]) => [v, l] as [string, string])} />
              </Field>
              <div className="hint" style={{ marginTop: -8, marginBottom: 12 }}>{ACTIONS.find(([a]) => a === act.action)?.[2]}</div>
              {!['clear_sale', 'reset'].includes(act.action) ? (
                <div className="row2">
                  <Field label={act.action === 'percent' || act.action === 'sale' ? 'Percent' : 'Amount ($)'}>
                    <In type="number" step="any" value={String(act.value)} onChange={(e) => setAct({ ...act, value: +e.target.value })} />
                  </Field>
                  {['percent', 'amount', 'set'].includes(act.action) ? (
                    <Field label="Apply to">
                      <Sel value={act.target} onChange={(e) => setAct({ ...act, target: e.target.value })} options={[['both', 'Regular & sale prices'], ['regular', 'Regular prices only'], ['sale', 'Sale prices only']]} />
                    </Field>
                  ) : <div />}
                </div>
              ) : null}
              <div className="row2">
                <Field label="Round off to">
                  <Sel value={act.rounding} onChange={(e) => setAct({ ...act, rounding: e.target.value })} options={[['cent', 'Cents — $12.34'], ['whole', 'Whole dollars — $12'], ['up99', 'Just under — $12.99'], ['up95', 'Just under — $12.95'], ['up5', 'Next $5 — $15']]} />
                </Field>
                {!['clear_sale', 'reset'].includes(act.action) ? (
                  <Field label="After refreshing" hint="Scraper-linked products only">
                    <Sel value={act.follow} onChange={(e) => setAct({ ...act, follow: e.target.value })} options={[['follow', 'Keep following retailer prices'], ['fixed', 'Freeze at the new price']]} />
                  </Field>
                ) : <div />}
              </div>
              <Btn style={{ width: '100%', padding: 10 }} icon="prices" disabled={busy || !lookups} onClick={runPreview}>{busy ? 'Calculating…' : 'Preview update'}</Btn>
              <div className="hint" style={{ marginTop: 8, textAlign: 'center' }}>Nothing is written yet — you'll confirm after the preview.</div>
            </div>
          </Card>
          <Card>
            <CardHead title="Restore from a CSV" sub="Apply a prices file directly — e.g. one you edited in a spreadsheet" />
            <div className="card-b">
              {!csvOpen ? <Btn kind="ghost" icon="upload" onClick={() => setCsvOpen(true)}>Open CSV restore</Btn> : (
                <>
                  <Field label="CSV" hint="Header row: product_id,price,sale_price,variation_id,price_factor,sale_factor,price_fixed">
                    <textarea className="ta mono" rows={5} value={csvText} onChange={(e) => setCsvText(e.target.value)} placeholder={'product_id,price,sale_price\n12,19.99,\n15,8.50,7.99'} />
                  </Field>
                  <Btn disabled={busy || !csvText.trim()} onClick={async () => {
                    setBusy(true);
                    try {
                      const p = await post<Preview>('/api/admin/pricing/preview', { action: 'csv', csv: csvText, rounding: 'cent' });
                      if (!confirm(`Apply this CSV? ${p.changing} prices will change.`)) return;
                      const r = await post<{ updated: number; backup: string }>('/api/admin/pricing/apply', { action: 'csv', csv: csvText, rounding: 'cent' });
                      toast(`${r.updated} prices restored from CSV (backup ${r.backup})`);
                      setCsvText('');
                      setCsvOpen(false);
                    } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); } finally { setBusy(false); }
                  }}>Apply CSV</Btn>
                </>
              )}
            </div>
          </Card>
        </div>

        <div className="grid" style={{ gap: 16 }}>
          {!preview ? (
            <Card>
              <div className="card-b" style={{ padding: 36, textAlign: 'center', color: 'var(--muted)' }}>
                <Icon name="prices" size={46} stroke={1.1} style={{ opacity: .3 }} />
                <div style={{ marginTop: 10, fontWeight: 700, color: 'var(--text)', fontSize: 15 }}>Nothing to preview yet</div>
                <div className="small" style={{ margin: '6px auto 0', maxWidth: 440, lineHeight: 1.6 }}>
                  Choose which products and what change on the left, then press <b>Preview update</b>. You'll see exactly how many prices move — with examples — before anything is written. Every apply saves a complete backup you can restore in one click.
                </div>
              </div>
            </Card>
          ) : (
            <Card>
              <CardHead title={`Preview: ${preview.changing} prices will change`} sub={scopeSummary()}>
                <Btn kind="ghost" sm icon="x" onClick={() => setPreview(null)}>Discard</Btn>
                <Btn kind="success" icon="check" disabled={busy || !preview.changing || !!preview.zero} onClick={() => setConfirming(true)}>Apply changes</Btn>
              </CardHead>
              <div className="card-b">
                <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 14 }}>
                  {[
                    ['Products in selection', preview.products], ['Variations', preview.variations],
                    ['Will change', preview.changing], ['Scraper-linked', preview.linked],
                  ].map(([l, v]) => <div key={l as string} className="stat mini"><div className="n">{v}</div><div className="l">{l}</div></div>)}
                </div>
                {preview.zero ? <div className="alertbox err"><Icon name="alert" size={16} /><span><b>{preview.zero} prices would drop to $0.00.</b> The apply is blocked — use a smaller decrease or a narrower selection.</span></div> : null}
                {preview.linked ? (
                  <div className="alertbox info"><Icon name="info" size={16} />
                    <span>{preview.linked} of these follow the scraper. {act.follow === 'fixed'
                      ? 'They will be frozen at the new price and stop following retailer changes.'
                      : 'The change is baked into their price factor, so it survives every future refresh — a 10% increase stays 10% above the rule even when the retailer moves.'}</span>
                  </div>
                ) : null}
                {preview.sample.length ? (
                  <table className="tbl">
                    <thead><tr><th>Product</th><th style={{ textAlign: 'right' }}>Now</th><th style={{ textAlign: 'right' }}>After</th><th style={{ textAlign: 'right' }}>Change</th></tr></thead>
                    <tbody>
                      {preview.sample.map((s, i) => {
                        const d = s.new_price - s.price;
                        return (
                          <tr key={i}>
                            <td><div style={{ fontWeight: 600 }}>{s.name}</div>{s.variation ? <div className="small muted">↳ {s.variation}</div> : null}</td>
                            <td style={{ textAlign: 'right' }} className="mono">{fmt(s.price)}{s.sale_price != null ? <div className="small muted">sale {fmt(s.sale_price)}</div> : null}</td>
                            <td style={{ textAlign: 'right' }} className="mono"><b>{fmt(s.new_price)}</b>{s.new_sale_price != null ? <div className="small muted">sale {fmt(s.new_sale_price)}</div> : null}</td>
                            <td style={{ textAlign: 'right' }} className="mono"><span style={{ color: d >= 0 ? 'var(--green)' : 'var(--red)' }}>{d >= 0 ? '+' : ''}{d.toFixed(2)}</span></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : null}
                <div className="small muted" style={{ marginTop: 8 }}>{preview.changing > preview.sample.length ? `Showing ${preview.sample.length} of ${preview.changing} changes. ` : ''}{preview.missing ? `${preview.missing} rows in the input matched nothing.` : ''}</div>
              </div>
            </Card>
          )}

          <Card>
            <CardHead title="Price backups" sub="A full snapshot is written before every apply — restore any of them in one click" />
            <div className="card-b flush">
              <table className="tbl">
                <thead><tr><th>Backup</th><th>Size</th><th>Created</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
                <tbody>
                  {backups.map((b) => (
                    <tr key={b.name}>
                      <td className="mono small">{b.name}</td>
                      <td className="small muted">{Math.max(1, Math.round(b.size / 1024))} KB</td>
                      <td className="small muted">{when(b.created_at)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                          <Btn kind="ghost" sm icon="download" onClick={() => window.open(`/api/admin/pricing/backups/${encodeURIComponent(b.name)}`, '_blank')}>CSV</Btn>
                          <Btn kind="amber" sm icon="history" onClick={() => setRestoreFile(b.name)}>Restore</Btn>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!backups.length ? <tr><td colSpan={4}><div className="empty">No backups yet — one is written automatically every time you apply.</div></td></tr> : null}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>

      {confirming ? <Confirm title="Apply bulk price update" danger={false} confirm={`Apply to ${preview!.changing} prices`} busy={busy}
        message={<>
          <div style={{ marginBottom: 8 }}>{scopeSummary()}</div>
          <div className="small muted">A complete CSV backup of the current prices is written first — you can roll back from the backups table at any time. {preview!.linked ? `${preview!.linked} scraper-linked products are included.` : ''}</div>
        </>}
        onCancel={() => setConfirming(false)} onConfirm={apply} /> : null}

      {restoreFile ? <Confirm title="Restore price backup" confirm="Restore" busy={busy}
        message={<>Reset prices to the snapshot in <span className="mono small">{restoreFile}</span>? Prices changed since that moment will be overwritten.</>}
        onCancel={() => setRestoreFile(null)} onConfirm={async () => {
          setBusy(true);
          try {
            const r = await post<{ updated: number; missing: number }>('/api/admin/pricing/restore', { name: restoreFile });
            toast(`${r.updated} prices restored${r.missing ? ` — ${r.missing} rows matched nothing` : ''}`);
            setRestoreFile(null);
          } catch (e) { toast(e instanceof Error ? e.message : 'Restore failed', true); } finally { setBusy(false); }
        }} /> : null}
    </>
  );
}
