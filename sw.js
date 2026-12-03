/*
 * portfolioX service worker.
 * - Navigations: network-first (a deploy is picked up on the next visit),
 *   falling back to the cached shell when offline.
 * - Same-origin JS/CSS: network-first (always matches the fresh HTML),
 *   cache only when offline.
 * - Other same-origin assets (fonts/images): stale-while-revalidate -
 *   served instantly from cache while a background fetch refreshes it.
 * - Cross-origin requests (GitHub API, Formspree, analytics, CDN) are
 *   never intercepted.
 *
 * Bump CACHE_VERSION when you want to force-drop every cached asset.
 */
const CACHE_VERSION = 'portfolioX-v64';

const PRECACHE = [
  './',
  'index.html',
  'services.html',
  'assets/css/services.css',
  'assets/js/services.js',
  '404.html',
  'manifest.json',
  'assets/css/style.css',
  'assets/css/featured.css',
  'assets/css/icons.css',
  'assets/js/main.js',
  'assets/js/translations.js',
  'assets/js/voice.js',
  'assets/js/skills-sphere.js',
  'assets/js/avatar.js',
  'assets/js/voice-capture.worklet.js',
  'assets/vendor/bootstrap/css/bootstrap.subset.min.css',
  'assets/vendor/glightbox/css/glightbox.min.css',
  'assets/vendor/glightbox/js/glightbox.min.js',
  'assets/vendor/typed.js/typed.umd.js',
  'assets/fonts/inter-var-latin.woff2',
  'assets/fonts/source-serif-4-var-latin.woff2',
  'assets/fonts/bootstrap-icons-subset.0100bacf.woff2',
  'assets/img/favicon.svg',
  'assets/img/aldo_alex_nganji-480.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      // cache: 'reload' bypasses the HTTP cache - otherwise the install could
      // pin stale copies of assets the browser cached before the deploy.
      .then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Page navigations: fresh HTML first, cache as offline fallback.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match(request).then((hit) => hit || caches.match('index.html')))
    );
    return;
  }

  // Scripts and stylesheets: network first, cache only as offline fallback.
  // With stale-while-revalidate, the first visit after a deploy paired the
  // fresh HTML with last version's JS/CSS (e.g. the voice consent step was
  // missing until a reload). Small files, so the round trip is cheap.
  if (/\.(js|css)$/.test(url.pathname)) {
    event.respondWith(
      fetch(new Request(request, { cache: 'no-cache' }))
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Other static assets (images, fonts): stale-while-revalidate. The background refresh uses
  // cache: 'no-cache' so it revalidates with the server instead of quietly
  // re-reading the browser's HTTP cache (which may itself be stale).
  event.respondWith(
    caches.match(request).then((hit) => {
      const refresh = fetch(new Request(request, { cache: 'no-cache' }))
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => hit);
      return hit || refresh;
    })
  );
});
