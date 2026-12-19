const CACHE_NAME = "luma-asset-v21";
const fileUrl = (name) => new URL(name, self.registration.scope).pathname;
const APP_SHELL = [
  "",
  "index.html",
  "styles.css",
  "luma-overrides.css",
  "personalize.css",
  "clutter-overrides.css",
  "review-improvements.css",
  "dark-mode-contrast.css",
  "bottom-nav.css",
  "mobile-header.css",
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
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("luma-asset-") && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(new Request(request, { cache: "no-cache" }))
      .then((response) => {
        if (!response.ok) return response;
        return caches.open(CACHE_NAME)
          .then((cache) => cache.put(request, response.clone()).catch(() => {}))
          .then(() => response);
      })
      .catch(() => caches.match(request).then((cached) => {
        if (cached) return cached;
        if (request.mode === "navigate") return caches.match(fileUrl("index.html"));
        return Response.error();
      }))
  );
});
