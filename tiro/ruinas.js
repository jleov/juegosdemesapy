/* Ruinas Jesuíticas: disposición del mapa con las medidas del juego (metros, x derecha, z abajo, norte = -z).
   piezas(P) llama a P(tipo, cx, cz, ancho, fondo, alto, y, extra). armarRuinas(TiroMundo) lo convierte en un mapa del juego. */
// soloPC: decisión del usuario, este mapa no debe ofrecerse en celulares
const RUINAS = { soloPC: true, S: 34, piezas(P0) {
  // bordes rotos: escalones de sillares sobre cada muro alto. Son choques de verdad: lo que se ve es lo que frena la bala.
  let sd = 4177; const azar = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const P = (t, x, z, w, d, h, y, e) => { P0(t, x, z, w, d, h, y, e); if (t != 'muro' || y || h < 2.8 || Math.max(w, d) < 1.7) return; const l = w >= d, L = l ? w : d, n = Math.max(1, Math.round(L / 1.9)); let k = azar() * 2 | 0; for (let i = 0; i < n; i++) { k = Math.max(0, Math.min(3, k + (azar() * 3 | 0) - 1)); if (!k) continue; const a = -L / 2 + (i + .5) * L / n; P0('remate', x + (l ? a : 0), z + (l ? 0 : a), l ? L / n : w, l ? d : L / n, k * .45, h); } };
  const mx = (z, x0, x1, h, y) => P('muro', (x0 + x1) / 2, z, x1 - x0, 1, h, y || 0), mz = (x, z0, z1, h, y) => P('muro', x, (z0 + z1) / 2, 1, z1 - z0, h, y || 0);
  const col = (x, z, h) => P('columna', x, z, 1.1, 1.1, h, 0), bajo = (x, z, w, d, h) => P('bajo', x, z, w, d, h || 1.1, 0);
  const esc = (x, z, dx, dz, alto, an) => { const n = Math.ceil(alto / .52); for (let i = 0; i < n; i++) { const h = alto - i * alto / n, a = x + dx * (.4 + i * .8), c = z + dz * (.4 + i * .8); P('escalon', a, c, dx ? .8 : an, dx ? an : .8, h, 0); } };
  // --- Iglesia Mayor
  mx(-8, -11.5, -7.5, 5); mx(-8, -5.5, -1.5, 7.6); mx(-8, 1.5, 5.5, 6.6); mx(-8, 7.5, 11.5, 3.4); P('arco', 0, -8, 3, 1, 3, 3.4); P('arco', -6.5, -8, 2, 1, 1.8, 2.8);
  mz(-11, -31, -22, 6); mz(-11, -19, -14, 4.4); mz(-11, -14, -8.5, 5.4); bajo(-11, -20, 1, 2, 1.1);
  mz(11, -31, -26, 5); mz(11, -23.5, -17, 3.4); mz(11, -14.5, -8.5, 4.6);
  mx(-31, -11.5, 6.5, 7); mx(-31, 9, 11.5, 4);
  P('piso', 0, -28.5, 12, 4, 1, 0); P('piso', 0, -26.1, 12, .8, .5, 0); P('altar', 0, -29.2, 3.2, 1, 1.1, 1);
  [[-23, 5], [-19.5, 1.4], [-16, 3], [-12.5, 5]].forEach(([z, h], i) => { col(-5.5, z, h); col(5.5, z, [3, 5, 1.4, 5][i]); });
  P('piso', -9, -10.4, 3, 3.8, 2.6, 0); esc(-9.6, -12.3, 0, -1, 2.6, 1.8); bajo(2.2, -18.5, 2.6, 1.2); bajo(-1.8, -13.5, 1.2, 2.4);
  // --- Campanario
  P('torre', 24, -22, 5, 5, 4.16, 0); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c]) => P('pilar', 24 + a * 2.1, -22 + c * 2.1, .8, .8, 3, 4.16)); P('techo', 24, -22, 5.6, 5.6, .5, 7.16);
  P('muro', 24, -24.3, 3.4, .4, .9, 4.16); P('muro', 21.7, -22, .4, 3.4, .9, 4.16); P('muro', 26.3, -22, .4, 3.4, .9, 4.16); esc(24, -19.5, 0, 1, 4.16, 2);
  P('campana', 24, -22, 1, 1, 1.1, 5.9, 1); bajo(16, -21, 3, 1); bajo(17.5, -28, 1, 3.4, 2.2); bajo(30, -15, 1, 3); bajo(17, -13, 1.2, 1.2, 1.4);
  // --- Colegio y claustro
  mz(19, -5, -.5, 3.6); mz(19, 2.5, 9, 4.4); mz(19, 11.5, 17, 3); mx(-5, 19.5, 24, 4); mx(-5, 27, 33.5, 5); mx(17, 19.5, 23, 3); mx(17, 26, 33.5, 4);
  mz(28, -4.5, 1, 3.6); mz(28, 3.5, 10, 4.2); mz(28, 12.5, 16.5, 3); P('arco', 28, 2.25, 1, 2.5, 1.2, 2.8); mx(6, 28.5, 30, 3); mx(6, 32.3, 33.5, 3);
  [[21.6, -2.6], [25.4, -2.6], [21.6, 14.6], [25.4, 14.6]].forEach(([x, z], i) => col(x, z, i % 3 ? 3.6 : 2)); P('pozo', 23.6, 6, 2, 2, 1, 0); bajo(31, 0, 2.4, 1); bajo(31.5, 12, 1, 2.4);
  // --- Casas de los guaraníes, con galería
  mz(-33.5, -15.5, 20.5, 4); [[-15, 4.2], [-3.5, 3], [8, 3.6], [20, 4]].forEach(([z, h], i) => { if (i % 3 == 0) mx(z, -33, -22.5, h); else { mx(z, -33, -31.6, h); mx(z, -29.2, -23.5, h); } });
  [[-14.5, -10.4, 4], [-7.8, 1.2, 3.4], [3.8, 12.8, 4.2], [15.4, 19.5, 3]].forEach(([a, c, h]) => mz(-23, a, c, h));
  [-14, -10, -6, -2, 2, 6, 10, 14, 18].forEach((z, i) => col(-19.6, z, [3.4, 3.4, 1.4, 3.4, 3.4, 3.4, 2.2, 3.4, 3.4][i])); [[-12], [0], [4], [16]].forEach(([z]) => P('viga', -19.6, z, 1, 5, .6, 3.4));
  P('piso', -31, 17.5, 4, 4, 2.6, 0); esc(-31, 15.5, 0, -1, 2.6, 1.8); bajo(-28, -9.5, 2.4, 1); bajo(-27.5, 2.5, 1, 2.6); bajo(-26, 13.5, 1.6, 1.6, 1);
  // --- Huerta y cementerio
  [[-28, -22], [-24.5, -22], [-21, -22], [-28, -26.5], [-24.5, -26.5], [-21, -26.5]].forEach(([x, z]) => { P('tumba', x, z, 1, .5, 1.08, 0); P('choque', x, z + .72, 1, 2.05, .36, 0); }); bajo(-17, -18.5, 5, .7); bajo(-16.5, -28.5, .7, 5);
  // --- Plaza Mayor
  P('piso', 0, 4, 5, 5, .5, 0); P('piso', 0, 4, 3, 3, 1, 0); P('cruz', 0, 4, .7, .7, 5.2, 1);
  bajo(-8.5, -2.5, 4, 1); bajo(8.5, 10, 4, 1); bajo(-8, 10.5, 1, 4); bajo(8, -2, 1, 4); bajo(-13.5, 4, 1, 4, 2.2); bajo(13.5, 3, 1, 4, 2.2); bajo(-2, 13.5, 5, 1, 2.2); P('caida', 11, 6.5, 4, .9, .9, 0); P('caida', -4.5, -3.8, .9, 3.6, .9, 0);
  [[-11, 14, 0], [-10, 14.4, 0], [-10.6, 14.2, 1.1], [14.6, -4.5, 0], [4.6, 17.4, 0]].forEach(([x, z, y]) => P('cajon', x, z, 1.1, 1.1, y ? .9 : 1.1, y));
  // --- Portal sur, taller e iglesia vieja
  P('muro', -5.6, 23.5, 1.8, 1.6, 5.4, 0); P('muro', .1, 23.5, 1.8, 1.6, 4.6, 0); P('arco', -2.75, 23.5, 3.9, 1.6, 1.4, 3.5); bajo(-11.5, 23.5, 6, .8); bajo(-19, 24, 4, .8);
  mz(-18, 27, 31.5, 2.6); mx(27, -17.5, -13, 3); bajo(-12, 30.5, 1, 3); bajo(-26, 26, 3, 1); bajo(-29, 30.5, 1, 3, 2);
  mz(5, 22, 25, 3.8); mz(5, 27.6, 32.5, 3); mx(22, 5.5, 10, 4.4); mx(22, 12.6, 18, 3.4); mz(18.5, 21.5, 26, 4); mz(18.5, 28.5, 32.5, 3); col(9, 27, 3.4); col(14.5, 27, 1.4); bajo(11.8, 30.8, 3, 1); bajo(24, 23, 1, 3.4); bajo(28, 28, 3.4, 1, 2.2); bajo(-1, 29.5, 3, 1);
  // --- Árboles (tronco angosto)
  [[-15.5, -23.5], [-30.5, -29.5], [15, -9.5], [30, -29], [-14.5, 18.5], [14.5, 14.5], [-24, 30], [30, 22], [-15.5, -10], [22, 31.5], [0, 19]].forEach(([x, z], i) => P(i % 4 == 3 ? 'palma' : 'lapacho', x, z, .7, .7, 6 + i % 3, 0));
  // --- Muro perimetral: el paño lo dibuja el generador sobre el límite del juego (±34); acá van contrafuertes, esquinas y portón, con choque
  const cf = (x, z, l) => P('muro', x, z, l ? 1.4 : .8, l ? .8 : 1.4, 6.2, 0);
  [-24, -14, -4, 6, 16, 25].forEach(x => cf(x, -33.9, 1)); [-25, -15, -5.3, -.2, 9, 23].forEach(x => cf(x, 33.9, 1));
  [-26, -19, 25].forEach(z => cf(-33.9, z, 0)); [-26, -17, -10, 1, 11, 21, 28].forEach(z => cf(33.9, z, 0));
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c]) => P('muro', a * 33.8, c * 33.8, 1.65, 1.65, 6.9, 0));
  P('arco', -2.75, 33.9, 3.7, .6, 1.5, 3.4);
  // --- Estatuas y escombros (modelos). 'choque' no se dibuja: son los escalones pisables de cada montón
  [[-3.5, -6.5], [3.5, -6.5], [-24.5, -31]].forEach(([x, z]) => P('estatua', x, z, 1, 1, 2.6, 0));
  [[-17, -6, 1], [30.6, -10, 0], [9.2, -20.5, 0], [17, 8, 0], [-7, 27.5, 1], [-26, 6.3, 1]].forEach(([x, z, l]) => { const w = l ? 2.4 : 1.8, d = l ? 1.8 : 2.4; P('escombro', x, z, w, d, 1, 0, 1); P('choque', x, z, w * .86, d * .86, .45, 0); P('choque', x, z, w * .5, d * .5, .85, 0); });
} };
function armarRuinas(TM) { return Object.assign(TM.armar('ruinas', 'Ruinas Jesuíticas', RUINAS.S, b => RUINAS.piezas((t, x, z, w, d, h, y, sinChoque) => { if (!sinChoque) b(x, z, w, d, h, t == 'cajon' ? 2 : t == 'bajo' || t == 'piso' ? 14 : 1, y); }), -1), { soloPC: true }); }
if (typeof TiroMundo !== 'undefined') { TiroMundo.MAPAS.ruinas = () => armarRuinas(TiroMundo); TiroMundo.MAPA_IDS.push('ruinas'); }
