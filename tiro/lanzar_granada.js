/* Granada en la mano: seleccionar -> mantener (saca el seguro y queda en posición de lanzar) -> soltar (lanza).
   const L = crearLanzador({ alSacarSeguro, alSoltar, alTerminar });
   L.sacar();     // al seleccionar la granada
   L.apretar();   // al bajar el clic o el botón
   L.soltar();    // al levantarlo (si es un toque rápido, termina de prepararse y lanza)
   L.cancelar();  // al cambiar de arma, morir o perder el foco: no lanza
   L.paso(dt);    // cada fotograma. L.t es el tiempo dentro del clip Throw_Grenade (0 a 1,3)
   Estados: guardada, sacando, lista, preparando, sostenida, lanzando */
function crearLanzador(op) {
  op = op || {};
  const T_ANILLA = 0.3, T_POSE = 0.6, T_SUELTA = 0.76, T_FIN = 1.3, T_SACAR = 0.3;
  const L = { estado: 'guardada', t: 0, saca: 0, resp: 0, anilla: true, enMano: false };
  let pend = false, v = 1;
  const pon = e => { L.estado = e; };
  L.sacar = () => { pend = false; L.t = 0; L.saca = 0; L.anilla = L.enMano = true; pon('sacando'); };
  L.guardar = () => { pend = false; L.t = 0; L.enMano = false; pon('guardada'); };
  L.apretar = () => { if (L.estado !== 'lista' && L.estado !== 'sacando') return false; if (L.estado === 'sacando') L.saca = 1; pend = false; L.t = 0; pon('preparando'); return true; };
  L.soltar = () => { if (L.estado === 'preparando') pend = true; else if (L.estado === 'sostenida') { v = 0.45; L.t = T_POSE; pon('lanzando'); } };
  L.cancelar = () => { if (L.estado === 'preparando' || L.estado === 'sostenida') L.sacar(); };
  L.paso = dt => {
    if (L.estado === 'sacando') { L.saca = Math.min(1, L.saca + dt / T_SACAR); if (L.saca >= 1) pon('lista'); }
    else if (L.estado === 'preparando') {
      L.t = Math.min(T_POSE, L.t + dt);
      if (L.anilla && L.t >= T_ANILLA) { L.anilla = false; if (op.alSacarSeguro) op.alSacarSeguro(); }
      if (L.t >= T_POSE) { L.resp = 0; pon('sostenida'); if (pend) { pend = false; L.soltar(); } }
    } else if (L.estado === 'sostenida') { L.resp += dt; L.t = T_POSE - 0.006 * (1 - Math.cos(L.resp * 2.4)); }
    else if (L.estado === 'lanzando') {
      v = Math.min(1.15, v + dt * 7); L.t = Math.min(T_FIN, L.t + dt * v);
      if (L.enMano && L.t >= T_SUELTA) { L.enMano = false; if (op.alSoltar) op.alSoltar(); }
      if (L.t >= T_FIN) { L.guardar(); if (op.alTerminar) op.alTerminar(); }
    }
  };
  return L;
}
/* Primera persona. brazosGranada(THREE, escena del personaje YA escalada, clips, granada, AJUSTE_GRANADA[personaje]) -> { der, izq, pose(L) }.
   Poner der e izq en la escena de la cámara de armas (mira a -Z). */
const AJUSTE_GRANADA = { bombero: { x: -.02, y: .035, z: .015, giro: .8 } };   // guantes gruesos: granada más afuera y mano girada
function brazosGranada(T, m, clips, granada, aj) {
  const mix = new T.AnimationMixer(m), RX = { R: /^R_(Hand|Forearm|Elbow|Thumb|Index|Mid|Ring|Pinky)/, L: /^L_(Hand|Forearm|Elbow|Thumb|Index|Mid|Ring|Pinky)/ };
  const en = n => new T.Vector3().setFromMatrixPosition(m.getObjectByName(n).matrixWorld), gira = new T.Matrix4().makeRotationY(Math.PI);
  function hornea(l, clip, t, ancla) {
    mix.stopAllAction(); mix.clipAction(clips.find(a => a.name === clip)).reset().play(); mix.setTime(t); m.updateMatrixWorld(true);
    const a = en(ancla), W0 = en(l + '_Hand'), dir = en(l + '_Forearm').sub(W0), lar = dir.length(), u = dir.clone().divideScalar(lar), inv = gira.clone().multiply(new T.Matrix4().makeTranslation(-a.x, -a.y, -a.z)), out = new T.Group();
    m.traverse(o => {
      if (!o.isSkinnedMesh) return;
      const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.attributes.skinIndex, G = g.attributes.skinWeight, bs = o.skeleton.bones, ix = g.index;
      const mats = bs.map((h, i) => new T.Matrix4().multiplyMatrices(h.matrixWorld, o.skeleton.boneInverses[i]).multiply(o.bindMatrix)), mio = bs.map(h => RX[l].test(h.name));
      const ii = i => [I.getX(i), I.getY(i), I.getZ(i), I.getW(i)], gg = i => { const q = [G.getX(i), G.getY(i), G.getZ(i), G.getW(i)], s = q[0] + q[1] + q[2] + q[3] || 1; return q.map(x => x / s); };
      const es = i => { const q = gg(i); let k = 0; for (let c = 1; c < 4; c++) if (q[c] > q[k]) k = c; return mio[ii(i)[k]]; };
      const M = new T.Matrix4(), B = new T.Matrix4(), w = new T.Vector3(), mapa = new Map(), pos = [], nor = [], uv = [], idx = [];
      const pone = i => {
        if (mapa.has(i)) return mapa.get(i);
        const a4 = ii(i), q = gg(i); M.elements.fill(0); for (let c = 0; c < 4; c++) if (q[c]) for (let e = 0; e < 16; e++) M.elements[e] += mats[a4[c]].elements[e] * q[c];
        w.fromBufferAttribute(P, i).applyMatrix4(M); const al = Math.max(0, Math.min(1, (w.clone().sub(W0).dot(u) / lar - 0.75) / 0.2)); if (al) w.addScaledVector(u, al * 0.45);
        w.applyMatrix4(inv); pos.push(w.x, w.y, w.z); B.multiplyMatrices(inv, M); w.fromBufferAttribute(N, i).transformDirection(B); nor.push(w.x, w.y, w.z); if (U) uv.push(U.getX(i), U.getY(i));
        mapa.set(i, pos.length / 3 - 1); return pos.length / 3 - 1;
      };
      for (let t3 = 0; t3 < ix.count; t3 += 3) { const v = [ix.getX(t3), ix.getX(t3 + 1), ix.getX(t3 + 2)]; if (v.every(es)) idx.push(...v.map(pone)); }
      if (!idx.length) return;
      const n = new T.BufferGeometry(); n.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); n.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); if (U) n.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); n.setIndex(idx);
      const mt = o.material.clone(); mt.side = T.DoubleSide; const me = new T.Mesh(n, mt); me.frustumCulled = false; out.add(me);
    });
    return { out, inv };
  }
  const R = hornea('R', 'Idle_Shoot_Grenade', 0.3, 'Grenade'), g = granada.clone(true), nodo = new T.Group();
  nodo.applyMatrix4(R.inv.clone().multiply(m.getObjectByName('Grenade').matrixWorld)); if (aj) nodo.position.add(new T.Vector3(aj.x, aj.y, aj.z)); nodo.add(g); R.out.add(nodo); R.out.updateMatrixWorld(true);
  const an = []; g.traverse(o => { if (/_anilla$/.test(o.name)) an.push(o); });
  const ca = new T.Box3().setFromObject(an[0]).getCenter(new T.Vector3());
  const I = hornea('L', 'Throw_Grenade', 0.22, 'L_Index3').out, suelta = new T.Group(), a2 = an[0].clone(); suelta.applyMatrix4(nodo.matrixWorld); a2.position.set(0, 0, 0); a2.quaternion.identity(); a2.scale.set(1, 1, 1);
  suelta.add(a2); a2.applyMatrix4(suelta.matrixWorld.clone().identity().copy(nodo.matrixWorld).invert().multiply(an[0].matrixWorld)); const cont = new T.Group(); cont.add(suelta); cont.position.copy(ca).negate(); I.add(cont);
  // tiempo, posición (x derecha, y arriba, -z adelante), giro
  const KR = [[0, .16, -.17, -.43, 0, 0, 0], [.2, .075, -.12, -.42, .05, 0, .1], [.34, .1, -.12, -.41, .05, 0, -.12], [.6, .2, -.03, -.4, .5, -.1, -.22], [.68, .16, .04, -.42, .55, 0, -.1], [.76, .07, -.02, -.6, .5, .12, 0], [.9, .0, -.26, -.55, .15, .15, .1], [1.05, .06, -.6, -.42, 0, 0, 0], [1.3, .16, -.6, -.43, 0, 0, 0]];
  const KL = [[0, -.22, -.55, -.36, 0, 0, 0], [.18, 0, 0, 0, 0, 0, 0], [.27, 0, 0, 0, 0, 0, 0], [.4, -.17, -.12, -.4, 0, 0, .25], [.6, -.24, -.24, -.42, 0, 0, .3], [.76, -.3, -.5, -.36, 0, 0, .3], [1.3, -.3, -.6, -.36, 0, 0, 0]];
  const punto = (K, t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1]; let q = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))); q = q * q * (3 - 2 * q); return a.map((x, j) => x + (b[j] - x) * q); };
  const toma = new T.Vector3();
  function pose(L) {
    const t = L.t, r = punto(KR, t), s = 1 - L.saca, resp = L.estado === 'sostenida' ? Math.sin(L.resp * 2.4) * .004 : 0;
    R.out.position.set(r[1], r[2] - .45 * s * s + resp, r[3]); R.out.rotation.set(r[4] - .5 * s, r[5] + (aj ? aj.giro * (1 - .7 * Math.max(0, Math.min(1, (t - .62) / .14))) : 0), r[6]); R.out.updateMatrixWorld(true);
    // la mano izquierda va hasta la anilla y tira de ella
    toma.copy(ca).applyMatrix4(R.out.matrixWorld); const l = punto(KL, t), cerca = t < .18 ? Math.pow(t / .18, 2) * (3 - 2 * t / .18) : t < .27 ? 1 : t < .4 ? 1 - Math.pow((t - .27) / .13, 1) : 0;
    const f = t < .18 ? KL[0] : t < .27 ? l : punto(KL.slice(3), t); I.position.set(f[1] + (toma.x - f[1]) * cerca, f[2] + (toma.y - f[2]) * cerca, f[3] + (toma.z - f[3]) * cerca); I.rotation.set(0, 0, t < .27 ? 0 : f[6] * (1 - cerca));
    R.out.visible = L.estado !== 'guardada'; I.visible = R.out.visible && t > .001 && t < 1; g.visible = L.enMano; an.forEach(o => { o.visible = t < .27; }); cont.visible = t >= .27;
  }
  return { der: R.out, izq: I, granada: g, pose };
}
/* Vista desde afuera: peso del cuerpo al lanzar (paso adelante, cadera, inclinación) y la anilla en la mano izquierda.
   const cu = cuerpoGranada(THREE, modelo);     // uno por personaje
   cu.antes();                                  // justo ANTES de mixer.update
   cu.despues(t, piernas, torso);               // justo DESPUÉS. t = L.t; piernas: 1 quieto, 0 corriendo; torso: 1 */
function cuerpoGranada(T, m) {
  const H = {}, V = (x, y, z) => new T.Vector3(x || 0, y || 0, z || 0), guard = [];
  for (const n of ['Hip', 'Waist', 'NeckTwist01', 'L_Thigh', 'L_Calf', 'L_Foot', 'R_Thigh', 'R_Calf', 'R_Foot', 'L_Hand', 'Grenade']) H[n] = m.getObjectByName(n);
  const wp = o => o.getWorldPosition(V()), wq = o => o.getWorldQuaternion(new T.Quaternion()), inv = q => q.clone().invert();
  const pon = (o, q) => { o.quaternion.copy(inv(wq(o.parent)).multiply(q)); o.updateMatrixWorld(true); };
  const val = (K, t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; let q = Math.max(0, Math.min(1, (t - K[i][0]) / (K[i + 1][0] - K[i][0]))); q = q * q * (3 - 2 * q); return K[i][1] + (K[i + 1][1] - K[i][1]) * q; };
  const CZ = [[0, 0], [.34, 0], [.6, -.07], [.78, .13], [.94, .17], [1.3, 0]], CY = [[0, 0], [.34, -.01], [.6, -.05], [.78, -.04], [.94, -.07], [1.3, 0]], IN = [[0, 0], [.2, 5], [.34, 3], [.6, -10], [.76, 6], [.94, 18], [1.3, 0]];
  const PZ = [[0, 0], [.36, 0], [.56, .2], [1.06, .2], [1.28, 0]], TA = [[0, 0], [.6, 0], [.78, 14], [.94, 26], [1.08, 14], [1.25, 0]], alza = t => { const f = (a, b, h) => t > a && t < b ? h * Math.sin(Math.PI * (t - a) / (b - a)) : 0; return f(.36, .56, .07) + f(1.06, 1.28, .06); };
  let ani = null;
  function pierna(l, meta, giro) {
    const A = H[l + '_Thigh'], B = H[l + '_Calf'], C = H[l + '_Foot'], a = wp(A), b = wp(B), c = wp(C), l1 = a.distanceTo(b), l2 = b.distanceTo(c), D = meta.clone().sub(a), d = Math.min(D.length(), .995 * (l1 + l2)); D.normalize();
    const polo = b.clone().sub(a).addScaledVector(D, -b.clone().sub(a).dot(D)); if (polo.length() < .03) polo.addScaledVector(V(0, 0, 1).transformDirection(m.matrixWorld), .05); polo.addScaledVector(D, -polo.dot(D)).normalize();
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), rod = a.clone().addScaledVector(D, x).addScaledVector(polo, y);
    pon(A, new T.Quaternion().setFromUnitVectors(b.clone().sub(a).normalize(), rod.clone().sub(a).normalize()).multiply(wq(A)));
    const b2 = wp(B), c2 = wp(C); pon(B, new T.Quaternion().setFromUnitVectors(c2.sub(b2).normalize(), a.clone().addScaledVector(D, d).sub(b2).normalize()).multiply(wq(B))); pon(C, giro);
  }
  return {
    antes() { for (const g of guard) { g.o.quaternion.copy(g.q); if (g.p) g.o.position.copy(g.p); } guard.length = 0; },
    despues(t, pi, to) {
      if (!(t > 0) || !(pi > 0 || to > 0)) return;
      for (const n of ['Hip', 'Waist', 'NeckTwist01', 'L_Thigh', 'L_Calf', 'L_Foot', 'R_Thigh', 'R_Calf', 'R_Foot']) guard.push({ o: H[n], q: H[n].quaternion.clone(), p: n === 'Hip' ? H[n].position.clone() : null });
      m.updateMatrixWorld(true);
      const ad = V(0, 0, 1).transformDirection(m.matrixWorld), lado = V(1, 0, 0).transformDirection(m.matrixWorld), pie = {}; for (const l of ['L', 'R']) pie[l] = { p: wp(H[l + '_Foot']), q: wq(H[l + '_Foot']) };
      if (pi > 0) { const h = wp(H.Hip).addScaledVector(ad, val(CZ, t) * pi); h.y += val(CY, t) * pi; H.Hip.position.copy(H.Hip.parent.worldToLocal(h)); H.Hip.updateMatrixWorld(true); }
      const cu = wq(H.NeckTwist01), g = val(IN, t) * to * Math.PI / 180; pon(H.Waist, new T.Quaternion().setFromAxisAngle(lado, g).multiply(wq(H.Waist))); pon(H.NeckTwist01, new T.Quaternion().setFromAxisAngle(lado, g * .35).multiply(cu));
      if (pi > 0) {
        const pl = pie.L.p.clone().addScaledVector(ad, val(PZ, t) * pi); pl.addScaledVector(lado, val(PZ, t) * .35 * pi); pl.y += alza(t) * pi; pierna('L', pl, pie.L.q);
        const a = val(TA, t) * pi * Math.PI / 180, pr = pie.R.p.clone().addScaledVector(ad, .1 * (1 - Math.cos(a)) + .03 * Math.sin(a)); pr.y += .13 * Math.sin(a); pierna('R', pr, new T.Quaternion().setFromAxisAngle(lado, a).multiply(pie.R.q));
      }
    },
    /* la anilla queda en la mano izquierda hasta que lanza */
    anilla(t) {
      if (t >= .3 && t < .9 && !ani) { let o = null; H.Grenade.children.forEach(g => { if (g.visible) g.traverse(q => { if (/_anilla$/.test(q.name)) o = q; }); }); if (o) { const k = o.clone(); k.visible = true; o.parent.add(k); k.updateMatrixWorld(true); H.L_Hand.attach(k); m.updateMatrixWorld(true); const cen = new T.Box3().setFromObject(k).getCenter(V()), de = wp(m.getObjectByName('L_Index3')).lerp(wp(m.getObjectByName('L_Thumb3')), .5), po = wp(k).add(de.sub(cen)); k.position.copy(H.L_Hand.worldToLocal(po)); k.name = 'anilla_izq'; ani = k; } }
      else if (ani && (t < .3 || t >= .9)) { ani.removeFromParent ? ani.removeFromParent() : ani.parent.remove(ani); ani = null; }
    }
  };
}
if (typeof module !== 'undefined') module.exports = { AJUSTE_GRANADA, crearLanzador, brazosGranada, cuerpoGranada };