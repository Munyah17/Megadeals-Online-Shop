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
  return res.json() as Promise<T>;
}

interface ListOpts {
  vendors?: string[];
  after?: string | null;
  category?: string | null;
  sort?: string;
}

export function searchProducts(q: string, { vendors, after, category, sort }: ListOpts = {}) {
  const params = new URLSearchParams({ q });
  if (vendors?.length) params.set('vendors', vendors.join(','));
  if (after) params.set('after', after);
  if (category) params.set('category', category);
  if (sort) params.set('sort', sort);
  return request<SearchResponse>(`/api/search?${params}`);
}

export function browseProducts({ vendors, after, category, sort }: ListOpts = {}) {
  const params = new URLSearchParams();
  if (vendors?.length) params.set('vendors', vendors.join(','));
  if (after) params.set('after', after);
  if (category) params.set('category', category);
  if (sort) params.set('sort', sort);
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
