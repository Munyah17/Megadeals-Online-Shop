export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function api<T = any>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: init?.body && !(init.body instanceof Blob) ? { 'Content-Type': 'application/json' } : undefined,
    ...init,
  });
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* not json */ }
  if (!res.ok) throw new ApiError(res.status, data?.error || `Error ${res.status}`);
  return data as T;
}

export const post = <T = any>(path: string, body?: unknown) => api<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });
export const put = <T = any>(path: string, body: unknown) => api<T>(path, { method: 'PUT', body: JSON.stringify(body) });
export const del = <T = any>(path: string) => api<T>(path, { method: 'DELETE' });

export function upload(path: string, file: File) {
  return api<{ id: number; url: string }>(`${path}${path.includes('?') ? '&' : '?'}name=${encodeURIComponent(file.name)}`, {
    method: 'POST',
    body: file,
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
  });
}

export const money = (v: number | null | undefined, currency = '$') =>
  v == null ? '—' : `${currency}${Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const num = (v: number | null | undefined) => (v == null ? '—' : Number(v).toLocaleString('en-US'));
export const dateTime = (v: string | null | undefined) => {
  if (!v) return '—';
  const d = new Date(v.includes('T') ? v : v.replace(' ', 'T') + 'Z');
  return isNaN(+d) ? v : d.toLocaleString('en-ZW', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).replace(',', '');
};

export interface Me {
  user: {
    id: number; name: string; email: string; role: string | null;
    permissions: Record<string, 'view' | 'manage'>;
    storeId: number | null; storeName: string | null; storeStatus: string | null;
  } | null;
  needsSetup: boolean;
}

export interface ListResult<T = any> {
  total: number; page: number; per: number; rows: T[];
  [k: string]: unknown;
}

export const canView = (user: Me['user'], module: string) => !!user?.role && !!user.permissions[module];
export const canManage = (user: Me['user'], module: string) => user?.permissions[module] === 'manage';

export function qs(params: Record<string, unknown>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : '';
}
