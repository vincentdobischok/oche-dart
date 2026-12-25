/* Oche – Service Worker
   Vorlage: dev/pwa/sw.js. VERSION und ASSETS setzt dev/pwa/build-pwa.py in die Kopie im Repo-Root. */
const VERSION = '44affa9db133';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './impressum.html',
  './datenschutz.html',
  './nutzungsbedingungen.html',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './favicon-32.png',
  './fonts/Barlow-400-latin-ext.woff2',
  './fonts/Barlow-400-latin.woff2',
  './fonts/Barlow-500-latin-ext.woff2',
  './fonts/Barlow-500-latin.woff2',
  './fonts/Barlow-600-latin-ext.woff2',
  './fonts/Barlow-600-latin.woff2',
  './fonts/Barlow-700-latin-ext.woff2',
  './fonts/Barlow-700-latin.woff2',
  './fonts/BarlowCondensed-500-latin-ext.woff2',
  './fonts/BarlowCondensed-500-latin.woff2',
  './fonts/BarlowCondensed-600-latin-ext.woff2',
  './fonts/BarlowCondensed-600-latin.woff2',
  './fonts/BarlowCondensed-700-latin-ext.woff2',
  './fonts/BarlowCondensed-700-latin.woff2',
  './fonts/BarlowCondensed-800-latin-ext.woff2',
  './fonts/BarlowCondensed-800-latin.woff2',
  './fonts/OFL.txt'
];
const CACHE = 'oche-' + VERSION;

self.addEventListener('install', (event) => {
  // Kein skipWaiting: die Seite zeigt einen Update-Toast und entscheidet selbst.
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('oche-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navigation: cache-first aus dem versionierten Precache (startet auch bei schlechtem Netz sofort).
  // Updates kommen über eine geänderte sw.js (neue VERSION) → Install → Update-Toast in der App.
  const base = new URL('./', self.location).pathname;
  if (req.mode === 'navigate' && (url.pathname === base || url.pathname === base + 'index.html')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = (await cache.match('./index.html')) || (await cache.match('./'));
      if (hit) return hit;
      try {
        return await fetch(req);
      } catch (e) {
        return Response.error();
      }
    })());
    return;
  }

  // Fonts, Icons, Manifest: cache-first, bei Fehlschlag Netz (und nachcachen).
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    } catch (e) {
      return Response.error();
    }
  })());
});
