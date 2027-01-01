/* Odisea Paraguaya, Acto 7: frío, mitos, rally y los dos niveles largos por etapas.
   Una etapa (C.tramos) cambia paisaje, clima y obstáculos a mitad del nivel. */
Object.assign(ENT_IMG, { rally: ['v_rally'] });
Object.assign(JEFE_IMG, { rally: ['v_rally'], todos: ['j_carroza'] });
Object.assign(ANIMAL_DE, { luison: 'perro', todos: 'vaca' });
const CLAVES7 = ['g', 'sky', 'mid', 'land', 'frente', 'dirt', 'night', 'lluvia', 'guirnalda', 'fogatas', 'papel', 'apagon', 'candiles', 'fuegos', 'frio'];
function ponTramo(L, k) { const C = L.C0, T = C.tramos[k]; L.tramo = k; for (const q of CLAVES7) L.C[q] = q in T ? T[q] : C[q]; }
function iniTramo(L, x) { if (!L.C.tramos) return; L.C0 = L.C; L.C = Object.create(L.C0); let k = 0; L.tr.forEach((q, i) => { if (x >= q - 5) k = i; }); ponTramo(L, k); }
const etapas7 = L => L.C0 ? [L.C, L.C0.tramos[L.tramo + 1]].filter(Boolean).map(T => T === L.C ? T : Object.assign({}, L.C0, T)) : [L.C];   // la de ahora y la que viene
function paso7(L, dt) {   // al entrar a otra etapa: fundido corto en una zona sin peligros
  if (!L.C0) return; if (G.fund > 0) { const a = G.fund; G.fund -= dt; if (a > .45 && G.fund <= .45) { ponTramo(L, L.tramo + 1); pedirEscenas(L); const h = L.C0.tramos[L.tramo].hora; if (h) G.clock = Math.max(G.clock, h); } return; }
  const n = L.tr[L.tramo + 1]; if (n && G.p.x > n + 30) { G.fund = .8; bannerOn('📍 Etapa ' + (L.tramo + 2) + ' de ' + L.tr.length + ': ' + L.C0.tramos[L.tramo + 1].n, 3, '#1b4f9c'); }
}
const avance7 = (L, x) => L.C0 ? Math.min(.9, .3 + .55 * (x - L.tr[L.tramo]) / ((L.tr[L.tramo + 1] || L.goal) - L.tr[L.tramo])) : x / L.goal;   // qué tan oscuro va el apagón

/* ---------- personajes de los mitos y del rally ---------- */
const _lui = {};
function perroNegro(x, y, t, s) {
  if (!animal3('perro')) return false; const f = ANIMALES.perro, c = f.an.correr, k = c[0] + Math.floor(t / c[2] * c[1]) % c[1]; if (!_lui.c) _lui.c = lienzo(f.cw, f.ch); const q = _lui.c.getContext('2d');
  q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, f.cw, f.ch); q.drawImage(animal3('perro').img, k % f.cols * f.cw, Math.floor(k / f.cols) * f.ch, f.cw, f.ch, 0, 0, f.cw, f.ch); q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(16,10,26,.84)'; q.fillRect(0, 0, f.cw, f.ch);
  ctx.drawImage(_lui.c, x + f.x * s, y - (f.y + f.ch / f.px) * s, f.cw / f.px * s, f.ch / f.px * s); return true;
}
function ent7(e) {
  const t = G.t;
  if (e.t === 'rally') { sombra(e.x, GY + 2, 130); if (!pone('v_rally', e.x, e.y + Math.sin(t * 40) * .8, { s: .9 })) { ctx.fillStyle = '#e23b2e'; rr(e.x - 55, e.y - 40, 110, 32, 8); ctx.fill(); } estela(e.x + 55, e.y - 6, 110, -34, 12, 40, '#d9b98a', 14, 2, .8); return true; }
  if (e.t === 'pora') {   // una luz mala que sube y baja
    const a = .8 + .2 * Math.sin(t * 9 + e.ph); sombra(e.x, GY + 1, 22 + (GY - e.y) * .06); estela(e.x + 3, e.y - 12, 26, 14, 9, 2, '#9fe8ff', 7, 1.6, .6); brillo(e.x, e.y - 13, 52, '120,220,255', .9 * a);
    const g = ctx.createRadialGradient(e.x - 3, e.y - 17, 1, e.x, e.y - 13, 14); g.addColorStop(0, '#ffffff'); g.addColorStop(.5, '#a8f0ff'); g.addColorStop(1, 'rgba(60,150,255,.55)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(e.x, e.y - 13, 13, 0, 7); ctx.fill(); ctx.fillStyle = '#123a5c'; for (const q of [-5, 3]) { ctx.beginPath(); ctx.ellipse(e.x + q, e.y - 15, 2, 3.2, 0, 0, 7); ctx.fill(); } ctx.beginPath(); ctx.ellipse(e.x - 1, e.y - 7.5, 2.4, 2 + Math.sin(t * 6), 0, 0, 7); ctx.fill(); return true;
  }
  if (e.t === 'jasy') {   // Jasy Jatere: el niño rubio del bastón de oro que silba
    sombra(e.x, GY + 1, 26); brillo(e.x, e.y - 24, 46, '255,220,110', .5); drawPerson(e.x, e.y, LOOKS.nino, { face: -1, ph: e.ph, scale: .92 });
    ctx.strokeStyle = '#ffcf3a'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(e.x - 13, e.y); ctx.lineTo(e.x - 13, e.y - 34); ctx.arc(e.x - 9, e.y - 34, 4, 3.14, 0); ctx.stroke(); brillo(e.x - 11, e.y - 37, 16, '255,226,120', 1);
    if (!e.done) for (let i = 0; i < 3; i++) { const u = (t * .7 + i / 3) % 1; ctx.globalAlpha = 1 - u; txt('♪', e.x - 14 - u * 30, e.y - 40 - u * 22 + Math.sin(u * 9) * 4, 11, '#ffe98a'); ctx.globalAlpha = 1; } return true;
  }
  return false;
}
function jefe7(k, x, y, t) {
  if (k === 'luison') { sombra(x - 52, y + 2, 150); if (!perroNegro(x - 56, y, t, 2.5)) return false; const f = .6 + .4 * Math.sin(t * 12); for (const d of [0, 9]) { brillo(x - 14 + d, y - 73, 12, '255,40,40', f); ctx.fillStyle = '#ff3030'; ctx.beginPath(); ctx.arc(x - 14 + d, y - 73, 2.1, 0, 7); ctx.fill(); } estela(x - 96, y - 10, -80, -40, 14, 34, '#3a2a55', 12, 1.3, .6); txt('🌕 ¡AUUUUUU!', x - 50, y - 112, 12, '#ffb0b0', 'center', true, '#2a0a1a'); return true; }
  if (k === 'rally') { sombra(x - 62, y + 2, 170); ctx.save(); ctx.translate(x - 66, y + Math.sin(t * 40)); ctx.scale(-1.15, 1.15); pone('v_rally', 0, 0); ctx.restore(); estela(x - 130, y - 8, -150, -44, 14, 52, '#d9b98a', 18, 1.9, .85); txt('🏁 ¡BRRRUUUM!', x - 64, y - 104, 11, '#fff', 'center', true, '#7a1206'); return true; }
  if (k === 'todos') {   // todo lo que te corrió en el camino, junto
    jefe6('carroza', x - 130, y, t); for (let i = 0; i < 5; i++) vecino(i, x - 128 - i * 24, y + 1, t * 1.6, { scale: .95 }); jefe6('toro', x, y, t); return true;
  }
  return false;
}

/* ---------- clima: helada, tierra del rally y fundido entre etapas ---------- */
function hielo7(z) {
  const w = z.x2 - z.x1, g = ctx.createLinearGradient(0, GY - 2, 0, GY + 16); g.addColorStop(0, '#f4fcff'); g.addColorStop(.5, '#b9e3f4'); g.addColorStop(1, '#86bcd8'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(z.x1 - 8, GY + 2); for (let i = 0; i <= 12; i++) ctx.lineTo(z.x1 + i * w / 12, GY - 1 - hash(i + z.x1) * 3); ctx.lineTo(z.x2 + 10, GY + 3); for (let i = 12; i >= 0; i--) ctx.lineTo(z.x1 + i * w / 12, GY + 12 + hash(i * 3 + z.x1) * 6); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1; for (let i = 0; i < 9; i++) { const x = z.x1 + hash(i + 5) * w; ctx.beginPath(); ctx.moveTo(x, GY + 1); ctx.lineTo(x + 9, GY + 7); ctx.lineTo(x + 4, GY + 12); ctx.stroke(); } for (let i = 0; i < 7; i++) { const u = (G.t * .6 + hash(i)) % 1; ctx.globalAlpha = Math.sin(u * 3.14); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(z.x1 + hash(i + 11) * w, GY + 2 + hash(i) * 9, 1.8, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  txt('❄️ HELADA: resbala', (z.x1 + z.x2) / 2, GY - 92, 9, '#fff', 'center', true, '#1d5a80');
}
function clima7(L) {
  const t = G.t, cam = G.camX, P = G.p;
  if (L.C.frio) {
    for (let i = 0; i < 5; i++) { const x = ((i * 260 - cam * .7 + t * 9) % (W + 300) + W + 300) % (W + 300) - 150, y = GY - 6 - (i % 2) * 16, g = ctx.createRadialGradient(x, y, 4, x, y, 150); g.addColorStop(0, 'rgba(235,246,255,.34)'); g.addColorStop(1, 'rgba(235,246,255,0)'); ctx.save(); ctx.translate(0, y); ctx.scale(1, .3); ctx.translate(0, -y); ctx.fillStyle = g; ctx.fillRect(x - 150, y - 150, 300, 300); ctx.restore(); }
    if (!P.hidden) for (let i = 0; i < 3; i++) { const u = (t * .8 + i * .12) % 1; if (u < .6) { ctx.fillStyle = 'rgba(255,255,255,' + .5 * (1 - u / .6) + ')'; ctx.beginPath(); ctx.arc(P.x - cam + P.face * (12 + u * 26), P.y - P.h + 10 - u * 9, 2 + u * 7, 0, 7); ctx.fill(); } }
    const g = ctx.createRadialGradient(W / 2, H / 2, H * .55, W / 2, H / 2, W * .66); g.addColorStop(0, 'rgba(210,236,255,0)'); g.addColorStop(1, 'rgba(210,236,255,.42)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (L.C.polvo) for (let i = 0; i < 26; i++) { const x = ((hash(i) * 900 - cam * 1.1 - t * (70 + hash(i + 3) * 90)) % (W + 40) + W + 40) % (W + 40) - 20; ctx.fillStyle = 'rgba(240,214,160,' + (.18 + hash(i + 8) * .25) + ')'; ctx.beginPath(); ctx.arc(x, GY - 110 + hash(i + 20) * 150 + Math.sin(t * 2 + i) * 6, 1 + hash(i + 5) * 2.4, 0, 7); ctx.fill(); }
  if (G.fund > 0) { const u = G.fund > .45 ? (.8 - G.fund) / .35 : G.fund / .45; ctx.fillStyle = 'rgba(8,8,24,' + clamp(u, 0, 1) + ')'; ctx.fillRect(0, 0, W, H); }
}
