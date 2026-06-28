const CACHE_NAME = "yiqi-hua-v5";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./purchase.html",
  "./privacy.html",
  "./terms.html",
  "./support.html",
  "./styles.css",
  "./site-config.js",
  "./app.js",
  "./service-worker.js",
  "./resources/drawing-resources.json",
  "./manifest.webmanifest",
  "./assets/app-icon-192.png",
  "./assets/app-icon-512.png",
  "./assets/app-icon.png",
  "./assets/hero-showcase.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  const isLocal = url.origin === self.location.origin;
  const isStaticAsset = isLocal && url.pathname.startsWith("/assets/");
  const acceptsHtml = event.request.headers.get("accept")?.includes("text/html");

  if (!isStaticAsset || acceptsHtml) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        return response;
      });
    })
  );
});
