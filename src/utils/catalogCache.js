// In-memory only: cache is discarded when authentication changes or a request fails.
export function createCatalogCache(ttl = 60000, now = Date.now) {
  const entries = new Map();
  let scope;
  return (key, currentScope, load) => {
    if (scope !== currentScope) { entries.clear(); scope = currentScope; }
    const existing = entries.get(key);
    if (existing && (existing.pending || existing.expiresAt > now())) return existing.promise;
    const entry = { pending: true, expiresAt: 0 };
    entry.promise = Promise.resolve().then(load).then(value => {
      entry.pending = false; entry.expiresAt = now() + ttl; return value;
    }, error => { if (entries.get(key) === entry) entries.delete(key); throw error; });
    entries.set(key, entry);
    return entry.promise;
  };
}
