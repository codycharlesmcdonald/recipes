/* Keeps Credit working offline: every file comes from the network when there is one and from the cache when
   there isn't. It only ever answers for the app's own files; nothing a person types passes through here. */
const CACHE = "credit-v3";
const FILES = [
  "./",
  "index.html",
  "style.css",
  "boot.js",
  "official.js",
  "guide.js",
  "core.js",
  "pdftext.js",
  "reports.js",
  "draw.js",
  "guide-view.js",
  "files.js",
  "app.js",
  "manifest.webmanifest",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png"
];

self.addEventListener("install", ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

// Caches belong to the whole site, and Credit shares its site with other apps. Only Credit's own older caches
// are cleared here; another app's cache is never touched.
self.addEventListener("activate", ev => {
  ev.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.indexOf("credit-") === 0 && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network first, so a new version shows the moment it's published; the cache is for when there's no signal.
self.addEventListener("fetch", ev => {
  const req = ev.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  ev.respondWith(caches.open(CACHE).then(cache =>
    fetch(req)
      .then(res => {
        if (res.ok) cache.put(req, res.clone());
        return res;
      })
      .catch(() => cache.match(req, { ignoreSearch: true }).then(hit => hit || Response.error()))
  ));
});
