const LEGACY_CACHE = "seek-school-shell-v1";

self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.delete(LEGACY_CACHE).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || request.mode !== "navigate" || url.origin !== self.location.origin ||
      url.pathname.startsWith("/api/") || url.pathname.startsWith("/uploads/")) return;

  // Authenticated navigations can redirect. Keep all school HTML out of the offline cache.
  event.respondWith(fetch(request).catch(() => new Response(
    "Sabaq School server is unavailable. Check your connection and reload this page.",
    { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } },
  )));
});
