const CACHE_NAME = 'idfl-stockline-shell-v11-fast-shell';
const APP_SHELL = ['./', './index.html', './favicon.svg', './manifest.webmanifest', './stock-records.js', './stock-record-cloud.js', './inventory-csv.js?v=5', './launcher.html', './launcher.svg', './launcher.webmanifest'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key !== CACHE_NAME)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    // Return the cached shell immediately on repeat visits. Refresh it in the
    // background so a slow network never blocks the inventory UI.
    event.respondWith(caches.match('./index.html').then(cached => cached || fetch(event.request)));
    event.waitUntil(fetch(event.request).then(response => {
      if (response.ok) return caches.open(CACHE_NAME).then(cache => cache.put('./index.html', response.clone()));
      return null;
    }).catch(() => null));
    return;
  }
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
});

