'use strict';
/* GRAVIS PWA service worker: static shell only.
   /api/* is NEVER cached (chat/finance/voice must always be live). */
var CACHE = 'gravis-pwa-v1';
var SHELL = [
  './',
  './index.html',
  './manifest.json',
  './pwa-install-ui.js'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys
        .filter(function (k) { return k.indexOf('gravis-pwa-') === 0 && k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isApi(url) { return url.pathname.indexOf('/api/') !== -1; }
function isStatic(url) { return /\.(?:js|css|png|jpg|jpeg|svg|ico|json|woff2?)$/.test(url.pathname); }

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // fonts/CDN: browser default
  if (isApi(url)) return; // network only, never cached

  if (req.mode === 'navigate') {
    // Network-first so a fresh deploy always wins; cached shell only offline.
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (hit) {
          return hit || caches.match('./');
        });
      })
    );
    return;
  }

  if (isStatic(url)) {
    // Stale-while-revalidate for static assets only.
    event.respondWith(
      caches.match(req).then(function (hit) {
        var network = fetch(req).then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put(req, copy); });
          }
          return res;
        }).catch(function () { return hit; });
        return hit || network;
      })
    );
  }
});
