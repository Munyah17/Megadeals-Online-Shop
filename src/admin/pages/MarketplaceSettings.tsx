import React, { useEffect, useState } from 'react';
import { api, put } from '../api';
import { Link } from '../app';
import { Btn, Card, CardHead, Field, In, PageHead, Spinner, Ta, useToast } from '../ui';

export default function MarketplaceSettings() {
  const toast = useToast();
  const [v, setV] = useState<{ applicationsOpen: boolean; reviewProducts: boolean; commissionPercent: number; minWithdrawal: number; terms: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api<typeof v>('/api/admin/settings/marketplace').then((x) => setV(x as never)); }, []);
  if (!v) return <Spinner />;
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, 'Marketplace']} title="Marketplace settings">
        <Btn icon="check" disabled={busy} onClick={async () => {
          setBusy(true);
          try { await put('/api/admin/settings/marketplace', v); toast('Saved'); } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); } finally { setBusy(false); }
        }}>Save</Btn>
      </PageHead>
      <Card style={{ maxWidth: 640 }}>
        <CardHead title="How independent vendors work" sub="These rules never apply to Global Space Web — the house store is automated" />
        <div className="card-b">
          <label className="chk" style={{ marginBottom: 8 }}><input type="checkbox" checked={v.applicationsOpen} onChange={(e) => setV({ ...v, applicationsOpen: e.target.checked })} />
            <span><b>Accept vendor applications</b><small>When off, the application form on the storefront closes. Existing vendors are unaffected.</small></span></label>
          <label className="chk" style={{ marginBottom: 14 }}><input type="checkbox" checked={v.reviewProducts} onChange={(e) => setV({ ...v, reviewProducts: e.target.checked })} />
            <span><b>Review vendor products before publishing</b><small>New vendor products go live only after your team approves them.</small></span></label>
          <div className="row2">
            <Field label="Commission %" hint="Your cut of each vendor sale."><In type="number" step="any" value={String(v.commissionPercent)} onChange={(e) => setV({ ...v, commissionPercent: +e.target.value })} /></Field>
            <Field label="Minimum payout ($)" hint="Smallest withdrawal a vendor can request."><In type="number" step="any" value={String(v.minWithdrawal)} onChange={(e) => setV({ ...v, minWithdrawal: +e.target.value })} /></Field>
          </div>
          <Field label="Vendor terms" hint="Shown on the application form — applicants must accept.">
            <Ta rows={7} value={v.terms} onChange={(e) => setV({ ...v, terms: e.target.value })} placeholder="You publish accurate products, keep prices honest, fulfil orders promptly…" />
          </Field>
        </div>
      </Card>
    </>
  );
}
