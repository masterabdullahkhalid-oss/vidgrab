// Pages come from the network first, so they are always current; the cache is their offline copy.
// Files with a version in the address (?v=8) never change, so they come from the cache at once.
const CACHE = 'vidgrab-web-v2';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('vidgrab-web-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope) || new URL(r.url).searchParams.has('text')) return;
  e.respondWith((async () => {
    if (new URL(r.url).searchParams.has('v')) { const hit = await caches.match(r); if (hit) return hit; }
    try {
      const res = await fetch(r);
      if (res.ok && res.status === 200) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(r, copy))); }
      return res;
    } catch (err) {
      const hit = await caches.match(r, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});
