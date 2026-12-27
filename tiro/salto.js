/* Salto de Tiro Guasu: las piernas se estiran al despegar, se recogen en el aire y amortiguan al caer; el pelo largo se mueve solo. Recibe THREE (r128).
   crearSalto.pelo(THREE, gltf, 'ninja'|'callejera')   // una vez, al cargar el modelo y ANTES de clonarlo
   const s = crearSalto(THREE, modelo);                // un personaje ya clonado
   s.antes();  mixer.update(dt);  s.paso(dt, { y, piso, vel, vivo });   // y: altura de los pies; piso: altura del suelo debajo; vel: rapidez al caminar
   ... inclinar el torso, agarrar el arma ...  s.pelo(dt)          // al final de todo
   const v = crearSalto.vista();  v.paso(dt, { vy, suelo }) -> { y, rx }   // primera persona: para sumar al arma (y, rx) */
function crearSalto(T, m) {
  const V = T.Vector3, Q = T.Quaternion, N = n => m.getObjectByName(n), rad = Math.PI / 180, lim = (x, a, b) => Math.max(a, Math.min(b, x)), sua = x => { x = lim(x, 0, 1); return x * x * (3 - 2 * x); };
  const cad = N('Hip'), lomo = N('Spine01'), P = {}; for (const l of ['L', 'R']) P[l] = { a: N(l + '_Thigh'), b: N(l + '_Calf'), c: N(l + '_Foot') };
  if (!cad || !P.L.a || !P.R.a) return { antes() {}, paso() {}, pelo() {}, enAire: false };
  const toca = [cad, lomo, P.L.a, P.L.b, P.L.c, P.R.a, P.R.b, P.R.c].filter(Boolean).map(o => ({ o, p: new V(), q: new Q() }));
  const pw = o => new V().setFromMatrixPosition(o.matrixWorld), qw = o => o.getWorldQuaternion(new Q());
  const pon = (o, q) => { o.quaternion.copy(qw(o.parent).invert().multiply(q)); o.updateMatrixWorld(true); }, gira = (o, dq) => pon(o, dq.multiply(qw(o)));
  let hay = false, ya = null, vy = 0, aire = false, peso = 0, golpe = -1, fuerza = 0, lado = 1;
  const S = { enAire: false, golpe: 0, antes() { if (hay) { for (const x of toca) { x.o.position.copy(x.p); x.o.quaternion.copy(x.q); } hay = false; } } };
  // ángulos de muslo (adelante +) y rodilla, en grados: despegue, arriba del todo, caída. A = pierna de adelante
  const POSE = { A: [[14, 22], [66, 100], [30, 40]], B: [[-14, 24], [30, 88], [10, 34]] };
  S.paso = (dt, o) => {
    if (o.vivo === false) { ya = null; aire = false; peso = 0; golpe = -1; return; }
    if (ya === null || Math.abs(o.y - ya) > 1.5) { ya = o.y; vy = 0; }
    if (dt > 0) { const v = (o.y - ya) / dt; vy += (v - vy) * Math.min(1, dt * 40); ya = o.y; }
    const antes = aire, alto = o.piso === undefined || o.piso === null ? null : o.y - o.piso;
    if (alto !== null) aire = alto > (aire ? .03 : .1); else if (!aire) aire = vy > 4.5 || vy < -4.5; else if (Math.abs(vy) < .25 && S.t > .5) aire = false;
    if (aire && !antes) { S.t = 0; S.baja = 0; lado = -lado; golpe = -1; } if (aire) { S.t += dt; S.baja = Math.min(S.baja, vy); }
    if (!aire && antes && S.baja < -2) { golpe = 0; fuerza = lim(-S.baja * .026, .06, .26) * (o.vel > 2 ? .5 : 1); }
    if (golpe >= 0) { golpe += dt; if (golpe > .42) golpe = -1; }
    peso += ((aire ? 1 : 0) - peso) * Math.min(1, dt * (aire ? 22 : 16)); if (!aire && peso < .01) peso = 0; S.enAire = aire;
    const baja = golpe < 0 ? 0 : fuerza * (golpe < .09 ? sua(golpe / .09) : 1 - sua((golpe - .09) / .33)); S.golpe = baja;
    if (!peso && !baja) return;
    for (const x of toca) { x.p.copy(x.o.position); x.q.copy(x.o.quaternion); } hay = true;
    m.updateMatrixWorld(true);
    const izq = pw(P.L.a).sub(pw(P.R.a)); izq.y = 0; izq.normalize(); const arr = new V(0, 1, 0), ade = new V().crossVectors(izq, arr), dir = (g, l) => new V().addScaledVector(ade, Math.sin(g * rad)).addScaledVector(arr, -Math.cos(g * rad)).addScaledVector(izq, l === 'L' ? .1 : -.1).normalize();
    if (peso) {
      const f = lim(vy / 8.2, -1, 1), rec = sua(1 - Math.abs(f) / .95), i = f > 0 ? 0 : 2;
      for (const l of ['L', 'R']) {
        const p = P[l], C = POSE[(l === 'L') === (lado > 0) ? 'A' : 'B'], g = [0, 1].map(k => C[i][k] + (C[1][k] - C[i][k]) * rec), qa = p.a.quaternion.clone(), qb = p.b.quaternion.clone(), qc = p.c.quaternion.clone();
        const pie = qw(p.b).invert().multiply(qw(p.c)), A = pw(p.a), B = pw(p.b), c = pw(p.c);
        gira(p.a, new Q().setFromUnitVectors(B.clone().sub(A).normalize(), dir(g[0], l))); B.copy(pw(p.b)); c.copy(pw(p.c));
        gira(p.b, new Q().setFromUnitVectors(c.sub(B).normalize(), dir(g[0] - g[1], l)));
        const pr = p.a.quaternion.clone(), ps = p.b.quaternion.clone(); p.a.quaternion.copy(qa).slerp(pr, peso); p.b.quaternion.copy(qb).slerp(ps, peso); p.a.updateMatrixWorld(true);
        gira(p.c, new Q().setFromAxisAngle(izq, 22 * rad * peso * (.35 + .65 * rec)));   // la punta del pie cae
      }
      if (lomo) gira(lomo, new Q().setFromAxisAngle(izq, .1 * peso * rec));
    }
    if (baja) {   // al tocar el piso baja la cadera con los pies quietos: las rodillas se doblan
      const pies = {}; for (const l of ['L', 'R']) pies[l] = [pw(P[l].c), qw(P[l].c)];
      const h = pw(cad); h.y -= baja; cad.position.copy(cad.parent.worldToLocal(h)); cad.updateMatrixWorld(true);
      for (const l of ['L', 'R']) {
        const p = P[l], A = pw(p.a), B = pw(p.b), c = pw(p.c), M = pies[l][0], a = A.distanceTo(B), b = B.distanceTo(c), u = M.clone().sub(A), d = lim(u.length(), Math.abs(a - b) + .02, (a + b) * .998); u.normalize();
        const x = (a * a - b * b + d * d) / (2 * d), y = Math.sqrt(Math.max(0, a * a - x * x)), k = B.clone().sub(A); k.addScaledVector(u, -k.dot(u)); if (k.lengthSq() > 1e-8) k.normalize(); k.addScaledVector(ade, .6); k.addScaledVector(u, -k.dot(u)).normalize();
        const R = A.clone().addScaledVector(u, x).addScaledVector(k, y);
        gira(p.a, new Q().setFromUnitVectors(B.sub(A).normalize(), R.clone().sub(A).normalize())); B.copy(pw(p.b)); c.copy(pw(p.c));
        gira(p.b, new Q().setFromUnitVectors(c.sub(B).normalize(), A.addScaledVector(u, d).sub(B).normalize())); pon(p.c, pies[l][1]);
      }
      if (lomo) gira(lomo, new Q().setFromAxisAngle(izq, baja * .9));
    }
  };
  // ---- pelo: cada hueso persigue su lugar con un resorte; así se atrasa, rebota y se asienta ----
  const pelos = ['Pelo1', 'Pelo2'].map(N).filter(Boolean).map(o => ({ o, q: new Q().fromArray(o.userData.q), punta: new V().fromArray(o.userData.punta), p: null, v: new V(), r: new V() }));
  const rep0 = new V();
  S.pelo = dt => {
    if (!pelos.length) return; dt = Math.min(dt, .05); const cab = pelos[0].o.parent, esp = N('Spine02'), qe = esp && qw(esp);
    for (const h of pelos) h.o.quaternion.copy(h.q); cab.updateMatrixWorld(true);
    for (const h of pelos) {
      const B = pw(h.o), R = h.o.localToWorld(h.punta.clone()), L = R.distanceTo(B); if (!h.p || h.p.distanceTo(R) > 1.2) { h.p = R.clone(); h.v.set(0, 0, 0); h.r.copy(R); }
      const n = Math.max(1, Math.ceil(dt * 120)), s = dt / n, r = new V();
      for (let i = 1; i <= n; i++) { r.copy(h.r).lerp(R, i / n); h.v.addScaledVector(r.sub(h.p), 120 * s).multiplyScalar(Math.exp(-5.5 * s)); h.p.addScaledVector(h.v, s); } h.r.copy(R);
      const rep = R.clone().sub(B).normalize(), d = h.p.clone().sub(B); const u = h.o.userData; d.normalize();
      if (qe) { const bk = new V().fromArray(u.atras).applyQuaternion(qe), fa = new V().fromArray(u.ref).applyQuaternion(qe).dot(bk) - u.aire; for (const x of [rep0.copy(rep), d]) { const e = fa - x.dot(bk); if (e > 0) x.addScaledVector(bk, e * 1.15).normalize(); } } else rep0.copy(rep);   // se apoya en la espalda, no la atraviesa
      const an = rep0.angleTo(d), mx = h.o.userData.tope; if (an > mx) d.copy(rep0).applyQuaternion(new Q().setFromAxisAngle(new V().crossVectors(rep0, d).normalize(), mx)); else if (!(an >= 0)) d.copy(rep0);
      const q = B.clone().addScaledVector(d, L); h.v.addScaledVector(q.clone().sub(h.p), dt > 0 ? Math.min(1, dt * 20) : 0); h.p.copy(q); gira(h.o, new Q().setFromUnitVectors(rep, d));
    }
  };
  return S;
}
// agrega dos huesos al pelo largo y les pasa los vértices. Medidas del modelo en reposo: x adelante, y arriba, z costado
crearSalto.PELO = {
  ninja: { a: [-.058, .950, 0], b: [-.098, .880, 0], c: [-.105, .780, 0], tope: .75, aire: .3, w: (x, y, z) => [(-.052 - x) / .022 * (y < .775 ? 0 : 1), (.905 - y) / .06] },
  callejera: { a: [-.055, .900, 0], b: [-.095, .820, 0], c: [-.120, .730, 0], tope: .38, aire: 0, w: (x, y, z) => [Math.min((-.060 - x) / .025, (.905 - y) / .07) * (Math.abs(z) < .125 ? 1 : 0), (.835 - y) / .07] }
};
crearSalto.pelo = (T, gl, nombre) => {
  const D = crearSalto.PELO[nombre], cab = gl.scene.getObjectByName('Head'); if (!D || !cab || gl.scene.getObjectByName('Pelo1')) return false;
  const hu = [], s01 = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }; let bases = null;
  gl.scene.traverse(o => {
    if (!o.isSkinnedMesh) return; const sk = o.skeleton, ic = sk.bones.indexOf(cab); if (ic < 0) return;
    if (!hu.length) { // los huesos nuevos cuelgan de la cabeza; se guardan en las medidas del modelo en reposo
      const Hc = sk.boneInverses[ic].clone(), M = p => new T.Matrix4().makeTranslation(...p), h1 = new T.Bone(), h2 = new T.Bone(); h1.name = 'Pelo1'; h2.name = 'Pelo2';
      Hc.multiply(M(D.a)).decompose(h1.position, h1.quaternion, h1.scale); h2.position.set(...D.b.map((x, i) => x - D.a[i])); h1.userData = { q: h1.quaternion.toArray(), punta: h2.position.toArray(), tope: D.tope }; h2.userData = { q: [0, 0, 0, 1], punta: D.c.map((x, i) => x - D.b[i]), tope: D.tope * .7 }; const ie = sk.bones.findIndex(b => b.name === 'Spine02'), qi = new T.Quaternion(), giro = ie < 0 ? qi : (sk.boneInverses[ie].decompose(new T.Vector3(), qi, new T.Vector3()), qi);
      for (const h of [h1, h2]) { h.userData.ref = new T.Vector3().fromArray(h.userData.punta).normalize().applyQuaternion(giro).toArray(); h.userData.atras = new T.Vector3(-1, 0, 0).applyQuaternion(giro).toArray(); h.userData.aire = D.aire; }
      cab.add(h1); h1.add(h2); hu.push(h1, h2); bases = [M(D.a.map(x => -x)), M(D.b.map(x => -x))];
    }
    const n = sk.bones.length, g = o.geometry = o.geometry.clone(), Po = g.attributes.position, I = g.attributes.skinIndex.clone(), W = g.attributes.skinWeight.clone(); let tot = 0;
    for (let i = 0; i < Po.count; i++) {
      const [w0, w1] = D.w(Po.getX(i), Po.getY(i), Po.getZ(i)).map(s01); if (w0 <= .001) continue; tot++;
      const L = [[n, w0 * (1 - w1)], [n + 1, w0 * w1]]; for (let k = 0; k < 4; k++) L.push([I.array[i * 4 + k], W.array[i * 4 + k] * (1 - w0)]); L.sort((a, b) => b[1] - a[1]); const s = L[0][1] + L[1][1] + L[2][1] + L[3][1];
      for (let k = 0; k < 4; k++) { I.array[i * 4 + k] = L[k][0]; W.array[i * 4 + k] = L[k][1] / s; }
    }
    if (!tot) return; g.setAttribute('skinIndex', I); g.setAttribute('skinWeight', W); o.bind(new T.Skeleton([...sk.bones, ...hu], [...sk.boneInverses, ...bases]), o.bindMatrix);
  });
  gl.scene.updateMatrixWorld(true); return true;
};
// primera persona: el arma baja al despegar, flota arriba y acusa el golpe al caer
crearSalto.vista = () => { let y = 0, v = 0, antes = true, uv = 0; const o = { y: 0, rx: 0 }; o.paso = (dt, e) => { dt = Math.min(dt, .05); if (!e.suelo) uv = Math.min(uv, e.vy); if (e.suelo && !antes && uv < -2) v -= Math.min(.75, -uv * .075); if (!e.suelo && antes && e.vy > 3) v -= .3; if (e.suelo) uv = 0; antes = e.suelo; const n = Math.max(1, Math.ceil(dt * 120)), s = dt / n, meta = e.suelo ? 0 : Math.max(-.02, Math.min(.022, -e.vy * .0028)); for (let i = 0; i < n; i++) { v += ((meta - y) * 210 - v * 19) * s; y += v * s; } o.y = y; o.rx = y * 1.6; }; return o; };
if (typeof module !== 'undefined') module.exports = { crearSalto };
