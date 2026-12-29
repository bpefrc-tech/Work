'use strict';
const CACHE_VERSION = 'bpe-work-mobile-shell-v1-20261229-1';
const SHELL_ASSETS = [
  './mobile.html',
  './mobile-manifest.webmanifest',
  './mobile-app.js?v=mobile-app-central-20261229-1',
  './mobile-data-status.js?v=mobile-db-central-20261229-1',
  './mobile-nav-fix.js?v=mobile-nav-area-route-20261229-1',
  './online-presence.js?v=20261228-2',
  './assets/bpe-work-icon.svg'
];
const SHELL_URLS = new Set(SHELL_ASSETS.map(path => new URL(path, self.location.href).href));
const HOME_PATH = new URL('./mobile.html', self.location.href).pathname;
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(cache => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('bpe-work-mobile-') && key !== CACHE_VERSION).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    if (url.pathname !== HOME_PATH) return;
    event.respondWith(
      fetch(request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then(cache => cache.put('./mobile.html', copy));
        }
        return response;
      }).catch(async () => (await caches.match('./mobile.html')) || Response.error())
    );
    return;
  }
  if (!SHELL_URLS.has(request.url)) return;
  event.respondWith(caches.match(request).then(cached => cached || fetch(request)));
});
