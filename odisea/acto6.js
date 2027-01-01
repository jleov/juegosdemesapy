/* Odisea Paraguaya, Acto 6: manifestación, apagón, carnaval, vuelta a clases, Tañarandy y San Juan.
   Dibujos y luces de esos niveles. Usa lo de arte.js, peligros.js y game.js al momento de dibujar. */
Object.assign(ZONA_IMG, { corte: ['o_valla'] });
Object.assign(JEFE_IMG, { carroza: ['j_carroza'] });
Object.assign(ENT_IMG, { mochi: ['o_guitarrita'], pelota: ['o_piedra'] });
Object.assign(ANIMAL_DE, { toro: 'vaca' });
function pedir6(L, q) { if (L.C.apagon || L.C.candiles) q.add('o_candil'); for (const k of L.C.frente || []) q.add('l_' + k); }
const PASO_FRENTE = 1050;   // edificios del nivel, delante de las casas de fondo
function frente6(L, cam) { const F = L.C.frente; if (!F) return; for (let k = Math.max(0, Math.floor((cam - 400) / PASO_FRENTE)); k * PASO_FRENTE < cam + W; k++) pone('l_' + F[k % F.length], k * PASO_FRENTE + 330, GY - 5); }
const sinLuz = () => !!(G && G.L && G.L.C && G.L.C.apagon && !G.luzV);

/* ---------- la gente que reclama ---------- */
const GENTE6 = ['senora', 'karai', 'trabajador', 'estudiante', 'peregrino'];
const CARTEL6 = ['¿Y MI PLATA?', 'DEVUELVAN\nLOS AHORROS', 'QUEREMOS\nRESPUESTAS', 'SON AÑOS DE\nTRABAJO', 'JUSTICIA', 'LA PLATA DE\nMI ABUELA'];
function pancarta(x, y, n, t) {
  const l = CARTEL6[n % CARTEL6.length].split('\n'), w = 52, h = l.length > 1 ? 25 : 18; ctx.save(); ctx.translate(x, y - 48); ctx.rotate(Math.sin(t * 3.4 + n * 1.7) * .07);
  ctx.fillStyle = '#6b4526'; ctx.fillRect(-1.4, -26, 2.8, 44); ctx.fillStyle = 'rgba(30,16,10,.35)'; ctx.fillRect(-w / 2 + 2, -24 - h + 2, w, h); ctx.fillStyle = ['#f4ead2', '#ffffff', '#ffe58a', '#e2bd8a'][n % 4]; ctx.fillRect(-w / 2, -24 - h, w, h);
  const g = ctx.createLinearGradient(0, -24 - h, 0, -24); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(90,50,20,.22)'); ctx.fillStyle = g; ctx.fillRect(-w / 2, -24 - h, w, h);
  l.forEach((s, i) => txt(s, 0, -24 - h / 2 + (i - (l.length - 1) / 2) * 9.5, 7.2, n % 3 ? '#8c1420' : '#1b2f66')); ctx.restore();
}
function vecino(n, x, y, t, o = {}) { const k = GENTE6[n % 5]; if (o.cartel) pancarta(x + 7 * (o.face || 1), y, n + (o.ex || 0), t); drawPerson(x, y, LOOKS[k], Object.assign({ face: 1, moving: true, ph: t * 7 + n * 1.3 }, o)); }

function zona6(z) {   // devuelve true si la dibujó
  const t = G.t, cx = (z.x1 + z.x2) / 2; if (z.t === 'mojado' && G.L.C.frio) { hielo7(z); return true; }
  if (z.t === 'marcha') {
    const w = z.x2 - z.x1, n = Math.floor(w / 31);
    for (let i = 0; i < n; i++) { const u = ((i / n - t * 40 / w) % 1 + 1) % 1, x = z.x1 + u * w; ctx.save(); ctx.globalAlpha = Math.min(1, u * 7, (1 - u) * 7); vecino(i, x, GY - 5 - (i % 2) * 4, t, { face: -1, cartel: i % 3 === 0, ex: Math.floor(i / 3), scale: .94 }); ctx.restore(); }
    ctx.fillStyle = 'rgba(150,20,34,.92)'; rr(cx - 100, GY - 140, 200, 20, 5); ctx.fill(); txt('« LA MARCHA TE EMPUJA: corré y saltá', cx, GY - 130, 8.6); return true;
  }
  if (z.t === 'corte') {
    const f = faseCorte(z), ab = f === 2 ? 0 : f === 1 ? .5 + .5 * Math.sin(t * 16) * .2 : 1, bx = cx;
    for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1, x = bx + (i - 2) * 25 + (f === 2 ? 0 : s * 14); vecino(i + Math.floor(z.x1), x, GY - (f === 2 ? 3 : 9), t, { face: i < 2 ? 1 : -1, moving: false, cartel: i % 4 === 0, scale: .96 }); }
    if (f === 2) { sombra(bx, GY + 2, 84); pone('o_valla', bx, GY + 2); } else { sombra(bx + 66, GY - 2, 60); ctx.save(); ctx.translate(bx + 62, GY - 4); ctx.scale(.42, 1); pone('o_valla', 0, 0); ctx.restore(); }
    const col = f === 2 ? '#b71c1c' : f === 1 ? '#e08a00' : '#1b7a30', s = f === 2 ? '✋ CORTE: esperá que abran' : f === 1 ? '⚠️ ¡YA CIERRAN!' : '✅ ABIERTO: ¡pasá!'; ctx.fillStyle = col; rr(cx - 68, GY - 142, 136, 20, 5); ctx.fill(); txt(s, cx, GY - 132, 9); return true;
  }
  if (z.t === 'brasas') {
    const w = z.x2 - z.x1; let g = ctx.createLinearGradient(0, GY - 3, 0, GY + 15); g.addColorStop(0, '#5a1208'); g.addColorStop(1, '#1c0a08'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, GY + 6, w / 2 + 6, 10, 0, 0, 7); ctx.fill();
    for (let i = 0; i < 46; i++) { const x = z.x1 + hash(i + z.x1) * w, y = GY + (hash(i + 9) - .35) * 12, p = .5 + .5 * Math.sin(t * (2 + hash(i) * 4) + i); ctx.fillStyle = `rgb(255,${Math.round(70 + p * 130)},${Math.round(20 + p * 40)})`; ctx.beginPath(); ctx.ellipse(x, y, 2.4 + hash(i + 3) * 3, 1.8 + hash(i + 5) * 1.4, hash(i) * 3, 0, 7); ctx.fill(); }
    for (let i = 0; i < 9; i++) llama6(z.x1 + 8 + i * (w - 16) / 8, GY + 2, 4 + hash(i) * 4, i);
    txt('🔥 BRASAS: pasá corriendo', cx, GY - 92, 9, '#fff', 'center', true, '#7a1206'); return true;
  }
  return false;
}
function llama6(x, y, r, i = 0) {   // una llama que baila
  const t = G.t; for (const [k, c] of [[1, 'rgba(255,90,20,.85)'], [.66, 'rgba(255,176,40,.95)'], [.34, '#fff4b8']]) { const h = r * 2.5 * k * (1 + .22 * Math.sin(t * 13 + i * 2.1 + k * 3)), q = Math.sin(t * 9 + i) * r * .35 * k; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - r * .62 * k, y); ctx.quadraticCurveTo(x - r * .8 * k, y - h * .5, x + q, y - h); ctx.quadraticCurveTo(x + r * .8 * k, y - h * .5, x + r * .62 * k, y); ctx.quadraticCurveTo(x, y + r * .3 * k, x - r * .62 * k, y); ctx.fill(); }
}
function plumas6(x, y, n, t) {   // tocado de plumas de la comparsa
  const cs = [['#ff3d8b', '#ffb3d2'], ['#ffd23f', '#fff3b8'], ['#22c7e8', '#c4f5ff'], ['#8f4bff', '#dcc6ff']][n % 4];
  for (let i = 0; i < 9; i++) { const a = -2.75 + i * .29 + Math.sin(t * 6 + n) * .04, l = 27 + (i % 2) * 5; ctx.save(); ctx.translate(x, y); ctx.rotate(a + 1.57); const g = ctx.createLinearGradient(0, 0, 0, -l); g.addColorStop(0, cs[1]); g.addColorStop(1, cs[0]); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -l * .6, 3.7, l * .5, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#ffe98a'; ctx.beginPath(); ctx.arc(0, -l * 1.02, 1.8, 0, 7); ctx.fill(); ctx.restore(); }
}
function ent6(e) {
  const t = G.t;
  switch (e.t) {
    case 'mani': sombra(e.x, GY + 1, 30); ctx.save(); if (e.paso) ctx.globalAlpha *= .75; vecino(e.s, e.x, e.y - (e.paso ? 8 : 0), t, { face: -1, ph: e.ph, moving: false, cartel: e.lider, ex: e.c - e.s }); ctx.restore(); return true;
    case 'comparsa': { const y = e.y - Math.abs(Math.sin(t * 7 + e.s)) * 4; sombra(e.x, GY + 1, 34); plumas6(e.x + 2, y - 36, e.s, t); drawPerson(e.x, y, LOOKS.fiestero, { face: -1, moving: true, ph: e.ph * 1.6, arms: 'up' }); return true; }
    case 'mochi': sombra(e.x, GY + 1, 26); if (pone('o_guitarrita', e.x, e.y, { s: .72 })) return true; emo('🎒', e.x, e.y - 12, 22); return true;
    case 'pelota': { sombra(e.x, GY + 2, 30); estela(e.x + 4, e.y - 16, 46, -20, 9, 3, '#ff8a2a', 7, 2.4, .8); ctx.save(); ctx.translate(e.x, e.y - 15); for (let i = 0; i < 6; i++) { const a = i * 1.05 + t * 3; llama6(Math.cos(a) * 7, Math.sin(a) * 6 + 6, 9, i); } ctx.rotate(-e.ph); pone('o_piedra', 0, 13, { s: .7 }); ctx.restore(); brillo(e.x, e.y - 16, 44, '255,150,50', .8); return true; }
  }
  return ent7(e);
}
function jefe6(k, x, y, t) {
  if (k === 'marcha') {
    sombra(x - 110, y + 2, 260); for (let i = 13; i >= 0; i--) vecino(i, x - 12 - i * 19, y - (i % 3) * 5, t * 1.6, { cartel: i % 2 === 1, scale: .95 + (i % 3) * .03 });
    ctx.save(); ctx.translate(x - 58, y - 27); const w = 108; ctx.fillStyle = '#f7f1e2'; ctx.beginPath(); ctx.moveTo(-w / 2, -10); for (let i = 0; i <= 10; i++) ctx.lineTo(-w / 2 + i * w / 10, -11 + Math.sin(t * 6 + i) * 1.6); for (let i = 10; i >= 0; i--) ctx.lineTo(-w / 2 + i * w / 10, 11 + Math.sin(t * 6 + i) * 1.6); ctx.fill(); ctx.strokeStyle = '#c62828'; ctx.lineWidth = 1.5; ctx.stroke(); txt('QUEREMOS NUESTRA PLATA', 0, .5, 7.6, '#a3121f'); ctx.restore();
    txt('📣 ¡DE-VUEL-VAN! ¡DE-VUEL-VAN!', x - 90, y - 118, 10, '#fff', 'center', true, '#7a1020'); return true;
  }
  if (k === 'carroza') {
    const b = Math.sin(t * 8) * 1.4; sombra(x - 90, y + 3, 230); if (!pone('j_carroza', x - 6, y + b)) { ctx.fillStyle = '#c2186b'; rr(x - 180, y - 40, 180, 32, 8); ctx.fill(); }
    for (let i = 0; i < 6; i++) brillo(x - 180 + i * 34, y - 22 + b, 18, ['255,80,160', '255,220,80', '80,220,255'][(i + Math.floor(t * 6)) % 3], .6); txt('♪ ¡Abran paso a la reina! ♫', x - 96, y - 158, 10, '#ffe14a', 'center', true, '#4a0a5a'); return true;
  }
  if (k === 'toro') {
    if (!animal3('vaca')) { ctx.fillStyle = '#2b1a14'; ctx.beginPath(); ctx.ellipse(x - 60, y - 40, 52, 26, 0, 0, 7); ctx.fill(); llama6(x - 18, y - 60, 14, 1); llama6(x - 6, y - 58, 14, 2); return true; }
    const f = ANIMALES.vaca, c = f.an.correr, s = 1.55, q = x - 56, j = c[0] + Math.floor(t / c[2] * c[1]) % c[1]; sombra(q, y + 2, 150); dibAnimal('vaca', q, y, 1, 'correr', t, s); const hx = q + f.cab[j * 2] * s, hy = y - f.cab[j * 2 + 1] * s;
    for (const [d, i] of [[-11, 1], [9, 2]]) { llama6(hx + d, hy - 13, 13, i); brillo(hx + d, hy - 28, 46, '255,150,50', .75); } estela(hx - 4, hy - 34, -90, -22, 7, 2, '#ffab4a', 12, 2, .9); estela(q - 40, y - 3, -70, -20, 6, 20, '#d9b98a', 7, 1.7, .6); txt('🔥 ¡TORO CANDIL!', x - 60, y - 128, 11, '#ffe14a', 'center', true, '#5a1206'); return true;
  }
  return jefe7(k, x, y, t);
}

/* ---------- adornos de cada fiesta (ctx con la cámara puesta) ---------- */
const PASO_VELA = 330, PASO_FOGATA = 760;
const hayVela = (k, L) => { const u = L.C0 ? .5 : (k * PASO_VELA) / L.goal; return u < .66 || k % 3 === 0; };
function adornos6(L, cam) {
  const C = L.C, t = G.t || 0;
  if (C.candiles) for (let k = Math.floor(cam / 46); k * 46 < cam + W + 40; k++) { pone('o_candil', k * 46 + 6, GY - 1, { s: .62 }); }
  if (C.apagon) for (let k = Math.floor(cam / PASO_VELA); k * PASO_VELA < cam + W + 60; k++) if (hayVela(k, L)) pone('o_candil', k * PASO_VELA + 120, GY - 2, { s: .8 });
  if (C.guirnalda) for (let k = Math.floor(cam / 240); k * 240 < cam + W + 240; k++) {
    const x = k * 240, cs = C.guirnalda; ctx.strokeStyle = 'rgba(30,20,20,.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, GY - 176); ctx.quadraticCurveTo(x + 120, GY - 128, x + 240, GY - 176); ctx.stroke(); ctx.fillStyle = '#5a3a24'; ctx.fillRect(x - 1.5, GY - 178, 3, 178);
    for (let i = 1; i < 14; i++) { const u = i / 14, q = x + u * 240, y = GY - 176 + 4 * 24 * u * (1 - u), v = Math.sin(t * 2.4 + i + k) * .16; ctx.save(); ctx.translate(q, y); ctx.rotate(v); ctx.fillStyle = cs[(i + k) % cs.length]; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.lineTo(0, 12); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(-6, 0, 12, 2); ctx.restore(); }
  }
  if (C.fogatas) for (let k = Math.floor(cam / PASO_FOGATA); k * PASO_FOGATA < cam + W + 100; k++) { const x = k * PASO_FOGATA + 300; sombra(x, GY - 3, 60); ctx.strokeStyle = '#4a2a18'; ctx.lineWidth = 5; ctx.lineCap = 'round'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x - 17 * d, GY - 6); ctx.lineTo(x + 12 * d, GY - 17); ctx.stroke(); } for (let i = 0; i < 5; i++) llama6(x - 14 + i * 7, GY - 9, 11 + (2 - Math.abs(i - 2)) * 4, i + k); estela(x, GY - 44, 16, -80, 5, 18, '#8a7f7a', 6, .5, .4); }
}
function luces6(L) {   // después de oscurecer la pantalla; ctx sin cámara
  const C = L.C, cam = G.camX, t = G.t;
  if (C.candiles) for (let k = Math.floor(cam / 46); k * 46 < cam + W + 40; k++) brillo(k * 46 + 6 - cam, GY - 8, 25 + Math.sin(t * 8 + k * 2) * 2.4, '255,170,70', .62);
  if (C.fogatas) for (let k = Math.floor(cam / PASO_FOGATA); k * PASO_FOGATA < cam + W + 100; k++) brillo(k * PASO_FOGATA + 300 - cam, GY - 24, 128 + Math.sin(t * 9 + k) * 8, '255,150,60', .62);
  if (C.guirnalda && C.night) for (let k = Math.floor(cam / 80); k * 80 < cam + W + 80; k++) { const u = (k * 80 % 240) / 240; brillo(k * 80 - cam, GY - 176 + 96 * u * (1 - u), 17, ['255,220,130', '255,120,170', '120,210,255'][((k % 3) + 3) % 3], .7); }
  for (const z of L.zones) if (z.t === 'brasas' && z.x2 > cam && z.x1 < cam + W) brillo((z.x1 + z.x2) / 2 - cam, GY, 92 + Math.sin(t * 7) * 5, '255,100,40', .75);
  if (C.papel) for (let i = 0; i < 34; i++) { const x = ((hash(i) * 900 - cam * .9 + Math.sin(t * 1.4 + i) * 18) % (W + 30) + W + 30) % (W + 30) - 15, y = (hash(i + 40) * 330 + t * (34 + hash(i + 7) * 30)) % 330 - 20; ctx.save(); ctx.translate(x, y); ctx.rotate(t * 3 + i); ctx.scale(1, Math.cos(t * 6 + i)); ctx.fillStyle = ['#ff3d8b', '#ffd23f', '#22c7e8', '#8dff5a', '#b07aff'][i % 5]; ctx.fillRect(-2.6, -1.8, 5.2, 3.6); ctx.restore(); }
}

/* ---------- el apagón: todo oscuro menos la linterna del celular, las velas y los relámpagos ---------- */
let _osc = null, _luzR = null, _luzC = null;
function luzRedonda() { if (_luzR) return _luzR; _luzR = lienzo(128, 128); const x = _luzR.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.42, 'rgba(0,0,0,.9)'); g.addColorStop(.75, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return _luzR; }
function luzCono() { if (_luzC) return _luzC; _luzC = lienzo(256, 160); const x = _luzC.getContext('2d'); for (let i = 0; i < 9; i++) { const a = 26 + i * 6.5, g = x.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, 'rgba(0,0,0,.3)'); g.addColorStop(.4, 'rgba(0,0,0,.2)'); g.addColorStop(.66, 'rgba(0,0,0,.09)'); g.addColorStop(.86, 'rgba(0,0,0,.022)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 74); x.lineTo(256, 80 - a); x.lineTo(256, 80 + a); x.lineTo(0, 86); x.fill(); } return _luzC; }
function relampago(L) { const u = avance7(L, G.p.x), per = u > .64 ? 3.2 : 5.4, k = Math.floor(G.t / per), q = G.t % per - hash(k + 3) * .8; return q > 0 && q < .9 ? Math.pow(1 - q / .9, 1.4) : 0; }
function negrura(L) { const u = avance7(L, G.p.x); return u < .3 ? .56 + u * .5 : u < .64 ? .74 : Math.min(.93, .74 + (u - .64) * 3.4); }
function oscuro6(L) {
  const P = G.p, cam = G.camX, t = G.t, f = relampago(L), u = avance7(L, P.x); let a = negrura(L); if (G.luzV) a *= Math.max(0, 1 - (performance.now() - G.luzV) / 500);
  if (a > .01) {
    const E = .5, w = Math.ceil(W * E), h = Math.ceil(H * E); if (!_osc || _osc.width !== w) _osc = lienzo(w, h); const x = _osc.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, w, h); x.fillStyle = 'rgba(4,6,20,' + a * (1 - .74 * f) + ')'; x.fillRect(0, 0, w, h);
    x.setTransform(E, 0, 0, E, 0, 0); x.globalCompositeOperation = 'destination-out'; const R = luzRedonda(), hoyo = (q, y, r, k) => { q -= cam; if (q < -r || q > W + r) return; x.globalAlpha = k; x.drawImage(R, q - r, y - r, r * 2, r * 2); }, cono = (q, y, l, s, k) => { x.save(); x.translate(q - cam, y); x.scale(s, 1); x.globalAlpha = k; x.drawImage(luzCono(), 0, -l * .34, l, l * .68); x.restore(); };
    const pila = P.pila > 0; hoyo(P.x, P.y - 26, pila ? 118 : 92, .95); if (!P.hidden) for (let i = 0; i < 2; i++) cono(P.x + P.face * 6, P.y - 26, pila ? 460 : 320, P.face, 1);
    for (const g of L.gaps) { hoyo(g.x1 - 4, GY - 2, 27, .8); hoyo(g.x2 + 4, GY - 2, 27, .8); } for (const i of L.items) if (!i.got) hoyo(i.x, i.y, 26, .75); for (const c of L.cps) hoyo(c.x, GY - 40, 125, .9); for (const q of L.hides) hoyo(q.x + q.w / 2, GY - 34, 58, .6); for (const p of L.plats) hoyo(p.x + p.w / 2, p.y, 74, .6); hoyo(L.goal + 40, GY - 70, 150, .9);
    for (let k = Math.floor(cam / PASO_VELA); k * PASO_VELA < cam + W + 60; k++) if (hayVela(k, L)) hoyo(k * PASO_VELA + 120, GY - 16, 66 + Math.sin(t * 8 + k) * 3, .7);
    for (const z of L.zones) if (z.t === 'cable') hoyo((z.x1 + z.x2) / 2, GY - 20, faseCable(z) ? 100 : 60, faseCable(z) ? .85 : .55);
    for (const e of L.ents) if (!e.dead) { if (e.t === 'moto' || e.t === 'colectivo' || e.t === 'mototaxi') { hoyo(e.x, GY - 30, 90, .8); cono(e.x - 30, GY - 24, 300, -1, 1); cono(e.x - 30, GY - 24, 300, -1, 1); } else hoyo(e.x, e.y - 22, 40, u > .64 ? .4 : .55); }
    if (G.boss.on) hoyo(G.boss.x - 60, GY - 90, 200, .75);
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; ctx.drawImage(_osc, 0, 0, W, H);
  }
  if (f > .02) { ctx.fillStyle = 'rgba(190,210,255,' + .2 * f + ')'; ctx.fillRect(0, 0, W, H); }
  if (!G.luzV) {
    brillo(P.x + P.face * 10 - cam, P.y - 26, 20, '235,242,255', P.hidden ? 0 : .8);
    for (const g of L.gaps) for (const q of [g.x1 - 6, g.x2 + 6]) { const c = q - cam; if (c < -20 || c > W + 20) continue; ctx.fillStyle = '#ff7a1a'; ctx.fillRect(c - 2.4, GY - 7, 4.8, 3.4); brillo(c, GY - 5, 13 + Math.sin(t * 6 + q) * 2, '255,130,40', .95); }
    for (let k = Math.floor(cam / PASO_VELA); k * PASO_VELA < cam + W + 60; k++) if (hayVela(k, L)) brillo(k * PASO_VELA + 120 - cam, GY - 12, 38 + Math.sin(t * 9 + k) * 3, '255,175,80', .75);
    for (const e of L.ents) if (e.t === 'perro' && !e.dead) for (const d of [13, 17]) { const c = e.x + (e.face || -1) * d - cam; brillo(c, e.y - 27, 5, '190,255,140', 1); }
  }
}
