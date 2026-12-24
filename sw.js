/* sw.js — keeps a copy of the app on the device so it opens with no connection.
   Change VERSION whenever any file below changes, or phones will keep the old copy.
   Only app files are stored here. The plan itself lives in the page's own storage. */
var VERSION = '6';
var PREFIX = 'wedding-planner-app-';
var CACHE = PREFIX + VERSION;
var FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'css/scenes.css', 'js/early.js', 'js/calc.js', 'js/store.js', 'js/photos.js', 'js/weather.js', 'js/ui.js', 'js/scenes.js', 'js/core.js',
  'js/views-money.js', 'js/views-people.js', 'js/views-plan.js', 'js/views-extra-money.js', 'js/views-extra-ideas.js', 'js/views-dates.js', 'js/views-nj.js', 'js/boot.js', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); }));
  }));
});
self.addEventListener('activate', function (e) {
  // Other sites under the same address share this cache list, so only our own old copies are removed.
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('message', function (e) { if (e.data === 'activate') self.skipWaiting(); });
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  var root = new URL('./', self.location.href);
  var isApp = e.request.mode === 'navigate' && (url.pathname === root.pathname || url.pathname === root.pathname + 'index.html');
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(isApp ? 'index.html' : e.request, { ignoreSearch: true }).then(function (hit) { return hit || fetch(e.request); });
  }));
});
