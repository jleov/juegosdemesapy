// Hojas de cuadros de los personajes (modelos de Tripo, convertidos en htdocs/odisea-taller).
// an: nombre del movimiento -> [primer cuadro, cantidad]
(() => {
  const an = { q_n: [0, 6], c_n: [6, 14], r_n: [20, 14], aire: [34, 1], cae: [35, 1], agacha: [36, 2] };
  for (const k of ['trabajador', 'estudiante', 'senora', 'nino']) HOJAS[k] = { v: 1, cols: 9, an };
  HOJAS.karai = { v: 1, cols: 9, an: Object.assign({ q_fwd: [38, 6] }, an) };
})();
