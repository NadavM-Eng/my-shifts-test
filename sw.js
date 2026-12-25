/* App shell cache: the page opens instantly and works offline. Schedule data is never cached here (API calls are POST).
   Production (/my-shifts/) and the test site (/my-shifts-test/) share one origin, so each only touches its own caches. */
const ENV = self.registration.scope.includes("/my-shifts/") ? "prod" : "test";
const PREFIX = "shifts-" + ENV + "-";
const C = PREFIX + "v4";
const SHELL = ["./", "index.html", "manifest.json", "manifest-dark.json", "icon.svg", "icon-192.png", "icon-512.png", "icon-maskable.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => (k.startsWith(PREFIX) && k !== C) || (ENV === "prod" && k === "shifts-v2")).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const put = (req, res) => { if (res && res.ok) { const cp = res.clone(); caches.open(C).then(c => c.put(req, cp)); } return res; };
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return;
  const u = new URL(r.url), scope = new URL(self.registration.scope);
  if (u.origin === location.origin) {
    if (!u.pathname.startsWith(scope.pathname)) return;
    if (r.mode === "navigate" || u.pathname.endsWith("/") || u.pathname.endsWith(".html") || u.pathname.endsWith(".json")) {
      // network first, so a new version shows up on the next open
      e.respondWith(fetch(r).then(res => put(r, res)).catch(() => caches.match(r, {ignoreSearch:true, cacheName:C}).then(m => m || caches.match(scope.pathname + "index.html", {cacheName:C}))));
    } else {
      e.respondWith(caches.match(r, {ignoreSearch:true, cacheName:C}).then(m => { const f = fetch(r).then(res => put(r, res)).catch(() => m); return m || f; }));
    }
  } else if (u.host === "fonts.googleapis.com" || u.host === "fonts.gstatic.com") {
    e.respondWith(caches.match(r, {cacheName:C}).then(m => m || fetch(r).then(res => { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)); return res; })));
  }
});
