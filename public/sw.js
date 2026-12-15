/*
 * Self-removing service worker.
 *
 * Some browsers keep a stale worker registered for localhost:3000 from an
 * older build or another local project on the same origin, and ask for
 * /sw.js on every page load. Serving this file replaces that worker and
 * unregisters it instead of returning 404.
 */
self.addEventListener("install", () => {
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(self.registration.unregister());
});
