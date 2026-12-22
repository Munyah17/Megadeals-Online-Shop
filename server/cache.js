const store = new Map();

export function cached(key, ttlMs, fn, errTtlMs = 0) {
  const hit = store.get(key);
  if (hit && hit.expires > Date.now()) {
    return hit.error ? Promise.reject(hit.error) : Promise.resolve(hit.value);
  }
  const sweep = () => {
    if (store.size > 500) {
      const now = Date.now();
      for (const [k, v] of store) if (v.expires <= now) store.delete(k);
    }
  };
  return Promise.resolve(fn()).then(
    (value) => {
      store.set(key, { value, expires: Date.now() + ttlMs });
      sweep();
      return value;
    },
    (error) => {
      if (errTtlMs) store.set(key, { error, expires: Date.now() + errTtlMs });
      sweep();
      throw error;
    }
  );
}
