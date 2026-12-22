export interface Product {
  id: string;
  vendor: string;
  title: string;
  subtitle?: string | null;
  priceZAR: number | null;
  priceUSD?: number | null;
  listPriceZAR?: number | null;
  listPriceUSD?: number | null;
  discountPercent?: number | null;
  currency?: string;
  image?: string | null;
  url?: string | null;
  inStock?: boolean | null;
  stockLabel?: string | null;
  rating?: number | null;
  reviews?: number | null;
  markupPercent?: number;
  demo?: boolean;
}

export interface VendorMeta {
  name: string;
  color: string;
}

export type VendorMetaMap = Record<string, VendorMeta>;

export interface Category {
  id: string;
  name: string;
  count?: number;
}

export interface VendorCategories {
  ok: boolean;
  categories: Category[];
  error?: string | null;
}

export type CategoriesMap = Record<string, VendorCategories>;

export interface VendorStatus {
  ok: boolean;
  error?: string;
  code?: string;
  demo?: boolean;
  needsHuman?: boolean;
  count?: number;
}

export interface SearchResponse {
  products: Product[];
  next: string | null;
  vendors: Record<string, VendorStatus>;
}

export interface AppConfig {
  zarToUsd: number;
  markupPercent: number;
  vendorMarkups: Record<string, number>;
  vendors: Record<string, { enabled: boolean }>;
  demoFallback: boolean;
  vendorMeta: VendorMetaMap;
}

export interface CategoryRef {
  vendor: string;
  id: string;
  name: string;
}
