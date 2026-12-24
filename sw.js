const CACHE = 'ledger-v30';
const FILES = ['./', 'index.html', 'style.css', 'script.js', 'features.js', 'select.js', 'config.js', 'manifest.json', 'icon.svg', 'contact-addon.js', 'contact-addon.css', 'final-addons.js', 'license.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) =>
    Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

// الشبكة أولاً حتى تظهر التحديثات، والنسخة المخزنة عند انقطاع الإنترنت
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' })
    .then((r) => {
      if (r.ok) {
        const copy = r.clone();
        e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
      }
      return r;
    })
    .catch(() => caches.match(e.request).then((r) => r || Response.error())));
});
