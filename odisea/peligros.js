/* Odisea Paraguaya: baches, raudal, jefes de agua y demás peligros con dibujos 3D y movimiento.
   Usa las funciones de arte.js y las variables de game.js. Si una imagen todavía no llegó, devuelve false y se usa el dibujo viejo. */
const JEFE_IMG = { ola: ['j_ola', 'g_raudal', 'o_sofa', 'o_balde', 'o_bolsa'], crecida: ['j_ola', 'g_raudal', 'o_bolsa'], raigones: ['j_ola', 'g_raudal', 'o_tronco'], camalotal: ['j_camalotal', 'g_raudal'], tormenta: ['j_nube'], bache: ['j_bache', 'o_losa', 'o_borded'], pombero: ['j_pombero0', 'j_pombero1', 'j_pombero2', 'j_pombero3'], arana: ['j_arana0', 'j_arana1', 'j_arana2', 'j_arana3'], cuete: ['j_cuete'], remolino: ['o_piedra', 'o_rama', 'o_bolsa'], cajas: ['h_caja'], tren: ['v_tren'], camellos: ['o_corona'] };
const ZONA_IMG = { mojado: ['o_charco', 'o_caballete'], riel: ['o_riel', 'o_cruztren', 'v_trenfrente'], cable: ['o_poste'], cruce: ['o_cebra', 'o_semaforo'], sombra: ['o_sombrilla0', 'o_sombrilla1'], fiesta: ['o_parlante'], agua: ['g_calma', 'g_raudal'] };
const ENT_IMG = { cascara: ['o_banana'], buscapies: ['o_buscapies'], cantaros: ['o_cascos'], tela: ['o_tela0', 'o_tela1', 'o_tela2'], arbol: ['o_rama'], cajon: ['h_caja', 'o_grua'], pasero: ['h_caja'], carre: ['o_carrito'], bici: ['v_bici'], carreta: ['v_carreta'], vaca: ['o_pasto'], moto: ['v_moto0'], mototaxi: ['v_moto2'], camioneta: ['v_camioneta'], colectivo: ['v_bus'] };
function pedirPeligros(L, q) {
  const mas = l => { if (l) for (const n of l) q.add(n); };
  mas(['o_bordei', 'o_borded', 'o_cono', 'o_ramabache', 'o_senal', 'o_fondo', 'g_calma', 'o_chancla']);
  for (const z of L.zones) mas(ZONA_IMG[z.t]); for (const e of L.ents) mas(ENT_IMG[e.t]);
  for (const g of L.trig) mas(g.t === 'raudal' ? ['g_raudal', 'o_sofa', 'o_balde', 'o_bolsa'] : ENT_IMG[g.t]);
  mas(JEFE_IMG[L.C.boss.k]);
}
const listas = l => l.every(escena);

/* ---------- humo, polvo y espuma: motas con volumen ---------- */
const _humo = {};
function humo(x, y, r, col = '#e9e6e2', a = 1, v = 0) {
  v = ((v | 0) % 3 + 3) % 3; const k = col + v; let c = _humo[k];
  if (!c) {
    c = _humo[k] = lienzo(96, 96); const q = c.getContext('2d');
    for (let i = 0; i < 17; i++) { const an = hash(i * 3 + v * 51) * 6.283, d = Math.sqrt(hash(i * 5 + v * 37)) * 25, rr2 = 11 + hash(i * 7 + v) * 11, X = 48 + Math.cos(an) * d, Y = 48 + Math.sin(an) * d, g = q.createRadialGradient(X, Y, 0, X, Y, rr2); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.55, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.fillRect(0, 0, 96, 96); }
    q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, 96, 96); q.globalCompositeOperation = 'source-atop';
    let g = q.createRadialGradient(60, 30, 4, 48, 48, 52); g.addColorStop(0, 'rgba(255,255,255,.62)'); g.addColorStop(.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(24,18,46,.5)'); q.fillStyle = g; q.fillRect(0, 0, 96, 96);
  }
  const ga = ctx.globalAlpha; ctx.globalAlpha = ga * Math.max(0, Math.min(1, a)); ctx.drawImage(c, x - r * 1.35, y - r * 1.35, r * 2.7, r * 2.7); ctx.globalAlpha = ga;
}
// estela de humo: sale de (x,y) y se va hacia (dx,dy) creciendo
function estela(x, y, dx, dy, r0, r1, col, n = 6, vel = 1, a = .8) { const t = G.t * vel; for (let i = 0; i < n; i++) { const u = (i / n + t) % 1, k = Math.floor(i / n + t) * 7 + i; humo(x + dx * u + (hash(k) - .5) * r1 * .5, y + dy * u + (hash(k + 3) - .5) * r1 * .4, r0 + (r1 - r0) * u, col, a * Math.min(1, u * 6) * (1 - u), k); } }

/* ---------- agua ---------- */
function agua3(n, x1, x2, base, vel, o = {}) {   // tira de agua que corre; sy aplasta las olas
  if (!escena(n)) return false; const co = ((G.t * vel) % 256 + 256) % 256;
  for (let x = Math.floor((x1 - co) / 256) * 256 + co; x < x2; x += 256) pone(n, x, base, { w: 256.4, sy: o.sy || 1, noche: o.noche || 0 }); return true;
}
function charcoZona(z) {   // calles con agua
  const n = z.fuerte ? 'g_raudal' : 'g_calma'; if (!escena(n)) return false; const a = z.x1, b = z.x2, t = G.t;
  ctx.save(); ctx.beginPath(); ctx.moveTo(a - 8, GY + 17); ctx.bezierCurveTo(a - 12, GY + 6, a + 10, GY - 5, a + 58, GY - 10); ctx.lineTo(a + 72, GY - 24); ctx.lineTo(b - 72, GY - 24); ctx.lineTo(b - 58, GY - 10); ctx.bezierCurveTo(b - 10, GY - 5, b + 12, GY + 6, b + 8, GY + 17); ctx.closePath(); ctx.clip();
  ctx.globalAlpha = .9; agua3(n, a - 8, b + 8, GY - 9, z.fuerte ? -150 : -20, { sy: z.fuerte ? .75 : 1, noche: Math.round(nightAmt() * 5) / 5 * .5 }); ctx.globalAlpha = 1;
  const g = ctx.createLinearGradient(0, GY - 14, 0, GY + 17); g.addColorStop(0, 'rgba(255,246,226,.2)'); g.addColorStop(.4, 'rgba(255,246,226,0)'); g.addColorStop(1, 'rgba(30,18,30,.22)'); ctx.fillStyle = g; ctx.fillRect(a - 8, GY - 11, b - a + 16, 30); ctx.restore();
  for (let i = 0; i < 9; i++) { const j = i < 5 ? i : i - 5, u = j / 4, s = i < 5 ? a - 7 + u * u * 52 : b + 7 - u * u * 52, y = GY + 14 - Math.sqrt(u) * 22; humo(s, y + Math.sin(t * 3 + i) * 1, 2.8, '#f4ead8', .7, i); }
  const P = G.p; if (P.x > a + 10 && P.x < b - 10 && P.y >= GY - 2) { const m = Math.min(1, Math.abs(P.vx) / 120); ctx.strokeStyle = 'rgba(255,250,238,.8)'; ctx.lineWidth = 1.4; for (let i = 0; i < 2; i++) { const u = (t * 1.3 + i * .5) % 1; ctx.globalAlpha = 1 - u; ctx.beginPath(); ctx.ellipse(P.x, GY - 7, 9 + u * 17, 2.4 + u * 3.6, 0, 0, 7); ctx.stroke(); } ctx.globalAlpha = 1; if (m > .2) for (let i = 0; i < 5; i++) { const u = (t * 2.4 + i / 5) % 1; humo(P.x + Math.sign(P.vx) * (7 + u * 9), GY - 8 - Math.sin(u * 3.1) * 9 * m, 3 - u * 1.4, '#f6ecdc', 1 - u, i); } }
  if (z.fuerte) txt('« « CORRENTADA', (a + b) / 2, GY - 100, 10, '#fff', 'center', true, '#5d4a2c');
  return true;
}
function frente3(x, y0, base) {   // masa de agua que avanza por la calle, con la punta llena de espuma
  const t = G.t, L0 = Math.max(x - 520, G.camX - 20), bor = y => x - (y - GY) * .22 + Math.sin(y * .16 + t * 9) * 4; ctx.save(); ctx.beginPath(); ctx.moveTo(L0, y0); for (let y = y0; y <= H + 6; y += 6) ctx.lineTo(bor(y), y); ctx.lineTo(L0, H + 6); ctx.clip();
  agua3('g_raudal', L0, x + 14, base, 210); const g = ctx.createLinearGradient(0, y0, 0, H); g.addColorStop(0, 'rgba(40,24,30,.3)'); g.addColorStop(.3, 'rgba(40,24,30,0)'); g.addColorStop(1, 'rgba(28,16,34,.5)'); ctx.fillStyle = g; ctx.fillRect(L0, y0, x + 20 - L0, H); ctx.restore();
  for (let i = 0; i < 15; i++) { const y = y0 + 4 + i * (H - y0) / 14; humo(bor(y) - 3 + Math.sin(t * 10 + i * 2) * 4, y, 9 + (i % 3) * 3, '#fffaf2', .92, i); }
}
function flota(n, x, y, t, s = 1, gi = .22) { ctx.save(); ctx.translate(x, y + Math.sin(t * 4 + x * .01) * 3); ctx.rotate(Math.sin(t * 3 + n.length) * gi); pone(n, 0, 6, { s }); ctx.restore(); }
function raudal3() {   // el raudal que baja por la avenida (en coordenadas de pantalla)
  if (!escena('g_raudal')) return false; const w = G.water, t = G.t, cam = G.camX, top = GY - 20 * w, nq = Math.round(nightAmt() * 5) / 5 * .5;
  ctx.save(); ctx.translate(-cam, 0); ctx.beginPath(); ctx.rect(cam, 0, W, H); ctx.clip(); ctx.globalAlpha = .85 * Math.min(1, w * 3);
  agua3('g_raudal', cam, cam + W, top - 1, -170, { noche: nq, sy: .9 });
  ctx.globalAlpha = Math.min(1, w * 3); const cosas = ['o_sofa', 'o_bolsa', 'o_balde', 'o_bolsa']; for (let i = 0; i < 4; i++) { const q = ((i * 247 - t * 235) % (W + 160) + W + 160) % (W + 160) - 80; flota(cosas[i], cam + q, top + 9 + (i % 2) * 5, t + i, i ? .85 : .8); }
  ctx.globalAlpha = .93 * Math.min(1, w * 3); agua3('g_raudal', cam, cam + W, top + 11, -290, { noche: nq });
  ctx.globalAlpha = 1; const g = ctx.createLinearGradient(0, top - 6, 0, H); g.addColorStop(0, 'rgba(255,246,226,.24)'); g.addColorStop(.25, 'rgba(255,246,226,0)'); g.addColorStop(1, 'rgba(28,16,34,.5)'); ctx.fillStyle = g; ctx.fillRect(cam, top - 6, W, H);
  const P = G.p; if (P.y > top - 4) for (let i = 0; i < 9; i++) { const u = (t * 3 + i / 9) % 1; humo(P.x + 9 - u * 24, top + 2 - Math.sin(u * 3.1) * 15, 5 - u * 2, '#f6ecdc', 1 - u, i); }
  ctx.restore(); return true;
}
function lluvia3(k) {
  const t = G.t; ctx.fillStyle = 'rgba(40,58,92,' + .22 * k + ')'; ctx.fillRect(0, 0, W, H); ctx.lineCap = 'round';
  for (const [n, vy, l, a, g] of [[60, 560, 11, .3, .8], [44, 860, 22, .5, 1.5]]) { ctx.strokeStyle = 'rgba(214,230,255,' + a * k + ')'; ctx.lineWidth = g; ctx.beginPath(); for (let i = 0; i < n; i++) { const y = (hash(i + n) * H + t * vy) % (H + 40) - 20, x = ((hash(i * 3 + n) * (W + 80) - t * vy * .16 - G.camX * .5) % (W + 80) + W + 80) % (W + 80) - 20; ctx.moveTo(x, y); ctx.lineTo(x - l * .16, y + l); } ctx.stroke(); }
  ctx.strokeStyle = 'rgba(235,244,255,' + .65 * k + ')'; ctx.lineWidth = 1; for (let i = 0; i < 16; i++) { const f = t * 2.6 + hash(i + 70), u = f % 1, m = Math.floor(f) * 13 + i, x = hash(m) * W, y = GY + 4 + hash(m + 5) * 56; ctx.globalAlpha = 1 - u; ctx.beginPath(); ctx.ellipse(x, y, 2 + u * 7, .8 + u * 2, 0, 0, 7); ctx.moveTo(x - 2, y - 2 - u * 5); ctx.lineTo(x - 3, y - 4 - u * 6); ctx.moveTo(x + 2, y - 2 - u * 6); ctx.lineTo(x + 3, y - 4 - u * 7); ctx.stroke(); } ctx.globalAlpha = 1;
}
function polvo3(k) {   // nube de polvo: 0 a 1
  ctx.fillStyle = 'rgba(178,146,104,' + k * .6 + ')'; ctx.fillRect(0, 0, W, H); const t = G.t;
  for (let i = 0; i < 26; i++) { const per = W + 260, x = ((hash(i) * per - t * (30 + hash(i + 9) * 70)) % per + per) % per - 130, y = 60 + hash(i + 40) * 280; humo(x, y + Math.sin(t + i) * 8, 46 + hash(i + 20) * 60, i % 3 ? '#c9a878' : '#b08c5e', k * .62, i); }
}
function viento3() {
  const t = G.t; ctx.lineCap = 'round'; for (let i = 0; i < 26; i++) { const x = W + 60 - ((hash(i) * (W + 160) + t * (420 + hash(i + 5) * 260)) % (W + 160)), y = 30 + hash(i + 30) * (H - 60), l = 34 + hash(i + 8) * 50, g = ctx.createLinearGradient(x, 0, x + l, 0); g.addColorStop(0, 'rgba(255,240,214,.75)'); g.addColorStop(1, 'rgba(255,240,214,0)'); ctx.strokeStyle = g; ctx.lineWidth = 1 + hash(i + 2) * 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + l * .5, y - 5 + Math.sin(t * 5 + i) * 4, x + l, y); ctx.stroke(); }
  for (let i = 0; i < 12; i++) { const x = W + 30 - ((hash(i + 60) * (W + 60) + t * 380) % (W + 60)), y = 60 + hash(i + 80) * 220 + Math.sin(t * 6 + i) * 14; ctx.save(); ctx.translate(x, y); ctx.rotate(t * 7 + i); ctx.fillStyle = ['#7d9a3e', '#b98a3c', '#a4622e'][i % 3]; ctx.beginPath(); ctx.ellipse(0, 0, 5, 2.1, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-4, -.3, 8, .7); ctx.restore(); }
}

/* ---------- baches ---------- */
function bordes3(gp, nq) {
  if (!listas(['o_bordei', 'o_borded'])) return false; const n = nq * .5, h = hash(gp.x1 * .37);
  pone('o_bordei', gp.x1 - 1, GY, { noche: n }); pone('o_borded', gp.x2 + 1, GY, { noche: n });
  if (gp.big) { sombra(gp.x1 - 34, GY + 2, 34); pone('o_senal', gp.x1 - 34, GY, { s: .82, noche: n }); }
  else if (!gp.water && h < .62) { const r = h < .27; sombra(gp.x1 - 36, GY + 2, 30); pone(r ? 'o_ramabache' : 'o_cono', gp.x1 - 36, GY + 2, { s: r ? .82 : .9, noche: n }); }
  return true;
}
function fondo3(gp) { if (gp.water || gp.x2 - gp.x1 < 52) return; pone('o_fondo', (gp.x1 + gp.x2) / 2 + (hash(gp.x1) - .5) * 8, GY + 66, { s: Math.min(1.1, (gp.x2 - gp.x1 - 16) / 60) }); }

/* ---------- zonas ---------- */
function foco(x, y, r, col, luz) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); brillo(x, y, r * 4.4, luz, .85); brillo(x, y, r * 1.2, '255,255,255', .7); }
function chispa(x, y, l, n) { ctx.lineCap = 'round'; for (const [c, w] of [['rgba(120,200,255,.55)', 5], ['#fffbe0', 1.6]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); for (let k = 0; k < n; k++) { let a = hash(k * 7 + Math.floor(G.t * 22) * 3) * 6.283, q = x, z = y; ctx.moveTo(q, z); for (let j = 0; j < 4; j++) { a += (hash(k + j * 5 + Math.floor(G.t * 22)) - .5) * 1.7; q += Math.cos(a) * l / 4; z += Math.sin(a) * l / 4 * .7; ctx.lineTo(q, z); } } ctx.stroke(); } brillo(x, y, l * 1.5, '150,210,255', .7); }
function zona3(z, L, nq) {
  const l = ZONA_IMG[z.t]; if (!l || z.t === 'agua' || !listas(l)) return false; const n = { noche: nq * .5 }, cx = (z.x1 + z.x2) / 2, t = G.t;
  switch (z.t) {
    case 'mojado': pone('o_charco', z.x1, GY, n); for (let i = 0; i < 7; i++) { const u = (t * .7 + hash(i)) % 1; ctx.globalAlpha = Math.sin(u * 3.14); ctx.fillStyle = '#fff'; const x = z.x1 + 14 + hash(i + Math.floor(t * .7 + hash(i)) * 9) * 200, y = GY + 3 + hash(i + 4) * 8, r = 2.6; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + .7, y - .7); ctx.lineTo(x + r, y); ctx.lineTo(x + .7, y + .7); ctx.lineTo(x, y + r); ctx.lineTo(x - .7, y + .7); ctx.lineTo(x - r, y); ctx.lineTo(x - .7, y - .7); ctx.fill(); } ctx.globalAlpha = 1; sombra(z.x1 - 14, GY + 2, 30); pone('o_caballete', z.x1 - 14, GY + 2, n); return true;
    case 'riel': {
      const fa = faseTren(z), bl = Math.floor(t * 5) % 2; pone('o_riel', cx, GY, n); sombra(z.x1 - 18, GY + 2, 30); pone('o_cruztren', z.x1 - 18, GY, n);
      if (fa) foco(z.x1 - 20.6 + (bl ? -9 : 9), GY - 66.6, 5, '#ff2338', '255,50,60');
      if (fa) { const f = (t + z.off) % 6.8, k = fa === 1 ? .25 + (f - 3.8) / 1.4 * .4 : 1; ctx.save(); ctx.translate(cx, GY + (fa === 2 ? 26 : 0)); ctx.scale(k, k); sombra(0, 4, 120, .6); pone('v_trenfrente', 0, 0); brillo(0, -74, 60 + Math.sin(t * 20) * 4, '255,240,180', .8); estela(0, -142, 30, -90, 12, 34, '#dcd8d8', 9, .9, .9); if (fa === 2) for (const s of [-1, 1]) estela(s * 40, -6, s * 46, -14, 6, 20, '#ffffff', 5, 2.2, .7); ctx.restore(); txt(fa === 2 ? '¡CHUUU CHUUU!' : '¡ESPERÁ!', cx, GY - 150, 11, '#fff', 'center', true, '#b71c1c'); }
      return true;
    }
    case 'cable': {
      const fa = faseCable(z), px = z.x1 - 30, ex = cx, ey = GY - 11, vai = Math.sin(t * (fa ? 9 : 1.6)) * (fa ? 4 : 2); sombra(px, GY + 2, 40); pone('o_poste', px, GY, n);
      for (const [c, w, d] of [['#15151a', 3.4, 0], ['rgba(255,255,255,.35)', .9, -.8]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px + 27, GY - 149 + d); ctx.bezierCurveTo(px + 70 + vai, GY - 112 + d, ex + 26, GY - 78 + d, ex + vai, ey + d); ctx.stroke(); }
      ctx.strokeStyle = '#d98b3a'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = -1; i < 2; i++) { ctx.moveTo(ex + vai, ey); ctx.lineTo(ex + vai + i * 3, ey + 6); } ctx.stroke(); if (fa) chispa(ex + vai, ey + 3, fa === 2 ? 34 : 14, fa === 2 ? 6 : 3);
      txt(fa === 2 ? '⚡ ¡NO PASES!' : fa === 1 ? '⚡ ¡CUIDADO!' : 'pasá ahora', cx, GY - 158, 10, '#fff', 'center', true, fa ? '#b71c1c' : '#1b5e20'); return true;
    }
    case 'cruce': { const v = semaforoVerde(z), sx = z.x1 - 14; pone('o_cebra', z.x1, GY, { w: ESCENAS.o_cebra[2] * (z.x2 - z.x1) / 230, noche: nq * .5 }); sombra(sx, GY + 2, 30); pone('o_semaforo', sx, GY, n); foco(sx - 2.4, GY - (v ? 100.6 : 122.6), 4.3, v ? '#2dff8a' : '#ff2338', v ? '60,255,150' : '255,50,60'); sombra(z.x2 + 24, GY + 2, 34); drawPerson(z.x2 + 24, GY, LOOKS.zorro, { face: -1, arms: v ? null : 'up' }); if (!v) txt('¡PIII!', z.x2 + 24, GY - 70, 10, '#fff', 'center', true, '#000'); return true; }
    case 'sombra': sombra(cx, GY + 5, 118, .5); pone('o_sombrilla' + (hash(z.x1) < .5 ? 0 : 1), cx, GY, n); return true;
    case 'fiesta': { const b = Math.abs(Math.sin(t * 12)); for (const sx of [z.x1 + 10, z.x2 - 40]) { sombra(sx + 16, GY + 2, 44); pone('o_parlante', sx, GY, { sy: .95 + b * .05 }); brillo(sx + 16, GY - 22, 16 + b * 8, '255,80,170', .5); brillo(sx + 16, GY - 55, 13 + b * 6, '255,80,170', .4); } const cs = ['255,60,150', '80,200,255', '255,220,80']; for (let i = 0; i < 6; i++) brillo(z.x1 + 50 + i * (z.x2 - z.x1 - 90) / 5, GY - 6, 40, cs[(i + Math.floor(t * 4)) % 3], .32); return 'gente'; }
  }
  return false;
}

/* ---------- objetos que frenan ---------- */
function ent3b(e) {
  switch (e.t) {
    case 'rama': { if (!escena('o_rama')) return false; ctx.save(); ctx.translate(e.x, e.y - 6); ctx.rotate(e.y < GY - 8 ? e.y * .03 : 0); pone('o_rama', 0, 8); ctx.restore(); return true; }
    case 'cascara': if (!escena('o_banana')) return false; sombra(e.x, GY + 1, 20); return pone('o_banana', e.x, e.y, { s: .95 });
    case 'buscapies': {
      if (!escena('o_buscapies')) return false; ctx.save(); ctx.translate(e.x, e.y); if (e.lit) ctx.rotate(Math.sin(G.t * 40) * .16); pone('o_buscapies', 0, 0, { s: 1.15 }); if (e.lit) { for (let i = 0; i < 7; i++) { const a = Math.random() * 6.3, d = 5 + Math.random() * 13; ctx.strokeStyle = i % 2 ? '#fff3a0' : '#ff9a2a'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(18, -9); ctx.lineTo(18 + Math.cos(a) * d, -9 + Math.sin(a) * d); ctx.stroke(); } brillo(18, -9, 26, '255,200,90', .9); } ctx.restore();
      if (e.lit) estela(e.x + 14, e.y - 8, 46, -26, 4, 13, '#d9d5d2', 6, 2.2, .8); else brillo(e.x + 20, e.y - 9, 8 + Math.sin(G.t * 9) * 2, '255,150,60', .8); return true;
    }
    case 'tela': if (e.broken) return true; { const n = 'o_tela' + Math.floor(e.x / 97) % 3; if (!escena(n)) return false; sombra(e.x, GY + 2, 70, .3); pone(n, e.x, GY); txt('⤵ agachate', e.x + 56, GY - 44, 9, '#fff', 'center', true, '#000'); return true; }
    case 'cantaros': if (!e.broken || !escena('o_cascos')) return false; sombra(e.x, GY + 1, 50, .3); return pone('o_cascos', e.x, e.y);
    case 'mosquitos': {
      for (let i = 0; i < 6; i++) humo(e.x + Math.sin(G.t * .9 + i) * 20, GY - 64 + Math.cos(G.t * 1.1 + i * 2) * 11, 20, '#4b4552', .16, i);
      for (let i = 0; i < 24; i++) { const mx = e.x + Math.sin(e.ph * (.6 + hash(i)) + i * 2) * 34, my = GY - 64 + Math.cos(e.ph * (.7 + hash(i + 50)) + i) * 22, a = Math.sin(G.t * 60 + i) * 1.4; ctx.fillStyle = 'rgba(235,240,255,.75)'; ctx.beginPath(); ctx.ellipse(mx - 1, my - 2.2 + a * .4, 2.6, 1, -.7, 0, 7); ctx.ellipse(mx + 1.6, my - 2.2 - a * .4, 2.6, 1, .7, 0, 7); ctx.fill(); ctx.fillStyle = '#17141c'; ctx.beginPath(); ctx.ellipse(mx, my, 2.6, 1, .25, 0, 7); ctx.fill(); ctx.strokeStyle = '#17141c'; ctx.lineWidth = .5; ctx.beginPath(); ctx.moveTo(mx + 2, my); ctx.lineTo(mx + 4.6, my + 1.6); ctx.moveTo(mx, my); ctx.lineTo(mx - 1.6, my + 3.2); ctx.moveTo(mx + 1, my); ctx.lineTo(mx + 1.4, my + 3.4); ctx.stroke(); }
      txt('⤵ agachate', e.x, GY - 102, 9, '#fff', 'center', true, '#000'); return true;
    }
  }
  return false;
}

/* ---------- jefes ---------- */
function rayo3(x, y0, y1, k) { const p = [[x, y0]]; let q = x; for (let j = 1; j < 8; j++) { q += (hash(j + k * 13) - .5) * 38; p.push([q, y0 + (y1 - y0) * j / 7]); } ctx.lineJoin = 'round'; ctx.lineCap = 'round'; for (const [c, w] of [['rgba(150,180,255,.35)', 13], ['rgba(200,220,255,.7)', 6], ['#ffffff', 2.4]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); p.forEach((v, i) => i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1])); ctx.moveTo(p[3][0], p[3][1]); ctx.lineTo(p[3][0] - 22, p[3][1] + 18); ctx.lineTo(p[3][0] - 28, p[3][1] + 38); ctx.stroke(); } brillo(q, y1, 70, '190,215,255', .9); }
function jefe3(k, x, y, t) {
  const l = JEFE_IMG[k]; if (!l || !listas(l)) return false;
  switch (k) {
    case 'ola': case 'crecida': case 'raigones': {
      const e = k === 'raigones' ? .68 : 1, s = Math.sin(t * 6);
      ctx.save(); ctx.globalAlpha = .75; pone('j_ola', x - 46, y + 6, { s: 1, sy: e * (1.05 + .04 * Math.sin(t * 5 + 2)) }); ctx.globalAlpha = 1;
      for (let i = 0; i < 9; i++) { const u = (t * .5 + i / 9) % 1; humo(x - 330 + u * 350, y - e * (84 + 38 * Math.sin(Math.min(1, u * 1.05) * 1.57)) + Math.sin(t * 7 + i) * 4, 12 + u * 9, '#fbf4ea', .5, i); }
      if (k === 'raigones') for (let i = 0; i < 4; i++) { ctx.save(); ctx.translate(x - 26 - i * 56, y - 58 - Math.sin(t * 5 + i * 2) * 13); ctx.rotate(Math.sin(t * 4 + i) * .5); pone('o_tronco', 0, 10, { s: 1.15 }); ctx.restore(); }
      else if (k === 'ola') { flota('o_sofa', x - 112, y - 112, t * 1.4, 1); flota('o_balde', x - 200, y - 108, t * 1.7, 1.05); flota('o_bolsa', x - 270, y - 92, t * 1.2, 1); } else flota('o_bolsa', x - 170, y - 108, t * 1.5, 1);
      pone('j_ola', x - 18 + s * 2, y, { sy: e * (1 + .035 * Math.sin(t * 6 + 1)) });
      ctx.restore(); frente3(x + 6, y + 10, y + 16);
      for (let i = 0; i < 16; i++) { const f = t * 1.7 + hash(i), u = f % 1, m = Math.floor(f) * 17 + i; humo(x - 6 + u * (26 + hash(m) * 44), y - e * (hash(m + 2) * 116) - Math.sin(u * 3) * 26 + u * u * 40, 8 - u * 4, '#fffaf2', 1 - u, m); }
      for (let i = 0; i < 9; i++) humo(x - 4 + Math.sin(t * 9 + i * 2) * 5 + i * 1.5, y + 4 - i * 2.4 + Math.cos(t * 8 + i) * 3, 13 - i * .7, '#fffaf2', .85, i); return true;
    }
    case 'camalotal':
      pone('j_camalotal', x - 34, y - 10 + Math.sin(t * 4 + 1) * 4, { sy: 1.06 }); ctx.save(); ctx.translate(x - 8, y + Math.sin(t * 5) * 3); ctx.rotate(Math.sin(t * 3) * .015); pone('j_camalotal', 0, 0); ctx.restore();
      frente3(x + 2, y - 10, y + 6); for (let i = 0; i < 12; i++) humo(x + 2 - i * 5 + Math.sin(t * 8 + i) * 4, y + 2 + Math.cos(t * 7 + i) * 3, 9, '#f8f0e2', .8, i); return true;
    case 'tormenta': {
      const cd = Math.floor(t * 1.7), u = t * 1.7 % 1, r = u < .3; ctx.globalAlpha = .85; ctx.drawImage(mancha('20,26,44'), x - 400, y - 250, 470, 330); ctx.globalAlpha = 1;
      ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(205,224,250,.6)'; ctx.lineWidth = 1.4; ctx.beginPath(); for (let i = 0; i < 46; i++) { const q = x - 4 - hash(i) * 285, yy = y - 128 + (hash(i + 60) * 130 + t * 620) % 128; ctx.moveTo(q, yy); ctx.lineTo(q - 3.4, yy + 17); } ctx.stroke();
      if (r && Math.sin(u * 90) > -.4) rayo3(x - 26 - hash(cd) * 70, y - 118, y, cd);
      pone('j_nube', x - 40, y - 128 + Math.sin(t * 1.4) * 4, { s: 1.04 }); pone('j_nube', x - 8, y - 146 + Math.sin(t * 1.9 + 2) * 5); if (r) { brillo(x - 90, y - 120, 150, '170,195,255', .7 * (1 - u / .3)); }
      for (let i = 0; i < 10; i++) { const v = (t * 2.4 + hash(i)) % 1; humo(x - 10 - hash(i + 3) * 270, y + 2 - v * 6, 4 + v * 4, '#dfe8f6', .6 * (1 - v), i); } return true;
    }
    case 'remolino': {
      const P = []; for (let i = 0; i < 78; i++) { const u = (hash(i) + t * .16) % 1, a = t * (7.5 - u * 3) + hash(i + 90) * 6.283; P.push([u, a, Math.sin(a), i]); } P.sort((a, b) => a[2] - b[2]); const eje = u => x - 78 + Math.sin(t * 3 + u * 5) * 13 * (.3 + u);
      sombra(x - 74, y + 3, 120, .6); const co = i => { const u = (hash(i + 200) + t * .11) % 1, a = t * 5.4 + i * 1.7; return [eje(u) + Math.cos(a) * (24 + u * 70), y - 18 - u * 205, Math.sin(a), a]; };
      const tira = d => { for (let i = 0; i < 7; i++) { const c = co(i); if ((c[2] > 0) !== d) continue; ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(c[3]); pone(['o_piedra', 'o_rama', 'o_bolsa'][i % 3], 0, 10, { s: .62 }); ctx.restore(); } };
      tira(false); for (const [u, a, s, i] of P) { const R = 9 + u * u * 74 + u * 16; humo(eje(u) + Math.cos(a) * R, y - 6 - u * 222 + s * (3 + u * 9), 13 + u * 25, s < -.2 ? '#8d6b45' : i % 3 ? '#c39c69' : '#d9b886', (.5 + .4 * (s + 1) / 2) * Math.min(1, u * 9) * Math.min(1, (1 - u) * 5), i); } tira(true);
      for (let i = 0; i < 12; i++) { const u = (t * 1.3 + i / 12) % 1, a = i * 2.4; humo(x - 76 + Math.cos(a) * (18 + u * 66), y - 2 - u * 13, 9 + u * 13, '#cfae7e', .75 * (1 - u), i); } return true;
    }
    case 'bache': {
      const L0 = x - 700; ctx.save(); ctx.beginPath(); ctx.moveTo(L0, y - 1); ctx.lineTo(x + 2, y - 1); ctx.lineTo(x - 4, H); ctx.lineTo(L0, H); ctx.clip(); ctx.fillStyle = '#120a0c'; ctx.fillRect(L0, y, 704, H); for (let q = Math.floor(Math.max(L0, G.camX - 40) / 256) * 256; q < x; q += 256) pone('g_hoyo', q, y, { w: 256.4 });
      let g = ctx.createLinearGradient(0, y, 0, H); g.addColorStop(0, 'rgba(10,4,12,.5)'); g.addColorStop(1, 'rgba(10,4,12,.93)'); ctx.fillStyle = g; ctx.fillRect(L0, y, 704, H); const pu = .6 + .4 * Math.sin(t * 6); brillo(x - 96, H - 6, 130, '255,96,30', .55 * pu); brillo(x - 250, H, 110, '255,80,30', .4 * pu); ctx.restore();
      for (let i = 0; i < 9; i++) { const f = t * 1.15 + i / 9, u = f % 1, m = Math.floor(f) * 11 + i, X = x - 8 - hash(m) * 130 + (hash(m + 1) - .5) * 60 * u; ctx.save(); ctx.translate(X, y + 8 - Math.sin(u * 3.14) * (44 + hash(m + 2) * 70)); ctx.rotate(u * 7 * (i % 2 ? 1 : -1)); pone('o_losa', 0, 9, { s: .55 + hash(m + 3) * .7 }); ctx.restore(); }
      pone('o_borded', x + 4, y); pone('j_bache', x - 2 + Math.sin(t * 38) * 1.1, y + 2 + Math.sin(t * 31) * .8); for (let i = 0; i < 10; i++) { const u = (t * 1.1 + i / 10) % 1; humo(x - 104 + hash(i) * 130 + u * 14, y - 4 - u * 44, 8 + u * 18, '#bca78f', .6 * (1 - u), i); }
      txt('EL BACHE MADRE', x - 120, GY + 30, 12, '#ffeb3b', 'center', true, '#000'); return true;
    }
    case 'pombero': { sombra(x - 20, y + 2, 60); pone('j_pombero' + Math.floor(t * 9) % 4, x - 22, y - Math.abs(Math.sin(t * 14)) * 1.5); for (let i = 0; i < 4; i++) { const u = (t * 2 + i / 4) % 1; humo(x - 34 - u * 24, y - 3 - u * 6, 4 + u * 6, '#cdb592', .5 * (1 - u), i); } if (nightAmt() > .3) for (const q of [-15, -9]) brillo(x + q + 5, y - 53, 11, '255,220,60', .8); return true; }
    case 'arana': sombra(x - 50, y + 2, 130); pone('j_arana' + Math.floor(t * 10) % 4, x - 48, y - Math.abs(Math.sin(t * 10)) * 2, { s: .78 }); txt('ÑANDU GUASU', x - 50, y - 98, 10, '#fff', 'center', true, '#000'); return true;
    case 'cuete':
      estela(x - 108, y - 44, -170, 26, 9, 34, '#d8d3d0', 12, 1.3, .9); for (let i = 0; i < 9; i++) { const u = (t * 4 + i / 9) % 1; brillo(x - 100 - u * 62, y - 44 + (hash(i + Math.floor(t * 4 + i / 9)) - .5) * 20 * u, 24 * (1 - u) + 5, u < .35 ? '255,246,190' : '255,140,40', 1 - u); } for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 2 ? '#ffe36a' : '#ff8a2a'; ctx.beginPath(); ctx.arc(x - 104 - Math.random() * 100, y - 44 + (Math.random() - .5) * 46, 1.6, 0, 7); ctx.fill(); }
      ctx.save(); ctx.translate(x - 44, y - 48); ctx.rotate(-.13 + Math.sin(t * 9) * .05); pone('j_cuete', 0, 39, { s: .84 }); ctx.restore(); txt('00:00', x - 50, y - 100, 14, '#ffeb3b', 'center', true, '#000'); return true;
  }
  return false;
}

/* ---------- animales 3D (personajes/a_*.webp, medidas en ANIMALES de hojas.js) ---------- */
const _an3 = {}, ANIMAL_DE = { perro: 'perro', vaca: 'vaca', nandu: 'nandu', carpincho: 'carpincho', camello: 'camello', yacare: 'yacare', camellos: 'camello', carreta: 'caballo' };
function animal3(n) {
  const f = typeof ANIMALES !== 'undefined' && ANIMALES[n]; if (!f) return null; let a = _an3[n];
  if (!a) { a = _an3[n] = { ok: false, img: new Image() }; traer(a.img, 'personajes/a_' + n + '.webp?v=' + ANIMALES.v, () => { a.ok = true; }, () => _an3[n] === a); } return a.ok ? a : null;
}
function pedirAnimales(L) { const q = new Set(); for (const e of L.ents) if (ANIMAL_DE[e.t]) q.add(ANIMAL_DE[e.t]); const j = ANIMAL_DE[L.C.boss.k]; if (j) q.add(j); for (const n in _an3) if (!q.has(n)) delete _an3[n]; q.forEach(animal3); }
function dibAnimal(n, x, y, cara, clip, t, s = 1) {   // t en segundos; las imágenes miran a la derecha
  const a = animal3(n); if (!a) return false; const f = ANIMALES[n], c = f.an[clip], k = ((Math.floor(t / c[2] * c[1]) % c[1]) + c[1]) % c[1] + c[0], w = f.cw / f.px, h = f.ch / f.px;
  ctx.save(); ctx.translate(x, y); ctx.scale(cara * s, s); ctx.drawImage(a.img, k % f.cols * f.cw, Math.floor(k / f.cols) * f.ch, f.cw, f.ch, f.x, -f.y - h, w, h); ctx.restore(); return true;
}
function entAnimal(e) {
  const n = ANIMAL_DE[e.t]; if (!n || !animal3(n)) return false; const c = e.face || -1, mv = Math.abs(e.vx) > 5, t = G.t + hash(e.x0 || n.length) * 3; ctx.save(); if (e.ko > 0) ctx.globalAlpha *= Math.max(0, e.ko / 1.5);
  switch (n) {
    case 'vaca': { const p = Math.sin(e.ph * .3) <= .4; sombra(e.x, e.y + 1, 92); dibAnimal('vaca', e.x, e.y, -1, p ? 'pastar' : 'quieto', G.t); pone('o_pasto', e.x - 38, e.y + 3); break; }
    case 'perro': sombra(e.x, e.y + 1, 46); dibAnimal('perro', e.x, e.y, c, mv ? 'correr' : e.done || e.barked ? 'ladrar' : 'quieto', G.t); if (mv) estela(e.x - c * 16, e.y - 2, -c * 26, -9, 3, 9, '#d9c4a4', 4, 2.2, .6); if (e.done) txt('guau', e.x, e.y - 42, 8, '#fff', 'center', true, '#000'); break;
    case 'nandu': sombra(e.x, e.y + 1, 50); dibAnimal('nandu', e.x, e.y, mv ? Math.sign(e.vx) : c, mv ? 'correr' : 'quieto', G.t); if (mv) estela(e.x + 12, e.y - 2, 44, -14, 4, 14, '#d9b98a', 6, 2.4, .7); break;
    case 'carpincho': sombra(e.x, e.y + 1, 56); dibAnimal('carpincho', e.x, e.y, c, Math.abs(e.vx) > 9 ? 'caminar' : 'quieto', G.t); txt('zzz', e.x + 24, e.y - 42 - Math.sin(G.t * 2) * 2, 8, '#fff', 'center', true, '#000'); break;
    case 'camello': sombra(e.x, e.y + 1, 96); dibAnimal('camello', e.x, e.y, -1, 'quieto', G.t); break;
    case 'caballo': drawCarreta(e.x, e.y, e.ph); break;
    default: ctx.restore(); return false;
  }
  ctx.restore(); return true;
}
function carreta3(x, y) {   // caballo al galope, varas enganchadas a la pechera, riendas hasta la cabeza
  const a = animal3('caballo'); if (!a || !escena('v_carreta')) return false; const f = ANIMALES.caballo, c = f.an.correr, t = G.t * .8, i = c[0] + Math.floor(t / c[2] * c[1]) % c[1], q = f.tiro.slice(i * 6, i * 6 + 6), hx = x - 34, cx = x + 12, m = Math.sin(t * 13.6) * .8;
  const vara = (x1, y1, x2, y2, g, col) => { ctx.strokeStyle = '#3b2415'; ctx.lineWidth = g + 1; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = g; ctx.stroke(); };
  sombra(x, y + 1, 128); ctx.lineCap = 'round'; vara(cx - 8, y - 32 + m, hx - q[2], y - q[3], 1.8, '#7d5433'); dibAnimal('caballo', hx, y, -1, 'correr', t);
  pone('v_carreta', cx, y + m); drawPerson(cx + 8, y + m - (pj('carretero') ? 36 : 42), LOOKS.carretero, { face: -1, air: true, scale: .8 }); vara(cx - 8, y - 28 + m, hx - q[0], y - q[1], 2.4, '#a06f45');
  ctx.strokeStyle = '#3a2416'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx - 1, y - 52 + m); ctx.quadraticCurveTo((cx + hx - q[4]) / 2, y - 47 + m * 2, hx - q[4], y - q[5]); ctx.stroke(); estela(x + 34, y - 2, 46, -14, 4, 15, '#d9b98a', 6, 1.9, .6); return true;
}
function jefeAnimal(k, x, y, t) {
  if (k === 'carreta' || k === 'toro') return false;   // la dibuja drawCarreta con carreta3
  const n = ANIMAL_DE[k]; if (!n || !animal3(n)) return false;
  if (k === 'perro') { sombra(x - 46, y + 2, 110); dibAnimal('perro', x - 48, y, 1, 'correr', t, 2.1); estela(x - 86, y - 4, -70, -26, 7, 24, '#d9c4a4', 8, 1.8, .7); txt('¡GUAU GUAU!', x - 40, y - 88, 11, '#fff', 'center', true, '#000'); }
  else if (k === 'yacare') { sombra(x - 80, y + 2, 170); dibAnimal('yacare', x - 74, y, 1, 'correr', t * 1.25); estela(x - 110, y - 3, -80, -18, 6, 20, '#cdb592', 8, 1.6, .65); }
  else for (let i = 2; i >= 0; i--) { const q = x - 52 - i * 82; sombra(q, y + 2, 100); dibAnimal('camello', q, y, 1, 'correr', t + i * .23); { const f = ANIMALES.camello, c = f.an.correr, j = c[0] + Math.floor((t + i * .23) / c[2] * c[1]) % c[1]; if (f.cab) pone('o_corona', q + f.cab[j * 2] + 3, y - f.cab[j * 2 + 1] - 9, { s: .8 }); } estela(q - 30, y - 3, -46, -16, 5, 15, '#d9c4a4', 4, 1.7, .55); if (!i) txt('¡Mmm… pasto!', x - 60, y - 122, 11, '#ffeb3b', 'center', true, '#000'); }
  return true;
}
