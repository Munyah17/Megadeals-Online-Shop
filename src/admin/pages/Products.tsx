import React, { useEffect, useState } from 'react';
import { api, post } from '../api';
import { Link, useRouter } from '../app';
import { Badge, Btn, DataTable, PageHead, Sel, useList } from '../ui';

const fmt = (n: number | null) => (n == null ? '—' : `$${Number(n).toFixed(2)}`);
export const VENDOR_COLORS: Record<string, string> = { takealot: '#0b79bf', woolworths: '#111', mrp: '#e3007e', game: '#ed1c24' };
export const VENDOR_NAMES: Record<string, string> = { takealot: 'Takealot', woolworths: 'Woolworths', mrp: 'Mr Price', game: 'Game' };

export default function Products() {
  const { go } = useRouter();
  const [lookups, setLookups] = useState<{ stores: { id: number; name: string; type: string }[]; categories: { id: number; title: string; parent_id: number | null }[]; sources: { id: string; name: string }[] } | null>(null);
  const [f, setF] = useState({ store: '', status: '', source: '', link: '', stock: '' });
  const list = useList('/api/admin/products', { sort: 'created_at' });
  useEffect(() => { api<typeof lookups>('/api/admin/lookups').then((x) => setLookups(x as never)); }, []);
  useEffect(() => { list.patch({ ...f }); }, [f.store, f.status, f.source, f.link, f.stock]);
  const set = (k: string, v: string) => setF((x) => ({ ...x, [k]: v }));
  return (
    <>
      <PageHead crumbs={[<Link key="d" to="/admin">Dashboard</Link>, 'Ecommerce']} title="Products">
        <Btn icon="plus" onClick={() => go('/admin/ecommerce/products/new')}>Add product</Btn>
      </PageHead>
      <DataTable
        list={list}
        onRow={(r) => go(`/admin/ecommerce/products/${r.id}`)}
        searchPlaceholder="Search name, SKU, retailer ID…"
        filters={(
          <>
            <Sel style={{ width: 165 }} value={f.store} onChange={(e) => set('store', e.target.value)}>
              <option value="">All stores</option>
              {lookups?.stores.map((s) => <option key={s.id} value={s.id}>{s.name}{s.type === 'platform' ? ' ★' : ''}</option>)}
            </Sel>
            <Sel style={{ width: 125 }} value={f.status} onChange={(e) => set('status', e.target.value)}>
              <option value="">Any status</option>
              {[['published', 'Published'], ['draft', 'Draft'], ['pending', 'Pending review']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Sel>
            <Sel style={{ width: 130 }} value={f.source} onChange={(e) => set('source', e.target.value)}>
              <option value="">Any retailer</option>
              {lookups?.sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Sel>
            <Sel style={{ width: 125 }} value={f.link} onChange={(e) => set('link', e.target.value)}>
              <option value="">Any link state</option>
              {[['linked', 'Linked'], ['review', 'Review'], ['pending', 'Matching'], ['unavailable', 'Unavailable'], ['error', 'Error'], ['nomatch', 'No match'], ['none', 'Not linked']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Sel>
            <Sel style={{ width: 115 }} value={f.stock} onChange={(e) => set('stock', e.target.value)}>
              <option value="">Any stock</option>
              <option value="in">In stock</option>
              <option value="out">Out of stock</option>
            </Sel>
          </>
        )}
        bulk={[
          { label: 'Publish', action: async (ids) => { await post('/api/admin/products/bulk', { ids, action: 'published' }); } },
          { label: 'Move to drafts', action: async (ids) => { await post('/api/admin/products/bulk', { ids, action: 'draft' }); } },
          { label: 'Delete', confirm: 'Permanently delete the selected products?', action: async (ids) => { await post('/api/admin/products/bulk', { ids, action: 'delete' }); } },
        ]}
        columns={[
          {
            key: 'name', label: 'Product', sort: 'name', render: (r) => {
              const p = r as never as { id: number; name: string; image: string | null; source: string | null; sku: string; variants: number; price_fixed: number };
              return (
                <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  {p.image ? <img src={p.image} className="imgbox" alt="" loading="lazy" /> : <div className="imgbox" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#cbd5e1' }}>?</div>}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, maxWidth: 350, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
                    <div className="small muted">
                      {p.source ? <><span className="vendor-color" style={{ background: VENDOR_COLORS[p.source], marginRight: 4 }} />{VENDOR_NAMES[p.source]}</> : 'manual'}
                      {p.sku ? ` · ${p.sku}` : ''}{p.variants ? ` · ${p.variants} options` : ''}{p.price_fixed ? ' · frozen price' : ''}
                    </div>
                  </div>
                </div>
              );
            },
          },
          { key: 'store', label: 'Store', sort: 'store', render: (r) => { const p = r as never as { store: string; store_type: string }; return <span className="small">{p.store}{p.store_type === 'platform' ? ' ★' : ''}</span>; } },
          { key: 'price', label: 'Price', sort: 'price', align: 'right', render: (r) => { const p = r as never as { price: number; sale_price: number | null }; return <span className="mono">{p.sale_price != null ? <><s className="muted" style={{ marginRight: 5 }}>{fmt(p.price)}</s>{fmt(p.sale_price)}</> : fmt(p.price)}</span>; } },
          { key: 'in_stock', label: 'Stock', render: (r) => { const p = r as never as { in_stock: number; quantity: number | null }; return p.in_stock ? <span className="small">{p.quantity != null ? `${p.quantity} left` : 'in stock'}</span> : <Badge v="unavailable" text="out" />; } },
          { key: 'link_status', label: 'Link', render: (r) => { const p = r as never as { link_status: string; source: string | null }; return p.source || p.link_status !== 'none' ? <Badge v={p.link_status} /> : <span className="muted small">—</span>; } },
          { key: 'status', label: 'Status', sort: 'status', render: (r) => <Badge v={(r as never as { status: string }).status} /> },
          { key: 'created_at', label: 'Added', sort: 'created_at', width: 105, render: (r) => <span className="small muted">{new Date(((r as never as { created_at: string }).created_at + 'Z').replace(' ', 'T')).toLocaleDateString()}</span> },
        ]}
      />
    </>
  );
}
