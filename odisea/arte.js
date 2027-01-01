/* Odisea Paraguaya: personajes 3D convertidos en cuadros + iluminación.
   Usa ctx, KS, W, H, GY, G, S y hash de game.js (se llaman recién al dibujar). */
const HOJAS = {};                                   // lo llena personajes/hojas.js
const PJ_CW = 216, PJ_CH = 232, PJ_U = 2.7, PJ_PIE = 214;
const ARTE = { q: 1, lento: 0, cache: new Map(), alCargar: null };
const _pj = {};

function lienzo(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }

/* ---------- carga de imágenes: de a 6 por vez y reintentando si falla la red ---------- */
const _cola = { va: 0, l: [] };
function traer(im, src, listo, sirve = () => true) { _cola.l.push({ im, src, listo, sirve, n: 0 }); sigueCola(); }
function sigueCola() {
  while (_cola.va < 6 && _cola.l.length) {
    const t = _cola.l.shift(); if (!t.sirve()) continue; _cola.va++;
    t.im.onload = () => { _cola.va--; const l = () => t.listo(); t.im.decode ? t.im.decode().then(l, l) : l(); sigueCola(); };
    t.im.onerror = () => { _cola.va--; if (++t.n < 6) setTimeout(() => { _cola.l.push(t); sigueCola(); }, 500 * t.n * t.n); sigueCola(); };
    t.im.src = t.src + (t.n ? '&r=' + t.n : '');
  }
}

/* ---------- personajes ---------- */
function pj(n) {
  const h = HOJAS[n]; if (!h) return null;
  let p = _pj[n];
  if (!p) {
    p = _pj[n] = { img: new Image(), ok: false };
    traer(p.img, 'personajes/' + n + '.webp?v=' + h.v, () => { p.ok = true; if (ARTE.alCargar) ARTE.alCargar(n); });
  }
  return p.ok ? p : null;
}
// Dibuja el cuadro que toca; ctx ya está parado en los pies y mirando a la derecha.
function figura(lk, o) {
  const p = pj(lk.id); if (!p) return false;
  const h = HOJAS[lk.id], an = h.an, b = o.arms || 'n', hay = k => an[k] ? k : null; let k, i = 0;
  if (o.air && o.vy == null) k = hay('senta') || hay('senta_n');
  else if (o.air) k = o.vy < 60 ? hay('aire') : hay('cae') || hay('aire');
  else if (o.crouch) k = hay('agacha_' + b) || hay('agacha') || hay('agacha_up');
  else if (o.moving) {
    k = (o.corre && (hay('r_' + b) || hay('r_n'))) || hay('c_' + b) || hay('c_n') || hay('c_fwd');
    if (k) { const c = o.dist != null ? o.dist / (k[0] === 'r' ? 112 : 64) : (o.ph || 0) / (Math.PI * 2); i = Math.floor((c - Math.floor(c)) * an[k][1]); if (i >= an[k][1]) i = 0; }
  }
  if (!k) { k = hay('q_' + b) || hay('q_n') || hay('q_fwd'); i = Math.floor(((G ? G.t : 0) * 1.6) % an[k][1]); }
  const q = an[k][0] + i;
  ctx.drawImage(p.img, (q % h.cols) * PJ_CW, Math.floor(q / h.cols) * PJ_CH, PJ_CW, PJ_CH, -PJ_CW / 2 / PJ_U, -PJ_PIE / PJ_U, PJ_CW / PJ_U, PJ_CH / PJ_U);
  return true;
}

/* ---------- escenarios 3D ya iluminados (escenas/*.webp) ---------- */
const ESCENAS = {}, _es = {};                        // lo llena escenas/fichas.js: nombre: [x0, abajo, ancho, alto, tiene luces]
function escena(n) {                                 // pide la imagen; devuelve algo solo cuando está lista
  const f = ESCENAS[n]; if (!f) return null; let e = _es[n];
  if (!e) {
    e = _es[n] = { ok: false, img: new Image(), luz: f[4] ? new Image() : null }; let faltan = f[4] ? 2 : 1;
    const mia = e; for (const [im, q] of [[e.img, ''], [e.luz, '_n']]) if (im) traer(im, 'escenas/' + n + q + '.webp?v=' + ESCENAS.v, () => { if (!--faltan) mia.ok = true; }, () => _es[n] === mia);
  }
  return e.ok ? e : null;
}
// Dibuja una pieza con su base en el punto 0,0 del ctx. o: noche 0-1, bruma, cBruma, s (escala)
function pone(n, x, y, o = {}) {
  const e = escena(n); if (!e) return false; const f = ESCENAS[n], s = o.s || 1, w = o.w || f[2] * s, h = (o.sy || s) * f[3], X = x + f[0] * (o.w ? o.w / f[2] : s), Y = y - (f[1] + f[3]) * (o.sy || s), nq = o.noche || 0;
  if (!nq && !o.bruma && (KS > 2.2 || f[2] < 60)) { ctx.drawImage(e.img, X, Y, w, h); return true; }
  const k = 'z' + n + '|' + nq + '|' + (o.bruma || 0) + (o.cBruma || '') + KS.toFixed(2); let c = ARTE.cache.get(k); if (c) { ARTE.cache.delete(k); ARTE.cache.set(k, c); }
  else {
    const z = Math.min(1, KS / PJ_U); c = lienzo(e.img.width * z, e.img.height * z); const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(e.img, 0, 0, c.width, c.height); q.globalCompositeOperation = 'source-atop';
    if (o.bruma) { q.globalAlpha = o.bruma; q.fillStyle = o.cBruma; q.fillRect(0, 0, c.width, c.height); }
    if (nq) { q.globalAlpha = nq * .62; q.fillStyle = '#0d1236'; q.fillRect(0, 0, c.width, c.height); if (e.luz && (!sinLuz() || /^(v_|yuy|o_cand)/.test(n))) { q.globalCompositeOperation = 'lighter'; q.globalAlpha = Math.min(1, nq * 1.3); q.drawImage(e.luz, 0, 0, c.width, c.height); } }
    ARTE.cache.set(k, c); if (ARTE.cache.size > 80) ARTE.cache.delete(ARTE.cache.keys().next().value);
  }
  ctx.drawImage(c, X, Y, w, h); return true;
}
const MID3 = { ciudad: ['ciudad', 5], casas: ['casa', 5], monte: ['monte', 3], colonial: ['colonial', 3], neon: ['neon', 4], campo: ['campo', 3], costa: ['costa', 2], frontera: ['frontera', 4] };
function nombreMid(L, c) {
  const [b, n] = MID3[L.C.mid] || []; if (!b) return null; const j = c + 40 + L.idx;
  if (!/monte|campo|costa/.test(b) && j % 3 === 0) return 'plaza' + (j / 3) % 3;    // cada tanto una plaza, para que se vea el fondo
  if (b === 'casa' && L.C.blue && j % 3 === 1) return 'casa' + (5 + (j % 2)); return b + (j * (n === 5 ? 2 : 1)) % n;
}
const VAR3 = { edificio: 3, casa: 3, galeria: 4, precios: 2, frontera: 2 };
const nombreLand = (cl, k, idx) => 'l_' + cl + (VAR3[cl] ? (k + idx) % VAR3[cl] : '');
const nombrePiso = L => { const id = L.C.g || L.C.id; return 'g_' + (L.C.inund ? 'inund' : L.C.dirt ? 'camino' : /^(cap|vil|pil|aty)$/.test(id) ? 'pasto' : /^(enc|sbe)$/.test(id) ? 'arena' : /^(pjc|con)$/.test(id) ? 'roja' : id === 'cde' ? 'gris' : 'ciudad'); };
const nombreLejos = L => /ciudad|neon/.test(L.C.mid) ? 'f_ciudad' : 'f_cerros';
function pedirEscenas(L) {   // pide lo del nivel y suelta lo de los otros, para no llenar la memoria del teléfono
  const q = new Set(['g_hoyo', 'g_rio', 'g_estero', 'g_charco']);
  for (const C of etapas7(L)) {
    const M = { C, idx: L.idx }; q.add(nombrePiso(M)); q.add(nombreLejos(M)); pedir6(M, q); for (let c = -1; c < 16; c++) { const n = nombreMid(M, c); if (n) q.add(n); }
    C.land.forEach((cl, k) => { for (let v = 0; v < (VAR3[cl] || 1); v++) q.add(nombreLand(cl, k + v, L.idx)); });
  }
  for (const n in ESCENAS) if (/^(h_|p_|o_mon|o_chi|yuy|canoa|meta)/.test(n)) q.add(n);
  for (const e of L.ents) { const n = ENT3[e.t]; if (n) q.add(n); } pedirPeligros(L, q); pedirAnimales(L);
  for (const n in _es) if (!q.has(n)) delete _es[n];
  ARTE.cache.clear(); q.forEach(escena);
}
function lejos3(L, cam, nq, col) { const n = nombreLejos(L), sp = 440, off = cam * .12; for (let k = Math.floor(off / sp) - 1; k * sp - off < W; k++) pone(n, k * sp - off, GY - 14, { noche: nq, bruma: .5, cBruma: col }); }
function piso3(L, cam, nq) {
  const n = nombrePiso(L); if (!escena(n)) return false;
  for (let x = Math.floor(cam / 256) * 256; x < cam + W; x += 256) pone(n, x, GY, { w: 256.4, noche: nq * .5 });
  let g = ctx.createLinearGradient(0, GY - 10, 0, GY + 6); g.addColorStop(0, 'rgba(20,12,40,.4)'); g.addColorStop(1, 'rgba(20,12,40,0)'); ctx.fillStyle = g; ctx.fillRect(cam, GY - 10, W, 16);
  g = ctx.createLinearGradient(0, GY + 20, 0, H); g.addColorStop(0, 'rgba(14,8,34,0)'); g.addColorStop(1, 'rgba(14,8,34,.42)'); ctx.fillStyle = g; ctx.fillRect(cam, GY + 20, W, H - GY - 20); return true;
}

/* ---------- manchas de luz y sombra ya preparadas ---------- */
const _man = {};
function mancha(col) {
  if (_man[col]) return _man[col];
  const c = lienzo(128, 128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 8; i++) { const t = i / 8; g.addColorStop(t, 'rgba(' + col + ',' + (Math.pow(1 - t, 2.2)).toFixed(3) + ')'); }
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return _man[col] = c;
}
function sombra(x, y, w, a = .42) {   // sombra de contacto + sombra larga del sol
  const m = mancha('18,12,30'), k = ctx.globalAlpha; ctx.globalAlpha = k * a;
  ctx.drawImage(m, x - w * .62, y - w * .1, w * 1.24, w * .24);
  ctx.globalAlpha = k * a * .62; ctx.drawImage(m, x - w * 1.5, y - w * .11, w * 2, w * .27); ctx.globalAlpha = k;
}
function brillo(x, y, r, col, a) { const k = ctx.globalAlpha, o = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k * a; ctx.drawImage(mancha(col), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = k; ctx.globalCompositeOperation = o; }

/* ---------- dar volumen a un dibujo plano ---------- */
let _ruido = null, _mas = null, _tmp = null;
function ruido() {
  if (_ruido) return _ruido; const c = lienzo(128, 128), x = c.getContext('2d'), d = x.createImageData(128, 128);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() < .5 ? 0 : 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = Math.random() * 11; }
  x.putImageData(d, 0, 0); return _ruido = c;
}
// c: canvas con el dibujo; w,h: parte usada en píxeles; s: escala
function volumen(c, w, h, s, o = {}) {
  const x = c.getContext('2d'); x.save(); x.setTransform(1, 0, 0, 1, 0, 0);
  if (!_mas || _mas.width < w || _mas.height < h) _mas = lienzo(Math.max(w, _mas ? _mas.width : 0), Math.max(h, _mas ? _mas.height : 0));
  const m = _mas.getContext('2d'), borde = (dx, dy, col) => {
    m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, w, h); m.drawImage(c, 0, 0, w, h, 0, 0, w, h);
    m.globalCompositeOperation = 'destination-out'; m.drawImage(c, 0, 0, w, h, dx, dy, w, h);
    m.globalCompositeOperation = 'source-in'; m.fillStyle = col; m.fillRect(0, 0, w, h);
  };
  x.globalCompositeOperation = 'source-atop';
  const n = o.noche || 0;
  let g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(26,20,70,.34)'); g.addColorStop(.55, 'rgba(26,20,70,0)'); g.addColorStop(.6, 'rgba(255,226,160,0)'); g.addColorStop(1, n > .3 ? 'rgba(150,170,255,.12)' : 'rgba(255,226,160,.3)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,250,230,.2)'); g.addColorStop(.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(24,14,40,.42)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  if (o.grano) { x.fillStyle = x.createPattern(ruido(), 'repeat'); x.fillRect(0, 0, w, h); }
  borde(-1.6 * s, 1.6 * s, n > .3 ? 'rgba(170,190,255,.45)' : 'rgba(255,244,205,.75)'); x.drawImage(_mas, 0, 0, w, h, 0, 0, w, h);
  borde(1.8 * s, -1.4 * s, 'rgba(20,12,45,.4)'); x.drawImage(_mas, 0, 0, w, h, 0, 0, w, h);
  if (o.bruma) { x.globalAlpha = o.bruma; x.fillStyle = o.cBruma; x.fillRect(0, 0, w, h); x.globalAlpha = 1; }
  if (n) { x.globalAlpha = n * .55; x.fillStyle = '#0d1236'; x.fillRect(0, 0, w, h); x.globalAlpha = 1; }
  x.restore();
}
// Dibuja fn() dentro de una caja (x0,y0,w,h en unidades) con volumen. Con clave queda guardado.
function conLuz(clave, x0, y0, w, h, fn, o = {}) {
  const s = Math.min(KS, o.max || 3);
  if (!clave && !ARTE.q) return fn();
  const k = clave && clave + '|' + s.toFixed(2); let c = k && ARTE.cache.get(k);
  if (c) { ARTE.cache.delete(k); ARTE.cache.set(k, c); }
  else {
    const pw = Math.ceil(w * s), ph = Math.ceil(h * s);
    if (k) c = lienzo(pw, ph); else { if (!_tmp || _tmp.width < pw || _tmp.height < ph) _tmp = lienzo(Math.max(pw, _tmp ? _tmp.width : 0), Math.max(ph, _tmp ? _tmp.height : 0)); c = _tmp; }
    const x = c.getContext('2d'), antes = ctx; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, pw, ph); x.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
    ctx = x; try { x.save(); fn(); x.restore(); volumen(c, pw, ph, s, o); if (o.luego) { x.setTransform(s, 0, 0, s, -x0 * s, -y0 * s); o.luego(); } } finally { ctx = antes; }
    if (k) { ARTE.cache.set(k, c); if (ARTE.cache.size > 64) ARTE.cache.delete(ARTE.cache.keys().next().value); }
  }
  ctx.drawImage(c, 0, 0, Math.ceil(w * s), Math.ceil(h * s), x0, y0, Math.ceil(w * s) / s, Math.ceil(h * s) / s);
}

/* ---------- cielo ---------- */
let _nubes = null, _rayos = null;
function nubes() {
  if (_nubes) return _nubes; _nubes = [0, 1, 2].map(n => {
    const c = lienzo(420, 190), x = c.getContext('2d');
    for (let i = 0; i < 26; i++) { const a = hash(n * 60 + i), b = hash(n * 60 + i + 30), r = 26 + b * 40, px = 70 + a * 280, py = 118 - Math.sin(a * Math.PI) * 48 * b; const g = x.createRadialGradient(px + r * .25, py - r * .35, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(.6, 'rgba(255,250,245,.26)'); g.addColorStop(1, 'rgba(255,250,245,0)'); x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }
    x.globalCompositeOperation = 'source-atop'; const g = x.createLinearGradient(0, 60, 0, 170); g.addColorStop(0, 'rgba(150,140,190,0)'); g.addColorStop(1, 'rgba(120,115,170,.55)'); x.fillStyle = g; x.fillRect(0, 0, 420, 190); return c;
  }); return _nubes;
}
function rayos() {
  if (_rayos) return _rayos; const c = lienzo(512, 512), x = c.getContext('2d'); x.translate(256, 256); const g = x.createRadialGradient(0, 0, 10, 0, 0, 256); g.addColorStop(0, 'rgba(255,240,190,.26)'); g.addColorStop(1, 'rgba(255,240,190,0)'); x.fillStyle = g;
  for (let k = 0; k < 3; k++) for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + hash(i) * .3, d = (.03 + hash(i + 9) * .07) * (1 + k * .8); x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 256, a - d, a + d); x.fill(); } return _rayos = c;
}
function cieloLuz(L, cam, n) {
  const t = G ? G.t : 0, sx = W - 90, sy = 58, gris = L.C.lluvia ? .5 : 0;
  if (L.C.apagon) { /* cielo tapado */ } else if (n > .3) {
    ctx.fillStyle = '#fff'; for (let i = 0; i < 46; i++) { ctx.globalAlpha = Math.min(1, n * 1.3) * (.35 + .5 * Math.abs(Math.sin(t * (.6 + hash(i)) + i))); const q = hash(i + 7) < .15 ? 2 : 1.1; ctx.fillRect(hash(i * 3) * W, hash(i * 5 + 1) * 170, q, q); } ctx.globalAlpha = 1;
    brillo(sx, 60, 110, '150,175,255', .5);
  } else {
    brillo(sx, sy, 190, '255,214,140', L.C.lluvia ? .25 : .62); brillo(sx, sy, 70, '255,244,214', L.C.lluvia ? .25 : .8);
    if (ARTE.q && !gris) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = L.C.sol || L.C.heat ? .75 : .4; ctx.translate(sx, sy); ctx.rotate(t * .03); ctx.drawImage(rayos(), -230, -230, 460, 460); ctx.restore(); }
  }
  const nb = nubes(); ctx.globalAlpha = n > .3 ? .16 : gris ? .95 : .85;
  for (let i = 0; i < 5; i++) { const per = W + 460, q = ((i * 263 + hash(i + L.idx) * 200 - cam * .07 - t * (3 + i)) % per + per) % per - 230, e = .55 + hash(i + 3) * .5; ctx.drawImage(nb[i % 3], q, 4 + hash(i * 7 + L.idx) * 70, 230 * e, 104 * e); }
  ctx.globalAlpha = 1;
}
function brumaSuelo(col) {   // aire claro entre el fondo y las casas
  const g = ctx.createLinearGradient(0, GY - 120, 0, GY); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, col); ctx.globalAlpha = .34; ctx.fillStyle = g; ctx.fillRect(0, GY - 120, W, 120); ctx.globalAlpha = 1;
}

/* ---------- piso ---------- */
let _piso = null;
function piso() {
  if (_piso) return _piso; const c = lienzo(512, 136), x = c.getContext('2d');
  for (let i = 0; i < 1500; i++) { const y = hash(i) * 136, a = hash(i + .3), r = .6 + hash(i + .7) * 1.6; x.fillStyle = a < .5 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.13)'; x.beginPath(); x.ellipse(hash(i + .5) * 512, y, r * (1 + y / 90), r * .7, 0, 0, 7); x.fill(); }
  x.strokeStyle = 'rgba(0,0,0,.2)'; x.lineWidth = 1; for (let i = 0; i < 7; i++) { let q = hash(i + 40) * 480, y = 40 + hash(i + 50) * 80; x.beginPath(); x.moveTo(q, y); for (let j = 0; j < 5; j++) { q += 8 + hash(i * 9 + j) * 10; y += (hash(i * 7 + j) - .5) * 12; x.lineTo(q, y); } x.stroke(); }
  return _piso = c;
}
function pisoLuz(cam, n) {   // ctx ya corrido por la cámara
  for (let x = Math.floor(cam / 256) * 256; x < cam + W; x += 256) ctx.drawImage(piso(), x, GY, 256, 68);
  let g = ctx.createLinearGradient(0, GY - 16, 0, GY); g.addColorStop(0, 'rgba(20,12,40,0)'); g.addColorStop(1, 'rgba(20,12,40,.34)'); ctx.fillStyle = g; ctx.fillRect(cam, GY - 16, W, 16);
  g = ctx.createLinearGradient(0, GY, 0, H); g.addColorStop(0, n > .3 ? 'rgba(150,170,255,.1)' : 'rgba(255,232,180,.3)'); g.addColorStop(.35, 'rgba(255,232,180,0)'); g.addColorStop(1, 'rgba(14,8,34,.5)'); ctx.fillStyle = g; ctx.fillRect(cam, GY, W, H - GY);
  ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(cam, GY, W, 1.4); ctx.fillStyle = 'rgba(10,6,24,.4)'; ctx.fillRect(cam, GY + 13, W, 4);
}

/* ---------- faroles de noche ---------- */
const FAROL = 250;
function faroles(cam, n) {
  if (n < .05) return; ctx.globalAlpha = Math.min(1, n * 2.5);
  for (let x = Math.floor(cam / FAROL) * FAROL + 40; x < cam + W + 60; x += FAROL) { ctx.fillStyle = '#20242f'; ctx.fillRect(x - 2, GY - 158, 4, 158); ctx.fillRect(x - 5, GY - 8, 10, 8); ctx.fillRect(x - 2, GY - 158, 26, 3.5); ctx.fillStyle = sinLuz() ? '#3d4250' : '#ffe9b0'; ctx.beginPath(); ctx.ellipse(x + 24, GY - 152, 7, 4, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(150,170,255,.5)'; ctx.fillRect(x + 1, GY - 156, 1, 150); }
  ctx.globalAlpha = 1;
}
let _cono = null;
function farolesLuz(cam, n) {   // después de oscurecer la pantalla; ctx sin cámara
  if (n < .05) return;
  if (!_cono) { _cono = lienzo(200, 170); const x = _cono.getContext('2d'), g = x.createRadialGradient(100, 0, 4, 100, 0, 170); g.addColorStop(0, 'rgba(255,214,130,.75)'); g.addColorStop(.6, 'rgba(255,200,110,.22)'); g.addColorStop(1, 'rgba(255,200,110,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(92, 0); x.lineTo(108, 0); x.lineTo(186, 170); x.lineTo(14, 170); x.fill(); }
  const f = Math.min(1, n * 1.6);
  for (let x = Math.floor(cam / FAROL) * FAROL + 64; x < cam + W + 120; x += FAROL) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = f * .7; ctx.drawImage(_cono, x - cam - 80, GY - 152, 160, 158); ctx.globalAlpha = f * .5; ctx.drawImage(mancha('255,206,120'), x - cam - 95, GY - 14, 190, 36); ctx.restore();
    brillo(x - cam, GY - 152, 34, '255,226,160', f);
  }
}

/* ---------- toque final de la cámara ---------- */
let _fin = {};
function luzFinal(L, n) {
  const k = n > .3 ? 'n' : L.C.lluvia ? 'l' : 'd', id = k + W; let c = _fin[id];
  if (!c) {
    c = _fin[id] = lienzo(W, H); const x = c.getContext('2d'); let g;
    if (k === 'd') { g = x.createRadialGradient(W - 70, 30, 10, W - 70, 30, W * .8); g.addColorStop(0, 'rgba(255,222,150,.3)'); g.addColorStop(.5, 'rgba(255,205,130,.08)'); g.addColorStop(1, 'rgba(255,205,130,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
    g = x.createRadialGradient(W / 2, H * .5, H * .55, W / 2, H * .5, W * .68); g.addColorStop(0, 'rgba(16,8,40,0)'); g.addColorStop(1, k === 'l' ? 'rgba(14,20,44,.45)' : 'rgba(16,8,40,.36)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  }
  ctx.drawImage(c, 0, 0, W, H);
  if (!ARTE.q || k === 'l') return; const t = G ? G.t : 0, cam = G ? G.camX || 0 : 0;   // polvo al sol o luciérnagas
  for (let i = 0; i < 13; i++) { const x = ((hash(i) * 900 - cam * .8 + Math.sin(t * .5 + i) * 24) % (W + 40) + W + 40) % (W + 40) - 20, y = 90 + hash(i + 20) * 190 + Math.sin(t * .8 + i * 2) * 12; brillo(x, y, k === 'n' ? 5 : 3.4, k === 'n' ? '210,255,120' : '255,240,200', k === 'n' ? Math.max(0, Math.sin(t * 2 + i * 1.7)) * .9 : .5); }
}
// si el teléfono no da abasto, se apagan los efectos más pesados
function medirRitmo(ms) { if (!ARTE.q || document.hidden || ms > 250) return; ARTE.lento = ARTE.lento * .985 + ms * .015; if (++ARTE.n > 240 && ARTE.lento > 40) ARTE.q = 0; }
ARTE.n = 0; ARTE.lento = 16;
