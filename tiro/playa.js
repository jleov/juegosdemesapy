/* Playa de Contenedores: disposición del mapa en las medidas del juego (metros, x derecha, z abajo, norte = -z).
   piezas(P) llama a P(tipo, cx, cz, ancho, fondo, alto, y, extra); extra.sin = no choca (sus choques van aparte como 'choque').
   Todo se repite girado media vuelta: los dos lados tienen lo mismo. */
const PLAYA = { S: 17, L: 6.06, A: 2.44, H: 2.6, piezas(P) {
  const { L, A, H } = PLAYA;
  // contenedor: l = 1 a lo largo de x. modo 'cerrado' (un bloque) o 'tunel' (abierto en las dos puntas, se cruza por adentro)
  const cont = (x, z, l, col, modo, y) => {
    y = y || 0; const w = l ? L : A, d = l ? A : L; P('cont', x, z, w, d, H, y, { l, col, modo, sin: modo == 'tunel' }); if (modo != 'tunel') return;
    const g = .12; P('choque', x, z, w, d, .15, y); P('choque', x, z, w, d, .15, y + H - .15);
    for (const s of [-1, 1]) l ? P('choque', x, z + s * (A - g) / 2, L, g, H, y) : P('choque', x + s * (A - g) / 2, z, g, L, H, y);
  };
  const par = f => { f((t, x, z, ...r) => P(t, x, z, ...r), (x, z, ...r) => cont(x, z, ...r), 0); f((t, x, z, ...r) => P(t, -x, -z, ...r), (x, z, ...r) => cont(-x, -z, ...r), 1); };
  // --- el molinete del medio: 4 esquinas, cada una con un túnel y un contenedor cerrado con otro encima
  par((p, c, k) => {
    c(5.1, -3.3, 1, k ? 'naranja' : 'azul', 'tunel'); c(3.3, -7.55, 0, k ? 'verde' : 'rojo', 'cerrado'); c(3.3, -7.55, 0, k ? 'gris' : 'blanco', 'cerrado', H);
    c(3.3, 5.1, 0, k ? 'rojo' : 'verde', 'tunel'); c(7.55, 3.3, 1, k ? 'amarillo' : 'azul', 'cerrado'); c(7.55, 3.3, 1, k ? 'azul' : 'naranja', 'cerrado', H);
    // subida al techo del túnel: dos saltos de 1,3 m
    p('caja', 7.2, -5.2, 1.3, 1.3, 1.3, 0); p('bolsas', 5.3, -9.6, 1.2, 1.2, 1.1, 0);
    p('caja', 5.25, 9.4, 1.3, 1.3, 1.3, 0); p('barril', 9.9, 5.1, .62, .62, .95, 0); p('barril', 9.2, 5.15, .62, .62, .95, 0);
    // --- contra el muro: túnel de un lado, pila de dos del otro
    c(7.5, -15.6, 1, k ? 'blanco' : 'verde', 'tunel'); c(-7.5, -15.6, 1, k ? 'azul' : 'naranja', 'cerrado'); c(-7.5, -15.6, 1, k ? 'rojo' : 'gris', 'cerrado', H);
    // --- camión con plataforma y un contenedor arriba
    p('camion', 15.25, -1.12, 2.5, 10.96, 2.23, 0, { k, sin: 1 }); // choques del camión, calcados del dibujo: paragolpes, capó (2), cabina, plataforma, chasis, tanques y ruedas; el de 16.35 tapa el hueco contra el muro para que nadie quede trabado
    p('choque', 15.25, -6.5, 2.1, 0.2, 0.4, 0.5); p('choque', 15.25, -5.67, 2.1, 1.46, 0.75, 0.5); p('choque', 15.25, -5.67, 1.7, 1.46, 0.32, 1.25); p('choque', 15.25, -4.58, 1.7, 1.16, 1.73, 0.5); p('choque', 16.35, -4.58, .5, 1.16, .25, 1); p('choque', 15.25, -3.93, 1.3, .15, .45, 1.28); p('choque', 15.25, 0.13, 2.5, 8.46, 0.27, 1.03); p('choque', 15.25, -0.05, 0.95, 8.5, 0.36, 0.5); p('choque', 15.25, -3.1, 1.7, 1.35, 0.48, 0.47); for (const s of [-1, 1]) { p('choque', 15.25 + s * .85, -5.55, .4, .95, 1, 0); p('choque', 15.25 + s * .95, 1.7, .6, .95, 1, 0); p('choque', 15.25 + s * .95, 2.88, .6, 1, 1, 0); }
    c(15.25, 1.25, 0, k ? 'verde' : 'rojo', 'cerrado', 1.3);
    // --- cortes de vista en el pasillo de afuera
    p('pila', 0, -12.9, 2.4, 2.4, 2.4, 0); p('pila', 12.35, 0, 1.2, 2.4, 2.4, 0);
    // --- coberturas bajas
    p('barrera', 13.6, -11.2, 2.4, .6, 1.05, 0); p('barrera', -12.3, -9.3, .6, 2.4, 1.05, 0); p('caja', 13.4, -16.1, 1.1, 1.1, 1.1, 0); p('caja', -15.9, -11.2, 1.3, 1.3, 1.3, 0);
    p('barril', -13.1, -16.2, .62, .62, .95, 0); p('barril', -13.8, -16.3, .62, .62, .95, 0); p('bolsas', -1.35, -6.9, 1.2, 1.2, 1.1, 0); p('caja', 6.6, 1.35, 1.1, 1.1, 1.1, 0);
    p('bolsas', 8.2, 12.3, 1.2, 1.2, 1.1, 0); p('poste', 16.5, -16.5, .35, .35, 7.5, 0); p('poste', -16.5, -16.5, .35, .35, 7.5, 0);
  });
  P('bolsas', 0, 0, 1.3, 1.3, 1.1, 0);
} };
function armarPlaya(TM) {
  const COL = { rojo: 4, azul: 3, verde: 6, naranja: 9, amarillo: 5, blanco: 7, gris: 8 }, C = { caja: 2, pila: 2, bolsas: 12, barril: 3, barrera: 0, poste: 8, choque: 8 };
  return TM.armar('playa', 'Playa de Contenedores', PLAYA.S, b => PLAYA.piezas((t, x, z, w, d, h, y, e) => { if (!(e && e.sin)) b(x, z, w, d, h, t == 'cont' ? COL[e.col] : C[t], y); }), -1);
}
if (typeof module !== 'undefined') module.exports = { PLAYA, armarPlaya };

// en el juego: solo para computadora hasta probarlo en celulares
if (typeof TiroMundo !== 'undefined') { TiroMundo.MAPAS.playa = () => Object.assign(armarPlaya(TiroMundo), { soloPC: true }); TiroMundo.MAPA_IDS.push('playa'); }
