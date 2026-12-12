// Service worker: cache everything so the calculator works offline.
// Bump VERSION whenever any file changes so phones pick up the update.
const VERSION = 'dadcalc-v1';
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
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((hit) => hit || fetch(event.request)),
  );
});
