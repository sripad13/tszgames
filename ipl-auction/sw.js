// Offline cache: the game is fully static, so it works without a connection after the first visit.
const CACHE = 'mock-auction-v6';
const FILES = ['./', 'index.html', 'css/style.css', 'js/data.js', 'js/engine.js', 'js/grade.js', 'js/mqtt-room.js', 'js/app.js', 'assets/icon.svg', 'manifest.webmanifest'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first, cache as fallback, so updates show up straight away when online.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // Only this site's own files: never cache analytics, ads or the room relay.
  if (new URL(e.request.url).origin !== self.location.origin) return;
  // Pages (/auction, /room-x4zbf…): network first, the app shell when offline.
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request))
  );
});
