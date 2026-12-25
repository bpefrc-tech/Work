'use strict';

const CACHE_VERSION = 'bpe-work-shell-v16-bl-location-priority-20261225';
const SHELL_ASSETS = [
  './',
  './index.html',
  './portal.css?v=permit-side-split-direct-20261225-3',
  './manifest.webmanifest?v=pwa-20261225-1',
  './app.js?v=pwa-20261225-1',
  './app-mode.css?v=app-interactions-20261225-1',
  './app-mode.js?v=app-interactions-20261225-1',
  './assets/bpe-work-icon.svg'
];
const SHELL_URLS = new Set(SHELL_ASSETS.map(path => new URL(path, self.location.href).href));
const HOME_PATH = new URL('./index.html', self.location.href).pathname;
const ROOT_PATH = new URL('./', self.location.href).pathname;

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
      .then(keys => Promise.all(keys.filter(key => key.startsWith('bpe-work-') && key !== CACHE_VERSION).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Only the Portal home page is available offline. Work Permit pages,
  // attachments, authentication, database APIs and all other routes stay network-only.
  if (request.mode === 'navigate') {
    if (url.pathname !== HOME_PATH && url.pathname !== ROOT_PATH) return;
    event.respondWith(
      fetch(request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then(cache => cache.put('./index.html', copy));
        }
        return response;
      }).catch(async () => {
        return (await caches.match('./index.html')) || Response.error();
      })
    );
    return;
  }

  if (!SHELL_URLS.has(request.url)) return;
  event.respondWith(
    caches.match(request).then(cached => cached || fetch(request))
  );
});
