/* Ruinas Jesuíticas: arma el dibujo del mapa dentro del juego. Se descarga solo al elegir el mapa y solo en computadoras.
   RuinasEscena.armar({ T, W, ren, M, datos, hd }) -> { grupo, tick(seg, cam), render(cam, juego), luz(fuerza, donde), soltar() }
   normal: el grupo va en la escena del juego.  hd: escena aparte (lujo) y el juego se dibuja encima con la misma profundidad. */
const RuinasEscena = { async armar({ T, ren, M, datos, hd }) {
  const lee = b => new Promise((si, no) => new T.GLTFLoader().parse(b, '', si, no));
  const [g, pz, ca] = await Promise.all([datos.ruinas, datos.piezas, datos.cajon].map(lee));
  const esc = hd ? new T.Scene() : new T.Group();
  const plano = o0 => o0.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) { if ('metalness' in m && m.metalness > 0.3) { m.metalness = 0; m.roughness = 1; } if (m.map) { m.map.encoding = T.LinearEncoding; m.map.anisotropy = 8; m.map.needsUpdate = true; } } });
  [g, pz, ca].forEach(q => plano(q.scene));
  if (!hd) { const vi = new Set(); ca.scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (!vi.has(m)) { vi.add(m); m.color.convertLinearToSRGB(); } }); }
  const PZ = {}; pz.scene.traverse(o => { if (o.isMesh) PZ[o.name] = o; });
  const ARB = ArbolesViento.crear(T, RUINAS, PZ); esc.add(ARB.grupo);
  g.scene.traverse(o => { if (!o.isMesh) return; const n = o.material.name; if (n === 'Tierra') o.renderOrder = 1; if (n === 'Sombras') o.renderOrder = 2; if (n === 'Matas') ARB.pasto(o); });
  esc.add(g.scene);
  const pone = (k, x, y, z, ry) => { const m = PZ[k].clone(); m.position.set(x, y, z); m.rotation.y = ry || 0; esc.add(m); };
  ca.scene.updateMatrixWorld(true); const cb = new T.Box3().setFromObject(ca.scene), cs = cb.getSize(new T.Vector3()), cc = cb.getCenter(new T.Vector3());
  const cajon = (x, y, z, h) => { const p = new T.Group(), c = ca.scene.clone(); c.position.sub(new T.Vector3(cc.x, cb.min.y, cc.z)); p.add(c); p.scale.setScalar(h / cs.y); p.position.set(x, y, z); esc.add(p); };
  let n = 0;
  RUINAS.piezas((t, x, z, w, d, h, y) => { n++; if (t === 'cajon') cajon(x, y, z, h); else if (t === 'cruz' || t === 'estatua') pone(t, x, y, z); else if (t === 'tumba') pone(t, x, y, z + 0.72); else if (t === 'campana') pone(t, x, 5.9, z); else if (t === 'escombro') pone('escombros', x, -0.24, z, (w < d ? Math.PI / 2 : 0) + (n % 2) * Math.PI); });
  const tirar = q => { const ms = new Set(); q.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.dispose && o.isInstancedMesh) o.dispose(); if (o.material) [].concat(o.material).forEach(m => ms.add(m)); if (o.customDepthMaterial) ms.add(o.customDepthMaterial); });
    for (const m of ms) { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); } };
  if (!hd) {
    const lejos = new T.Mesh(new T.CircleGeometry(230, 48), new T.MeshLambertMaterial({ color: '#8c9f56' })); lejos.rotation.x = -Math.PI / 2; lejos.position.y = -0.06; esc.add(lejos);
    return { hd, grupo: esc, tick: s => ARB.tick(s), luz() { }, soltar() { tirar(esc); } };
  }
  const antes = { on: ren.shadowMap.enabled, tipo: ren.shadowMap.type, auto: ren.shadowMap.autoUpdate };
  const sol = new T.DirectionalLight(0xffffff, 1), cielo = new T.HemisphereLight(0xffffff, 0x888888, 1), tiro = new T.PointLight(0xffa850, 0, 22, 2); esc.add(sol, sol.target, cielo, tiro);
  const L = LujoRuinas.aplicar({ T, r: ren, escena: esc, mapa: M, ruinas: g.scene, arboles: ARB, sol, cielo });
  // el juego trabaja en color "de pantalla": al dibujarlo en la imagen de alta calidad se pasa a lineal con una gamma al revés
  const encima = juego => P => { const e = P.texture.encoding, gf = ren.gammaFactor; P.texture.encoding = T.GammaEncoding; ren.gammaFactor = 1 / 2.2; try { juego(); } finally { P.texture.encoding = e; ren.gammaFactor = gf; } };
  return { hd, esc, DIR: L.DIR, tick: (s, cam) => L.tick(s, cam), render: (cam, juego) => L.render(cam, encima(juego)), luz(f, p) { tiro.intensity = f; if (f && p) tiro.position.copy(p); },
    soltar() { L.soltar(); if (sol.shadow.map) sol.shadow.map.dispose(); tirar(esc); ren.shadowMap.enabled = antes.on; ren.shadowMap.type = antes.tipo; ren.shadowMap.autoUpdate = antes.auto; } };
} };
