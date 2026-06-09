/* sw.js — 簡易離線快取，讓 App 可加入主畫面後離線開啟 */
const CACHE = 'invoice-lottery-v1';
const ASSETS = [
  './', './index.html', './styles.css',
  './app.js', './prize.js', './officialApi.js',
  './prizes.json', './manifest.webmanifest', './icon.svg',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // 中獎號碼採「網路優先」，確保拿到最新；其餘採「快取優先」
  if (url.pathname.endsWith('prizes.json')) {
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
