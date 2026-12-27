// Reemplaza un arma de armas.glb por otro modelo con una sola malla y textura.
// node cambiar_arma.js armas.glb nuevo.glb arma_Sniper salida.glb '{"adelante":[-1,0,0],"arriba":[0,1,0],"escala":1,"dy":0,"dz":0}'
// El arma queda como las demás: caño hacia +Z, 1 m de largo (por escala), base en y=0, centrada; dy/dz corren el agarre.
const fs = require('fs'), T = require('../three.min.js'); const [, , A, B, NOM, SAL, OP] = process.argv, op = JSON.parse(OP);
const leer = f => { const b = fs.readFileSync(f), n = b.readUInt32LE(12); return { j: JSON.parse(b.slice(20, 20 + n)), bin: Buffer.from(b.slice(28 + n)) }; };
const a = leer(A), b = leer(B), J = a.j, m = J.nodes.find(n => n.name === NOM), viejo = J.meshes[m.mesh], p = b.j.meshes[0].primitives[0];
const ver = i => { const x = b.j.accessors[i], v = b.j.bufferViews[x.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[x.type], o0 = (v.byteOffset || 0) + (x.byteOffset || 0), s = x.componentType === 5126 || x.componentType === 5125 ? 4 : 2, st = v.byteStride || n * s, r = []; for (let k = 0; k < x.count; k++) for (let c = 0; c < n; c++) { const q = o0 + k * st + c * s; r.push(x.componentType === 5126 ? b.bin.readFloatLE(q) : s === 4 ? b.bin.readUInt32LE(q) : b.bin.readUInt16LE(q)); } return r; };
const z = new T.Vector3(...op.adelante), y = new T.Vector3(...op.arriba), x = y.clone().cross(z), P = ver(p.attributes.POSITION), N = ver(p.attributes.NORMAL), U = ver(p.attributes.TEXCOORD_0), I = ver(p.indices);
const gir = L => { for (let k = 0; k < L.length; k += 3) { const v = new T.Vector3(L[k], L[k + 1], L[k + 2]); L[k] = v.dot(x); L[k + 1] = v.dot(y); L[k + 2] = v.dot(z); } }; gir(P); gir(N);
const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; const lim = () => { mn.fill(1e9); mx.fill(-1e9); P.forEach((v, i) => { mn[i % 3] = Math.min(mn[i % 3], v); mx[i % 3] = Math.max(mx[i % 3], v); }); }; lim();
const e = op.escala / (mx[2] - mn[2]), cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2, y0 = mn[1];
for (let k = 0; k < P.length; k += 3) { P[k] = (P[k] - cx) * e; P[k + 1] = (P[k + 1] - y0) * e + op.dy; P[k + 2] = (P[k + 2] - cz) * e + op.dz; } lim();
let off = 0; const partes = [], nbv = [], na = [], mb = {}, ma = {}, pone = (buf, ex) => { const r = (4 - buf.length % 4) % 4; nbv.push({ ...ex, buffer: 0, byteOffset: off, byteLength: buf.length }); partes.push(buf, Buffer.alloc(r)); off += buf.length + r; return nbv.length - 1; };
const viejoV = i => { if (mb[i] == null) { const { buffer, byteOffset = 0, byteLength, ...ex } = J.bufferViews[i]; mb[i] = pone(a.bin.slice(byteOffset, byteOffset + byteLength), ex); } return mb[i]; };
const viejoA = i => { if (ma[i] == null) { na.push({ ...J.accessors[i], bufferView: viejoV(J.accessors[i].bufferView) }); ma[i] = na.length - 1; } return ma[i]; };
const matV = viejo.primitives[0].material, txt = J.materials[matV].pbrMetallicRoughness.baseColorTexture.index, img = J.textures[txt].source;
J.meshes.forEach(q => { if (q === viejo) return; q.primitives.forEach(r => { r.indices = viejoA(r.indices); for (const k in r.attributes) r.attributes[k] = viejoA(r.attributes[k]); }); });
J.images.forEach((g, i) => { if (i !== img) g.bufferView = viejoV(g.bufferView); });
const im = b.j.images[0], iv = b.j.bufferViews[im.bufferView]; J.images[img] = { mimeType: im.mimeType, bufferView: pone(b.bin.slice(iv.byteOffset || 0, (iv.byteOffset || 0) + iv.byteLength), {}) };
const f = L => Buffer.from(new Float32Array(L).buffer), nA = (buf, tg, o) => { na.push({ bufferView: pone(buf, { target: tg }), ...o }); return na.length - 1; }, nv = P.length / 3;
viejo.primitives = [{ material: matV, indices: nA(Buffer.from(new Uint32Array(I).buffer), 34963, { componentType: 5125, count: I.length, type: 'SCALAR' }), attributes: { POSITION: nA(f(P), 34962, { componentType: 5126, count: nv, type: 'VEC3', min: mn.slice(), max: mx.slice() }), NORMAL: nA(f(N), 34962, { componentType: 5126, count: nv, type: 'VEC3' }), TEXCOORD_0: nA(f(U), 34962, { componentType: 5126, count: nv, type: 'VEC2' }) } }];
J.materials[matV] = { name: J.materials[matV].name, pbrMetallicRoughness: { baseColorTexture: { index: txt }, metallicFactor: 0, roughnessFactor: 0.75 } };
J.accessors = na; J.bufferViews = nbv; J.buffers = [{ byteLength: off }]; let js = Buffer.from(JSON.stringify(J)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]);
const c = Buffer.alloc(20); c.write('glTF'); c.writeUInt32LE(2, 4); c.writeUInt32LE(28 + js.length + off, 8); c.writeUInt32LE(js.length, 12); c.write('JSON', 16); const d = Buffer.alloc(8); d.writeUInt32LE(off, 0); d.write('BIN\0', 4);
fs.writeFileSync(SAL, Buffer.concat([c, js, d, ...partes])); console.log(NOM, 'min', mn.map(v => +v.toFixed(3)), 'max', mx.map(v => +v.toFixed(3)), 'peso', 28 + js.length + off);
