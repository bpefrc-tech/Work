'use strict';

const CACHE_VERSION = 'bpe-work-shell-v1-20261225';
const SHELL_ASSETS = [
  './',
  './index.html',
  './portal.css?v=permit-side-split-direct-20261225-3',
  './manifest.webmanifest?v=pwa-20261225-1',
  './app.js?v=pwa-20261225-1',
  './assets/bpe-work-icon.svg'
];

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

const isSensitiveOrDynamic = url => {
  const path = url.pathname.toLowerCase();
  return path.includes('/rest/v1/')
    || path.includes('/auth/')
    || path.includes('/storage/')
    || path.includes('/functions/')
    || path.includes('/realtime/')
    || path.includes('/graphql')
    || path.includes('/wp-approval');
};

const isStaticAsset = url => /\.(?:css|js|mjs|svg|png|webp|jpg|jpeg|woff2?|ttf|ico|webmanifest)$/i.test(url.pathname);

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || isSensitiveOrDynamic(url)) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(async () => {
        const cached = await caches.match(request);
        return cached || caches.match('./index.html');
      })
    );
    return;
  }

  if (!isStaticAsset(url)) return;

  event.respondWith(
    caches.match(request).then(cached => {
      const network = fetch(request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(() => cached);
      return cached || network;
    })
  );
});