// Lets the songbook install as an app and open without a connection.
// The page itself: network first, so a new version shows up as soon as you're online. It always
// asks the server ('no-cache'): a browser restoring its tabs would otherwise take its own old copy.
// Everything else (the notation library, fonts, icons): from the cache once fetched.
const CACHE = 'carols-v2';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png',
  'https://cdn.jsdelivr.net/npm/abcjs@6.7.2/dist/abcjs-basic-min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'no-cache' })).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter(k => k !== CACHE);
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    // pages from before the page could update itself (carols-v1) may be old copies: load them again.
    // The ?updated makes it a real load even with a #carol in the address; the page tidies it away.
    if (old.includes('carols-v1')) for (const c of await self.clients.matchAll({ type: 'window' })) {
      const u = new URL(c.url); u.searchParams.set('updated', '2');
      c.navigate(u.href).catch(() => {});
    }
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.cache === 'no-store') return; // no-store: the page checking for a new version
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req.url, { cache: 'no-cache' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./', copy)); }
      return res;
    }).catch(() => caches.match('./')));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});
