// Hojas de cuadros de los personajes (modelos de Tripo, convertidos en htdocs/odisea-taller).
// an: nombre del movimiento -> [primer cuadro, cantidad]
(() => {
  const an = { q_n: [0, 6], c_n: [6, 14], r_n: [20, 14], aire: [34, 1], cae: [35, 1], agacha: [36, 2] };
  for (const k of ['trabajador', 'estudiante', 'senora', 'nino']) HOJAS[k] = { v: 1, cols: 9, an };
  HOJAS.karai = { v: 1, cols: 9, an: Object.assign({ q_fwd: [38, 6] }, an) };
  // gente del camino
  const G = {
    limpia: {q_fwd: [0, 6], c_fwd: [6, 14], q_n: [20, 6]},
    chorro: {senta_n: [0, 2], q_n: [2, 6]},
    chorro2: {senta_n: [0, 2], q_n: [2, 6]},
    zorro: {q_n: [0, 6], q_up: [6, 6], q_fwd: [12, 6], c_fwd: [18, 14], c_n: [32, 14]},
    vend: {q_fwd: [0, 6], c_fwd: [6, 14]},
    zombi: {c_fwd: [0, 14], q_n: [14, 6]},
    hincha: {q_n: [0, 6], q_up: [6, 6], c_n: [12, 14]},
    chipera: {q_fwd: [0, 6], q_n: [6, 6]},
    carre: {c_fwd: [0, 14], q_fwd: [14, 6], senta_n: [20, 2]},
    pasero: {c_carry: [0, 14], q_carry: [14, 6]},
    artesano: {c_up: [0, 14], q_n: [14, 6], c_n: [20, 14]},
    barrendera: {c_fwd: [0, 14], c_up: [14, 14], q_fwd: [28, 6]},
    peregrino: {c_n: [0, 14], c_fwd: [14, 14], agacha_up: [28, 2], q_n: [30, 6]},
    turista: {q_fwd: [0, 6], senta_n: [6, 2], q_n: [8, 6]},
    fiestero: {q_up: [0, 6], c_fwd: [6, 14], q_n: [20, 6]},
    escolar: {senta_n: [0, 2], q_n: [2, 6]},
    carretero: {senta_n: [0, 2], q_n: [2, 6]},
  };
  for (const k in G) HOJAS[k] = { v: 1, cols: 9, an: G[k] };
})();
const ANIMALES = {"perro":{"cols":7,"cw":267,"ch":249,"x":-26.15,"y":-7.17,"px":5,"an":{"correr":[0,10,0.4],"quieto":[10,6,2.8],"ladrar":[16,10,1.2]}},"vaca":{"cols":7,"cw":261,"ch":197,"x":-44.75,"y":-7,"px":2.9,"an":{"quieto":[0,8,3.2],"pastar":[8,10,3.2]}},"nandu":{"cols":9,"cw":205,"ch":231,"x":-27.32,"y":-7,"px":2.9,"an":{"correr":[0,12,0.48],"quieto":[12,6,2.8]}},"carpincho":{"cols":9,"cw":222,"ch":153,"x":-28.08,"y":-7,"px":3.2,"an":{"quieto":[0,8,4.4],"caminar":[8,12,0.95]}},"camello":{"cols":5,"cw":352,"ch":309,"x":-51.37,"y":-7.07,"px":2.9,"an":{"quieto":[0,8,2.8],"correr":[8,14,0.74]},"cab":[45.9,73.1,46.6,72.2,45.5,73.6,44.7,74.4,45.2,73.1,45.3,72.3,44.3,73.6,44.3,74.5,46.7,67.8,47.5,66.9,46.7,68.9,45.1,72,43.6,73.8,43.5,73.2,45.1,70.7,46.7,67.8,46.9,67,45.8,69,44.1,72.2,42.8,74,43,73.4,44.8,70.8]},"yacare":{"cols":4,"cw":478,"ch":244,"x":-90.59,"y":-7,"px":2.9,"an":{"correr":[0,16,0.84],"quieto":[16,6,2.8]}},"v":1};
