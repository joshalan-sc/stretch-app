// Bump this version whenever a bundled file changes.
const prefix = 'stretch-app:' + self.registration.scope + ':';
const cacheName = prefix + 'v15.1';
const shell = new URL('./index.html', self.registration.scope).href;
const files = [
  './index.html', './style.css', './app.js', './i18n.js', './routines.js', './timer.js',
  './poses.js', './library.js', './fitness.js', './fitness-data.js', './exercises.js', './exercise-poses.js', './progress-charts.js',
  './manifest.webmanifest', './icon-192.png', './icon-512.png',
].map(path => new URL(path, self.registration.scope).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(files.map(url => new Request(url, { cache: 'reload' })))));
  // The replacement waits until the previous worker's clients close.
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(prefix) && key !== cacheName)
    .map(key => caches.delete(key)))));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const url = new URL(request.url);
  const home = url.origin + url.pathname;
  const key = request.mode === 'navigate' && (home === self.registration.scope || home === shell)
    ? shell : request.url;
  if (!files.includes(key)) return;
  event.respondWith(caches.open(cacheName).then(async cache =>
    (await cache.match(key)) ?? fetch(request)));
});

self.addEventListener('message', event => {
  if (event.data?.type !== 'APPLY_UPDATE') return;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
    const relevant = clients.filter(client => client.url.startsWith(self.registration.scope));
    if (relevant.length === 1 && relevant[0].id === event.source?.id) return self.skipWaiting();
    event.source?.postMessage({ type: 'UPDATE_BLOCKED' });
  }));
});
