const CACHE_NAME = 'metriflux-static-v81';
const APP_SHELL = [
  './',
  './index.html',
  './app.html',
  './vendas.css?v=20261217-r3',
  './vendas.js?v=20261217-r3',
  './fonts/dm-sans-latin.woff2',
  './fonts/manrope-latin.woff2',
  './planos.html',
  './styles.css?v=20261214-mobile-actions-v2',
  './app.js?v=20261213-qa-v1',
  './form-validation.js',
  './vendor/html2pdf.bundle.min.js?v=0.14.0',
  './money-input.js',
  './offline-billing.js',
  './cloud-sync-policy.js',
  './local-account-storage.js',
  './api/config?v=20261122-metriflux-plan-pricing',
  './manifest.webmanifest?v=20261122-metriflux-plan-pricing',
  './metriflux-favicon.png',
  './metriflux-favicon-32.png',
  './metriflux-icon-128.png',
  './metriflux-logo-320.png',
  './login-print-roll-v1.png',
  './metriflux-icon-192.png',
  './metriflux-icon-512.png',
];
const APP_SHELL_URLS = new Set(APP_SHELL.map((asset) => new URL(asset, self.location.href).href));

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;
  const isAppShellAsset = APP_SHELL_URLS.has(requestUrl.href);
  const isNavigation = event.request.mode === 'navigate';
  if (!isAppShellAsset && !isNavigation) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(event.request);
      if (isAppShellAsset && response.ok) await cache.put(event.request, response.clone());
      return response;
    } catch (error) {
      const cached = await cache.match(event.request);
      if (cached) return cached;
      if (isNavigation) {
        const appShell = await cache.match(new URL('./app.html', self.location.href).href);
        if (appShell) return appShell;
      }
      throw error;
    }
  })());
});
