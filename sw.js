// Network first, so a new version shows at once; the saved copy is used when there is no internet.
const CACHE = 'lifeos-2';
const FILES = ['./', 'index.html', 'css/app.css', 'manifest.webmanifest', 'fonts/schibsted-grotesk-latin-wght-normal.woff2', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/app.js', 'js/core.js', 'js/pages.js', 'js/quickadd.js', 'js/quickbar.js', 'js/store.js', 'js/timer.js', 'js/ui.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('lifeos-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), saved = () => cache.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? cache.match('index.html') : undefined));
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) cache.put(e.request, r.clone()); return r; });
    // A very slow connection should not keep the page blank.
    const slow = new Promise(done => setTimeout(done, 3000)).then(saved);
    try { return await Promise.race([net, slow.then(r => r || net)]); } catch (x) { return (await saved()) || Response.error(); }
  })());
});
