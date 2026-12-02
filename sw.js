const VERSION = '2.19.3';
const SHELL_CACHE = `hymn-v${VERSION}-navigation-fix`;
const DATA_CACHE = `hymn-data-v${VERSION}`;

const PRECACHE_URLS = [
  './',
  'index.html',
  'style.css',
  'i18n.js',
  'account.js',
  'admin.js',
  'compose.js',
  'namehymn.js',
  'section-nav.js',
  'model-picker.js',
  'install.js',
  'app.js',
  'config.js',
  'md.js',
  'version.json',
  'CHANGELOG.md',
  'CREDITS.md',
  'privacy.html',
  'manifest.webmanifest',
  'manifest-en.webmanifest',
  'favicon.svg',
  'assets/art/seal-shi.svg',
  'assets/art/watermark.svg',
  'assets/fonts/cormorant-garamond-latin.woff2',
  'assets/fonts/genwanmin2-tw-sb-subset.woff2',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
  'data/meta.json',
  'data/stats.json',
  'data/hymns.json',
  'data/rhymes.json',
  'data/bible/books.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const keep = new Set([SHELL_CACHE, DATA_CACHE]);
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('hymn-') && !keep.has(key))
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isDataJsonRequest(url) {
  const scopePath = new URL(self.registration.scope).pathname;
  return url.pathname.startsWith(`${scopePath}data/`) && url.pathname.endsWith('.json');
}

async function networkFirstNavigation(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const res = await fetch(request);
    if (res && res.ok) {
      cache.put(request, res.clone()).catch(() => {});
    }
    return res;
  } catch (_) {
    const url = new URL(request.url);
    const scopePath = new URL(self.registration.scope).pathname;
    const isHome = url.pathname === scopePath || url.pathname === scopePath + 'index.html';
    const cached = await cache.match(request) || (isHome && (await cache.match('index.html') || await cache.match('./')));
    if (cached) return cached;
    return new Response('離線狀態，無法載入頁面。', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
}

async function networkFirstShell(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const res = await fetch(request);
    if (res && res.ok) {
      cache.put(request, res.clone()).catch(() => {});
    }
    return res;
  } catch (_) {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw new Error('Offline and not cached');
  }
}

async function staleWhileRevalidateData(request) {
  const dataCache = await caches.open(DATA_CACHE);
  const cached = await dataCache.match(request) || await caches.match(request);

  const networkPromise = fetch(request)
    .then((res) => {
      if (res && res.ok) {
        dataCache.put(request, res.clone()).catch(() => {});
      }
      return res;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }

  const fresh = await networkPromise;
  if (fresh) return fresh;

  return new Response(JSON.stringify({ error: 'offline' }), {
    status: 503,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request));
    return;
  }

  if (isDataJsonRequest(url)) {
    event.respondWith(staleWhileRevalidateData(request));
    return;
  }

  event.respondWith(networkFirstShell(request));
});
