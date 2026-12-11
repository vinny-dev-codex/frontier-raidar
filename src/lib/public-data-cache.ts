// Only public, read-only API responses belong in this cache. Never cache credentials.
const CACHE = "frontier-public-data-v1";
const EVENT = "frontier-public-data-updated";
const FRESH_MS = 60_000;
type Entry = { value?: unknown; expires: number; pending?: Promise<unknown> };
const entries = new Map<string, Entry>();

export function subscribePublicData(url: string, callback: () => void) {
  const listener = (event: Event) => { if ((event as CustomEvent).detail === url) callback(); };
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}

export function loadPublicJson<T>(url: string, parse: (data: unknown) => T): Promise<T> {
  let entry = entries.get(url);
  if (!entry) { entry = { expires: 0 }; entries.set(url, entry); }
  const current = entry;
  const refresh = () => {
    if (current.pending) return current.pending as Promise<T>;
    const request = (async () => {
      const response = await fetch(url, { signal: AbortSignal.timeout(8_000), credentials: "omit" });
      if (!response.ok) throw new Error(`Public data unavailable (${response.status}).`);
      const value = parse(await response.json());
      current.value = value;
      current.expires = Date.now() + FRESH_MS;
      try {
        if (typeof caches !== "undefined") {
          const cache = await caches.open(CACHE);
          await cache.put(url, new Response(JSON.stringify({ value, savedAt: Date.now() }), { headers: { "Content-Type": "application/json" } }));
        }
      } catch { /* Reading still works when browser storage is disabled or full. */ }
      if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVENT, { detail: url }));
      return value;
    })();
    current.pending = request;
    void request.finally(() => { current.pending = undefined; }).catch(() => {});
    return request;
  };
  if (current.value !== undefined) {
    if (current.expires <= Date.now()) void refresh().catch(() => {});
    return Promise.resolve(current.value as T);
  }
  if (current.pending) return current.pending as Promise<T>;
  const restore = (async () => {
    try {
      if (typeof caches !== "undefined") {
        const cached = await (await caches.open(CACHE)).match(url);
        if (cached) {
          const stored = await cached.json();
          current.value = parse(stored.value);
          current.expires = Number(stored.savedAt) + FRESH_MS;
        }
      }
    } catch { /* Invalid or unavailable storage falls back to the network. */ }
    current.pending = undefined;
    if (current.value !== undefined) {
      if (current.expires <= Date.now()) void refresh().catch(() => {});
      return current.value as T;
    }
    return refresh();
  })();
  current.pending = restore;
  return restore;
}
