import { Platform } from 'react-native';
import type { AppConfig, CategoriesMap, SearchResponse } from '../types';

// Web: same-origin via Vite proxy (/api -> :4000).
// Native: Android emulator needs 10.0.2.2; device on LAN: use your machine's LAN IP.
export const API_BASE =
  Platform.OS === 'web'
    ? ''
    : Platform.OS === 'android'
      ? 'http://10.0.2.2:4000'
      : 'http://localhost:4000';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, init);
  if (!res.ok) throw new Error(`API ${res.status}`);
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

interface ListOpts {
  vendors?: string[];
  after?: string | null;
  category?: string | null;
  categoryName?: string | null;
  sort?: string;
  track?: boolean;
}

export function searchProducts(q: string, { vendors, after, category, sort }: ListOpts = {}) {
  const params = new URLSearchParams({ q, visitor: visitorId() });
  if (vendors?.length) params.set('vendors', vendors.join(','));
  if (after) params.set('after', after);
  if (category) params.set('category', category);
  if (sort) params.set('sort', sort);
  return request<SearchResponse>(`/api/search?${params}`);
}

export function browseProducts({ vendors, after, category, categoryName, sort, track }: ListOpts = {}) {
  const params = new URLSearchParams({ visitor: visitorId() });
  if (vendors?.length) params.set('vendors', vendors.join(','));
  if (after) params.set('after', after);
  if (category) params.set('category', category);
  if (categoryName) params.set('categoryName', categoryName);
  if (sort) params.set('sort', sort);
  if (track) params.set('track', '1');
  return request<SearchResponse>(`/api/browse?${params}`);
}

export const getCategories = () => request<CategoriesMap>('/api/categories');

export const getConfig = () => request<AppConfig>('/api/config');

export function saveConfig(patch: Partial<AppConfig>) {
  return request<AppConfig>('/api/config', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
}

const newVisitorId = () => `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
const fallbackVisitorId = newVisitorId();

function visitorId() {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    try {
      const existing = localStorage.getItem('megadeals_visitor');
      if (existing) return existing;
      const created = newVisitorId();
      localStorage.setItem('megadeals_visitor', created);
      return created;
    } catch {
      return fallbackVisitorId;
    }
  }
  return fallbackVisitorId;
}

export function trackEvent(event: { type: 'view' | 'impression' | 'click' | 'cart' | 'purchase'; path: string; title?: string }) {
  void request<void>('/api/track', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...event, visitor: visitorId() }),
  }).catch(() => {});
}
