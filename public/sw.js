/* CCH Screening service worker: app shell is stored in the browser so the app opens instantly.
   - Pages (HTML): network first (3 s), falls back to the saved copy when offline/slow.
   - Versioned assets (?v=N), icons, manifest: saved copy first.
   - /api/* is never cached (patient data always comes live from the sheet). */
const VER = 'cch-v8';
const SHELL = ['/', '/manifest.webmanifest', '/style.css?v=8', '/schema.js?v=8', '/app.js?v=8',
  '/icon-192.png', '/apple-touch-icon.png', '/favicon.svg', '/favicon-32.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VER).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VER).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  if (r.mode === 'navigate') { e.respondWith(pageFirstNetwork(r)); return; }
  e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => {
    if (res.ok) { const cp = res.clone(); caches.open(VER).then(c => c.put(r, cp)); }
    return res;
  })));
});
async function pageFirstNetwork(req) {
  const cache = await caches.open(VER);
  try {
    const res = await Promise.race([fetch(req), new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 3000))]);
    if (res.ok) cache.put('/', res.clone());
    return res;
  } catch (err) {
    return (await cache.match('/')) || (await cache.match(req)) || Response.error();
  }
}
