const CACHE_NAME = 'idfl-stockline-shell-v12-reliable-navigation';
const CACHE_PREFIX = 'idfl-stockline-shell-';
const APP_SHELL = ['./', './index.html', './favicon.svg', './manifest.webmanifest', './stock-records.js', './stock-record-cloud.js', './inventory-csv.js?v=5', './launcher.html', './launcher.svg', './launcher.webmanifest'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Keep the existing worker active if the essential inventory shell is unavailable.
    await cache.add('./index.html');
    // Optional resources must not make an otherwise working release fail to install.
    await Promise.allSettled(APP_SHELL.filter(path => path !== './index.html').map(path => cache.add(path)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

function navigationCacheKey(request) {
  const path = new URL(request.url).pathname;
  const scope = new URL(self.registration.scope).pathname;
  if (path === scope || path === scope + 'index.html') return './index.html';
  if (path === scope + 'launcher.html') return './launcher.html';
  return null;
}

function offlinePage() {
  return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>StockLine - Connection unavailable</title><style>body{font:16px system-ui;margin:0;padding:24px;background:#f8fafc;color:#142023;display:grid;min-height:90vh;place-items:center}main{max-width:400px}button{background:#0f766e;color:white;border:0;padding:11px 18px;border-radius:8px;font:inherit;cursor:pointer}</style><main><h1>StockLine</h1><p>The inventory could not be reached. Check your connection and try again. Your saved inventory and login settings have not been cleared.</p><button onclick="location.reload()">Try again</button></main></html>', {
    status:503,
    headers:{'Content-Type':'text/html; charset=UTF-8','Cache-Control':'no-store'}
  });
}

async function serveNavigation(request) {
  const key = navigationCacheKey(request);
  if (!key) return fetch(request);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const response = await fetch(request, {cache:'no-cache', signal:controller.signal});
    clearTimeout(timeout);
    if (response.ok && response.type !== 'opaque' && (response.headers.get('content-type') || '').includes('text/html')) {
      // Only store the exact page requested. A launcher response must never replace index.html.
      try {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(key, response.clone());
      } catch (_) { /* A cache failure must not stop a valid network response. */ }
      return response;
    }
    if (response.status < 500) return response;
  } catch (_) {
    // When the network is unavailable, fall back to the last good shell.
  } finally {
    clearTimeout(timeout);
  }
  try {
    const cached = await caches.match(key);
    if (cached) return cached;
  } catch (_) { /* Show the retry screen if browser storage is unavailable. */ }
  return offlinePage();
}

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(serveNavigation(event.request));
    return;
  }
  event.respondWith(caches.match(event.request).catch(() => undefined).then(cached => cached || fetch(event.request)));
});
