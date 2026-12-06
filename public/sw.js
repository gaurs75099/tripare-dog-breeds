const CACHE_NAME = 'tripare-breed-images-v1';
const MAX_CACHE_ENTRIES = 1200;
const IMAGE_HOST = 'images.dogapi.dog';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('tripare-breed-images-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

async function trimCacheIfNeeded(cache) {
  const keys = await cache.keys();
  if (keys.length <= MAX_CACHE_ENTRIES) return;
  const deleteCount = keys.length - MAX_CACHE_ENTRIES;
  for (let i = 0; i < deleteCount; i += 1) {
    if (keys[i]) {
      await cache.delete(keys[i]);
    }
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let parsedUrl;
  try {
    parsedUrl = new URL(request.url);
  } catch {
    return;
  }

  // Only cache dogapi.dog image CDN requests; leave API /api/v2/* untouched so offline status works accurately
  if (parsedUrl.hostname !== IMAGE_HOST) {
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request, { ignoreVary: true });
      if (cached) {
        return cached;
      }

      try {
        const networkResponse = await fetch(request);
        if (networkResponse && (networkResponse.ok || networkResponse.type === 'opaque')) {
          await cache.put(request, networkResponse.clone());
          void trimCacheIfNeeded(cache);
        }
        return networkResponse;
      } catch {
        return new Response('', { status: 504, statusText: 'Offline image uncached' });
      }
    })()
  );
});
