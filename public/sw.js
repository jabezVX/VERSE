const CACHE_NAME = "verse-shell-v1";
const APP_ROOT = new URL("./", self.registration.scope).href;
const APP_FILES = [
  APP_ROOT,
  new URL("manifest.webmanifest", APP_ROOT).href,
  new URL("icons/icon-192.png", APP_ROOT).href,
  new URL("icons/icon-512.png", APP_ROOT).href,
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const response = await fetch(APP_ROOT);
      if (!response.ok) throw new Error("The VERSE app shell could not be cached.");
      const html = await response.clone().text();
      const assets = [...html.matchAll(/(?:src|href)=["']([^"']+\.(?:js|css))["']/g)]
        .map((match) => new URL(match[1], APP_ROOT).href);
      const cache = await caches.open(CACHE_NAME);
      await cache.put(APP_ROOT, response);
      await cache.addAll([...APP_FILES.slice(1), ...assets]);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith("verse-shell-") && key !== CACHE_NAME)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action && event.action !== "open") return;
  const targetUrl = event.notification.data?.url ?? APP_ROOT;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(APP_ROOT) && "focus" in client) {
        client.postMessage({ type: "OPEN_READER" });
        await client.focus();
        return;
      }
    }
    await self.clients.openWindow(targetUrl);
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  if (request.method !== "GET" || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    if (request.mode === "navigate") {
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(APP_ROOT, response.clone());
        return response;
      } catch {
        const cachedPage = await cache.match(APP_ROOT);
        if (cachedPage) return cachedPage;
        throw new Error("The VERSE app shell is not available offline.");
      }
    }

    const cachedResponse = await cache.match(request);
    if (cachedResponse) return cachedResponse;
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  })());
});
