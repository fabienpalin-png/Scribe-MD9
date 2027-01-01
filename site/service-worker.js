const CACHE_NAME = 'scribemd9-v1';

const PRECACHED_URLS = [
  './',
  './index.html',
  './fonctions.html',
  './style.css?v=9.0.1',
  './config.js?v=9.0.1',
  './site.js?v=9.0.1',
  './fonts/cormorant-garamond-400.woff2',
  './fonts/cormorant-garamond-italic.woff2',
  './fonts/newsreader-400.woff2',
  './fonts/newsreader-italic.woff2'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(PRECACHED_URLS).catch(function () {
        // Si un fichier est indisponible, l'installation continue quand même
        // pour ne pas bloquer la mise en cache partielle.
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(
        names.filter(function (n) { return n !== CACHE_NAME; })
          .map(function (n) { return caches.delete(n); })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function (event) {
  event.respondWith(
    caches.match(event.request).then(function (cached) {
      if (cached) return cached;
      return fetch(event.request).then(function (response) {
        if (!response || response.status !== 200 || event.request.method !== 'GET') {
          return response;
        }
        var clone = response.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          cache.put(event.request, clone);
        });
        return response;
      }).catch(function () {
        // En cas d'échec réseau, on sert le cache même pour les pages
        // non pré-cachées (stratégie réseau d'abord, cache en secours).
        return caches.match(event.request);
      });
    })
  );
});