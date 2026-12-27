// Efectos de disparo para Tiro Guasu (Three.js r128, WebGL2). Sin imágenes externas: las texturas se dibujan al arrancar.
// const E = crearEfectos(T, escena, { max: 500, cantidad: 1, suelo: (x, z, y) => 0, luz: (pos, fuerza, color) => {} })
//   E.fogonazo(pos, dir, arma)            arma: fusil | subfusil | escopeta | franco | pistola
//   E.impacto(pos, normal, material)      material: metal | cemento | madera | tierra | cuerpo
//   E.trazadora(desde, hasta)             E.explosion(pos)
//   E.paso(dt) una vez por cuadro         E.brillo(0..1) baja humo y polvo de noche      E.limpiar()   E.quitar()
(function () {
  const az = (a, b) => a + Math.random() * (b - a), LADO = 128;
  let atlasC = null;
  function atlas() {
    if (atlasC) return atlasC;
    const c = document.createElement('canvas'); c.width = c.height = LADO * 4; const g = c.getContext('2d');
    // generador con semilla: el atlas sale siempre igual
    let s = 7; const r = (a, b) => { s = (s * 16807) % 2147483647; return a + (s / 2147483647) * (b - a); };
    const celda = (i, f) => { g.save(); g.translate((i % 4) * LADO, (i >> 2) * LADO); g.beginPath(); g.rect(0, 0, LADO, LADO); g.clip(); g.translate(64, 64); f(); g.restore(); };
    const bola = (x, y, R, col, a) => { const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(.5, `rgba(${col},${a * .45})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); };
    const roca = (R, n, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * 6.283, q = R * r(.6, 1); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); };
    for (let i = 0; i < 4; i++) celda(i, () => {            // 0-3 humo: más claro arriba, para que tenga volumen
      for (let k = 0; k < 46; k++) { const a = r(0, 6.283), d = Math.sqrt(r(0, 1)) * 36, x = Math.cos(a) * d, y = Math.sin(a) * d, v = Math.round(190 - y * 1.5 + r(-22, 22)); bola(x, y, r(9, 24) * (1 - d / 90), `${v},${v},${v}`, .5); }
    });
    for (let i = 4; i < 6; i++) celda(i, () => {            // 4-5 fuego
      bola(0, 0, 46, '255,255,255', .5);
      for (let k = 0; k < 34; k++) { const a = r(0, 6.283), d = Math.sqrt(r(0, 1)) * 38; bola(Math.cos(a) * d, Math.sin(a) * d, r(6, 20), '255,255,255', .42); }
      g.globalCompositeOperation = 'destination-out';
      for (let k = 0; k < 16; k++) { const a = r(0, 6.283), d = r(14, 46); bola(Math.cos(a) * d, Math.sin(a) * d, r(5, 14), '0,0,0', .55); }
    });
    celda(6, () => bola(0, 0, 62, '255,255,255', 1));       // 6 resplandor
    celda(7, () => { for (let x = -60; x < 60; x += 1) { const k = (x + 60) / 120, w = 52 * Math.sin(Math.min(1, k * 1.05) * Math.PI * .93) + 4, q = g.createLinearGradient(0, -w, 0, w); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.5, `rgba(255,255,255,${k * k})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x, -w, 1.5, w * 2); } }); // 7 chispa
    for (let i = 8; i < 10; i++) celda(i, () => {           // 8-9 lengua de fuego: nace a la izquierda
      for (let k = 0; k < 40; k++) { const u = k / 40, x = -54 + u * 100, w = 5 + Math.sin(u * 2.7) * 15; bola(x, r(-1, 1) * w * .4, w * r(.7, 1.05), '255,255,255', .5 * (1 - u * .75)); }
    });
    for (let i = 10; i < 12; i++) celda(i, () => {          // 10-11 estrella del fogonazo
      bola(0, 0, 30, '255,255,255', 1);
      const n = i === 10 ? 5 : 7; for (let k = 0; k < n; k++) { const a = k / n * 6.283 + r(-.25, .25), L = r(34, 60); for (let u = 0; u < 1; u += .06) bola(Math.cos(a) * L * u, Math.sin(a) * L * u, 13 * (1 - u) + 2, '255,255,255', .5 * (1 - u)); }
    });
    celda(12, () => { roca(46, 8, '#8c8c8c'); g.translate(-7, -9); roca(29, 6, '#dcdcdc'); });   // 12 esquirla
    celda(13, () => { for (let k = 0; k < 26; k++) { g.save(); const a = r(0, 6.283), d = Math.sqrt(r(0, 1)) * 40; g.translate(Math.cos(a) * d, Math.sin(a) * d); const v = Math.round(r(110, 215)); roca(r(4, 13), 6, `rgb(${v},${v},${v})`); g.restore(); } }); // 13 terrones
    celda(14, () => {                                        // 14 agujero en cemento o madera
      for (let k = 0; k < 26; k++) { const a = r(0, 6.283), d = r(10, 34); bola(Math.cos(a) * d, Math.sin(a) * d, r(7, 17), '70,70,70', .28); }
      g.strokeStyle = 'rgba(25,25,25,.55)'; for (let k = 0; k < 7; k++) { const a = r(0, 6.283); g.lineWidth = r(1, 2.4); g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 22, Math.sin(a) * 22); g.lineTo(Math.cos(a + r(-.3, .3)) * r(32, 52), Math.sin(a + r(-.3, .3)) * r(32, 52)); g.stroke(); }
      roca(18, 11, 'rgba(12,12,12,.96)');
    });
    celda(15, () => {                                        // 15 agujero en metal: borde brillante
      bola(0, 0, 50, '30,30,30', .5); g.strokeStyle = 'rgba(225,228,232,.95)'; g.lineWidth = 7; g.beginPath(); for (let k = 0; k <= 12; k++) { const a = k / 12 * 6.283, q = 21 + (k % 12 % 3) * 2.2; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.stroke(); roca(20, 12, 'rgba(6,6,8,1)');
    });
    return atlasC = c;
  }
  const FRAG = `uniform sampler2D map;uniform float claro;varying vec2 vU;varying vec4 vC;
#include <fog_pars_fragment>
void main(){vec4 t=texture2D(map,vU);gl_FragColor=vec4(t.rgb*vC.rgb*claro,t.a*vC.a);if(gl_FragColor.a<.004)discard;
#ifdef SUMA
#ifdef USE_FOG
gl_FragColor.a*=1.-smoothstep(fogNear,fogFar,fogDepth);
#endif
#else
#include <fog_fragment>
#endif
}`;
  const VERT = `attribute vec3 iP;attribute vec3 iD;attribute vec4 iM;attribute vec4 iC;varying vec2 vU;varying vec4 vC;
#include <fog_pars_vertex>
vec2 celda(float n,vec2 u){return (vec2(mod(n,4.),3.-floor(n/4.))+.004+u*.992)/4.;}
void main(){vC=iC;vU=celda(iM.w,uv);vec4 mvPosition=viewMatrix*modelMatrix*vec4(iP,1.);
#ifdef PLANO
vec3 a=abs(iD.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.);vec3 x=normalize(cross(a,iD)),y=cross(iD,x);float c=cos(iM.z),s=sin(iM.z);vec2 q=mat2(c,s,-s,c)*position.xy*iM.xy;
mvPosition=viewMatrix*modelMatrix*vec4(iP+x*q.x+y*q.y+iD*.012,1.);
#else
if(dot(iD,iD)>1e-9){vec3 d=(viewMatrix*modelMatrix*vec4(iD,0.)).xyz;vec3 l=cross(d,mvPosition.xyz);float n=length(l);l=n>1e-6?l/n:vec3(0.,1.,0.);mvPosition.xyz+=d*position.x+l*position.y*iM.y;}
else{float c=cos(iM.z),s=sin(iM.z);mvPosition.xy+=mat2(c,s,-s,c)*(position.xy*iM.xy);}
#endif
gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`;

  window.crearEfectos = function (T, esc, op) {
    op = Object.assign({ max: 500, marcas: 48, cantidad: 1, suelo: () => 0, luz: null, orden: 0 }, op);
    const tex = new T.CanvasTexture(atlas()); tex.anisotropy = 2;
    const cuad = new T.PlaneGeometry(1, 1), tmp = new T.Vector3(), tmp2 = new T.Vector3();
    function lote(max, def, extra) {
      const g = new T.InstancedBufferGeometry(); g.index = cuad.index; g.setAttribute('position', cuad.attributes.position); g.setAttribute('uv', cuad.attributes.uv);
      const A = {}; for (const [k, n] of [['iP', 3], ['iD', 3], ['iM', 4], ['iC', 4]]) { A[k] = new T.InstancedBufferAttribute(new Float32Array(max * n), n); A[k].setUsage(T.DynamicDrawUsage); g.setAttribute(k, A[k]); }
      g.instanceCount = 0;
      const u = T.UniformsUtils.merge([T.UniformsLib.fog, { map: { value: null }, claro: { value: 1 } }]); u.map.value = tex;
      const m = new T.ShaderMaterial(Object.assign({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, defines: def, transparent: true, depthWrite: false, fog: true }, extra));
      const o = new T.Mesh(g, m); o.frustumCulled = false; o.visible = false; o.renderOrder = op.orden; esc.add(o); return { o, g, m, A, max, n: 0 };
    }
    const humo = lote(op.max, {}, { side: T.DoubleSide }), fuego = lote(op.max, { SUMA: 1 }, { blending: T.AdditiveBlending, side: T.DoubleSide }), plano = lote(Math.max(1, op.marcas), { PLANO: 1 }, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    plano.o.renderOrder = op.orden - 1; fuego.o.renderOrder = op.orden + 1;
    const vivas = [], marcas = []; let ojo = null, K = 1;   // K: de lejos los impactos se agrandan un poco para que se noten
    const n = k => { const v = k * op.cantidad, e = Math.floor(v); return e + (Math.random() < v - e ? 1 : 0); };
    function pon(q) {
      if (vivas.length >= op.max) vivas.shift();
      vivas.push(Object.assign({ L: humo, t: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, dr: 0, s0: .1, s1: .1, rot: az(0, 6.283), vr: 0, cel: 0, c: [1, 1, 1], c1: null, a: 1, ent: 0, larga: 0, bota: 0, esp: 0, pot: 1 }, q));
    }
    // dirección al azar dentro de un cono alrededor de d (abre: 0 recto, 1 media esfera)
    function cono(d, abre, v) { tmp.set(az(-1, 1), az(-1, 1), az(-1, 1)); if (tmp.lengthSq() < .01) tmp.set(0, 1, 0); tmp.normalize().multiplyScalar(abre).add(d).normalize().multiplyScalar(v); return { vx: tmp.x, vy: tmp.y, vz: tmp.z }; }
    function marca(p, nn, cel, tam, col, a) { if (!op.marcas) return; if (marcas.length >= op.marcas) marcas.shift(); marcas.push({ p: [p.x, p.y, p.z], n: [nn.x, nn.y, nn.z], cel, tam, col, a, rot: az(0, 6.283), t: 0, max: 14 }); }
    const alumbra = (p, f, c) => { if (op.luz) op.luz(p, f, c); };

    //            estrella, lenguas, largo, abre, humo, chispas
    const BOCAS = { fusil: [.2, 4, .24, .55, 2, 4], subfusil: [.15, 3, .16, .5, 1, 2], escopeta: [.32, 6, .34, .5, 5, 10], franco: [.27, 6, .36, .75, 5, 5], pistola: [.16, 3, .15, .45, 2, 3] };
    function fogonazo(p, d, arma, esc2) {
      const b = BOCAS[arma] || BOCAS.fusil, k = esc2 || 1, P = { x: p.x, y: p.y, z: p.z }, dd = tmp2.copy(d).normalize().clone(), v = az(.8, 1.2);
      pon({ ...P, L: fuego, cel: 6, s0: b[0] * 2.6 * k, s1: b[0] * 3 * k, max: .05, c: [1, .55, .18], a: .55 });
      pon({ ...P, L: fuego, cel: 10 + (Math.random() * 2 | 0), s0: b[0] * v * k, s1: b[0] * 1.35 * v * k, max: .045, c: [1, .86, .5], c1: [1, .5, .12], a: 1 });
      for (let i = 0; i < b[1]; i++) {           // lenguas que salen hacia adelante y a los costados
        const c = cono(dd, i ? b[3] : .05, 1), L = b[2] * az(.6, 1.15) * k * (i ? 1 : 1.4);
        pon({ x: p.x + c.vx * L * .45, y: p.y + c.vy * L * .45, z: p.z + c.vz * L * .45, fija: [c.vx * L, c.vy * L, c.vz * L], L: fuego, cel: 8 + (i & 1), s0: L * .42, s1: L * .55, max: az(.035, .06), c: [1, .78, .36], c1: [1, .36, .06], a: .95 });
      }
      for (let i = n(b[4]); i > 0; i--) { const c = cono(dd, .25, az(.5, 1.6) * k); pon({ ...P, ...c, cel: Math.random() * 4 | 0, dr: 4, g: -.35 * k, s0: .05 * k, s1: az(.2, .36) * k, max: az(.35, .7), vr: az(-1, 1), c: [.78, .77, .75], a: .2, ent: .03 }); }
      for (let i = n(b[5]); i > 0; i--) { const c = cono(dd, .35, az(3, 8) * k); pon({ ...P, ...c, L: fuego, cel: 7, dr: 3, g: 4 * k, larga: .018, s0: .008 * k, s1: .004 * k, max: az(.08, .2), c: [1, .75, .35], a: 1 }); }
      alumbra(p, 1, 0xffb45a);
    }
    function chispas(p, nn, cuantas, vel, vida, col) { for (let i = n(cuantas); i > 0; i--) { const c = cono(nn, .85, az(.35, 1) * vel); pon({ x: p.x + nn.x * .02, y: p.y + nn.y * .02, z: p.z + nn.z * .02, ...c, L: fuego, cel: 7, g: 10, dr: 1.1, bota: .38, larga: .034, s0: .042 * K, s1: .02 * K, max: az(.4, 1) * vida, c: col || [1.7, 1.35, .8], c1: [1.3, .42, .07], a: 1, pot: 3 }); } }
    function polvo(p, nn, cuantas, col, tam, vel, a, vida) { for (let i = n(cuantas); i > 0; i--) { const c = cono(nn, .45, az(.3, 1) * vel); pon({ x: p.x + nn.x * .04, y: p.y + nn.y * .04, z: p.z + nn.z * .04, ...c, cel: Math.random() * 4 | 0, dr: 4.5, g: -.12, s0: tam * .35 * K, s1: tam * K * az(.8, 1.3), max: vida * az(.7, 1.2), vr: az(-.8, .8), c: col, a, ent: .02 }); } }
    function trozos(p, nn, cuantos, col, tam, vel, cel) { for (let i = n(cuantos); i > 0; i--) { const c = cono(nn, .7, az(.4, 1) * vel), o = az(.75, 1.15), s = tam * K * az(.5, 1.2); pon({ x: p.x + nn.x * .03, y: p.y + nn.y * .03, z: p.z + nn.z * .03, ...c, cel: cel || 12, g: 11, dr: .4, bota: .3, s0: s, s1: s * .8, max: az(.6, 1.1), vr: az(-14, 14), c: col.map(v => v * o), a: 1, pot: 6 }); } }
    const MAT = {
      metal(p, nn) { pon({ x: p.x + nn.x * .04, y: p.y + nn.y * .04, z: p.z + nn.z * .04, L: fuego, cel: 10, s0: .55 * K, s1: .2 * K, max: .08, c: [1, .85, .55], a: 1 }); chispas(p, nn, 22, 7.5, .65); polvo(p, nn, 2, [.62, .62, .62], .4, .9, .3, .5); marca(p, nn, 15, .15, [1, 1, 1], 1); },
      cemento(p, nn) { polvo(p, nn, 7, [.98, .95, .89], .75, 3.2, .6, .85); trozos(p, nn, 9, [.8, .77, .72], .045, 4.5); chispas(p, nn, 2, 4, .2); marca(p, nn, 14, .2, [.85, .82, .78], 1); },
      madera(p, nn) { polvo(p, nn, 4, [.95, .76, .5], .5, 2.4, .5, .65); for (let i = n(9); i > 0; i--) { const c = cono(nn, .75, az(1.5, 4.5)), o = az(.7, 1.2); pon({ x: p.x + nn.x * .03, y: p.y + nn.y * .03, z: p.z + nn.z * .03, ...c, cel: 12, g: 10, dr: .8, bota: .2, larga: .022, s0: .022 * K, s1: .018 * K, max: az(.5, .9), c: [1.05 * o, .76 * o, .46 * o], a: 1, pot: 6 }); } marca(p, nn, 14, .12, [.55, .36, .2], .95); },
      tierra(p, nn) { polvo(p, nn, 8, [.74, .6, .44], .75, 3.8, .62, 1); trozos(p, nn, 6, [.42, .32, .22], .07, 4.6, 13); trozos(p, nn, 4, [.38, .29, .2], .03, 5); marca(p, nn, 0, .3, [.16, .12, .08], .55); },
      cuerpo(p0, nn) { const p = { x: p0.x + nn.x * .2, y: p0.y + nn.y * .2, z: p0.z + nn.z * .2 }; polvo(p, nn, 4, [.62, .09, .07], .34, 1.6, .65, .38); trozos(p, nn, 5, [.42, .05, .04], .024, 2.8); }
    };
    function impacto(p, nn, material) { K = ojo ? Math.min(2.4, Math.max(1, Math.hypot(p.x - ojo.x, p.y - ojo.y, p.z - ojo.z) / 6)) : 1; (MAT[material] || MAT.cemento)(p, nn); if (material === 'metal') alumbra(p, .35, 0xffc070); K = 1; }
    function trazadora(a, b) {
      const d = tmp2.copy(b).sub(a), L = d.length(); if (L < 2.5) return; d.divideScalar(L); const v = 230, largo = Math.min(3.2, L * .4);
      pon({ x: a.x + d.x * largo * .5, y: a.y + d.y * largo * .5, z: a.z + d.z * largo * .5, vx: d.x * v, vy: d.y * v, vz: d.z * v, fija: [d.x * largo, d.y * largo, d.z * largo], L: fuego, cel: 7, s0: .045, s1: .045, max: Math.max(.017, (L - largo) / v), c: [1, .82, .45], a: .9, pot: 9 });
    }
    function explosion(p) {
      const ar = { x: 0, y: 1, z: 0 }, y0 = p.y;
      pon({ x: p.x, y: y0 + .7, z: p.z, L: fuego, cel: 6, s0: 5, s1: 10, max: .1, c: [1, .85, .6], a: 1 });
      pon({ x: p.x, y: y0 + .7, z: p.z, L: fuego, cel: 11, s0: 3, s1: 6.5, max: .11, c: [1, .9, .65], a: 1 });
      for (let i = n(26); i > 0; i--) { const c = cono(ar, .95, az(2, 11)); pon({ x: p.x, y: y0 + .4, z: p.z, ...c, L: fuego, cel: 4 + (Math.random() * 2 | 0), dr: 4.5, g: -2, s0: az(.9, 1.5), s1: az(2, 3.4), max: az(.32, .75), vr: az(-2, 2), c: [1, .66, .25], c1: [.75, .14, .02], a: .85, esp: az(0, .05) }); }
      for (let i = n(26); i > 0; i--) { const c = cono(ar, .85, az(1.5, 9)), v = az(.16, .36); pon({ x: p.x + az(-.4, .4), y: y0 + az(.4, 1), z: p.z + az(-.4, .4), ...c, cel: Math.random() * 4 | 0, dr: 2.6, g: -.8, s0: az(1, 1.6), s1: az(3, 5), max: az(1.8, 3.6), vr: az(-.5, .5), c: [v, v * .95, v * .9], c1: [v + .18, v + .17, v + .15], a: .9, pot: 1.5, ent: .1, esp: az(.03, .16) }); }
      for (let i = n(18); i > 0; i--) { const a = az(0, 6.283), v = az(5, 9); pon({ x: p.x, y: y0 + .25, z: p.z, vx: Math.cos(a) * v, vy: .3, vz: Math.sin(a) * v, cel: Math.random() * 4 | 0, dr: 3.4, g: -.1, s0: .5, s1: az(1.8, 3), max: az(.9, 1.6), vr: az(-1, 1), c: [.86, .74, .58], a: .6, ent: .04 }); }
      const q = { x: p.x, y: y0 + .3, z: p.z }; K = 2; chispas(q, ar, 36, 16, 1.2); trozos(q, ar, 16, [.3, .25, .2], .09, 11); trozos(q, ar, 9, [.36, .29, .21], .17, 9, 13); K = 1;
      marca({ x: p.x, y: y0, z: p.z }, ar, 1, 4, [.03, .027, .024], 1); alumbra({ x: p.x, y: y0 + 1.2, z: p.z }, 5, 0xff9a3c);
    }

        function sube(L) { L.g.instanceCount = L.n; L.o.visible = L.n > 0; if (L.n) for (const k in L.A) { const a = L.A[k]; a.updateRange.count = L.n * a.itemSize; a.needsUpdate = true; } }
    function escribe(L, x, y, z, d, sx, sy, rot, cel, c, a) { const i = L.n++, A = L.A; A.iP.setXYZ(i, x, y, z); A.iD.setXYZ(i, d[0], d[1], d[2]); A.iM.setXYZW(i, sx, sy, rot, cel); A.iC.setXYZW(i, c[0], c[1], c[2], a); }
    const NADA = [0, 0, 0], D = [0, 0, 0], C = [0, 0, 0];
    function paso(dt, cam) { if (cam) ojo = cam.position;
      let w = 0;
      for (let i = 0; i < vivas.length; i++) {
        const q = vivas[i];
        if (q.esp > 0) { q.esp -= dt; vivas[w++] = q; continue; }
        if (q.vista) q.t += dt; q.vista = 1;               // el primer cuadro se dibuja siempre: el fogonazo nunca se pierde
        if (q.t >= q.max) continue; vivas[w++] = q;
        const f = Math.exp(-q.dr * dt); q.vx *= f; q.vy = q.vy * f - q.g * dt; q.vz *= f; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.rot += q.vr * dt;
        if (q.bota && q.vy < 0) { const s = op.suelo(q.x, q.z, q.y); if (q.y < s + .01) { q.y = s + .01; q.vy *= -q.bota; q.vx *= .55; q.vz *= .55; q.vr *= .4; } }
      }
      vivas.length = w;
      // el humo se dibuja de lejos a cerca
      if (cam) { const p = cam.position; for (const q of vivas) if (q.L === humo) q.lej = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2; vivas.sort((a, b) => (b.lej || 0) - (a.lej || 0)); }
      humo.n = fuego.n = plano.n = 0;
      for (const q of vivas) {
        if (q.esp > 0) continue; const k = q.t / q.max, kk = 1 - (1 - k) * (1 - k), s = q.s0 + (q.s1 - q.s0) * kk; let a = q.a * (1 - Math.pow(k, q.pot)); if (q.ent && q.t < q.ent) a *= q.t / q.ent; const c1 = q.c1 || q.c;
        for (let j = 0; j < 3; j++) C[j] = q.c[j] + (c1[j] - q.c[j]) * k;
        let d = NADA; if (q.fija) d = q.fija; else if (q.larga) { D[0] = q.vx * q.larga; D[1] = q.vy * q.larga; D[2] = q.vz * q.larga; const l = Math.hypot(D[0], D[1], D[2]); if (l < s * 1.5) { const m = l > 1e-5 ? s * 1.5 / l : 0; D[0] *= m; D[1] *= m; D[2] *= m; } d = D; }
        escribe(q.L, q.x, q.y, q.z, d, s, s, q.rot, q.cel, C, a);
      }
      for (let i = marcas.length - 1; i >= 0; i--) { const m = marcas[i]; m.t += dt; if (m.t >= m.max) marcas.splice(i, 1); }
      for (const m of marcas) escribe(plano, m.p[0], m.p[1], m.p[2], m.n, m.tam, m.tam, m.rot, m.cel, m.col, m.a * Math.min(1, (m.max - m.t) / 2));
      sube(humo); sube(fuego); sube(plano);
    }
    return {
      op, fogonazo, impacto, trazadora, explosion, paso,
      brillo(v) { humo.m.uniforms.claro.value = plano.m.uniforms.claro.value = v; },
      limpiar() { vivas.length = marcas.length = 0; paso(0); },
      cuenta() { return { vivas: vivas.length, marcas: marcas.length }; },
      quitar() { for (const L of [humo, fuego, plano]) { esc.remove(L.o); L.g.dispose(); L.m.dispose(); } cuad.dispose(); tex.dispose(); }
    };
  };
  // hacia dónde mira la superficie, con un rayo que solo da la distancia: rayo(o, d) -> t.  o, d: [x, y, z], d de largo 1
  window.crearEfectos.normal = function (rayo, o, d, t) {
    const a = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], x = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], l = v => { const n = Math.hypot(v[0], v[1], v[2]); return n > 1e-9 ? v.map(k => k / n) : null; };
    const u = l(x(d, a)), w = x(d, u), e = .02 / Math.max(t, .3), P = d.map((k, i) => o[i] + k * t), atras = { x: -d[0], y: -d[1], z: -d[2] };
    const lado = r => { for (const s of [e, -e]) { const D = l(d.map((k, i) => k + r[i] * s)), T = rayo(o, D); if (Math.abs(T - t) < .35) return D.map((k, i) => (o[i] + k * T - P[i]) * Math.sign(s)); } return null; };
    const A = lado(u), B = lado(w), n = A && B && l(x(A, B)); if (!n) return atras;
    const s = n[0] * d[0] + n[1] * d[1] + n[2] * d[2] > 0 ? -1 : 1; return { x: n[0] * s, y: n[1] * s, z: n[2] * s };
  };
})();
