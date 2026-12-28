// Service worker mínimo: permite instalar Tiro Guasu como app.
const CACHE = 'tiro-v67';
const FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './peerjs.min.js', './three.min.js', './GLTFLoader.js?v=128', './SkeletonUtils.js?v=128', './mundo.js?v=67', './campana.js?v=67', './ruinas.js?v=67', './playa.js?v=67', './sala.js?v=67', './efecto_cegadora.js?v=67', './lanzar_granada.js?v=67', './casquillo.js?v=67', './salto.js?v=67', './efectos_tiro.js?v=67', './bruja_poderes.js?v=67', './recarga_armas.js?v=67', './recarga_datos.js?v=67', './juego.js?v=67'];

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
