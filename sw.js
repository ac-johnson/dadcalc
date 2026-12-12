// Service worker: works offline, but always prefers fresh files when online.
// Strategy: network-first (revalidating past the browser's HTTP cache),
// falling back to the offline copy when there is no connection.
// Bump VERSION whenever files change.
const VERSION = 'dadcalc-v3';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/calc.css',
  'css/sliderule.css',
  'js/main.js',
  'js/engine.js',
  'js/display.js',
  'js/keymap.js',
  'js/lcd.js',
  'js/back.js',
  'js/sliderule.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  // cache: 'reload' skips the HTTP cache so we never store stale copies
  event.waitUntil(
    caches.open(VERSION)
      .then((c) => c.addAll(FILES.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      const fresh = await fetch(req, { cache: 'no-cache' });
      if (fresh.ok) cache.put(req, fresh.clone());
      return fresh;
    } catch (e) {
      const hit = await cache.match(req, { ignoreSearch: true });
      return hit || Response.error();
    }
  })());
});
