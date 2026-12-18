const CACHE_NAME = "luma-asset-v5";
const fileUrl = (name) => new URL(name, self.registration.scope).pathname;
const APP_SHELL = [
  "",
  "index.html",
  "styles.css",
  "luma-overrides.css",
  "personalize.css",
  "clutter-overrides.css",
  "app.js",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png"
].map(fileUrl);

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const request = event.request;
  event.respondWith(
    fetch(request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match(fileUrl("index.html"))))
  );
});
