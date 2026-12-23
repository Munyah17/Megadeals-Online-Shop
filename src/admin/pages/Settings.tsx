import React, { useEffect, useState } from 'react';
import { api, put } from '../api';
import { Link } from '../app';
import { Btn, Card, CardHead, Field, In, PageHead, Spinner, useToast } from '../ui';

interface General {
  siteName: string; domain: string; email: string; phone: string; whatsapp: string; address: string;
  facebook: string; instagram: string; footerText: string; deliveryFee: number; deliveryLabel: string; freeDeliveryOver: number | null;
}

function GeneralTab() {
  const toast = useToast();
  const [v, setV] = useState<General | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api<General>('/api/admin/settings/general').then(setV); }, []);
  if (!v) return <Spinner />;
  const set = (k: string, val: unknown) => setV((x) => ({ ...x!, [k]: val }) as General);
  return (
    <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', alignItems: 'start' }}>
      <Card>
        <CardHead title="Store identity" />
        <div className="card-b">
          <div className="row2">
            <Field label="Shop name"><In value={v.siteName} onChange={(e) => set('siteName', e.target.value)} /></Field>
            <Field label="Domain"><In value={v.domain} onChange={(e) => set('domain', e.target.value)} /></Field>
          </div>
          <div className="row2">
            <Field label="Public email"><In type="email" value={v.email} onChange={(e) => set('email', e.target.value)} /></Field>
            <Field label="Phone"><In value={v.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
          </div>
          <div className="row2">
            <Field label="WhatsApp"><In value={v.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} /></Field>
            <Field label="Address"><In value={v.address} onChange={(e) => set('address', e.target.value)} /></Field>
          </div>
          <div className="row2">
            <Field label="Facebook"><In value={v.facebook} onChange={(e) => set('facebook', e.target.value)} placeholder="https://facebook.com/…" /></Field>
            <Field label="Instagram"><In value={v.instagram} onChange={(e) => set('instagram', e.target.value)} placeholder="https://instagram.com/…" /></Field>
          </div>
          <Field label="Footer text"><In value={v.footerText} onChange={(e) => set('footerText', e.target.value)} /></Field>
        </div>
      </Card>
      <Card>
        <CardHead title="Delivery" sub="How orders reach customers" />
        <div className="card-b">
          <p className="small" style={{ margin: 0, lineHeight: 1.7 }}>
            Customers choose <b>Pickup</b> (always free — they collect from each store) or <b>Delivery</b> at checkout.
            Delivery uses the <b>quote-after-ordering</b> model: no fee is charged upfront. After the order arrives,
            open it, check the real courier cost, and press <b>Set fee</b> — the order total updates and you confirm
            it with the customer before payment. This keeps big or heavy orders priced correctly instead of a flat
            fee that loses money on fridges and overcharges for cables.
          </p>
          <p className="small muted" style={{ margin: 0, lineHeight: 1.7 }}>
            Pickup points come from each store's profile address — make sure Global Space Web's store profile has its pickup address filled in.
          </p>
        </div>
      </Card>
      <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
        <Btn icon="check" disabled={busy} onClick={async () => {
          setBusy(true);
          try { await put('/api/admin/settings/general', v); toast('Saved'); } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); } finally { setBusy(false); }
        }}>Save</Btn>
      </div>
    </div>
  );
}

function PluginsTab() {
  const toast = useToast();
  const [v, setV] = useState<Record<string, boolean> | null>(null);
  useEffect(() => { api<Record<string, boolean>>('/api/admin/settings/plugins').then(setV); }, []);
  if (!v) return <Spinner />;
  const LABELS: Record<string, [string, string]> = {
    blog: ['Blog', 'Posts, categories and tags'], ads: ['Ads', 'Promotional placements'], faqs: ['FAQs', 'Customer questions'],
    newsletters: ['Newsletters', 'Email subscribers'], contact: ['Contact', 'Contact form messages'], sliders: ['Simple sliders', 'Homepage carousels'],
    locations: ['Locations', 'Countries, states and cities'], intelligence: ['Intelligence engine', 'Personalisation and analytics'], insights: ['AI insights', 'Health checks over your data'],
  };
  return (
    <Card style={{ maxWidth: 640 }}>
      <CardHead title="Plugins" sub="Turn whole features on or off — off means hidden everywhere, data kept" />
      <div className="card-b">
        {Object.entries(LABELS).map(([k, [label, hint]]) => (
          <div key={k} style={{ display: 'flex', alignItems: 'center', padding: '9px 0', borderBottom: '1px solid #f1f5f9' }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>{label}</div>
              <div className="small muted">{hint}</div>
            </div>
            <label className="chk" style={{ padding: 0 }}>
              <input type="checkbox" checked={v[k] !== false} onChange={async (e) => {
                try {
                  const nv = { ...v, [k]: e.target.checked };
                  setV(nv);
                  await put('/api/admin/settings/plugins', nv);
                  toast(`${label} ${e.target.checked ? 'on' : 'off'}`);
                } catch (err) { toast(err instanceof Error ? err.message : 'Failed', true); }
              }} />
              <span className="small">{v[k] !== false ? 'On' : 'Off'}</span>
            </label>
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function Settings() {
  const [tab, setTab] = useState('general');
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>]} title="Settings" />
      <div className="tabs">
        {[['general', 'General'], ['plugins', 'Plugins']].map(([k, l]) => (
          <button key={k} className={`tab${tab === k ? ' on' : ''}`} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === 'general' ? <GeneralTab /> : <PluginsTab />}
    </>
  );
}
