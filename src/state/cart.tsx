import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import type { Product } from '../types';

const KEY = 'qs_cart';

export interface CartItem {
  product: Product;
  qty: number;
}

interface CartValue {
  items: CartItem[];
  count: number;
  add: (p: Product) => void;
}

const Ctx = createContext<CartValue>({ items: [], count: 0, add: () => {} });
export const useCart = () => useContext(Ctx);

function load(): CartItem[] {
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') return [];
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(load);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(KEY, JSON.stringify(items.slice(-100)));
    } catch {}
  }, [items]);

  const add = (p: Product) =>
    setItems((list) => {
      const i = list.findIndex((x) => x.product.id === p.id);
      if (i >= 0) {
        const next = [...list];
        next[i] = { ...next[i], qty: next[i].qty + 1 };
        return next;
      }
      return [...list, { product: p, qty: 1 }];
    });

  const count = items.reduce((n, x) => n + x.qty, 0);
  return <Ctx.Provider value={{ items, count, add }}>{children}</Ctx.Provider>;
}
