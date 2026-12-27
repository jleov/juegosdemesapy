/* Puntos y tiempos de cada recarga. Los puntos se escriben en las medidas del modelo original (x derecha-izquierda, y hacia atrás, z arriba; caño en -y) y C() los pasa al arma del juego. */
crearRecargas.DATOS = (() => {
  const F = { Rifle: [1.06, [-.022, .190, .135], [-.029, .163, -.255]], SMG: [.94, [-.024, .045, .150], [-.031, .224, -.169]], Sniper: [1.02, [-.028, .260, .095], [-.026, .062, -.260]], Shotgun: [1.30, [-.024, .240, .125], [-.060, .138, -.137]] };
  const C = (n, x, y, z) => { const [s, d, a] = F[n]; return [a[0] + s * (x - d[0]), a[1] + s * (z - d[2]), a[2] - s * (y - d[1])]; };
  // agarre de costado (primera y tercera persona): la palma abraza el guardamanos desde abajo y a la izquierda. p va directo en medidas del arma
  const AB = { pose: 'abraza', a: [-.65, .35, .7], n: [-.6, .7, -.1], d: .75, pul: .65 };
  // ---- fusil: suelta el cargador, mete el nuevo y le pega al retén del cerrojo (1,8 s) ----
  const rA = { ...AB, p: [.006, .236, .20] }, rM = { p: C('Rifle', .020, .012, .075), pose: 'puno', r: [12, 18, 0], con: 'cargador' }, rT = { p: C('Rifle', .062, .060, .185), pose: 'puno', r: [-15, 0, 0], d: .1 };
  const fusil = { cierra: .6, nodo: 'Rifle', clip: 'Rifle', L: rA, piezas: { cargador: 'Rifle_cargador' },
    recarga: () => ({ dur: 1.8, evento: [[.2, 'suelta', 'cargador', { v: 1.3 }]],
      piezas: { cargador: [[0, {}], [.08, {}], [.2, { p: [0, -.13, -.02] }, 'cae'], [.201, { p: [.1, -.75, -.1], r: [20, 0, 15], v: 0 }], [.4, { p: [.1, -.75, -.1], r: [20, 0, 15], v: 1 }], [.72, { p: [.01, -.17, -.02], r: [6, 0, 4] }], [.8, { p: [0, -.11, -.012] }], [.88, {}, 'cae'], [1.8, {}]] },
      L: [[0, rA], [.06, rA], [.38, rM], [.98, rM], [1.3, rT], [1.4, { ...rT, p: C('Rifle', .046, .060, .185) }, 'cae'], [1.47, rT], [1.76, rA]],
      vista: [[0, {}], [.18, { p: [-.02, .035, .02], r: [10, 8, -20] }], [.8, { p: [-.02, .03, .02], r: [12, 10, -24] }], [.87, { p: [-.02, .05, .02], r: [14, 10, -24] }, 'golpe'], [1.0, { p: [-.02, .03, .02], r: [11, 8, -20] }], [1.38, { p: [-.01, .02, .02], r: [8, 10, -14] }], [1.44, { p: [-.015, .012, .02], r: [6, 6, -11] }, 'golpe'], [1.78, {}]] }) };
  // ---- subfusil: lo mismo, más rápido, y al final tira de la palanca de adelante (1,5 s) ----
  const sA = { ...AB, p: [-.007, .264, .22] }, sM = { p: C('SMG', .018, -.15, .10), pose: 'puno', r: [12, 18, 0], con: 'cargador' }, sT = { p: C('SMG', .045, -.300, .325), pose: 'puno', r: [-10, 0, 55], d: .7, con: 'manija' };
  const subfusil = { nodo: 'SMG', clip: 'SMG', L: sA, piezas: { cargador: 'SMG_cargador', manija: 'SMG_manija' },
    recarga: () => ({ dur: 1.5, evento: [[.17, 'suelta', 'cargador', { v: 1.3 }]],
      piezas: { cargador: [[0, {}], [.06, {}], [.17, { p: [0, -.12, .02] }, 'cae'], [.171, { p: [.1, -.75, -.1], r: [20, 0, 15], v: 0 }], [.28, { p: [.1, -.75, -.1], r: [20, 0, 15], v: 1 }], [.5, { p: [.01, -.16, .03], r: [4, 0, 4] }], [.56, { p: [0, -.1, .018] }], [.63, {}, 'cae'], [1.5, {}]],
        manija: [[0, {}], [1.0, {}], [1.08, { p: [0, 0, -.075] }, 'golpe'], [1.13, {}, 'cae'], [1.5, {}]] },
      L: [[0, sA], [.04, sA], [.27, sM], [.7, sM], [.98, sT], [1.09, sT], [1.16, { ...sT, con: null, p: C('SMG', .07, -.27, .33) }], [1.46, sA]],
      vista: [[0, {}], [.15, { p: [-.02, .035, .02], r: [10, 8, -20] }], [.56, { p: [-.02, .03, .02], r: [12, 10, -24] }], [.62, { p: [-.02, .05, .02], r: [14, 10, -24] }, 'golpe'], [.95, { p: [0, .0, .02], r: [4, 10, -10] }], [1.08, { p: [0, -.005, .035], r: [6, 8, -8] }, 'golpe'], [1.14, { p: [0, 0, .01], r: [2, 8, -8] }, 'golpe'], [1.48, {}]] }) };
  // ---- francotirador: abre el cerrojo, mete un peine de 5 balas y cierra (2,6 s) ----
  const nA = { ...AB, p: [.016, .046, .08] }, nG = { p: C('Sniper', -.028, .260, .095), pose: 'puno', siempre: false }, nK = { p: C('Sniper', -.052, .150, .108), pose: 'puno', r: [0, 0, -35], d: .55, con: 'cerrojo' }, nE = { p: C('Sniper', -.050, .115, .172), pose: 'puno', r: [10, -10, -50], d: .6 }, nP = { p: C('Sniper', .012, .120, .088), pose: 'puno', r: [0, 0, 50], d: .6, con: 'peine' };
  const ab = [0, 0, -78], atr = -.088, fuP = { p: [-.35, -.65, -.25], r: [0, 0, -100] };
  const franco = { cierra: .6, nodo: 'Sniper', clip: 'Sniper', L: nA, R: nG, piezas: { cerrojo: 'Sniper_cerrojo', peine: 'Sniper_peine' },
    recarga: () => ({ dur: 2.6,
      piezas: { cerrojo: [[0, {}], [.1, {}], [.22, { r: ab }], [.3, { r: ab }], [.42, { p: [0, 0, atr], r: ab }, 'golpe'], [1.93, { p: [0, 0, atr], r: ab }], [2.1, { r: ab }], [2.18, { r: ab }], [2.28, {}, 'golpe'], [2.6, {}]],
        peine: [[0, { ...fuP, v: 0 }], [.7, { ...fuP, v: 1 }], [1.08, { p: [-.12, .035, .01], r: [0, 0, -88] }], [1.24, { p: [-.022, .022, 0], r: [0, 0, -80] }], [1.38, { p: [0, -.030, 0], r: [0, 0, -10] }, 'cae'], [1.6, { p: [0, -.034, 0], v: 1 }], [1.601, { p: [0, -.034, 0], v: 0 }]] },
      R: [[0, nG], [.09, nK], [.46, nK], [.72, nP], [1.2, nP], [1.3, nE], [1.4, { ...nE, p: C('Sniper', -.040, .115, .158) }, 'golpe'], [1.52, nE], [1.84, nK], [2.32, nK], [2.56, nG]],
      vista: [[0, {}], [.15, { p: [-.03, .0, .0], r: [3, 6, 10] }], [.42, { p: [-.03, -.005, .025], r: [6, 8, 14] }, 'golpe'], [.9, { p: [-.05, .03, .02], r: [10, 14, 26] }], [1.25, { p: [-.05, .035, .02], r: [12, 14, 28] }], [1.38, { p: [-.05, .018, .02], r: [9, 14, 28] }, 'golpe'], [1.6, { p: [-.045, .025, .02], r: [10, 12, 24] }], [1.9, { p: [-.03, 0, 0], r: [4, 8, 14] }], [2.1, { p: [-.03, 0, -.01], r: [2, 6, 12] }, 'golpe'], [2.28, { p: [-.02, -.005, 0], r: [0, 4, 6] }, 'golpe'], [2.58, {}]] }),
    tiro: { dur: 1.12, piezas: { cerrojo: [[0, {}], [.42, {}], [.52, { r: ab }], [.64, { p: [0, 0, atr], r: ab }, 'golpe'], [.74, { p: [0, 0, atr], r: ab }], [.86, { r: ab }], [.92, { r: ab }], [1.0, {}, 'golpe'], [1.12, {}]] },
      R: [[0, nG], [.18, nG], [.4, nK], [1.0, nK], [1.12, nG]], vista: [[0, {}], [.42, { p: [-.02, 0, 0], r: [2, 3, 6] }], [.64, { p: [-.02, -.004, .02], r: [4, 4, 9] }, 'golpe'], [.86, { p: [-.02, 0, 0], r: [2, 3, 8] }], [1.12, {}]] } };
  // ---- escopeta: un cartucho por vez y al final la corredera (2,3 s) ----
  const eA = { ...AB, p: [-.023, .121, .44], con: 'corredera' }, eC = { p: C('Shotgun', -.004, .035, .098), pose: 'apoyo', con: 'cartucho', d: .7 }, fuC = { p: [.12, -.55, -.12], r: [25, 0, 10] }, pu = -.085;
  const bomba = t => [[0, {}], [t, {}], [t + .1, { p: [0, 0, pu] }, 'golpe'], [t + .16, { p: [0, 0, pu] }], [t + .26, {}, 'golpe'], [9, {}]];
  const escopeta = { cierra: .6, nodo: 'Shotgun', clip: 'Shotgun', L: eA, piezas: { corredera: 'Shotgun_corredera', cartucho: 'Shotgun_cartucho' },
    recarga: n => {
      const k = Math.min(6, n), paso = 1.5 / k;
      // la mano va y vuelve al bolsillo siguiendo el cartucho; entre uno y otro baja sola
      const S = []; for (let i = 0; i < k; i++) { const t = .15 + i * paso, ec = { ...eC, con: null }, baja = { ...ec, p: [ec.p[0] + .09, ec.p[1] - (k > 3 ? .26 : .5), ec.p[2] - .1] }; if (!i) S.push([0, eA]); else S.push([t - paso * .42, baja]); S.push([t - Math.min(.03, paso * .1), { ...ec, p: [ec.p[0], ec.p[1] - .075, ec.p[2] - .045] }], [t + paso * .2, ec, 'golpe']); }
      S.push([1.74, eA], [2.3, eA]);
      const cc = [[0, { ...fuC, v: 0 }]]; for (let i = 0; i < k; i++) { const t = .15 + i * paso, y = -(k > 3 ? .26 : .5), a = i ? t - paso * .42 : .1; if (!i) { cc.push([.099, { p: [.03, -.11, -.07], r: [-14, 0, 0], v: 0 }], [.1, { p: [.03, -.11, -.07], r: [-14, 0, 0], v: 1 }]); } else cc.push([a, { p: [.09, y, -.1], r: [10, 0, 10], v: 1 }]); cc.push([t - Math.min(.03, paso * .1), { p: [0, -.075, -.045], r: [-14, 0, 0] }], [t + paso * .2, { p: [0, -.005, .02] }, 'golpe'], [t + paso * .2 + .001, { ...fuC, v: 0 }]); }
      return { dur: 2.3, piezas: { corredera: bomba(1.8), cartucho: cc }, L: S, vista: [[0, {}], [.13, { p: [-.02, .05, .03], r: [16, 8, -30] }], [1.55, { p: [-.02, .05, .03], r: [16, 8, -30] }], [1.78, { p: [0, .01, .01], r: [6, 4, -6] }], [1.9, { p: [0, .0, .035], r: [9, 3, -5] }, 'golpe'], [2.06, { p: [0, .005, 0], r: [2, 2, -3] }, 'golpe'], [2.28, {}]] };
    },
    tiro: { dur: .7, piezas: { corredera: bomba(.32) }, vista: [[0, {}], [.3, {}], [.42, { p: [0, -.005, .025], r: [6, 2, -4] }, 'golpe'], [.58, { p: [0, 0, -.004], r: [1, 1, -2] }, 'golpe'], [.7, {}]] } };
  // ---- pistola: cargador afuera, adentro y corredera (1,3 s). Unidades del arma: 1 = 25 cm ----
  const pA = { p: [.19, -.16, .10], pose: 'apoyo' }, pM = { p: [.06, -.42, -.02], pose: 'puno', r: [0, 10, 0], con: 'cargador' };
  const incl = [-.05, -1, -.28].map(v => v), baja = k => [0, -k, -k * .28];
  const pistola = { nodo: 'Pistol', clip: 'Pistol', L: pA, cargador: { p: [0, .075, .035], r: [-15, 0, 0] }, piezas: { cargador: 'Pistol_cargador', corredera: 'Pistol_corredera' },
    recarga: () => ({ dur: 1.3, evento: [[.2, 'suelta', 'cargador', { v: 1.2 }]],
      piezas: { cargador: [[0, { v: 1 }], [.07, { v: 1 }], [.2, { p: baja(.55) }, 'cae'], [.201, { p: [.3, -2.2, -.8], r: [20, 0, 15], v: 0 }], [.26, { p: [.3, -2.2, -.8], r: [20, 0, 15], v: 1 }], [.46, { p: baja(.62) }], [.52, { p: baja(.4) }], [.6, {}, 'cae'], [1.3, { v: 1 }]],
        corredera: [[0, {}], [.03, { p: [0, 0, -.12] }, 'golpe'], [.96, { p: [0, 0, -.128] }], [1.0, {}, 'cae'], [1.3, {}]] },
      L: [[0, pA], [.03, pA], [.25, pM], [.68, pM], [.9, pA], [1.3, pA]],
      vista: [[0, {}], [.15, { p: [-.05, .11, -.02], r: [14, 10, -18] }], [.52, { p: [-.05, .11, -.02], r: [14, 10, -20] }], [.6, { p: [-.05, .125, -.02], r: [17, 10, -20] }, 'golpe'], [.9, { p: [-.04, .07, 0], r: [6, 8, -12] }], [1.0, { p: [-.04, .07, -.01], r: [2, 6, -10] }, 'golpe'], [1.28, {}]] }) };
  return { fusil, subfusil, franco, escopeta, pistola };
})();
