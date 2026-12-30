// The WakaBack app now lives at /app/ and has its own offline helper there.
// This file replaces the old one at the root: it removes itself and the old saved copy.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => !k.startsWith("wakaback-app-")).map(k => caches.delete(k))))
    .then(() => self.registration.unregister())
    .then(() => self.clients.matchAll({ type: "window" }))
    .then(list => list.forEach(c => { try { c.navigate(c.url); } catch (e) {} })));
});
