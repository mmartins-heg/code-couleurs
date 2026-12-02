'use strict';

const scope = self.registration.scope;
const cachePrefix = `code-couleurs:${scope}:`;
const cacheName = `${cachePrefix}v1`;
const indexUrl = new URL('./index.html', scope).href;
const appUrls = new Set([
  './index.html', './style.css', './game-core.js', './app.js', './pwa.js',
  './favicon.svg', './manifest.webmanifest', './icons/icon-192.png',
  './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png',
].map(path => new URL(path, scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll([...appUrls].map(url => new Request(url, { cache: 'reload' }))),
  ));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(cachePrefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function load(request, cacheUrl) {
  let response;
  try {
    response = await fetch(request);
  } catch (error) {
    const cached = await caches.match(cacheUrl, { cacheName });
    if (cached) return cached;
    throw error;
  }

  if (response.ok && !response.redirected) {
    try {
      const cache = await caches.open(cacheName);
      await cache.put(cacheUrl, response.clone());
    } catch {
      // Le stockage peut être plein. La réponse réseau reste utilisable.
    }
  }
  return response;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  let cacheUrl = url.href;
  if (request.mode === 'navigate') {
    const page = `${url.origin}${url.pathname}`;
    if (page !== scope && page !== indexUrl) return;
    // Le serveur utilise la même page pour la partie, le mode test et le guide.
    cacheUrl = indexUrl;
  } else if (!appUrls.has(cacheUrl)) {
    return;
  }

  event.respondWith(load(request, cacheUrl));
});
