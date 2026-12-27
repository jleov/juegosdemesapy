/* Playa de Contenedores dentro del juego. Se descarga sola al elegir el mapa y solo en computadoras.
   PlayaEscena.armar({ T, ren, datos, luz, niebla, cam, noche }) -> { hd, tick(seg, cam), render(cam, juego), luz(fuerza, donde), oscuro(si), soltar() }
   El mapa va en su propia escena, en color real (lineal + ACES); el juego se dibuja encima, con la misma profundidad. */
const PlayaEscena = { async armar({ T, ren, datos, luz, niebla, cam, noche }) {
  const antes = { on: ren.shadowMap.enabled, tipo: ren.shadowMap.type, auto: ren.shadowMap.autoUpdate };
  // se anotan los reflejos que arma el dibujo, para poder soltar su memoria al salir
  const suelto = [], T2 = Object.create(T, { PMREMGenerator: { value: function (r) { const p = new T.PMREMGenerator(r), f = p.fromScene; suelto.push(p); p.fromScene = (...a) => { const q = f.apply(p, a); suelto.push(q); return q; }; return p; } } });
  const esc = new T.Scene(), url = URL.createObjectURL(new Blob([datos.piezas]));
  let P; try { P = crearPlaya(T2, esc, ren, { glb: url }); await P.listo; } finally { URL.revokeObjectURL(url); }
  // el cielo va siempre al fondo, aunque la distancia de dibujo sea corta
  P.cielo.material.vertexShader = 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}'; P.cielo.material.needsUpdate = true; P.cielo.frustumCulled = false; P.cielo.renderOrder = -10;
  const cieloL = esc.children.find(o => o.isHemisphereLight), dia = { fog: esc.fog, cielo: cieloL.intensity, sol: P.sol.intensity, colC: cieloL.color.clone(), colP: cieloL.groundColor.clone(), colS: P.sol.color.clone() };
  const tiro = new T.PointLight(0xffa850, 0, 22, 2), fuego = new T.PointLight(0xff7a20, 0, 11, 2), lin = new T.SpotLight(0xfff3d6, 0, 38, 0.42, 0.45, 1.3); esc.add(tiro, fuego, lin, lin.target);
  const mats = new Map(); esc.traverse(o => { if (o.material) for (const m of [].concat(o.material)) if ('envMapIntensity' in m) mats.set(m, m.envMapIntensity); });
  const nocheF = new T.Fog('#000103', 4, 34); let osc = false, envK = 1; const v = new T.Vector3();
  const reflejo = k => { if (k !== envK) { envK = k; mats.forEach((b, m) => { m.envMapIntensity = b * k; }); } };
  const conf = { on: true, tipo: T.PCFSoftShadowMap, auto: false };
  const pon = q => { ren.shadowMap.enabled = q.on; ren.shadowMap.type = q.tipo; ren.shadowMap.autoUpdate = q.auto; };
  const yo = {
    id: 'playa', hd: true, esc, DIR: new T.Vector3(-26, 38, 21).normalize(),
    oscuro(si) {
      osc = si; P.cielo.visible = !si; esc.fog = si ? nocheF : dia.fog; lin.visible = si;
      if (si) { cieloL.color.set('#26345c'); cieloL.groundColor.set('#0b0a08'); P.sol.color.set('#33476f'); }
      else { cieloL.color.copy(dia.colC); cieloL.groundColor.copy(dia.colP); P.sol.color.copy(dia.colS); cieloL.intensity = dia.cielo; P.sol.intensity = dia.sol; reflejo(1); }
    },
    tick() {
      fuego.intensity = luz.fuego.visible ? luz.fuego.intensity * 2 : 0; fuego.position.copy(luz.fuego.position);
      if (!osc) return;
      const f = niebla(), k = luz.cielo.intensity; if (f) { nocheF.near = f.near; nocheF.far = f.far; }   // con la mira nocturna del francotirador se ve más lejos
      cieloL.intensity = k * 5; P.sol.intensity = luz.sol.intensity * 2.4; reflejo(Math.min(0.3, k * 0.5));
      luz.linterna.getWorldPosition(lin.position); luz.linterna.target.getWorldPosition(lin.target.position); lin.target.updateMatrixWorld(); lin.intensity = luz.linterna.intensity * 1.6;
    },
    render(cam, juego) {
      const a = [ren.outputEncoding, ren.toneMapping, ren.toneMappingExposure];
      ren.outputEncoding = T.sRGBEncoding; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 0.95;
      try { ren.render(esc, cam); } finally { [ren.outputEncoding, ren.toneMapping, ren.toneMappingExposure] = a; }
      if (juego) juego();
    },
    luz(f, p) { tiro.intensity = f; if (f && p) tiro.position.copy(p); },
    soltar() {
      const ms = new Set(); esc.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material) [].concat(o.material).forEach(m => ms.add(m)); });
      for (const m of ms) { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); }
      if (P.sol.shadow.map) P.sol.shadow.map.dispose(); suelto.forEach(q => q.dispose()); pon(antes);
    },
  };
  pon(conf); ren.shadowMap.needsUpdate = true; yo.oscuro(noche); yo.tick(); yo.render(cam);   // primer dibujo todavía con el cartel de carga puesto
  return yo;
} };
