// Service worker mínimo: permite instalar Tiro Guasu como app.
const CACHE = 'tiro-v68';
const FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './peerjs.min.js', './three.min.js', './GLTFLoader.js?v=128', './SkeletonUtils.js?v=128', './mundo.js?v=68', './campana.js?v=68', './ruinas.js?v=68', './playa.js?v=68', './sala.js?v=68', './efecto_cegadora.js?v=68', './lanzar_granada.js?v=68', './casquillo.js?v=68', './salto.js?v=68', './efectos_tiro.js?v=68', './bruja_poderes.js?v=68', './recarga_armas.js?v=68', './recarga_datos.js?v=68', './juego.js?v=68'];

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
