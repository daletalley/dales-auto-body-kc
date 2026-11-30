// Lets the shop portal open without internet. Data always comes live from the server;
// only the app's own files are cached, and they refresh every time you're online.
// PREVIEW BUILD: this worker lives at /portal-next/, so it can only control /portal-next/ (never /portal/).
// Its caches use their own prefix and it deletes only its own old caches, so it never removes the live app's cache.
const PREFIX = "dab-portal-next-";
const V = PREFIX + "v1";
const SHELL = ["./", "./index.html", "./app.js", "./kansas.js", "./manifest.webmanifest", "./icons/icon-192.png", "./fonts/fonts.css", "./fonts/bebas-neue.woff2", "./fonts/work-sans.woff2", "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const SCOPE = new URL("./", self.location).pathname;
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const u = new URL(e.request.url);
  const shell = (u.origin === location.origin && u.pathname.startsWith(SCOPE)) || u.hostname === "cdn.jsdelivr.net";
  if (!shell) return; // never cache shop data or photos, or pages outside this folder
  e.respondWith(
    fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(V).then(c => c.put(e.request, copy)); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(m => m || (e.request.mode === "navigate" ? caches.match("./index.html") : Response.error())))
  );
});
