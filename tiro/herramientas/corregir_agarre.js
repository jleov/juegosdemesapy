// Saca las armas de adentro del cuerpo de los personajes propios: mueve arma y brazos juntos (IK) en cada animación.
// Uso: node corregir_agarre.js original.glb armas.glb salida.glb   (siempre a partir del GLB ORIGINAL, no del corregido)
const fs = require('fs'), T = require('../three.min.js');
const [, , ENT, ARM, SAL] = process.argv, ESC = 0.82;
const leer = f => { const b = fs.readFileSync(f), n = b.readUInt32LE(12); return { j: JSON.parse(b.slice(20, 20 + n)), bin: Buffer.from(b.slice(28 + n, 28 + n + b.readUInt32LE(20 + n))) }; };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, TC = { 5121: [Uint8Array, 1], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
const acc = (g, i) => { const a = g.j.accessors[i], v = g.j.bufferViews[a.bufferView], n = NC[a.type], [C, s] = TC[a.componentType], st = v.byteStride || n * s, o0 = (v.byteOffset || 0) + (a.byteOffset || 0), out = new C(a.count * n), dv = new DataView(g.bin.buffer, g.bin.byteOffset); for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) { const o = o0 + k * st + c * s; out[k * n + c] = s === 1 ? dv.getUint8(o) : s === 2 ? dv.getUint16(o, true) : C === Float32Array ? dv.getFloat32(o, true) : dv.getUint32(o, true); } return out; };
const G = leer(ENT), A = leer(ARM), J = G.j;
const N = J.nodes.map(n => { const o = new T.Object3D(); o.name = n.name; if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale && n.mesh == null) o.scale.fromArray(n.scale); return o; });
J.nodes.forEach((n, i) => (n.children || []).forEach(c => N[i].add(N[c])));
const raiz = new T.Object3D(); raiz.scale.setScalar(ESC); J.scenes[J.scene || 0].nodes.forEach(i => raiz.add(N[i]));
const B = n => N[J.nodes.findIndex(x => x.name === n)];
const base = N.map(o => [o.position.clone(), o.quaternion.clone(), o.scale.clone()]);
// cuerpo
const sk = J.skins[0], ibm = acc(G, sk.inverseBindMatrices), inv = sk.joints.map((_, i) => new T.Matrix4().fromArray(ibm, i * 16));
const V = [];
for (const p of J.meshes[J.nodes.find(n => n.mesh != null).mesh].primitives) {
  const P = acc(G, p.attributes.POSITION), Q = acc(G, p.attributes.NORMAL), I = acc(G, p.attributes.JOINTS_0), W = acc(G, p.attributes.WEIGHTS_0);
  for (let k = 0; k < P.length / 3; k++) {
    let m = 0; for (let c = 1; c < 4; c++) if (W[k * 4 + c] > W[k * 4 + m]) m = c;
    const h = J.nodes[sk.joints[I[k * 4 + m]]].name;
    if (/^L_(Upperarm|Forearm|Hand|Elbow|Thumb|Index|Mid|Ring|Pinky|Clavicle)|^R_(Forearm|Hand|Elbow|Thumb|Index|Mid|Ring|Pinky|Upperarm)/.test(h)) continue;
    V.push({ p: new T.Vector3().fromArray(P, k * 3), n: new T.Vector3().fromArray(Q, k * 3), j: [0, 1, 2, 3].map(c => I[k * 4 + c]), w: [0, 1, 2, 3].map(c => W[k * 4 + c]), cab: /Head|Facial|Eye/.test(h) });
  }
}
const CEL = 0.04, cl = (x, y, z) => (Math.floor(x / CEL) + 500) * 1e6 + (Math.floor(y / CEL) + 500) * 1e3 + Math.floor(z / CEL) + 500;
function cuerpo() {   // vértices en la pose actual, en una grilla
  const M = sk.joints.map((n, i) => new T.Matrix4().multiplyMatrices(N[n].matrixWorld, inv[i])), g = new Map(), m = new T.Matrix4();
  for (const v of V) {
    m.elements.fill(0); for (let c = 0; c < 4; c++) if (v.w[c]) for (let e = 0; e < 16; e++) m.elements[e] += M[v.j[c]].elements[e] * v.w[c];
    const p = v.p.clone().applyMatrix4(m), n = v.n.clone().transformDirection(m), k = cl(p.x, p.y, p.z);
    if (!g.has(k)) g.set(k, []); g.get(k).push([p.x, p.y, p.z, n.x, n.y, n.z]);
  }
  return g;
}
function hondo(g, x, y, z) {   // cuánto está metido un punto (m); 0 si está afuera
  let bd = 1e9, b = null;
  for (let r = 1; r <= 3 && !b; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) {
    if (Math.max(Math.abs(i), Math.abs(j), Math.abs(k)) < r && r > 1) continue;
    const L = g.get(cl(x + i * CEL, y + j * CEL, z + k * CEL)); if (!L) continue;
    for (const v of L) { const d = (v[0] - x) ** 2 + (v[1] - y) ** 2 + (v[2] - z) ** 2; if (d < bd) { bd = d; b = v; } }
  }
  if (!b) return 0;
  const s = (x - b[0]) * b[3] + (y - b[1]) * b[4] + (z - b[2]) * b[5]; return s < 0 && s < -0.35 * Math.sqrt(bd) ? Math.sqrt(bd) : 0;
}
const arma = {}; for (const n of ['AK', 'Rifle', 'SMG', 'Shotgun', 'Sniper']) { const m = A.j.nodes.find(x => x.name === 'arma_' + n), P = acc(A, A.j.meshes[m.mesh].primitives[0].attributes.POSITION), L = []; for (let k = 0; k < P.length; k += 3) if (P[k + 2] < 0.15) L.push(new T.Vector3(P[k], P[k + 1], P[k + 2])); const paso = Math.max(1, Math.floor(L.length / 450)); arma[n] = L.filter((_, i) => i % paso === 0); }
const tr = {}; const muestra = (S, t, n) => { const { x, y } = S; let i = 0; while (i < x.length - 2 && x[i + 1] < t) i++; const u = x.length < 2 ? 0 : Math.max(0, Math.min(1, (t - x[i]) / (x[i + 1] - x[i] || 1))), k = Math.min(i + 1, x.length - 1); if (n === 4) return new T.Quaternion().fromArray(y, i * 4).slerp(new T.Quaternion().fromArray(y, k * 4), u); return new T.Vector3().fromArray(y, i * 3).lerp(new T.Vector3().fromArray(y, k * 3), u); };
const leerPista = (a, c) => { const s = a.samplers[c.sampler], k = s.input + '_' + s.output; return tr[k] || (tr[k] = { x: acc(G, s.input), y: acc(G, s.output) }); };
const posar = (a, t) => { N.forEach((o, i) => { o.position.copy(base[i][0]); o.quaternion.copy(base[i][1]); o.scale.copy(base[i][2]); }); for (const c of a.channels) { const S = leerPista(a, c), o = N[c.target.node]; if (c.target.path === 'rotation') o.quaternion.copy(muestra(S, t, 4)); else if (c.target.path === 'translation') o.position.copy(muestra(S, t, 3)); else if (c.target.path === 'scale') o.scale.copy(muestra(S, t, 3)); } raiz.updateMatrixWorld(true); };
const wp = o => new T.Vector3().setFromMatrixPosition(o.matrixWorld), wq = o => { const q = new T.Quaternion(); o.matrixWorld.decompose(new T.Vector3(), q, new T.Vector3()); return q; };
const OFF = []; for (let z = -0.1; z <= 0.3; z += 0.02) for (let x = -0.16; x <= 0.1601; x += 0.02) for (let y = -0.2; y <= 0.2001; y += 0.025) OFF.push({ x, y, z, c: Math.abs(z) + 1.25 * Math.abs(x) + 1.4 * Math.abs(y) }); OFF.sort((a, b) => a.c - b.c);
function ik(l, d, ejeCorto) {   // lleva la mano \`d\` metros; el codo sigue en su plano
  const U = B(l + '_Upperarm'), F = B(l + '_Forearm'), H = B(l + '_Hand'), s = wp(U), e = wp(F), w = wp(H), qh = wq(H), a = s.distanceTo(e), b = e.distanceTo(w), max = Math.max((a + b) * 0.985, Math.min(s.distanceTo(w), (a + b) * 0.9995));
  let t = w.clone().add(d); if (ejeCorto) for (let k = 0; k < 60 && t.distanceTo(s) > max; k++) t.addScaledVector(ejeCorto, 0.005);
  let v = t.clone().sub(s), D = v.length(); if (D > max) { v.setLength(max); D = max; t = s.clone().add(v); } v.normalize();
  const x = (a * a - b * b + D * D) / (2 * D), h = Math.sqrt(Math.max(0, a * a - x * x)), pol = e.clone().sub(s); pol.addScaledVector(v, -pol.dot(v)).normalize();
  const e2 = s.clone().addScaledVector(v, x).addScaledVector(pol, h);
  const gira = (o, de, a2) => { const q = new T.Quaternion().setFromUnitVectors(de.normalize(), a2.normalize()).multiply(wq(o)); o.quaternion.copy(wq(o.parent).invert().multiply(q)); raiz.updateMatrixWorld(true); };
  gira(U, e.clone().sub(s), e2.clone().sub(s)); gira(F, wp(H).sub(wp(F)), t.clone().sub(wp(F)));
  H.quaternion.copy(wq(F).invert().multiply(qh)); raiz.updateMatrixWorld(true); return wp(H).sub(w);
}
const nuevo = []; let pesoN = G.bin.length;
const agregar = (arr, tipo) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); J.bufferViews.push({ buffer: 0, byteOffset: pesoN, byteLength: b.length }); nuevo.push(b); pesoN += b.length; J.accessors.push({ bufferView: J.bufferViews.length - 1, componentType: 5126, count: arr.length / NC[tipo], type: tipo, ...(tipo === 'SCALAR' ? { min: [arr[0]], max: [arr[arr.length - 1]] } : {}) }); return J.accessors.length - 1; };
const HUESOS = ['R_Upperarm', 'R_Forearm', 'R_Hand', 'L_Upperarm', 'L_Forearm', 'L_Hand'];
for (const a of J.animations) {
  if (a.name === 'Death' || /_(Pistol|Knife|Grenade)$/.test(a.name)) continue;   // la pistola, el cuchillo y las granadas no tienen culata
  const n = (a.name.match(/_(Rifle|SMG|Shotgun|Sniper)$/) || [0, 'AK'])[1], soc = B(n), dur = Math.max(...a.channels.map(c => { const x = leerPista(a, c).x; return x[x.length - 1]; }));
  const cuadros = []; for (let k = 0; k < 6; k++) { posar(a, dur * k / 6); cuadros.push({ g: cuerpo(), p: arma[n].map(v => v.clone().applyMatrix4(soc.matrixWorld)), s: wp(B('R_Upperarm')), w: wp(B('R_Hand')), L: wp(B('R_Upperarm')).distanceTo(wp(B('R_Forearm'))) + wp(B('R_Forearm')).distanceTo(wp(B('R_Hand'))) }); }
  const llega = o => cuadros.every(c => { const D = Math.hypot(c.w.x + o.x - c.s.x, c.w.y + o.y - c.s.y, c.w.z + o.z - c.s.z); return D <= Math.max(c.L * 0.985, Math.min(c.s.distanceTo(c.w), c.L * 0.9995)); });
  const peor = o => { let m = 0; for (const c of cuadros) for (const p of c.p) m = Math.max(m, hondo(c.g, p.x + o.x, p.y + o.y, p.z + o.z)); return m; };
  const TOL = 0.012, antes = peor({ x: 0, y: 0, z: 0 }); let el = null, calientes = [];
  for (const o of OFF) {
    if (!llega(o)) continue;
    let mal = false; for (const [c, p] of calientes) if (hondo(c.g, p.x + o.x, p.y + o.y, p.z + o.z) > TOL) { mal = true; break; }
    if (mal) continue;
    for (const c of cuadros) { for (const p of c.p) if (hondo(c.g, p.x + o.x, p.y + o.y, p.z + o.z) > TOL) { calientes.unshift([c, p]); if (calientes.length > 40) calientes.pop(); mal = true; break; } if (mal) break; }
    if (!mal) { el = o; break; }
  }
  if (!el) { let m = 1e9; for (const o of OFF) if (llega(o)) { const v = peor(o) + o.c * 0.05; if (v < m) { m = v; el = o; } } if (!el) { console.log(a.name, 'sin solución'); continue; } console.log(a.name, 'queda metido', (peor(el) * 100).toFixed(1), 'cm'); }
  // hornear
  const nk = Math.max(2, Math.round(dur * 30) + 1), xs = new Float32Array(nk), Q = HUESOS.map(() => new Float32Array(nk * 4)), d = new T.Vector3(el.x, el.y, el.z); let falta = 0;
  for (let k = 0; k < nk; k++) {
    xs[k] = dur * k / (nk - 1); posar(a, xs[k]);
    if (el.c > 0) { const real = ik('R', d); falta = Math.max(falta, real.distanceTo(d)); const eje = new T.Vector3(0, 0, -1).transformDirection(soc.matrixWorld); ik('L', real, eje); }
    HUESOS.forEach((h, i) => { const q = B(h).quaternion; if (k && q.dot(new T.Quaternion().fromArray(Q[i], k * 4 - 4)) < 0) q.set(-q.x, -q.y, -q.z, -q.w); q.toArray(Q[i], k * 4); });
  }
  const ent = agregar(xs, 'SCALAR');
  HUESOS.forEach((h, i) => { const nodo = J.nodes.findIndex(x => x.name === h); a.samplers.push({ input: ent, output: agregar(Q[i], 'VEC4'), interpolation: 'LINEAR' }); const c = a.channels.find(c => c.target.node === nodo && c.target.path === 'rotation'); if (c) c.sampler = a.samplers.length - 1; else a.channels.push({ sampler: a.samplers.length - 1, target: { node: nodo, path: 'rotation' } }); });
  console.log(a.name.padEnd(20), 'metido', (antes * 100).toFixed(1) + ' cm → mover', [el.x, el.y, el.z].map(v => (v * 100).toFixed(0)).join(','), falta > 0.003 ? 'NO LLEGA por ' + (falta * 100).toFixed(1) + ' cm' : '');
}
// sacar lo que ya no se usa y guardar
const usados = new Set(); J.meshes.forEach(m => m.primitives.forEach(p => { usados.add(p.indices); Object.values(p.attributes).forEach(v => usados.add(v)); })); J.skins.forEach(s => usados.add(s.inverseBindMatrices));
J.animations.forEach(a => { const S = []; a.channels.forEach(c => { S.push(a.samplers[c.sampler]); c.sampler = S.length - 1; }); a.samplers = S; S.forEach(s => { usados.add(s.input); usados.add(s.output); }); });
const todo = Buffer.concat([G.bin, ...nuevo]), bvs = new Set([...usados].map(i => J.accessors[i].bufferView)); (J.images || []).forEach(i => bvs.add(i.bufferView));
const partes = [], nbv = []; let off = 0; const mapa = {}; J.bufferViews.forEach((v, i) => { if (!bvs.has(i)) return; const b = todo.slice(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), r = (4 - b.length % 4) % 4; mapa[i] = nbv.length; nbv.push({ ...v, byteOffset: off }); partes.push(b, Buffer.alloc(r)); off += b.length + r; });
const ma = {}, na = []; J.accessors.forEach((x, i) => { if (!usados.has(i)) return; ma[i] = na.length; na.push({ ...x, bufferView: mapa[x.bufferView] }); });
J.meshes.forEach(m => m.primitives.forEach(p => { p.indices = ma[p.indices]; for (const k in p.attributes) p.attributes[k] = ma[p.attributes[k]]; })); J.skins.forEach(s => s.inverseBindMatrices = ma[s.inverseBindMatrices]); J.animations.forEach(a => a.samplers.forEach(s => { s.input = ma[s.input]; s.output = ma[s.output]; })); (J.images || []).forEach(i => i.bufferView = mapa[i.bufferView]);
J.accessors = na; J.bufferViews = nbv; J.buffers = [{ byteLength: off }];
let js = Buffer.from(JSON.stringify(J)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]); const cab = Buffer.alloc(20); cab.write('glTF', 0); cab.writeUInt32LE(2, 4); cab.writeUInt32LE(28 + js.length + off, 8); cab.writeUInt32LE(js.length, 12); cab.write('JSON', 16); const c2 = Buffer.alloc(8); c2.writeUInt32LE(off, 0); c2.write('BIN\0', 4);
fs.writeFileSync(SAL, Buffer.concat([cab, js, c2, ...partes])); console.log(SAL, off + js.length + 28);
