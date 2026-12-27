/* Zonas blandas para los personajes de Tiro Guasu (Three.js r128).
   crearFisica.preparar(THREE, gltf, zonas)   // una vez, al cargar el modelo y antes de clonarlo
   const f = crearFisica(THREE, modelo);      // un personaje
   f.paso(dt)                                 // en cada cuadro, al final de todo
   zona: { nombre, hueso, centro:[x adelante, y arriba, z costado], radio, fuerza 0-1, rigidez, freno, tope }  (medidas del modelo en reposo) */
function crearFisica(T, m) {
  const V = T.Vector3, H = [];
  m.traverse(o => { if (o.userData.fisica) H.push({ o, d: o.userData.fisica, base: new V().fromArray(o.userData.base), x: new V(), v: new V(), p: null, vp: new V() }); });
  return { zonas: H, paso(dt) {
    dt = Math.min(dt, .05); if (dt <= 0) return;
    for (const h of H) {
      const pa = h.o.parent; pa.updateWorldMatrix(true, false);
      const meta = pa.localToWorld(h.base.clone()), esc = new V().setFromMatrixColumn(pa.matrixWorld, 0).length(), tope = h.d.tope * esc;
      if (!h.p) h.p = meta.clone(); else if (h.p.distanceTo(meta) > 1.2) { h.p = meta.clone(); h.vp.set(0, 0, 0); h.x.set(0, 0, 0); h.v.set(0, 0, 0); }
      const vm = meta.clone().sub(h.p).divideScalar(dt); h.v.sub(vm.clone().sub(h.vp)); h.vp.copy(vm); h.p.copy(meta);
      const n = Math.max(1, Math.ceil(dt * 120)), s = dt / n;
      for (let i = 0; i < n; i++) { h.v.addScaledVector(h.x, -h.d.rigidez * s).multiplyScalar(Math.exp(-h.d.freno * s)); h.x.addScaledVector(h.v, s); }
      if (h.x.length() > tope) { h.x.setLength(tope); h.v.multiplyScalar(.5); }
      h.o.position.copy(pa.worldToLocal(meta.add(h.x))); h.o.updateMatrixWorld(true);
    }
  } };
}
// medidas del cuerpo en reposo, sacadas de los huesos
crearFisica.cuerpo = (T, sk) => {
  const P = n => { const i = sk.bones.findIndex(b => b.name === n); if (i < 0) return null; const v = new T.Vector3().setFromMatrixPosition(sk.boneInverses[i].clone().invert()); return v; };
  const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, e1 = P('Spine01'), e2 = P('Spine02'), h = P('L_Upperarm'), c = P('Waist'), t = P('L_Thigh');
  if (!e1 || !e2 || !h || !c || !t) return { deja: () => 1 };
  const y0 = (e1.y + e2.y) / 2, y1 = h.y + .02, zh = Math.abs(h.z);
  // el pecho, la cola y la ingle quedan siempre firmes (1 = se puede mover, 0 = firme)
  return { deja(x, y, z) {
    const pecho = ss(e2.x - .01, e2.x + .02, x) * ss(y0 - .05, y0, y) * (1 - ss(y1, y1 + .04, y)) * (1 - ss(zh, zh + .03, Math.abs(z)));
    const cola = (1 - ss(c.x - .03, c.x, x)) * ss(t.y - .14, t.y - .09, y) * (1 - ss(c.y, c.y + .04, y)) * (1 - ss(.17, .21, Math.abs(z)));
    const ingle = ss(c.x - .02, c.x + .02, x) * ss(t.y - .14, t.y - .10, y) * (1 - ss(t.y - .01, t.y + .03, y)) * (1 - ss(.05, .08, Math.abs(z)));
    return (0 - pecho) * (0 - cola) * (0 - ingle);
  } };
};
crearFisica.preparar = function (T, gl, L) {
  const nuevos = [], inv = []; if (!L || !L.length) return;
  gl.scene.traverse(o => {
    if (!o.isSkinnedMesh) return;
    const sk = o.skeleton, n0 = sk.bones.length, cu = crearFisica.cuerpo(T, sk);
    if (!nuevos.length) for (const d of L) {
      const i = Math.max(0, sk.bones.findIndex(b => b.name === d.hueso)), b = new T.Bone(); b.name = 'Fis_' + d.nombre;
      sk.boneInverses[i].clone().multiply(new T.Matrix4().makeTranslation(...d.centro)).decompose(b.position, b.quaternion, b.scale);
      b.userData = { fisica: d, base: b.position.toArray() }; sk.bones[i].add(b); nuevos.push(b); inv.push(new T.Matrix4().makeTranslation(...d.centro.map(x => -x)));
    }
    const g = o.geometry = o.geometry.clone(), P = g.attributes.position, I = g.attributes.skinIndex.clone(), W = g.attributes.skinWeight.clone();
    L.forEach((d, k) => { const R = Array.isArray(d.radio) ? d.radio : [d.radio, d.radio, d.radio]; for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), r = Math.hypot((x - d.centro[0]) / R[0], (y - d.centro[1]) / R[1], (z - d.centro[2]) / R[2]); if (r >= 1) continue;
      const w = d.fuerza * (1 - r * r) * (1 - r * r) * cu.deja(x, y, z); if (w < .002) continue; const a = [[n0 + k, w]];
      for (let c = 0; c < 4; c++) a.push([I.array[i * 4 + c], W.array[i * 4 + c] * (1 - w)]);
      a.sort((p, q) => q[1] - p[1]); const s = a[0][1] + a[1][1] + a[2][1] + a[3][1];
      for (let c = 0; c < 4; c++) { I.array[i * 4 + c] = a[c][0]; W.array[i * 4 + c] = a[c][1] / s; }
    } });
    g.setAttribute('skinIndex', I); g.setAttribute('skinWeight', W);
    o.bind(new T.Skeleton([...sk.bones, ...nuevos], [...sk.boneInverses, ...inv]), o.bindMatrix);
  });
  gl.scene.updateMatrixWorld(true);
};
