// rede primeiro, cache de reserva
const CACHE = 'varanda-v2';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); } return r; })
    // sem rede: o arquivo dessa versão (?v=) e, se não tiver, o mais novo guardado (o Cache guarda na ordem de chegada)
    .catch(() => caches.open(CACHE).then(async k => (await k.match(e.request)) || (await k.matchAll(e.request, { ignoreSearch: true })).pop() || Response.error())));
});
