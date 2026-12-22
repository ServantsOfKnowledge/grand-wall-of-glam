// Offline: keep a copy of every file after the first visit, the four walls' data included; fresh from the network when it can.
const CACHE = 'glam-v21', WALLS = ['galleries', 'libraries', 'archives', 'museums'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', 'index.html', 'style.css', 'app.js', 'globe.js', 'explore.js', 'geo.js', 'data/founded.json', 'data/continents.json', 'assets/logo.svg', 'fonts/fonts.css', ...WALLS.map(t => `../wall-of-${t}/data/${t}.json`)]))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;  // photos stay on Commons: don't fill the cache with them
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; }).catch(() => caches.match(e.request)));
});
