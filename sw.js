const CACHE = 'fcm-shell-' + self.registration.scope + '-1560';
const PAGES = ['start.html', 'index.html'];

self.addEventListener('install', event => event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll([...PAGES, 'logo.png?v=59.0', 'manifest.webmanifest']);
    // Die HTML-Dateien geben die eingesetzten Skripte und Styles vor. So sind sie
    // auch dann verfügbar, wenn die erste Seite den Worker noch nicht verwendet hat.
    const assets = new Set();
    for (const page of PAGES) {
        const response = await cache.match(page);
        const html = await response.text();
        for (const [, asset] of html.matchAll(/\b(?:src|href)="([a-z0-9_-]+\.(?:js|css)\?v=[\d.]+)"/gi)) assets.add(asset);
    }
    await cache.addAll([...assets]);
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
    const prefix = 'fcm-shell-' + self.registration.scope + '-';
    for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
    event.respondWith((async () => {
        const cache = await caches.open(CACHE);
        try {
            const response = await fetch(request);
            if (response.ok) {
                try { await cache.put(request, response.clone()); }
                catch (error) { console.warn('Offline cache unavailable', error); }
            }
            return response;
        } catch (error) {
            const hit = await cache.match(request);
            if (hit) return hit;
            throw error;
        }
    })());
});
