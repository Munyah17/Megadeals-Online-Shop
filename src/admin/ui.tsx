import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, type ListResult } from './api';
import Icon from './icons';

// ---------- toasts ----------
const ToastCtx = createContext<(msg: string, err?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; msg: string; err: boolean }[]>([]);
  const push = useCallback((msg: string, err = false) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, err }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts">
        {toasts.map((t) => (
          <div key={t.id} className={`toast${t.err ? ' err' : ''}`}>
            <Icon name={t.err ? 'alert' : 'check'} size={16} /> {t.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ---------- basics ----------
export function Btn({ children, kind, sm, icon, onClick, disabled, type, title, style }: {
  children?: React.ReactNode; kind?: 'ghost' | 'danger' | 'success' | 'amber' | 'danger-ghost' | 'link'; sm?: boolean; icon?: string;
  onClick?: (e: React.MouseEvent) => void; disabled?: boolean; type?: 'submit' | 'button'; title?: string; style?: React.CSSProperties;
}) {
  const cls = kind === 'danger-ghost' ? 'danger ghost' : kind ?? '';
  return (
    <button type={type ?? 'button'} className={`btn ${cls}${sm ? ' sm' : ''}`} onClick={onClick} disabled={disabled} title={title} style={style}>
      {icon ? <Icon name={icon} size={sm ? 14 : 16} /> : null}{children}
    </button>
  );
}
export const Card = ({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) => <div className="card" style={style}>{children}</div>;
export function CardHead({ title, children, sub }: { title: React.ReactNode; children?: React.ReactNode; sub?: string }) {
  return (
    <div className="card-h">
      <div>
        <div className="card-t">{title}</div>
        {sub ? <div className="small muted" style={{ marginTop: 2 }}>{sub}</div> : null}
      </div>
      <div className="spacer" />
      {children}
    </div>
  );
}
export const Spinner = () => <div className="center"><span className="spin" /></div>;
export const Empty = ({ children }: { children: React.ReactNode }) => <div className="empty">{children}</div>;

export function Field({ label, hint, children }: { label?: React.ReactNode; hint?: string; children?: React.ReactNode }) {
  return (
    <div className="f">
      {label ? <label>{label}</label> : null}
      {children}
      {hint ? <div className="hint">{hint}</div> : null}
    </div>
  );
}
export const In = (p: React.InputHTMLAttributes<HTMLInputElement>) => <input className="in" {...p} />;
export const Ta = (p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea className="ta" {...p} />;
export function Sel({ options, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement> & { options?: [string, string][] }) {
  return <select className="sel" {...rest}>{options?.map(([v, l]) => <option key={v} value={v}>{l}</option>)}{rest.children}</select>;
}
export function Chk({ label, hint, checked, onChange, disabled }: { label: React.ReactNode; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className="chk" style={disabled ? { opacity: .5 } : undefined}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} disabled={disabled} />
      <span>{label}{hint ? <small>{hint}</small> : null}</span>
    </label>
  );
}

const STATUS_COLORS: Record<string, string> = {
  published: 'green', active: 'green', approved: 'green', completed: 'green', paid: 'green', delivered: 'green', done: 'green', linked: 'green', ok: 'green', in_stock: 'green',
  pending: 'amber', processing: 'cyan', queued: 'amber', review: 'amber', unread: 'amber', 'not shipped': 'gray',
  draft: 'gray', suspended: 'gray', none: 'gray', '': 'gray',
  canceled: 'red', cancelled: 'red', failed: 'red', rejected: 'red', error: 'red', unavailable: 'red', disabled: 'red', blocked: 'red', nomatch: 'red',
  running: 'blue', picked: 'blue', delivering: 'blue', refunded: 'purple', waiting: 'blue',
};
const STATUS_ICONS: Record<string, string> = {
  pending: 'clock', queued: 'clock', waiting: 'clock', review: 'clock',
  processing: 'reload', running: 'reload', picked: 'reload', delivering: 'reload',
  completed: 'check', paid: 'check', published: 'check', active: 'check', approved: 'check', delivered: 'check', done: 'check',
  canceled: 'x', cancelled: 'x', failed: 'x', rejected: 'x', error: 'x',
  refunded: 'reload', 'not shipped': 'box',
};
export function Badge({ v, text }: { v: string; text?: string }) {
  const key = String(v).toLowerCase();
  return <span className={`badge b-${STATUS_COLORS[key] ?? 'gray'}`}>{STATUS_ICONS[key] ? <Icon name={STATUS_ICONS[key]} size={11} stroke={2} /> : null}{text ?? v}</span>;
}

// ---------- modal ----------
export function Modal({ title, onClose, children, footer, wide }: { title: React.ReactNode; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal${wide ? ' wide' : ''}`}>
        <div className="modal-h">{title}<div className="spacer" /><Btn kind="ghost" sm icon="x" onClick={onClose} /></div>
        <div className="modal-b">{children}</div>
        {footer ? <div className="modal-f">{footer}</div> : null}
      </div>
    </div>
  );
}
export function Confirm({ title, message, confirm = 'Delete', danger = true, onCancel, onConfirm, busy }: {
  title: string; message: React.ReactNode; confirm?: string; danger?: boolean; onCancel: () => void; onConfirm: () => void; busy?: boolean;
}) {
  return (
    <Modal title={title} onClose={onCancel} footer={<>
      <Btn kind="ghost" onClick={onCancel}>Cancel</Btn>
      <Btn kind={danger ? 'danger' : undefined} onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirm}</Btn>
    </>}>
      <div style={{ fontSize: 13.5 }}>{message}</div>
    </Modal>
  );
}

// ---------- data table ----------
export interface Col<T = any> {
  key: string; label: React.ReactNode; sort?: string; width?: number | string;
  render?: (row: T) => React.ReactNode; align?: 'right' | 'center';
}

export interface ListQuery { page: number; per: number; q: string; sort: string; dir: 'asc' | 'desc'; [k: string]: unknown }

export function useList<T = any>(path: string, initial: Partial<ListQuery> = {}, deps: unknown[] = []) {
  const [query, setQuery] = useState<ListQuery>({ page: 1, per: 10, q: '', sort: '', dir: 'desc', ...initial });
  const [data, setData] = useState<ListResult<T> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async (qOverride?: Partial<ListQuery>) => {
    setLoading(true);
    try {
      const qq = { ...query, ...qOverride };
      const params = new URLSearchParams();
      for (const [k, v] of Object.entries(qq)) if (v !== '' && v != null) params.set(k, String(v));
      setData(await api(`${path}${path.includes('?') ? '&' : '?'}${params}`));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally { setLoading(false); }
  }, [path, query]);
  useEffect(() => { reload(); }, [JSON.stringify(query), ...deps]);
  const patch = (p: Partial<ListQuery>) => setQuery((q) => ({ ...q, page: p.page ?? 1, ...p }));
  return { data, loading, error, query, patch, reload, setQuery };
}

function pageNums(cur: number, last: number): (number | '…')[] {
  if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1);
  const set = new Set<number>(cur <= 4 ? [1, 2, 3, 4, 5, last] : cur >= last - 3 ? [1, last - 4, last - 3, last - 2, last - 1, last] : [1, cur - 1, cur, cur + 1, last]);
  const nums = [...set].filter((n) => n >= 1 && n <= last).sort((a, b) => a - b);
  const out: (number | '…')[] = [];
  nums.forEach((n, i) => { if (i && n - nums[i - 1] > 1) out.push('…'); out.push(n); });
  return out;
}

export function DataTable<T extends { id: number }>({ list, columns, onRow, bulk, searchPlaceholder = 'Search…', reloadKey, filters, actions, perOptions = [10, 20, 50] }: {
  list: ReturnType<typeof useList<T>>; columns: Col<T>[]; onRow?: (row: T) => void;
  bulk?: { label: string; action: (ids: number[]) => Promise<void> | void; confirm?: string }[];
  searchPlaceholder?: string; reloadKey?: unknown; filters?: React.ReactNode; actions?: React.ReactNode; perOptions?: number[];
}) {
  const { data, loading, error, query, patch, reload } = list;
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [qInput, setQInput] = useState(query.q);
  const toast = useToast();
  useEffect(() => { setSel(new Set()); }, [data]);
  useEffect(() => { if (reloadKey !== undefined) reload(); }, [reloadKey]);
  useEffect(() => {
    const t = setTimeout(() => { if (qInput !== query.q) patch({ q: qInput }); }, 350);
    return () => clearTimeout(t);
  }, [qInput]);

  const rows = data?.rows ?? [];
  const allSel = rows.length > 0 && rows.every((r) => sel.has(r.id));
  const toggleAll = () => setSel(allSel ? new Set() : new Set(rows.map((r) => r.id)));
  const pages = data ? Math.max(1, Math.ceil(data.total / data.per)) : 1;

  const sortTh = (c: Col<T>) => {
    if (!c.sort) return c.label;
    const on = query.sort === c.sort;
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
        {c.label}
        <Icon name={on ? (query.dir === 'asc' ? 'sortUp' : 'sortDown') : 'chevD'} size={12} style={{ opacity: on ? 1 : .35 }} />
      </span>
    );
  };

  return (
    <Card>
      <div className="toolbar">
        {bulk?.length ? (
          <select className="sel" style={{ width: 130 }} value="" onChange={async (e) => {
            const b = bulk[Number(e.target.value)];
            if (!b || !sel.size) return;
            if (b.confirm && !window.confirm(`${b.confirm}\n\n${sel.size} selected.`)) return;
            try { await b.action([...sel]); toast('Done'); reload(); } catch (err) { toast(err instanceof Error ? err.message : 'Failed', true); }
          }}>
            <option value="">Bulk Actions</option>
            {bulk.map((b, i) => <option key={i} value={i}>{b.label}</option>)}
          </select>
        ) : null}
        {filters}
        <div style={{ position: 'relative' }}>
          <input className="in" placeholder={searchPlaceholder} value={qInput} onChange={(e) => setQInput(e.target.value)} style={{ paddingRight: 30 }} />
          <span style={{ position: 'absolute', right: 9, top: 8, color: '#94a3b8' }}><Icon name="search" size={15} /></span>
        </div>
        <div className="spacer" />
        {actions}
        <Btn kind="ghost" sm icon="reload" onClick={() => reload()} title="Reload">Reload</Btn>
      </div>
      {error ? <div className="alertbox err" style={{ margin: 14 }}><Icon name="alert" size={16} /> {error}</div> : null}
      {loading && !data ? <Spinner /> : (
        <div style={{ overflowX: 'auto', opacity: loading ? .55 : 1 }}>
          <table className="tbl">
            <thead>
              <tr>
                {bulk?.length ? <th className="cbx"><input type="checkbox" checked={allSel} onChange={toggleAll} /></th> : null}
                {columns.map((c) => (
                  <th key={c.key} style={{ width: c.width, textAlign: c.align }} className={c.sort ? 'sortable' : ''}
                    onClick={c.sort ? () => patch({ sort: c.sort!, dir: query.sort === c.sort && query.dir === 'desc' ? 'asc' : 'desc' }) : undefined}>
                    {sortTh(c)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} onClick={onRow ? () => onRow(r) : undefined} style={onRow ? { cursor: 'pointer' } : undefined}>
                  {bulk?.length ? (
                    <td className="cbx" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" checked={sel.has(r.id)} onChange={() => setSel((s) => { const n = new Set(s); n.has(r.id) ? n.delete(r.id) : n.add(r.id); return n; })} />
                    </td>
                  ) : null}
                  {columns.map((c) => <td key={c.key} style={{ textAlign: c.align }}>{c.render ? c.render(r) : String((r as any)[c.key] ?? '')}</td>)}
                </tr>
              ))}
              {!rows.length ? <tr><td colSpan={columns.length + (bulk?.length ? 1 : 0)}><Empty>Nothing here yet.</Empty></td></tr> : null}
            </tbody>
          </table>
        </div>
      )}
      <div className="pager">
        <select className="sel" style={{ width: 70, padding: '4px 24px 4px 8px' }} value={query.per} onChange={(e) => patch({ per: Number(e.target.value) })}>
          {perOptions.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <span className="muted small">Show from {rows.length && data ? (data.page - 1) * data.per + 1 : 0} to {data ? (data.page - 1) * data.per + rows.length : 0} in <b>{data?.total ?? 0}</b> records</span>
        <div className="spacer" />
        <Btn kind="ghost" sm disabled={!data || data.page <= 1} onClick={() => patch({ page: data!.page - 1 })}>« Previous</Btn>
        {pageNums(data?.page ?? 1, pages).map((n, i) => n === '…' ? (
          <span key={`e${i}`} className="muted" style={{ padding: '0 4px' }}>…</span>
        ) : (
          <button key={n} className={`btn sm${n === data?.page ? '' : ' ghost'}`} style={{ minWidth: 30 }} onClick={() => patch({ page: n as number })}>{n}</button>
        ))}
        <Btn kind="ghost" sm disabled={!data || data.page >= pages} onClick={() => patch({ page: data!.page + 1 })}>Next »</Btn>
      </div>
    </Card>
  );
}

export function PageHead({ crumbs, title, children }: { crumbs: React.ReactNode[]; title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <div className="crumbs">{crumbs.map((c, i) => <React.Fragment key={i}>{i ? ' / ' : ''}{c}</React.Fragment>)}</div>
        <div className="page-title">{title}</div>
      </div>
      <div className="spacer" />
      {children}
    </div>
  );
}

export function Stat({ label, value, color, icon }: { label: string; value: React.ReactNode; color: string; icon: string }) {
  return (
    <div className="stat" style={{ background: color }}>
      <div className="l">{label}</div>
      <div className="n">{value}</div>
      <div className="i"><Icon name={icon} size={52} stroke={1.2} /></div>
    </div>
  );
}
export const KV = ({ items }: { items: [string, React.ReactNode][] }) => (
  <dl className="kv">{items.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{v ?? '—'}</dd></React.Fragment>)}</dl>
);
export const useDebounced = <T,>(v: T, ms = 350) => {
  const [d, setD] = useState(v);
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return d;
};
export function copy(text: string, toast: (m: string, e?: boolean) => void) {
  navigator.clipboard?.writeText(text).then(() => toast('Copied')).catch(() => toast('Copy failed', true));
}
