const store = new Map();

export function cached(key, ttlMs, fn) {
  const hit = store.get(key);
  if (hit && hit.expires > Date.now()) return Promise.resolve(hit.value);
  return Promise.resolve(fn()).then((value) => {
    store.set(key, { value, expires: Date.now() + ttlMs });
    if (store.size > 500) {
      const now = Date.now();
      for (const [k, v] of store) if (v.expires <= now) store.delete(k);
    }
    return value;
  });
}
