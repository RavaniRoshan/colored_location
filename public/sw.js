/* colored_location service worker — offline shell (research §7).
   - Navigations: network-first (3s timeout) -> cache -> offline.html retry page.
   - Same-origin assets + seed: cache-first, refreshed in background.
   - OpenFreeMap tiles: ONLY previously-viewed tiles are cached (runtime),
     never prefetched in bulk. Provider terms for SW caching are not expressly
     named by OpenFreeMap (see research Appendix B open question) — this cache
     stores what the user's own browser already requested, nothing more.
   - Data misses return 503 JSON, never the HTML offline page. */
const CACHE = 'cl-v2';
const PRECACHE = ['./', './offline.html', './seed.geojson', './seed.meta.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const timeout = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;

  if (e.request.mode === 'navigate') {
    e.respondWith(
      Promise.race([fetch(e.request), timeout(3000)])
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('./', copy)); return res; })
        .catch(() => caches.match('./').then((c) => c || caches.match('./offline.html'))),
    );
    return;
  }

  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.match(e.request).then((cached) => {
        const network = fetch(e.request).then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
          return res;
        }).catch(() => cached || new Response(JSON.stringify({ error: 'offline', url: url.pathname }), {
          status: 503, headers: { 'Content-Type': 'application/json' },
        }));
        return cached && url.pathname.startsWith('/assets/') ? cached : network;
      }),
    );
    return;
  }

  if (url.hostname.endsWith('openfreemap.org')) {
    e.respondWith(
      caches.match(e.request).then((cached) => cached || fetch(e.request).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
        return res;
      })),
    );
  }
});
