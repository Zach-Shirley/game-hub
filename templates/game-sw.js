// Service worker for an installable arcade game, generated at build time by scripts/build.mjs.
// Scope: /play/__ID__/. Precaches every file of the game so it plays offline after the first load,
// and caches Google Fonts the first time they load. Only touches caches named "__ID__-...".
const ID = '__ID__';
const VERSION = `${ID}-__HASH__`;
const BASE = `/play/${ID}/`;
const FILES = __FILES__;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => BASE + f))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(`${ID}-`) && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (font) {
    e.respondWith(caches.open(`${ID}-fonts`).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin !== location.origin || !url.pathname.startsWith(BASE)) return;
  // Pages: network first so updates arrive, cached copy offline. Hashed assets: cache first.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) caches.open(VERSION).then(c => c.put(BASE + 'index.html', res.clone()));
      return res;
    }).catch(() => caches.match(BASE + 'index.html')));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req)));
});
