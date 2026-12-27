/* Recarga de las armas de Tiro Guasu: piezas que se mueven, cargador que cae y manos que lo siguen. Recibe THREE (r128); no usa nada más.
   const R = crearRecargas(THREE);
   const a = R.arma(w, nodo);                 // w: 'fusil' | 'subfusil' | 'franco' | 'escopeta' | 'pistola'; nodo: el objeto arma_X ya colgado
   a.manos(modelo, clips, nodoMano)           // el personaje entero (tercera persona): las manos se acomodan solas al arma nueva
   a.brazos(gltf, T.SkeletonUtils.clone, pinta) // primera persona: crea los brazos del personaje colgados del arma
   a.recargar(faltan)   a.disparo()   a.cancelar()
   a.antes()   mixer.update(dt)   a.paso(dt)   a.agarrar()   // cada cuadro, en ese orden (en primera persona, agarrar() va después de mover el arma)
   a.vista                                    // primera persona: {x,y,z,rx,ry,rz} para sumar a la posición y el giro del arma
   const c = R.cargadores(escena, { suelo: (x,z,y)=>altura, alCaer: (punto,fuerza)=>{} });  a.alSoltar = o => c.soltar(o);  c.paso(dt)
   Los tiempos calzan con los sonidos RECARGA del juego. */
function crearRecargas(T) {
  const V = T.Vector3, Q = T.Quaternion, M4 = T.Matrix4, rad = Math.PI / 180, sua = k => k * k * (3 - 2 * k), UNO = new V(1, 1, 1);
  const eul = r => new Q().setFromEuler(new T.Euler((r[0] || 0) * rad, (r[1] || 0) * rad, (r[2] || 0) * rad, 'YXZ'));
  const O = [0, 0, 0];
  // Manos: punto = nudillo del dedo medio, en coordenadas del arma. pose: 'apoyo' (sostener de abajo) o 'puno' (empuñar). con: pieza a la que va pegada.
  const DAT = (typeof window !== 'undefined' && window.DATOS_RECARGA) || crearRecargas.DATOS;
  // valor de una pista en el tiempo t: [t, valor, 'cae'|'golpe']
  function tramo(P, t) { let i = 0; while (i < P.length - 1 && P[i + 1][0] <= t) i++; const a = P[i], b = P[i + 1]; if (!b || t <= a[0]) return [a, a, 0]; let k = (t - a[0]) / (b[0] - a[0]); k = b[2] === 'cae' ? k * k : b[2] === 'golpe' ? 1 - (1 - k) * (1 - k) : sua(k); return [a, b, k]; }
  const mz = (a, b, k) => [0, 1, 2].map(i => (a[i] || 0) + ((b[i] || 0) - (a[i] || 0)) * k);

  function arma(w, nodo) {
    const D = DAT[w], pz = {}, tm = new M4(), tq = new Q(), tv = new V(), ts = new V();
    for (const k in D.piezas) { const n = nodo.getObjectByName(D.piezas[k]); if (n) pz[k] = { n, p: n.position.clone(), q: n.quaternion.clone(), m0: new M4().compose(n.position, n.quaternion, n.scale).invert(), d: new M4(), oculta: k === 'cartucho' || k === 'peine' || (w === 'pistola' && k === 'cargador') }; }
    for (const k in pz) if (pz[k].oculta) pz[k].n.visible = false;
    const yo = { w, nodo, piezas: pz, t: -1, act: null, vista: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 }, alSoltar: null, cuerpos: [], get activa() { return !!yo.act; } };
    let hechos = 0;
    function pon(A) { yo.act = A; yo.t = 0; hechos = 0; }
    yo.recargar = n => pon(D.recarga(Math.max(1, n || 99)));
    yo.disparo = () => { if (D.tiro && !yo.act) pon(D.tiro); };
    yo.cancelar = () => { yo.act = null; yo.t = -1; piezas(null, 0); };
    function piezas(A, t) {
      for (const k in pz) {
        const z = pz[k], P = A && A.piezas && A.piezas[k]; let vis = !z.oculta, p = O, r = O;
        if (P) { const [a, b, f] = tramo(P, t), va = a[1], vb = b[1]; p = mz(va.p || O, vb.p || O, f); r = mz(va.r || O, vb.r || O, f); vis = va.v === undefined ? true : !!va.v; }
        z.n.visible = vis; z.n.position.set(z.p.x + p[0], z.p.y + p[1], z.p.z + p[2]); z.n.quaternion.copy(z.q).premultiply(eul(r)); z.n.updateMatrix(); z.d.multiplyMatrices(z.n.matrix, z.m0);
      }
    }
    // ---- manos ----
    // matriz (en el arma) del nudillo de la mano para una clave de la pista
    function clave(c, l, k) {
      const m = new M4(), q = k.pose === 'abraza' ? abraza(c, l, k) : (k.pose === 'puno' ? c.puno[l] : c.apoyo[l]).clone(); if (k.r) q.premultiply(eul(k.r)); m.compose(tv.fromArray(k.p || D[l].p), q, UNO);
      if (k.con && pz[k.con]) m.premultiply(pz[k.con].d); return m;
    }
    // agarre de costado: a = hacia dónde apunta la mano (muñeca a nudillos), n = hacia dónde mira la palma, en ejes del arma (x izquierda, y arriba, z adelante)
    const base3 = (a, n) => { a = a.clone().normalize(); n = n.clone().addScaledVector(a, -n.dot(a)).normalize(); return new Q().setFromRotationMatrix(new M4().makeBasis(a, n, new V().crossVectors(a, n))); };
    function abraza(c, l, k) { return base3(new V().fromArray(k.a), new V().fromArray(k.n)).multiply(c.marco[l]); }
    function dedos(c, l, f, g) { for (const d of c.dedos[l]) if (d.pul) d.o.quaternion.copy(d.a).slerp(d.b, g); else d.o.quaternion.slerpQuaternions ? d.o.quaternion.slerpQuaternions(d.a, d.b, f) : d.o.quaternion.copy(d.a).slerp(d.b, f); }
    function mano(c, l, A, t) {
      const P = A && A[l], base = D[l] || { p: c.nudP[l], pose: 'puno' }; let a, b, f; if (P) [a, b, f] = tramo(P, t); else { a = b = [0, base]; f = 0; }
      const ka = a[1] === 0 ? base : a[1], kb = b[1] === 0 ? base : b[1], ma = clave(c, l, ka);
      const p = new V(), q = new Q(); ma.decompose(p, q, ts); if (f > 0) { const p2 = new V(), q2 = new Q(); clave(c, l, kb).decompose(p2, q2, ts); p.lerp(p2, f); q.slerp(q2, f); }
      const df = k => k.d === undefined ? (k.pose === 'puno' ? 1 : (D.cierra || 0)) : k.d; const dp = k => k.pul === undefined ? df(k) : k.pul; dedos(c, l, df(ka) + (df(kb) - df(ka)) * f, dp(ka) + (dp(kb) - dp(ka)) * f);
      // de nudillo a muñeca
      const W = c.mundo, qw = c.qArma.clone().multiply(q), pm = p.applyMatrix4(W).addScaledVector(tv.copy(c.nud[l]).applyQuaternion(qw), -c.esc);
      const ab = k => k.pose === 'abraza' || k === base ? 1 : 0, fijo = ab(ka) + (ab(kb) - ab(ka)) * f; recta = RECTA + (1 - fijo) * 20 * rad;   // al recargar puede flexionar más
      ik(c, l, pm, qw);
      if (!c.propio && l === 'L') { // desde afuera el hombro no se puede mover: si la muñeca queda muy quebrada, gira la mano hacia el antebrazo sin soltar el arma
        const h = c.h[l], f = mundoP(h.m, new V()).sub(mundoP(h.e, new V())).normalize(), z = new V().copy(c.nud[l]).applyQuaternion(qw).normalize(), an = z.angleTo(f), ej = new V().crossVectors(z, f);
        if (an > DOBLA && ej.lengthSq() > 1e-8) { const nq = new Q().setFromAxisAngle(ej.normalize(), (an - DOBLA) * .8 * fijo).multiply(qw), nu = pm.addScaledVector(tv.copy(c.nud[l]).applyQuaternion(qw), c.esc); nu.addScaledVector(tv.copy(c.nud[l]).applyQuaternion(nq), -c.esc); h.s.position.copy(h.s0); h.s.updateMatrixWorld(true); ik(c, l, nu, nq); }
      }
    }
    // brazo de dos huesos: hombro fijo, codo hacia abajo y afuera
    const HOMBRO = D.hombro || { L: [-.20, -.36, .10], R: [.30, -.34, .12] };
    const GIRO = D.giro === undefined ? .7 : D.giro;
    const RECTA = 8 * rad, DOBLA = 18 * rad; let recta = RECTA;   // cuánto puede quebrarse la muñeca: en primera persona y desde afuera
    const S = new V(), E = new V(), H = new V(), dir = new V(), polo = new V(), q1 = new Q(), qp = new Q(), n1 = new V(), n2 = new V();
    const mundoP = (o, v) => v.setFromMatrixPosition(o.matrixWorld);
    function giraM(o, dq) { o.getWorldQuaternion(q1); q1.premultiply(dq); o.parent.getWorldQuaternion(qp); o.quaternion.copy(qp.invert().multiply(q1)); o.updateMatrixWorld(true); }
    function ik(c, l, meta, qMano) {
      const h = c.h[l];
      if (c.propio) { // primera persona: el brazo sale de detrás de la cámara (a los costados, abajo) y se estira lo que haga falta
        for (const x of h.hijos) x[0].position.copy(x[1]); h.s.parent.updateWorldMatrix(true, false); S.fromArray(HOMBRO[l]); h.s.position.copy(h.s.parent.worldToLocal(n1.copy(S))); h.s.updateMatrixWorld(true);
        mundoP(h.e, E); mundoP(h.m, H); const a0 = S.distanceTo(E), b0 = E.distanceTo(H), k = Math.max(1, (S.distanceTo(meta) * 1.06 - b0) / a0); for (const x of h.hijos) x[0].position.copy(x[1]).multiplyScalar(k); h.s.updateMatrixWorld(true);
      } mundoP(h.s, S); mundoP(h.e, E); mundoP(h.m, H); const a = S.distanceTo(E), b = E.distanceTo(H); dir.copy(meta).sub(S); let d = dir.length(); dir.divideScalar(d);
      // si no llega, adelanta un poco el hombro
      const max = (a + b) * .985; if (d > max) { const falta = Math.min(d - max, a * .45); h.c && (n1.copy(dir).multiplyScalar(falta), h.s.parent.getWorldQuaternion(qp), h.s.parent.getWorldScale(ts), n1.applyQuaternion(qp.invert()).divide(ts), h.s.position.copy(h.s0).add(n1), h.s.updateMatrixWorld(true), mundoP(h.s, S), mundoP(h.e, E), mundoP(h.m, H)); dir.copy(meta).sub(S); d = dir.length(); dir.divideScalar(d); }
      d = Math.min(d, max); const x = (a * a - b * b + d * d) / (2 * d), y = Math.sqrt(Math.max(0, a * a - x * x));
      polo.copy(E).sub(S); polo.addScaledVector(dir, -polo.dot(dir)); if (polo.lengthSq() < 1e-8) polo.set(0, -1, 0); polo.normalize(); n1.set(0, -1, 0).addScaledVector(dir, dir.y).normalize(); polo.lerp(n1, .35).addScaledVector(dir, -polo.dot(dir)).normalize();
      const nE = n2.copy(S).addScaledVector(dir, x).addScaledVector(polo, y).clone();
      giraM(h.s, new Q().setFromUnitVectors(E.sub(S).normalize(), n1.copy(nE).sub(S).normalize())); mundoP(h.e, E); mundoP(h.m, H);
      giraM(h.e, new Q().setFromUnitVectors(H.sub(E).normalize(), n1.copy(S).addScaledVector(dir, d).sub(E).normalize()));
      if (c.propio) { // muñeca recta: el antebrazo sale en línea con la mano y el hombro (fuera de cámara) se corre lo necesario
        mundoP(h.e, E); mundoP(h.m, H); const f = H.clone().sub(E).normalize(), z = tv.copy(c.nud[l]).applyQuaternion(qMano).normalize(), an = f.angleTo(z), ej = new V().crossVectors(f, z);
        if (an > recta && ej.lengthSq() > 1e-8) { giraM(h.e, new Q().setFromAxisAngle(ej.normalize(), an - recta)); mundoP(h.m, H); mundoP(h.s, S); h.s.position.copy(h.s.parent.worldToLocal(S.add(meta).sub(H))); h.s.updateMatrixWorld(true); }
      }
      if (GIRO && (l === 'L' || c.propio)) { // el giro de la muñeca se reparte por el antebrazo, como en un brazo de verdad
        mundoP(h.e, E); mundoP(h.m, H); const eje = n1.copy(H).sub(E).normalize(), sinG = h.e.getWorldQuaternion(new Q()).multiply(c.repG[l]), dq = qMano.clone().multiply(sinG.invert()); let an = 2 * Math.atan2(dq.x * eje.x + dq.y * eje.y + dq.z * eje.z, dq.w); if (an > Math.PI) an -= 2 * Math.PI; if (an < -Math.PI) an += 2 * Math.PI;
        giraM(h.e, new Q().setFromAxisAngle(eje, GIRO * (Math.abs(an) > 1.75 ? Math.sign(an) * (Math.PI - Math.abs(an)) * 1.75 / (Math.PI - 1.75) : an)));
      }
      h.m.parent.getWorldQuaternion(qp); h.m.quaternion.copy(qp.invert().multiply(qMano)); h.m.updateMatrixWorld(true);
    }
    // prepara un personaje: guarda cómo agarra en la pose de disparo y arma el puño de cada mano copiando (o espejando) el de la derecha
    const FIN = ['Thumb', 'Index', 'Mid', 'Ring', 'Pinky'];
    function prepara(m, clips, ref, fija) {
      const H = n => m.getObjectByName(n), mix = new T.AnimationMixer(m), ac = mix.clipAction(clips.find(a => a.name === 'Idle_Shoot_' + D.clip)); ac.play(); mix.update(.3); m.updateMatrixWorld(true);
      const c = { m, h: {}, apoyo: {}, puno: {}, nud: {}, nudP: {}, marco: {}, giro0: {}, repG: {}, dedos: { L: [], R: [] }, mundo: new M4(), qArma: new Q(), esc: 1, ref };
      const qa = ref.getWorldQuaternion(new Q()), inv = qa.clone().invert(), wq = o => o.getWorldQuaternion(new Q());
      const e0 = ref.getWorldScale(new V()).x;
      // orientación de los huesos en reposo
      const rep = {}; m.traverse(o => { if (o.isSkinnedMesh) o.skeleton.bones.forEach((b, i) => { if (!rep[b.name]) rep[b.name] = new Q().setFromRotationMatrix(new M4().copy(o.skeleton.boneInverses[i]).invert()); }); });
      const esp = q => { const m = new M4().makeRotationFromQuaternion(q), e = m.elements; e[0] *= -1; e[4] *= -1; e[9] *= -1; e[10] *= -1; return new Q().setFromRotationMatrix(m); };   // espejo: en reposo los personajes miran a +x (izquierda/derecha es z); en el arma izquierda/derecha es x
      const otra = { L: 'R', R: 'L' };
      for (const l of ['L', 'R']) {
        const mn = H(l + '_Hand'), md = H(l + '_Mid1'), s = H(l + '_Upperarm'); c.h[l] = { s, e: H(l + '_Forearm'), m: mn, c: H(l + '_Clavicle'), s0: s.position.clone() };
        c.apoyo[l] = inv.clone().multiply(wq(mn)); c.nudP[l] = md.getWorldPosition(new V()).applyMatrix4(new M4().copy(ref.matrixWorld).invert()).toArray(); c.nud[l] = md.getWorldPosition(new V()).sub(mn.getWorldPosition(new V())).applyQuaternion(wq(mn).invert());
        { // ejes de la mano: hacia los nudillos y hacia la palma
          const loc = n => H(l + '_' + n).getWorldPosition(new V()).sub(mn.getWorldPosition(new V())).applyQuaternion(wq(mn).invert()), a = loc('Mid1'), ra = loc('Index1').sub(loc('Pinky1') || a);
          c.marco[l] = base3(a, l === 'L' ? new V().crossVectors(a, ra) : new V().crossVectors(ra, a)).invert(); c.giro0[l] = wq(c.h[l].e).invert().multiply(wq(mn)); c.repG[l] = rep[l + '_Forearm'].clone().invert().multiply(rep[l + '_Hand']); }
        // el puño: el de la derecha sobre la empuñadura; el de la izquierda es su espejo
        const dR = n => inv.clone().multiply(wq(H('R_' + n))).multiply(rep['R_' + n].clone().invert()), mun = n => l === 'R' ? dR(n).multiply(rep['R_' + n]) : esp(dR(n)).multiply(rep['L_' + n]);
        c.puno[l] = mun('Hand');
        for (const f of FIN) { let pad = c.puno[l]; for (const i of [1, 2, 3]) { const o = H(l + '_' + f + i); if (!o) continue; const fu = f === 'Index' ? 'Mid' : f, g = l === 'R' ? dR(fu + i).multiply(rep['R_' + f + i]) : esp(dR(fu + i)).multiply(rep['L_' + f + i]); c.dedos[l].push({ o, pul: f === 'Thumb', a: o.quaternion.clone(), b: pad.clone().invert().multiply(g) }); pad = g; } }
      }
      const s = c.h.R.m.getWorldScale(new V()).x; c.nudEsc = s; const pose = []; if (fija) m.traverse(o => { if (o.isBone) pose.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]); }); ac.stop(); mix.uncacheRoot(m); for (const x of pose) { x[0].position.copy(x[1]); x[0].quaternion.copy(x[2]); x[0].scale.copy(x[3]); } m.updateMatrixWorld(true); return c;
    }
    function mueve(c, A, t) {
      nodo.updateWorldMatrix(true, false); c.mundo.copy(nodo.matrixWorld); nodo.getWorldQuaternion(c.qArma);
      const der = c.propio || (D.R && A && A.R);
      let pad = null, mw = null; if (der && c.lleva) { pad = c.lleva.parent; mw = c.lleva.matrixWorld.clone(); }
      for (const l of ['L', 'R']) { const h = c.h[l]; if (l === 'R' && !der) continue; if (c.propio) for (const x of c.h[l].q0 || []) x[0].quaternion.copy(x[1]); h.s.position.copy(h.s0); h.s.updateMatrixWorld(true); mano(c, l, A, t); }
      if (mw) { // el arma no se va con la mano derecha cuando ésta la suelta
        c.lleva.matrix.copy(new M4().copy(pad.matrixWorld).invert().multiply(mw)); c.lleva.matrix.decompose(c.lleva.position, c.lleva.quaternion, c.lleva.scale); c.lleva.updateMatrixWorld(true);
      }
    }
    // tercera persona: el personaje ya animado. mano = nodo del personaje del que cuelga el arma
    yo.manos = (m, clips, lleva) => { const c = prepara(m, clips, lleva); c.lleva = lleva; c.todos = []; for (const l of ['L', 'R']) { c.todos.push(c.h[l].s, c.h[l].e, c.h[l].m, ...c.dedos[l].map(d => d.o)); } c.l0 = [lleva.position.clone(), lleva.quaternion.clone(), lleva.scale.clone()]; yo.cuerpos.push(c); return c; };
    // primera persona: solo los brazos, colgados del arma. pinta(material) devuelve el material a usar
    yo.brazos = (gl, clonar, pinta) => {
      const m = clonar(gl.scene), g = new T.Group(); g.add(m); m.updateMatrixWorld(true); const nm = m.getObjectByName(D.nodo) || m.getObjectByName(D.nodo === 'Rifle' ? 'AK' : D.nodo); for (const ch of nm.children.slice()) nm.remove(ch);
      const c = prepara(m, gl.animations, nm, true); c.propio = true;
      const lad = /^[LR]_(Upperarm|Elbow|Forearm|Hand|Thumb|Index|Mid|Ring|Pinky)/;
      m.traverse(o => { if (!o.isSkinnedMesh) { if (o.isMesh) o.visible = false; return; }
        const ge = o.geometry, I = ge.attributes.skinIndex, G = ge.attributes.skinWeight, ok = o.skeleton.bones.map(b => lad.test(b.name)), ix = ge.index, sal = [], peso = i => { let s = 0; for (let k = 0; k < 4; k++) if (ok[I.array[i * 4 + k]]) s += G.getComponent ? G.getComponent(i, k) : [G.getX(i), G.getY(i), G.getZ(i), G.getW(i)][k]; return s; }, me = new Float32Array(I.count); for (let i = 0; i < I.count; i++) me[i] = peso(i);
        for (let t = 0; t < ix.count; t += 3) { const a = ix.getX(t), b = ix.getX(t + 1), d = ix.getX(t + 2); if (me[a] > .55 && me[b] > .55 && me[d] > .55) sal.push(a, b, d); }
        const n = new T.BufferGeometry(); for (const k in ge.attributes) n.setAttribute(k, ge.attributes[k]); n.setIndex(sal); o.geometry = n; o.frustumCulled = false; if (pinta) o.material = pinta(o.material); if (!sal.length) o.visible = false; });
      m.updateMatrixWorld(true); const inv = new M4().copy(nm.matrixWorld).invert(); g.matrixAutoUpdate = false; g.matrix.copy(inv); nodo.add(g); c.grupo = g; for (const l of ['L', 'R']) c.h[l].hijos = c.h[l].s.children.map(o => [o, o.position.clone()]), c.h[l].q0 = [c.h[l].s, c.h[l].e, c.h[l].m].map(o => [o, o.quaternion.clone()]);
      yo.cuerpos.push(c); return g;
    };
    yo.quitarBrazos = () => { for (const c of yo.cuerpos.splice(0)) if (c.grupo) { nodo.remove(c.grupo); c.grupo.traverse(o => { if (o.isSkinnedMesh) { o.geometry.dispose(); } }); } };
    yo.paso = dt => {
      const v = yo.vista;
      if (yo.act) {
        yo.t += dt; const A = yo.act; if (A.evento) while (hechos < A.evento.length && yo.t >= A.evento[hechos][0]) { const e = A.evento[hechos++]; if (e[1] === 'suelta') { piezas(A, e[0]); const z = pz[e[2]]; if (yo.alSoltar && z) { z.n.updateWorldMatrix(true, false); yo.alSoltar(z.n, e[3]); } } }
        if (yo.t >= A.dur) { yo.act = null; yo.t = -1; }
      }
      const A = yo.act, t = yo.t; piezas(A, t);
      if (A && A.vista) { const [a, b, f] = tramo(A.vista, t), p = mz(a[1].p || O, b[1].p || O, f), r = mz(a[1].r || O, b[1].r || O, f); v.x = p[0]; v.y = p[1]; v.z = p[2]; v.rx = r[0] * rad; v.ry = r[1] * rad; v.rz = r[2] * rad; } else v.x = v.y = v.z = v.rx = v.ry = v.rz = 0;
      nodo.updateMatrixWorld(true);
    };
    // tercera persona: llamar ANTES de mixer.update (el mezclador no vuelve a escribir lo que no cambió)
    yo.antes = () => { for (const c of yo.cuerpos) if (c.guarda) { for (const x of c.guarda) { x[0].position.copy(x[1]); x[0].quaternion.copy(x[2]); } c.guarda = null; if (c.lleva) { c.lleva.position.copy(c.l0[0]); c.lleva.quaternion.copy(c.l0[1]); c.lleva.scale.copy(c.l0[2]); } } };
    // las manos van aparte: en primera persona hay que llamarla después de mover el arma
    yo.agarrar = () => { yo.antes(); for (const c of yo.cuerpos) { if (c.lleva) c.guarda = c.todos.map(o => [o, o.position.clone(), o.quaternion.clone()]); if (c.lleva) { c.lleva.position.copy(c.l0[0]); c.lleva.quaternion.copy(c.l0[1]); c.lleva.scale.copy(c.l0[2]); } c.m.updateMatrixWorld(true); c.esc = c.h.R.m.getWorldScale(ts).x / c.nudEsc; mueve(c, yo.act, yo.t); } };
    return yo;
  }
  // cargadores tirados: caen, rebotan y quedan un rato en el piso
  function cargadores(escena, op) {
    op = Object.assign({ max: 12, vida: 6, suelo: () => 0, alCaer: null }, op); const viv = [], q = new Q(), d = new V(), caja = new T.Box3();
    return {
      soltar(n, o) {
        o = o || {}; const g = n.clone(); g.traverse(x => x.visible = true); n.matrixWorld.decompose(g.position, g.quaternion, g.scale); escena.add(g); if (viv.length >= op.max) escena.remove(viv.shift().g);
        n.updateWorldMatrix(true, false);
        const al = Math.random; viv.push({ g, v: new V((al() - .5) * .3, -(o.v || 1.1), (al() - .5) * .3).add(o.velocidad || new V()), w: new V((al() - .5) * 5, (al() - .5) * 3, 3 + al() * 3), t: 0, n: 0, q: false }); return g;
      },
      paso(dt) {
        for (let i = viv.length - 1; i >= 0; i--) {
          const c = viv[i], p = c.g.position; c.t += dt;
          if (!c.q) {
            c.v.y -= 9.8 * dt; p.addScaledVector(c.v, dt); const a = c.w.length() * dt; if (a > 0) c.g.quaternion.premultiply(q.setFromAxisAngle(d.copy(c.w).normalize(), a));
            c.g.updateMatrixWorld(true); caja.setFromObject(c.g); const s = op.suelo(p.x, p.z, p.y), hun = s - caja.min.y;
            if (hun > 0 && c.v.y < 0) { p.y += hun; const f = -c.v.y; c.n++; if (op.alCaer && f > .4) op.alCaer(p, Math.min(1, f / 4)); c.v.y = f * .25; c.v.x *= .55; c.v.z *= .55; c.w.multiplyScalar(.4);
              if (f < .7 || c.n > 3) { c.q = true; c.fin = c.g.quaternion.clone(); // acostado: el lado fino (x) mira arriba
                d.set(1, 0, 0).applyQuaternion(c.fin); c.fin.premultiply(q.setFromUnitVectors(d, new V(0, d.y < 0 ? -1 : 1, 0))); c.s = s; c.ini = c.g.quaternion.clone(); c.k = 0; } }
          } else if (c.k < 1) { c.k = Math.min(1, c.k + dt * 9); c.g.quaternion.copy(c.ini).slerp(c.fin, sua(c.k)); c.g.updateMatrixWorld(true); caja.setFromObject(c.g); p.y += c.s - caja.min.y; }
          if (c.t > op.vida) { c.g.scale.multiplyScalar(Math.max(0, 1 - dt * 6)); if (c.t > op.vida + .5) { escena.remove(c.g); viv.splice(i, 1); } }
        }
      },
      limpiar() { for (const c of viv.splice(0)) escena.remove(c.g); }, cuantos: () => viv.length
    };
  }
  return { arma, cargadores };
}
if (typeof module !== 'undefined') module.exports = { crearRecargas };
