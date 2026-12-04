// Foundry Arcade hub service worker. Scope is the whole site, but it only handles the hub's own
// files: games under /play/ are left alone (installable games have their own workers scoped to
// /play/<id>/), and it only ever deletes its own "arcade-" caches.
const VERSION = 'arcade-v4';
const SHELL = ['/', '/index.html', '/style.css', '/app.js', '/games.json', '/manifest.webmanifest', '/icons/icon.svg', '/icons/icon-192.png', '/arcade/game.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('arcade-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/play/')) return;
  // Network first so new games and fixes show up right away; cache is the offline fallback.
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('/')))
  );
});
