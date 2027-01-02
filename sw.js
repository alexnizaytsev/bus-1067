// Офлайн-режим: сначала сеть, чтобы расписание было свежим, а без неё — сохранённая копия
var PREFIX = 'bus-1067-';
var CACHE = PREFIX + 'v2';
var FILES = ['./', 'manifest.json', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
var TIMEOUT = 3000;

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) {
        return cache.addAll(FILES.map(function (url) { return new Request(url, { cache: 'reload' }); }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (key) {
        return key.indexOf(PREFIX) === 0 && key !== CACHE;
      }).map(function (key) { return caches.delete(key); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET' || request.url.indexOf(self.registration.scope) !== 0) return;
  // Любой переход внутри приложения ведёт на одну страницу
  var key = request.mode === 'navigate' ? './' : request;

  var network = fetch(request).then(function (response) {
    if (!response.ok) return response;
    var copy = response.clone();
    return caches.open(CACHE)
      .then(function (cache) { return cache.put(key, copy); })
      .then(function () { return response; }, function () { return response; });
  });
  event.waitUntil(network.catch(function () {}));

  event.respondWith(new Promise(function (resolve, reject) {
    var fromCache = function () {
      return caches.open(CACHE).then(function (cache) { return cache.match(key, { ignoreSearch: true }); });
    };
    // При очень медленной сети не ждём дольше трёх секунд
    setTimeout(function () {
      fromCache().then(function (cached) { if (cached) resolve(cached); }, function () {});
    }, TIMEOUT);
    network.then(resolve, function (error) {
      fromCache().then(function (cached) { if (cached) resolve(cached); else reject(error); }, reject);
    });
  }));
});
