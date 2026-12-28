// Service worker mínimo: permite instalar Tiro Guasu como app.
const CACHE = 'tiro-v70';
const FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './peerjs.min.js', './three.min.js', './GLTFLoader.js?v=128', './SkeletonUtils.js?v=128', './mundo.js?v=70', './campana.js?v=70', './ruinas.js?v=70', './playa.js?v=70', './sala.js?v=70', './efecto_cegadora.js?v=70', './lanzar_granada.js?v=70', './casquillo.js?v=70', './salto.js?v=70', './efectos_tiro.js?v=70', './bruja_poderes.js?v=70', './recarga_armas.js?v=70', './recarga_datos.js?v=70', './juego.js?v=70'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('tiro-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.pathname.includes('/tiro/')) return;
  // red primero, caché si no hay conexión
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request)));
});
