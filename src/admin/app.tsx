import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, canView, post, type Me } from './api';
import { NAV, VENDOR_NAV, type NavItem } from './nav';
import Icon from './icons';
import { Btn, Field, In, Spinner, ToastProvider, useToast } from './ui';

// ---------- tiny router ----------
export const RouterCtx = createContext<{ path: string; go: (to: string) => void }>({ path: '/', go: () => {} });
export const useRouter = () => useContext(RouterCtx);
export function usePath(): [string, (to: string) => void] {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const h = () => setPath(location.pathname);
    window.addEventListener('popstate', h);
    return () => window.removeEventListener('popstate', h);
  }, []);
  const go = useCallback((to: string) => {
    if (to !== location.pathname) {
      history.pushState(null, '', to);
      setPath(to);
      window.scrollTo(0, 0);
      document.querySelector('.content')?.scrollTo(0, 0);
    }
  }, []);
  return [path, go];
}
export function Link({ to, children, style, className }: { to: string; children: React.ReactNode; style?: React.CSSProperties; className?: string }) {
  const { go } = useRouter();
  return <a href={to} className={className} style={style} onClick={(e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); go(to); } }}>{children}</a>;
}

// ---------- auth ----------
export const AuthCtx = createContext<{ me: Me; refresh: () => Promise<void> }>({ me: { user: null, needsSetup: false }, refresh: async () => {} });
export const useAuth = () => useContext(AuthCtx);
export const BadgeCtx = createContext<Record<string, number>>({});
export const PluginCtx = createContext<Record<string, boolean>>({});

function LoginScreen({ me, refresh }: { me: Me; refresh: () => Promise<void> }) {
  const [form, setForm] = useState({ email: '', password: '', name: '', code: '', store: false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const setup = me.needsSetup;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (setup) await post('/api/auth/setup', { name: form.name, email: form.email, password: form.password, code: form.code });
      else await post('/api/auth/login', { email: form.email, password: form.password });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally { setBusy(false); }
  };
  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-0.5px', marginBottom: 4 }}>
          mega<span style={{ color: '#f59e0b' }}>deals</span><span style={{ fontSize: 13, color: '#64748b', fontWeight: 600 }}>.co.zw</span>
        </div>
        <div className="muted small" style={{ marginBottom: 20 }}>{setup ? 'Create the owner account' : 'Sign in to the portal'}</div>
        {setup ? (
          <>
            <div className="alertbox info"><Icon name="info" size={16} /><span>No account exists yet. The setup code is printed in the server terminal — only someone with server access can read it.</span></div>
            <Field label="Setup code"><In value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="8 characters" autoComplete="off" /></Field>
            <Field label="Your name"><In value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
          </>
        ) : null}
        <Field label="Email"><In type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required autoFocus /></Field>
        <Field label="Password" hint={setup ? 'At least 8 characters.' : undefined}>
          <In type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
        </Field>
        {error ? <div className="alertbox err"><Icon name="alert" size={16} /> {error}</div> : null}
        <Btn type="submit" disabled={busy} style={{ width: '100%', padding: 10 }}>{busy ? 'Signing in…' : setup ? 'Create account' : 'Sign in'}</Btn>
      </form>
    </div>
  );
}

// ---------- shell ----------
function SideItem({ item, depth = 0 }: { item: NavItem; depth?: number }) {
  const { path, go } = useRouter();
  const { me } = useAuth();
  const badges = useContext(BadgeCtx);
  const [open, setOpen] = useState(() => item.children?.some((c) => path.startsWith(c.path!)) ?? false);
  useEffect(() => { if (item.children?.some((c) => path.startsWith(c.path!))) setOpen(true); }, [path]);
  if (item.mod && !canView(me.user, item.mod)) return null;
  const kids = item.children?.filter((c) => !c.mod || canView(me.user!, c.mod)) ?? [];
  if (item.children && !kids.length) return null;
  const active = item.path ? (item.path === '/admin' || item.path === '/vendor' ? path === item.path : path.startsWith(item.path)) : false;
  const badgeCount = item.badge ? badges[item.badge] ?? 0 : 0;
  const inner = (
    <>
      {item.icon ? <Icon name={item.icon} size={17} /> : null}
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.label}</span>
      {badgeCount ? <span className="badge-dot">{badgeCount > 99 ? '99+' : badgeCount}</span> : null}
      {item.children ? <Icon name="chevD" size={13} className={`chev${open ? ' open' : ''}`} /> : null}
    </>
  );
  if (item.children) {
    return (
      <div>
        <button className={`side-item${active ? ' active' : ''}`} onClick={() => setOpen((o) => !o)}>{inner}</button>
        {open ? <div className="side-sub">{kids.map((c) => <SideItem key={c.label} item={c} depth={depth + 1} />)}</div> : null}
      </div>
    );
  }
  return <button className={`side-item${active ? ' active' : ''}`} onClick={() => item.path && go(item.path)}>{inner}</button>;
}

function TopSearch() {
  const [q, setQ] = useState('');
  const [groups, setGroups] = useState<{ label: string; items: { label: string; to: string }[] }[]>([]);
  const [open, setOpen] = useState(false);
  const { go } = useRouter();
  useEffect(() => {
    if (q.trim().length < 2) { setGroups([]); return; }
    const t = setTimeout(() => api<{ groups: typeof groups }>(`/api/admin/search?q=${encodeURIComponent(q)}`).then((r) => { setGroups(r.groups); setOpen(true); }).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div className="tsearch">
      <span style={{ position: 'absolute', left: 10, top: 8, color: '#94a3b8' }}><Icon name="search" size={15} /></span>
      <input className="tsearch-in" placeholder="Search orders, products, stores…" value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => q.length >= 2 && setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} />
      {open && groups.length ? (
        <div style={{ position: 'absolute', top: 38, left: 0, right: 0, background: '#fff', borderRadius: 8, boxShadow: '0 12px 40px rgba(0,0,0,.3)', padding: 8, zIndex: 60, color: '#1e293b' }}>
          {groups.map((g) => (
            <div key={g.label}>
              <div className="crumbs" style={{ margin: '6px 8px 2px' }}>{g.label}</div>
              {g.items.map((it, i) => (
                <div key={i} style={{ padding: '6px 8px', borderRadius: 6, cursor: 'pointer', fontSize: 13 }} className="search-hit"
                  onMouseDown={() => { go(it.to); setQ(''); setGroups([]); }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = '#f1f5f9')} onMouseLeave={(e) => (e.currentTarget.style.background = '')}>{it.label}</div>
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function PasswordModal({ onClose }: { onClose: () => void }) {
  const [f, setF] = useState({ current: '', password: '', again: '' });
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-h">Change password</div>
        <div className="modal-b">
          <Field label="Current password"><In type="password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} /></Field>
          <Field label="New password" hint="At least 8 characters. Other devices will be signed out."><In type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
          <Field label="Again"><In type="password" value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} /></Field>
        </div>
        <div className="modal-f">
          <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
          <Btn disabled={busy || f.password !== f.again} onClick={async () => {
            setBusy(true);
            try { await post('/api/auth/password', f); toast('Password changed'); onClose(); } catch (e) { toast(e instanceof Error ? e.message : 'Failed', true); } finally { setBusy(false); }
          }}>Save</Btn>
        </div>
      </div>
    </div>
  );
}

export function Shell({ children, vendor }: { children: React.ReactNode; vendor?: boolean }) {
  const { me, refresh } = useAuth();
  const { path, go } = useRouter();
  const [badges, setBadges] = useState<Record<string, number>>({});
  const [menuOpen, setMenuOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 900px)').matches);
  const [sideHidden, setSideHidden] = useState(() => window.matchMedia('(max-width: 900px)').matches);
  const user = me.user!;
  const plugins = (badges.plugins ?? {}) as unknown as Record<string, boolean>;
  const dropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (vendor) return;
    const load = () => api<typeof badges>('/api/admin/badges').then(setBadges).catch(() => {});
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [vendor]);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (dropRef.current && !dropRef.current.contains(e.target as Node)) setMenuOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 900px)');
    const onChange = (e: MediaQueryListEvent) => {
      setIsMobile(e.matches);
      setSideHidden(e.matches);
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (isMobile) setSideHidden(true);
  }, [path, isMobile]);

  const nav = vendor ? VENDOR_NAV : NAV;
  const items = nav.filter((i) => !i.plugin || plugins?.[i.plugin] !== false)
    .map((i) => i.children ? { ...i, children: i.children.filter((c) => !c.plugin || plugins?.[c.plugin] !== false) } : i)
    .filter((i) => !i.children || i.children.length);
  const logout = async () => { await post('/api/auth/logout').catch(() => {}); await refresh(); go(vendor ? '/vendor' : '/admin'); };

  return (
    <div className="shell">
      <div className={`sidebar${sideHidden ? ' hidden' : ''}`}>
        {isMobile ? (
          <button className="side-close" aria-label="Close menu" onClick={() => setSideHidden(true)}>
            <Icon name="x" size={18} />
          </button>
        ) : null}
        <div className="side-scroll">
          {items.map((i) => <SideItem key={i.label} item={i} />)}
        </div>
        {vendor ? null : (
          <div style={{ padding: '10px 16px', fontSize: 10.5, color: '#475569', borderTop: '1px solid #334155' }}>
            mega<span style={{ color: '#f59e0b' }}>deals</span>.co.zw · admin
          </div>
        )}
      </div>
      {isMobile && !sideHidden ? <div className="side-backdrop" onClick={() => setSideHidden(true)} /> : null}
      <div className="main">
        <div className="topbar">
          <button className="tbtn" onClick={() => setSideHidden((h) => !h)}><Icon name="menu" size={19} /></button>
          <span className="logo">mega<span style={{ color: '#f59e0b' }}>deals</span><small>.co.zw{vendor ? ' · vendor' : ''}</small></span>
          {!vendor ? <TopSearch /> : <div className="spacer" />}
          <a className="tbtn" href="/" target="_blank" rel="noreferrer"><Icon name="world" size={16} /><span className="hide-sm">View website</span></a>
          <button className="tbtn" title="Orders awaiting action" onClick={() => go(vendor ? '/vendor/orders' : '/admin/ecommerce/orders')}>
            <Icon name="cart" size={17} />{(badges.orders ?? 0) > 0 ? <span className="count">{badges.orders}</span> : null}
          </button>
          <div style={{ position: 'relative' }} ref={dropRef}>
            <div className="userchip" onClick={() => setMenuOpen((o) => !o)}>
              <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>
              <div style={{ lineHeight: 1.15, minWidth: 0 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.name}</div>
                <div style={{ fontSize: 10.5, color: '#94a3b8', maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{vendor ? user.storeName : user.role}</div>
              </div>
              <Icon name="chevD" size={13} />
            </div>
            {menuOpen ? (
              <div style={{ position: 'absolute', right: 0, top: 44, background: '#fff', borderRadius: 8, boxShadow: '0 12px 40px rgba(0,0,0,.3)', minWidth: 190, padding: 6, zIndex: 60, color: '#1e293b' }}>
                <div style={{ padding: '8px 10px', borderBottom: '1px solid #e2e8f0', marginBottom: 4 }}>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{user.name}</div>
                  <div className="small muted">{user.email}</div>
                </div>
                <button className="side-item" style={{ color: '#1e293b', borderRadius: 6 }} onClick={() => { setMenuOpen(false); setPwOpen(true); }}><Icon name="key" size={15} /> Change password</button>
                <button className="side-item" style={{ color: '#b91c1c', borderRadius: 6 }} onClick={logout}><Icon name="logout" size={15} /> Sign out</button>
              </div>
            ) : null}
          </div>
        </div>
        <div className="content"><BadgeCtx.Provider value={badges}><PluginCtx.Provider value={plugins}>{children}</PluginCtx.Provider></BadgeCtx.Provider></div>
      </div>
      {pwOpen ? <PasswordModal onClose={() => setPwOpen(false)} /> : null}
    </div>
  );
}

export function Portal({ children }: { children: (me: Me) => React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const refresh = useCallback(async () => setMe(await api<Me>('/api/auth/me')), []);
  useEffect(() => { refresh().catch(() => setMe({ user: null, needsSetup: false })); }, []);
  if (!me) return <Spinner />;
  if (!me.user) return <LoginScreen me={me} refresh={refresh} />;
  return <AuthCtx.Provider value={{ me, refresh }}>{children(me)}</AuthCtx.Provider>;
}
