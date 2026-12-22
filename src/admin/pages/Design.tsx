import React, { useEffect, useState } from 'react';
import { api, put } from '../api';
import { Link } from '../app';
import { Btn, Card, CardHead, Field, In, PageHead, Spinner, Ta, useToast } from '../ui';

interface Design { primary: string; accent: string; background: string; logoText: string; logoSuffix: string; radius: number; sections: { id: string; label: string; on: boolean }[]; customCss: string }

export default function Design() {
  const toast = useToast();
  const [v, setV] = useState<Design | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api<Design>('/api/admin/settings/design').then(setV); }, []);
  if (!v) return <Spinner />;
  const set = (k: string, val: unknown) => setV((x) => ({ ...x!, [k]: val }) as Design);
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>]} title="UX/UI Designer">
        <Btn icon="check" disabled={busy} onClick={async () => {
          setBusy(true);
          try { await put('/api/admin/settings/design', v); toast('Design saved — the storefront updates immediately'); } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); } finally { setBusy(false); }
        }}>Save design</Btn>
      </PageHead>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', alignItems: 'start' }}>
        <div className="grid" style={{ gap: 16 }}>
          <Card>
            <CardHead title="Brand" />
            <div className="card-b">
              <div className="row2">
                <Field label="Logo text"><In value={v.logoText} onChange={(e) => set('logoText', e.target.value)} /></Field>
                <Field label="Logo suffix"><In value={v.logoSuffix} onChange={(e) => set('logoSuffix', e.target.value)} /></Field>
              </div>
              <div className="row3">
                {([['primary', 'Primary'], ['accent', 'Accent'], ['background', 'Background']] as const).map(([k, l]) => (
                  <Field key={k} label={l}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <input type="color" value={v[k]} onChange={(e) => set(k, e.target.value)} style={{ width: 42, height: 34, border: '1px solid var(--border)', borderRadius: 6, cursor: 'pointer' }} />
                      <In value={v[k]} onChange={(e) => set(k, e.target.value)} style={{ width: 90 }} />
                    </div>
                  </Field>
                ))}
              </div>
              <Field label="Corner radius" hint="0 = square, 20 = very round."><In type="number" value={String(v.radius)} onChange={(e) => set('radius', +e.target.value)} style={{ width: 110 }} /></Field>
            </div>
          </Card>
          <Card>
            <CardHead title="Custom CSS" sub="Last resort — injected on every storefront page" />
            <div className="card-b"><textarea className="ta mono" rows={7} value={v.customCss} onChange={(e) => set('customCss', e.target.value)} placeholder={'.hero { background: … }'} /></div>
          </Card>
        </div>
        <Card>
          <CardHead title="Home page sections" sub="Drag order is the order they render in" />
          <div className="card-b">
            {v.sections.map((s, i) => (
              <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid #f1f5f9' }}>
                <span style={{ color: '#94a3b8', cursor: 'grab' }}>⠿</span>
                <span style={{ flex: 1, fontSize: 13.5, fontWeight: 500 }}>{s.label}</span>
                <div style={{ display: 'flex', gap: 3 }}>
                  <Btn kind="ghost" sm icon="sortUp" disabled={i === 0} onClick={() => { const n = [...v.sections]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; set('sections', n); }} />
                  <Btn kind="ghost" sm icon="sortDown" disabled={i === v.sections.length - 1} onClick={() => { const n = [...v.sections]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; set('sections', n); }} />
                </div>
                <label className="chk" style={{ padding: 0 }}><input type="checkbox" checked={s.on} onChange={(e) => set('sections', v.sections.map((x) => x.id === s.id ? { ...x, on: e.target.checked } : x))} /><span className="small">{s.on ? 'On' : 'Off'}</span></label>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
