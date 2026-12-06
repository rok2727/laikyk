// Laikyk: offline cache. Publikavimo skriptas pats pakeičia versiją.
const V = 'laikyk-202612062308';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  // Pats puslapis: pirma iš interneto (kad visada būtų naujausia versija), be interneto ar lėtai – iš cache.
  if (r.mode === 'navigate') {
    const net = fetch(r, { cache: 'no-store' }).then(async res => {
      if (res && res.ok) await (await caches.open(V)).put('./index.html', res.clone());
      return res;
    });
    e.waitUntil(net.catch(() => {}));
    e.respondWith((async () => {
      const slow = new Promise(res => setTimeout(res, 2500, null));
      try { const res = await Promise.race([net, slow]); if (res && res.ok) return res; } catch {}
      return (await caches.match('./index.html')) || net;
    })());
    return;
  }
  // Kiti failai: pirma iš cache, fone atnaujina iš tinklo.
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(r, { ignoreSearch: true });
    const net = fetch(r).then(res => { if (res && res.ok) c.put(r, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net;
    return res || Response.error();
  }));
});
