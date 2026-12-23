const name = 'pickup-five-__VERSION__';
self.addEventListener('install', (event) =>
  event.waitUntil(
    caches
      .open(name)
      .then((cache) => cache.addAll(__ASSETS__))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('pickup-five-') && key !== name)
            .map((key) => caches.delete(key)),
        ),
      ),
  ),
);
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (
    url.origin !== location.origin ||
    event.request.method !== 'GET' ||
    !url.pathname.startsWith('/pickup-five/')
  )
    return;
  const key = event.request.mode === 'navigate' ? './' : event.request;
  event.respondWith(
    caches
      .open(name)
      .then((cache) => cache.match(key))
      .then((res) => res || fetch(event.request)),
  );
});
