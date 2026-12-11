const CACHE = "ultima-canetada-v11";
const FILES = ["./","./index.html","./styles.css","./manifest.webmanifest","./js/core.js","./js/draw.js","./js/arenas.js","./js/engine.js","./js/bosses.js","./js/ui.js",
"./assets/icon-192.png","./assets/icon-512.png","./assets/hero-cutout.webp","./assets/face-01.webp","./assets/face-02.webp","./assets/face-03.webp","./assets/face-04.webp","./assets/face-05.webp","./assets/face-06.webp","./assets/face-07.webp","./assets/face-09.webp","./assets/face-10.webp","./assets/face-11.webp","./assets/face-12.webp","./assets/final-01.webp","./assets/final-02.webp","./assets/final-03.webp","./assets/grinch.webp","./assets/thiago.svg"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); return res; }).catch(() => caches.match(r).then(m => m || caches.match("./index.html"))));
});
