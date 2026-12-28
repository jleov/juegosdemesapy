/* Mercado 4 en calidad alta (solo computadora). Se baja sola al entrar al nivel.
   Piezas repetidas por instancias, sol direccional con sombras, materiales PBR (relieve y brillo sacados de cada textura),
   charcos con reflejo plano, luces que brillan, rayos de sol entre los techos y ajuste de color.
   MercadoEscena.armar({ T, W, ren, M, piezas, lista, autos, luz, juego, cam, nivel }) -> { hd, tick, render(cam, juego), luz, calidad(n), soltar() }
   El mapa se dibuja en color real (lineal, HDR) aparte; al final se pasa a la pantalla con su profundidad y el juego va encima. */
const MercadoEscena = { async armar({ T, W, ren, M, piezas, lista, autos, luz, juego, cam, nivel }) {
  const antes = { on: ren.shadowMap.enabled, tipo: ren.shadowMap.type, auto: ren.shadowMap.autoUpdate };
  const esc = new T.Scene(), suelto = [], S = M.S, DIR = new T.Vector3(-30, 27, 20).normalize();
  const guarda = x => { suelto.push(x); return x; };
  const respiro = () => new Promise(si => setTimeout(si, 0));
  let sem = 7; const rnd = () => { sem = (Math.imul(sem, 1103515245) + 12345) & 0x7fffffff; return sem / 0x7fffffff; };

  // ---------- cielo ----------
  const cieloM = guarda(new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { sol: { value: DIR } },
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 sol;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.),s=max(dot(v,sol),0.);
        vec3 c=mix(vec3(.78,.72,.62),vec3(.16,.34,.66),pow(clamp(y*1.7,0.,1.),.55));
        vec2 q=v.xz/(y+.16)*1.3;float f=n(q)*.5+n(q*2.1)*.27+n(q*4.3)*.15+n(q*8.7)*.08;
        c=mix(c,vec3(1.,.95,.88)*(.72+.4*s),smoothstep(.5,.78,f)*smoothstep(.02,.22,y)*.8);
        c+=vec3(1.,.72,.42)*(pow(s,7.)*.22+pow(s,60.)*.5)+vec3(1.,.86,.62)*smoothstep(.9992,.9997,s)*14.;
        gl_FragColor=vec4(c,1.);}` }));
  const cielo = new T.Mesh(guarda(new T.SphereGeometry(1, 32, 16)), cieloM); cielo.frustumCulled = false; cielo.renderOrder = -10; esc.add(cielo);
  { // la luz del cielo para los reflejos de los materiales
    const e2 = new T.Scene(), c2 = new T.Mesh(new T.SphereGeometry(10, 32, 16), cieloM.clone()); c2.material.vertexShader = 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
    c2.material.uniforms.sol.value = DIR; e2.add(c2); const p = new T.PMREMGenerator(ren), r = p.fromScene(e2, 0.02); esc.environment = r.texture; guarda(r); p.dispose(); c2.geometry.dispose(); c2.material.dispose();
  }
  esc.fog = new T.Fog('#b9b6a8', 55, 190);
  const hemi = new T.HemisphereLight('#b9d0ee', '#8f7c62', 0.6), sol = new T.DirectionalLight('#ffd9a0', 3.1); esc.add(hemi, sol, sol.target);
  sol.position.copy(DIR).multiplyScalar(90); sol.castShadow = true; sol.shadow.mapSize.set(4096, 4096); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.035;
  Object.assign(sol.shadow.camera, { left: -50, right: 50, top: 42, bottom: -42, near: 20, far: 170 });
  const tiro = new T.PointLight(0xffa850, 0, 22, 2), fuego = new T.PointLight(0xff7a20, 0, 11, 2); esc.add(tiro, fuego);

  // ---------- materiales PBR: el relieve y la rugosidad salen de la propia textura ----------
  const PBR = { M4_piso: [0.78, 0, 1.1], M4_asfalto: [0.9, 0, 1.3], M4_liso: [0.6, 0, 0], M4_puestos: [0.72, 0, 0.9], M4_chapa: [0.42, 0.55, 1.2], M4_tela: [0.95, 0, 0.5], M4_pared: [0.93, 0, 1.4], M4_fachadas: [0.82, 0, 1.0], V_bus: [0.42, 0.15, 0.5] };
  const mapas = new Map();
  function relieve(tx) {
    if (mapas.has(tx)) return mapas.get(tx);
    const im = tx.image, R = Math.min(512, im.width || 512), c = document.createElement('canvas'); c.width = c.height = R; const g = c.getContext('2d'); g.drawImage(im, 0, 0, R, R);
    const s = g.getImageData(0, 0, R, R).data, L = new Float32Array(R * R); for (let i = 0; i < L.length; i++) L[i] = (s[i * 4] * 0.3 + s[i * 4 + 1] * 0.59 + s[i * 4 + 2] * 0.11) / 255;
    const nm = g.createImageData(R, R), ro = g.createImageData(R, R);
    for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) {
      const i = y * R + x, l = L[y * R + (x + R - 1) % R], r = L[y * R + (x + 1) % R], u = L[((y + R - 1) % R) * R + x], d = L[((y + 1) % R) * R + x];
      const nx = (l - r) * 2.2, ny = (d - u) * 2.2, k = 1 / Math.hypot(nx, ny, 1), j = i * 4;
      nm.data[j] = (nx * k * 0.5 + 0.5) * 255; nm.data[j + 1] = (ny * k * 0.5 + 0.5) * 255; nm.data[j + 2] = (k * 0.5 + 0.5) * 255; nm.data[j + 3] = 255;
      ro.data[j] = ro.data[j + 2] = 255; ro.data[j + 1] = 255 * Math.min(1, 0.72 + (1 - L[i]) * 0.38); ro.data[j + 3] = 255;
    }
    const hace = q => { const k = document.createElement('canvas'); k.width = k.height = R; k.getContext('2d').putImageData(q, 0, 0); const t = guarda(new T.CanvasTexture(k)); t.wrapS = tx.wrapS; t.wrapT = tx.wrapT; t.flipY = tx.flipY; t.anisotropy = 4; return t; };
    const o = { n: hace(nm), r: hace(ro) }; mapas.set(tx, o); return o;
  }
  const texs = new Map(), aLineal = tx => { if (!texs.has(tx)) { const t = guarda(tx.clone()); t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.needsUpdate = true; texs.set(tx, t); } return texs.get(tx); };
  const mats = new Map(), U = { tRef: { value: null }, mRef: { value: new T.Matrix4() }, kRef: { value: 1 }, seg: { value: 0 } };
  function material(m) {
    if (mats.has(m)) return mats.get(m);
    const q = guarda(m.clone()), p = PBR[m.name] || (m.map ? [0.6, 0.1, 0.4] : [0.34, 0.2, 0]); mats.set(m, q);
    if (q.color) q.color.convertSRGBToLinear();
    if (!q.isMeshStandardMaterial) return q;
    q.roughness = p[0]; q.metalness = p[1]; q.envMapIntensity = 0.75;
    if (m.map) { q.map = aLineal(m.map); if (p[2] && m.map.image) { const r = relieve(m.map); q.normalMap = r.n; q.roughnessMap = r.r; q.normalScale = new T.Vector2(p[2], p[2]); } }
    if (m.name === 'M4_sombra') { q.opacity = 0.45; q.envMapIntensity = 0; }
    if (m.name === 'M4_piso' || m.name === 'M4_asfalto') charcos(q, m.name === 'M4_asfalto' ? 0.03 : 0);
    return q;
  }
  // los charcos: donde el piso junta agua queda liso, oscuro y refleja lo que tiene arriba
  function charcos(q, mas) {
    q.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = 'varying vec3 vCh;varying vec4 vRf;uniform mat4 mRef;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 chW=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nchW=instanceMatrix*chW;\n#endif\nchW=modelMatrix*chW;vCh=chW.xyz;vRf=mRef*chW;');
      s.fragmentShader = `varying vec3 vCh;varying vec4 vRf;uniform sampler2D tRef;uniform float kRef,seg;
        float hC(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float nC(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hC(i),hC(i+vec2(1,0)),f.x),mix(hC(i+vec2(0,1)),hC(i+1.),f.x),f.y);}
        ` + s.fragmentShader
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          float chN=nC(vCh.xz*.23+3.7)*.62+nC(vCh.xz*.71)*.27+nC(vCh.xz*2.9)*.11,chA=step(vCh.y,.03)*smoothstep(${(0.6 - mas).toFixed(3)},${(0.645 - mas).toFixed(3)},chN),chH=step(vCh.y,.03)*smoothstep(${(0.49 - mas).toFixed(3)},${(0.61 - mas).toFixed(3)},chN);
          diffuseColor.rgb*=1.-.32*chH-.28*chA;roughnessFactor=mix(roughnessFactor*(1.-.35*chH),.05,chA);`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),chA*.97));')
        .replace('#include <tonemapping_fragment>', `vec3 chV=normalize(cameraPosition-vCh);float chF=.05+.95*pow(1.-clamp(chV.y,0.,1.),4.);
          vec2 chO=(vec2(nC(vCh.xz*7.+seg*.6),nC(vCh.xz*7.-seg*.5+9.))-.5)*.012;vec3 chR=texture2D(tRef,vRf.xy/vRf.w+chO).rgb;
          gl_FragColor.rgb=mix(gl_FragColor.rgb,min(chR,vec3(6.)),kRef*(chA*clamp(chF+.1,0.,.92)+(1.-chA)*chH*chF*.22));\n#include <tonemapping_fragment>`);
    };
    q.customProgramCacheKey = () => 'charco' + mas;
  }

  // ---------- piezas repetidas: cada una se manda una sola vez a la placa ----------
  const porPieza = new Map(); for (const p of lista) { if (!porPieza.has(p[0])) porPieza.set(p[0], []); porPieza.get(p[0]).push(p); }
  const O = new T.Object3D(), mm = new T.Matrix4(), suelos = [];
  const instancias = (geo, mat, ms, sombra) => { const I = guarda(new T.InstancedMesh(geo, mat, ms.length)); ms.forEach((m, i) => I.setMatrixAt(i, m)); I.frustumCulled = false; I.castShadow = I.receiveShadow = !!sombra; esc.add(I); return I; };
  for (const [n, L] of porPieza) {
    const raiz = piezas[n]; raiz.updateMatrixWorld(true); const inv = new T.Matrix4().copy(raiz.matrixWorld).invert(), partes = []; raiz.traverse(o => { if (o.isMesh) partes.push(o); });
    const donde = L.map(p => { O.position.set(p[1], p[2], p[3]); O.rotation.set(0, p[4] || 0, 0); if (p[5]) O.scale.set(p[5][0], p[5][1], p[5][2]); else O.scale.set(1, 1, 1); O.updateMatrix(); return O.matrix.clone(); });
    for (const o of partes) {
      const loc = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld), I = instancias(o.geometry, material(o.material), donde.map(d => new T.Matrix4().multiplyMatrices(d, loc)), true);
      if (n === 'Suelo') { I.castShadow = false; suelos.push(I); }
      if (n === 'Sombra_piso') { I.castShadow = false; I.receiveShadow = false; suelos.push(I); }
    }
  }
  await respiro();
  // autos, bus y carteles: los mismos objetos del juego, pasados a color real
  autos.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.material = Array.isArray(o.material) ? o.material.map(material) : material(o.material); });
  esc.add(autos);
  autos.traverse(o => { if (o.isMesh && Array.isArray(o.material)) for (const m of o.material) if (m.map && m.emissive) { m.map = aLineal(m.map); m.emissive.set('#ffffff'); m.emissiveMap = m.map; m.emissiveIntensity = 0.16; m.color.setScalar(0.62); } });
  const afuera = new T.Mesh(guarda(new T.PlaneGeometry(600, 600)), guarda(new T.MeshStandardMaterial({ color: '#4a4238', roughness: 1 }))); afuera.rotation.x = -Math.PI / 2; afuera.position.y = -0.06; esc.add(afuera);

  // ---------- luces que brillan: tubos bajo cada techo y foquitos colgados sobre los pasillos ----------
  const tubos = [], focos = [], cen = lista.filter(p => /^Puestos_/.test(p[0]));
  for (const p of cen) for (const dz of [-1.5, 1.5]) tubos.push(new T.Matrix4().makeTranslation(p[1], 2.56, p[3] + dz));
  for (const p of lista) if (p[0] === 'Banderines') for (let i = 0; i < 7; i++) { const u = (i + 0.5) / 7 - 0.5, y = 2.52 + u * u * 0.9; focos.push(p[4] ? new T.Matrix4().makeTranslation(p[1] + 0.12, y, p[3] + u * 2.3) : new T.Matrix4().makeTranslation(p[1] + u * 2.3, y, p[3] + 0.12)); }
  instancias(guarda(new T.BoxGeometry(1.15, 0.035, 0.05)), guarda(new T.MeshBasicMaterial({ color: new T.Color(3.4, 3.2, 2.7) })), tubos);
  if (focos.length) instancias(guarda(new T.SphereGeometry(0.04, 8, 6)), guarda(new T.MeshBasicMaterial({ color: new T.Color(5.2, 3.1, 1.3) })), focos);
  // ---------- basurita del mercado: papeles, cartones y hojas al azar, siempre en los mismos lugares ----------
  { const ms = [], cs = [], pal = ['#d8cfb8', '#b98d58', '#8c6a3c', '#6f7a3a', '#c9c4bb', '#a8452f'];
    for (let k = 0; k < 4000 && ms.length < 620; k++) {
      const x = (rnd() * 2 - 1) * (S - 1), z = (rnd() * 2 - 1) * (S - 1); if (W.choca(M, x, 0, z, 0.3)) continue;
      const e = 0.05 + rnd() * rnd() * 0.2; O.position.set(x, 0.014 + rnd() * 0.012, z); O.rotation.set(-Math.PI / 2 + (rnd() - 0.5) * 0.3, 0, rnd() * 6.28); O.rotation.order = 'XYZ'; O.scale.set(e, e * (0.5 + rnd() * 0.8), 1); O.updateMatrix(); ms.push(O.matrix.clone()); cs.push(new T.Color(pal[rnd() * pal.length | 0]).convertSRGBToLinear());
    }
    O.rotation.set(0, 0, 0); O.scale.set(1, 1, 1);
    const I = instancias(guarda(new T.PlaneGeometry(1, 1)), guarda(new T.MeshStandardMaterial({ roughness: 0.95, side: T.DoubleSide })), ms); I.receiveShadow = true; cs.forEach((c, i) => I.setColorAt(i, c)); suelos.push(I); }

  // ---------- pasadas: escena HDR, reflejo, rayos de sol, brillo y color final ----------
  const HF = { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false };
  const blanco = (o = {}) => new T.WebGLRenderTarget(4, 4, Object.assign({}, HF, { depthBuffer: false }, o));
  const RP = new T.WebGLMultisampleRenderTarget(4, 4, Object.assign({}, HF)); RP.samples = 4; RP.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
  const RR = blanco({ depthBuffer: true }), RV = blanco(), B = [0, 1, 2].map(() => [blanco(), blanco()]); [RP, RR, RV, ...B.flat()].forEach(guarda);
  U.tRef.value = RR.texture;
  const quad = new T.Mesh(guarda(new T.PlaneGeometry(2, 2))), qe = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qe.add(quad);
  const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const pasada = (fs, u, x) => guarda(new T.ShaderMaterial(Object.assign({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false }, x)));
  const claro = pasada('varying vec2 v;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);vec3 s=min(texture2D(t,v+o*px).rgb,vec3(9.));c+=s*smoothstep(1.05,2.,max(s.r,max(s.g,s.b)));}gl_FragColor=vec4(c*.25,1.);}', { t: { value: null }, px: { value: new T.Vector2() } });
  const borra = pasada('varying vec2 v;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+px*1.385).rgb+texture2D(t,v-px*1.385).rgb)*.316;c+=(texture2D(t,v+px*3.231).rgb+texture2D(t,v-px*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}', { t: { value: null }, px: { value: new T.Vector2() } });
  const uV = { tD: { value: RP.depthTexture }, tS: { value: null }, mS: { value: sol.shadow.matrix }, mI: { value: new T.Matrix4() }, ojo: { value: new T.Vector3() }, sol: { value: DIR } };
  const rayos = [10, 16, 26].map(N => pasada(`#include <packing>
    varying vec2 v;uniform sampler2D tD,tS;uniform mat4 mS,mI;uniform vec3 ojo,sol;
    void main(){vec4 p=mI*vec4(v*2.-1.,texture2D(tD,v).r*2.-1.,1.);vec3 d=p.xyz/p.w-ojo;float L=length(d);d/=L;L=min(L,46.);
      float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),dl=L/${N}.,a=0.;
      for(int i=0;i<${N};i++){vec3 q=ojo+d*(float(i)+j)*dl;vec4 s=mS*vec4(q,1.);s.xyz/=s.w;
        float luz=(s.x<0.||s.x>1.||s.y<0.||s.y>1.)?1.:step(s.z-.0012,unpackRGBAToDepth(texture2D(tS,s.xy)));a+=luz*(.35+.65*exp(-max(q.y,0.)*.22))*dl;}
      float c=dot(d,sol),h=.16+.84*pow(max(c*.5+.5,0.),5.);gl_FragColor=vec4(vec3(1.,.8,.55)*a*h*.0125,1.);}`, uV));
  const fin = pasada(`varying vec2 v;uniform sampler2D t,tD,tV,b0,b1,b2;uniform vec2 px;
    vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){float z=texture2D(tD,v).r;vec3 c=texture2D(t,v).rgb;
      vec3 r=texture2D(tV,v).rgb*.28+(texture2D(tV,v+px*vec2(1.5,.5)).rgb+texture2D(tV,v+px*vec2(-1.5,-.5)).rgb+texture2D(tV,v+px*vec2(-.5,1.5)).rgb+texture2D(tV,v+px*vec2(.5,-1.5)).rgb)*.18;
      c+=r+texture2D(b0,v).rgb*.3+texture2D(b1,v).rgb*.24+texture2D(b2,v).rgb*.2;
      c=aces(c*.86);
      float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.12);                         // más color
      c*=mix(vec3(.93,1.,1.07),vec3(1.05,1.,.93),smoothstep(.08,.75,l));                      // sombras frías, luces cálidas
      c=mix(c,c*c*(3.-2.*c),.16);                                                             // contraste
      vec2 q=v-.5;c*=1.-dot(q,q)*.38;                                                        // bordes más oscuros
      c=pow(clamp(c,0.,1.),vec3(1./2.2));c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
      gl_FragColor=vec4(c,1.);gl_FragDepthEXT=z;}`, { t: { value: RP.texture }, tD: { value: RP.depthTexture }, tV: { value: RV.texture }, b0: { value: B[0][0].texture }, b1: { value: B[1][0].texture }, b2: { value: B[2][0].texture }, px: { value: new T.Vector2() } }, { depthTest: true, depthWrite: true, depthFunc: T.AlwaysDepth, extensions: { fragDepth: true } });
  const pasa = (m, a) => { quad.material = m; ren.setRenderTarget(a); ren.render(qe, qc); };

  // reflejo plano: la escena vista desde abajo del piso, como un espejo
  const cR = new T.PerspectiveCamera(), v1 = new T.Vector3(), v2 = new T.Vector3(), pl = new T.Plane(), p4 = new T.Vector4(), q4 = new T.Vector4(), sesgo = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  function espejo(cam, conGente) {
    v1.setFromMatrixPosition(cam.matrixWorld); v2.set(0, 0, -1).transformDirection(cam.matrixWorld).add(v1); cR.up.set(0, 1, 0).transformDirection(cam.matrixWorld);
    cR.up.y *= -1; v1.y *= -1; v2.y *= -1; cR.position.copy(v1); cR.lookAt(v2); cR.near = cam.near; cR.far = cam.far; cR.updateMatrixWorld(); cR.projectionMatrix.copy(cam.projectionMatrix);
    U.mRef.value.copy(sesgo).multiply(cR.projectionMatrix).multiply(cR.matrixWorldInverse);
    // se corta justo en el piso para que no aparezca lo de abajo
    pl.set(v2.set(0, 1, 0), 0.01).applyMatrix4(cR.matrixWorldInverse); p4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const e = cR.projectionMatrix.elements;
    q4.set((Math.sign(p4.x) + e[8]) / e[0], (Math.sign(p4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); p4.multiplyScalar(2 / p4.dot(q4)); e[2] = p4.x; e[6] = p4.y; e[10] = p4.z + 1; e[14] = p4.w;
    for (const s of suelos) s.visible = false; afuera.visible = false;
    ren.setRenderTarget(RR); ren.clear(); ren.render(esc, cR); if (conGente) ren.render(juego, cR);
    for (const s of suelos) s.visible = true; afuera.visible = true;
  }
  let W0 = 0, H0 = 0, nv = -1, cal = nivel; const tam = new T.Vector2();
  function medidas() {
    ren.getDrawingBufferSize(tam); if (tam.x === W0 && tam.y === H0 && nv === cal) return; W0 = tam.x; H0 = tam.y; nv = cal;
    const s = (r, k) => r.setSize(Math.max(2, W0 * k | 0), Math.max(2, H0 * k | 0)); s(RP, 1); s(RR, [0.25, 0.4, 0.6][cal]); s(RV, [0.33, 0.5, 0.5][cal]); B.forEach((b, i) => b.forEach(r => s(r, 0.25 / (1 << i))));
    fin.uniforms.px.value.set(1 / RV.width, 1 / RV.height);
  }
  const pon = q => { ren.shadowMap.enabled = q.on; ren.shadowMap.type = q.tipo; ren.shadowMap.autoUpdate = q.auto; };
  const yo = {
    id: 'c_mercado4', hd: true, esc, DIR, oscuro() { },
    calidad(n) { if (n != null) cal = Math.max(0, Math.min(2, n)); return cal; },
    tick(seg) { U.seg.value = seg % 1000; fuego.intensity = luz.fuego.visible ? luz.fuego.intensity * 2 : 0; fuego.position.copy(luz.fuego.position); },
    luz(f, p) { tiro.intensity = f; if (f && p) tiro.position.copy(p); },
    render(cam, dibuja) {
      const a = [ren.outputEncoding, ren.toneMapping]; ren.outputEncoding = T.LinearEncoding; ren.toneMapping = T.NoToneMapping;
      try {
        medidas(); cam.updateMatrixWorld(); espejo(cam, cal > 0);
        ren.setRenderTarget(RP); ren.clear(); ren.render(esc, cam);
        uV.tS.value = sol.shadow.map.texture; uV.ojo.value.setFromMatrixPosition(cam.matrixWorld); uV.mI.value.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse); pasa(rayos[cal], RV);
        claro.uniforms.t.value = RP.texture; claro.uniforms.px.value.set(1 / W0, 1 / H0); pasa(claro, B[0][0]);
        for (let i = 0; i < 3; i++) { const [x, y] = B[i]; borra.uniforms.t.value = i ? B[i - 1][0].texture : x.texture; borra.uniforms.px.value.set(1 / y.width, 0); pasa(borra, y); borra.uniforms.t.value = y.texture; borra.uniforms.px.value.set(0, 1 / x.height); pasa(borra, x); }
        pasa(fin, null);
      } finally { ren.setRenderTarget(null); [ren.outputEncoding, ren.toneMapping] = a; }
      if (dibuja) dibuja();
    },
    soltar() { if (sol.shadow.map) sol.shadow.map.dispose(); RP.depthTexture.dispose(); autos.traverse(o => { if (o.geometry && o.userData.propio) o.geometry.dispose(); }); for (const x of suelto) x.dispose(); pon(antes); },
  };
  pon({ on: true, tipo: T.PCFSoftShadowMap, auto: false }); ren.shadowMap.needsUpdate = true; ren.clear(); yo.render(cam);   // primer dibujo todavía con el cartel de carga puesto
  return yo;
} };
