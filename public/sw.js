const CACHE = "seek-school-shell-v1";
const STATIC = ["/", "/login", "/manifest.webmanifest"];
self.addEventListener("install", (event) => event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(STATIC)).then(() => self.skipWaiting())));
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  // Never cache API calls, authenticated pages, uploaded files, or financial/student data.
  if (new URL(request.url).pathname.startsWith("/api/") || request.headers.has("authorization")) return;
  event.respondWith(fetch(request).catch(() => caches.match(request).then((saved) => saved || caches.match("/login"))));
});
