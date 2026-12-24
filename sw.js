const prefix = 'ded-moroz-constructor-';
const cacheName = prefix + 'v3';
const shell = ['./','./index.html','./style.css','./app.js','./model.js','./content.js','./repertoire.js',
  './manifest.webmanifest','./icon-192.png','./icon-512.png','./README.md'];
const assets = new Set(shell.map(path => new URL(path,self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.mode !== 'navigate' && !assets.has(request.url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const url = new URL(request.url);
    url.search = '';
    const cached = await cache.match(url.href);
    return cached || fetch(request);
  })());
});
