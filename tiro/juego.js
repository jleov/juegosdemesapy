/* =====================================================================
   Tiro Guasu — lo que se ve y se toca: el mundo en 3D (Three.js), tu
   jugador en primera persona, las armas, los controles (PC y celular),
   el sonido y los carteles (vida, balas, bajas, tabla).
   La sala (sala.js) es la que manda: acá se mueve uno y se avisa cada tiro.
   index.html lo usa con: Juego.conectar({...}), entrar(S), estado(S), msg(m), salir()
   ===================================================================== */
(function () {
  'use strict';
  const W = window.TiroMundo, F = W.F, A = W.ARMAS, T = window.THREE;
  const $ = s => document.querySelector(s);
  const tactil = () => matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CAMIS = ['#d52b1e', '#0038a8', '#f1c40f', '#27ae60', '#8e44ad', '#e67e22', '#16a085', '#ff6fb1', '#ecf0f1', '#34495e'];
  const TEAM = { r: '#d52b1e', a: '#1d4fd8' };
  const CAMIS_TXT = ['#ff7a6e', '#7fa8ff', '#f1c40f', '#4cd47f', '#c18be0', '#ffa24d', '#3fd1b4', '#ff8fc4', '#ffffff', '#a9b8c9'];
  const CIELO = { mercado: ['#9fd3ff', '#8d8a84', 'baldosa'], puerto: ['#b9d3e8', '#5b5e63', 'asfalto'], chaco: ['#cfe2ef', '#b87444', 'tierra'], laberinto: ['#cfe6d2', '#6f9a52', 'cesped'], estadio: ['#bcd4ea', '#ffffff', 'estadio'], ruinas: ['#cfe2ef', '#8c9f56', 'cesped'], playa: ['#b9a68e', '#8f8b84', 'ruido'] };
  const J = window.Juego = {};
  const luz = {};   // luces de la escena (de día o de noche)
  let noche = false, linternaOn = true;
  let C = null;                 // {send, S(), me(), obs(), toast}
  let ren, scene, cam, vmScene, vmCam, mapaId = null, mapGroup = null, activo = false, raf = 0, last = 0;
  const remotos = new Map();
  const yo = { s: null, ry: 0, rx: 0, alive: false, hp: 100, w: 'fusil', prim: 'fusil', ammo: {}, reloadT: 0, reloadOf: 0, nextFire: 0, aimK: 0, kick: 0, bloom: 0, eye: 1.55, deadAt: 0, killer: null, mvT: 0, latch: false, bob: 0 };
  const inp = { keys: new Set(), fire: false, aim: false, mx: 0, mz: 0, jumpQ: false, crouchT: false, tabla: false };
  let sens = store.get('tg_sens', 1), tsens = store.get('tg_tsens', 1), fovBase = store.get('tg_fov', 80), aimToggle = store.get('tg_aimtog', false);
  let mira = 0;   // espectador: a quién se mira
  // ---------- calidad de los gráficos ----------
  let graf = store.get('tg_graf', 'auto'), fpsLim = +store.get('tg_fpslim', 0) || 0, verFps = store.get('tg_verfps', false);
  const dpr = () => devicePixelRatio || 1;
  const GQ = {
    bajo:  { pr: () => 0.6, dist: 65, efx: 0.35, luces: false },
    medio: { pr: () => Math.min(dpr(), 0.9), dist: 110, efx: 0.7, luces: true },
    alto:  { pr: () => Math.min(dpr(), 1.5), dist: 160, efx: 1, luces: true },
    ultra: { pr: () => Math.min(dpr(), 2), dist: 260, efx: 1, luces: true },
    auto:  { pr: () => Math.min(dpr(), 1.25), dist: 140, efx: 0.85, luces: true },
  };
  const gq = () => GQ[graf] || GQ.auto;
  const quiereAA = () => graf === 'ultra' || ((graf === 'alto' || graf === 'auto') && !tactil());
  let escala = 1, fogVisto = 0, fpsN = 0, fpsT = 0, fpsVal = 60, autoSum = 0, autoN = 0, lastDraw = 0;
  // ¿el navegador usa la placa de video? si no, el 3D lo hace el procesador y anda lento
  function sinPlaca() {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl', { failIfMajorPerformanceCaveat: true });
      if (!gl) return !!document.createElement('canvas').getContext('webgl');
      const inf = gl.getExtension('WEBGL_debug_renderer_info');
      const r = inf ? String(gl.getParameter(inf.UNMASKED_RENDERER_WEBGL)) : '';
      const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(r);
    } catch (e) { return false; }
  }
  function avisoPlaca() {
    if (avisoPlaca.r == null) avisoPlaca.r = sinPlaca();
    if (!avisoPlaca.r) return;
    const nav = navigator.brave ? 'brave' : /Edg\//.test(navigator.userAgent) ? 'edge' : /OPR\//.test(navigator.userAgent) ? 'opera' : 'chrome';
    const dir = nav === 'edge' ? 'edge://settings/system' : nav === 'opera' ? 'opera://settings/system' : nav + '://settings/system';
    const el = $('#gpuAviso'); el.classList.remove('hidden');
    el.innerHTML = '⚠️ <b>Tu navegador no está usando la placa de video</b>, por eso el juego anda lento aunque bajes los gráficos.<br>Para arreglarlo: escribí <code>' + dir + '</code> en la barra de direcciones, prendé <b>“Usar aceleración de gráficos cuando esté disponible”</b> y tocá <b>Reiniciar</b>.';
    if (!avisoPlaca.dicho) { avisoPlaca.dicho = true; setTimeout(() => aviso('⚠️ Tu navegador no usa la placa de video', 'Abrí ⚙️ Ajustes para ver cómo arreglarlo'), 1500); }
  }
  function aplicarGraf() {
    if (!ren) return;
    const q = gq(); escala = q.pr(); ren.setPixelRatio(escala); medir();
    for (const k of ['boom', 'fuego', 'destello']) if (luz[k]) luz[k].visible = q.luces;
    if (EF) EF.op.cantidad = cuantoEf(); if (EFV) EFV.op.cantidad = cuantoEf();
    fogVisto = 0;
    if (HD_CAMP.includes(mapaId)) { hdLento = false; ruinasVer(); }
  }
  // la niebla corta la vista: lo que queda detrás no se dibuja
  function distTick() {
    if (!scene || scene.fog === fogVisto) return;
    const f = scene.fog; fogVisto = f;
    if (!f) { cam.far = gq().dist + 40; cam.updateProjectionMatrix(); return; }
    if (f.far0 == null) { f.far0 = f.far; f.near0 = f.near; }
    f.far = Math.min(f.far0, gq().dist); f.near = Math.min(f.near0, f.far * 0.45);
    cam.far = f.far + 8; cam.updateProjectionMatrix();
  }
  function fpsTick(t) {
    fpsN++;
    if (!fpsT) fpsT = t;
    if (t - fpsT < 500) return;
    fpsVal = fpsN * 1000 / (t - fpsT); fpsN = 0; fpsT = t;
    const el = $('#fps');
    if (verFps) {
      el.textContent = Math.round(fpsVal) + ' FPS' + (graf === 'auto' ? ' · ' + Math.round(escala / dpr() * 100) + '%' : '');
      const meta = fpsLim || 60; el.className = fpsVal >= meta * 0.85 ? '' : fpsVal >= meta * 0.5 ? 'med' : 'mal';
    } else el.classList.add('hidden');
    // automático: si va lento baja la resolución, si le sobra la sube
    if (graf === 'auto' && !document.hidden) {
      autoSum += fpsVal; autoN++;
      if (autoN >= 4) {
        const prom = autoSum / autoN, meta = Math.min(60, fpsLim || 60), max = GQ.auto.pr();
        autoSum = autoN = 0;
        if (hdFps(prom, meta)) return;
        let n = escala;
        if (prom < meta * 0.75) n = Math.max(0.45, escala - 0.15);
        else if (prom > meta * 0.95) n = Math.min(max, escala + 0.1);
        if (Math.abs(n - escala) > 0.01) { escala = n; ren.setPixelRatio(escala); medir(); }
      }
    }
  }

  // ================= arranque =================
  J.conectar = o => { C = o; };
  function crear() {
    if (ren) return;
    const cv = $('#cv3');
    ren = new T.WebGLRenderer({ canvas: cv, antialias: quiereAA(), powerPreference: 'high-performance' });
    ren.aa = quiereAA();
    escala = gq().pr(); ren.setPixelRatio(escala);
    ren.autoClear = false;
    scene = new T.Scene();
    cam = new T.PerspectiveCamera(fovBase, 1, 0.05, 400); cam.rotation.order = 'YXZ';
    luz.cielo = new T.HemisphereLight(0xe8f0ff, 0x6a5532, 0.8); scene.add(luz.cielo);
    luz.sol = new T.DirectionalLight(0xfff4e0, 0.75); luz.sol.position.set(30, 60, 18); scene.add(luz.sol);
    // linterna del arma (solo de noche) y el fogonazo que ilumina al tirar
    scene.add(cam);
    luz.linterna = new T.SpotLight(0xfff3d6, 0, 38, 0.42, 0.45, 1.3); luz.linterna.position.set(0.2, -0.15, 0);
    luz.linterna.target.position.set(0, -0.3, -10); cam.add(luz.linterna); cam.add(luz.linterna.target);
    luz.destello = new T.PointLight(0xffc870, 0, 14, 2); luz.destello.position.set(0.2, -0.1, -0.6); cam.add(luz.destello);
    luz.boom = new T.PointLight(0xffa040, 0, 22, 2); scene.add(luz.boom);
    luz.fuego = new T.PointLight(0xff7a20, 0, 11, 2); scene.add(luz.fuego);
    vmScene = new T.Scene(); vmCam = new T.PerspectiveCamera(62, 1, 0.01, 10);
    luz.vm1 = new T.HemisphereLight(0xffffff, 0x555555, 1.0); vmScene.add(luz.vm1);
    luz.vm2 = new T.DirectionalLight(0xffffff, 0.5); luz.vm2.position.set(1, 2, 1); vmScene.add(luz.vm2);
    armarVM(); armarEfectos();
    if (modelosListos) { try { armasVM(); } catch (e) { console.warn('armas 3D', e); } }   // si los modelos cargaron antes que la pantalla 3D
    addEventListener('resize', medir); medir();
    aplicarGraf();
    controles();
    for (const k of EXTRA) subirTex(GLB[k]);   // los que se bajaron antes de tener la pantalla 3D
  }
  function medir() {
    if (!ren) return;
    const w = innerWidth, h = innerHeight;
    ren.setSize(w, h, false); cam.aspect = vmCam.aspect = w / h; cam.updateProjectionMatrix(); vmCam.updateProjectionMatrix();
  }

  // ================= texturas =================
  const texCache = {};
  function tex(tipo) {
    if (texCache[tipo]) return texCache[tipo];
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const ruido = (a) => { const im = g.getImageData(0, 0, 128, 128), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * a; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(im, 0, 0); };
    g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, 128, 128);
    if (tipo === 'ladrillo') { g.fillStyle = '#9a9a9a'; for (let y = 0; y < 128; y += 16) { g.fillRect(0, y, 128, 2); for (let x = (y / 16) % 2 ? 0 : 16; x < 128; x += 32) g.fillRect(x, y, 2, 16); } ruido(30); }
    else if (tipo === 'madera') { for (let y = 0; y < 128; y += 21) { g.fillStyle = '#b8b8b8'; g.fillRect(0, y, 128, 2); } for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(120,120,120,.25)'; g.fillRect(0, Math.random() * 128, 128, 1); } ruido(22); }
    else if (tipo === 'chapa') { for (let x = 0; x < 128; x += 10) { g.fillStyle = '#ffffff'; g.fillRect(x, 0, 4, 128); g.fillStyle = '#b4b4b4'; g.fillRect(x + 6, 0, 2, 128); } ruido(14); }
    else if (tipo === 'baldosa') { g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#a8a8a8'; g.fillRect(0, 0, 128, 3); g.fillRect(0, 0, 3, 128); g.fillRect(0, 63, 128, 3); g.fillRect(63, 0, 3, 128); ruido(26); }
    else if (tipo === 'asfalto') { ruido(40); g.fillStyle = 'rgba(255,220,0,.7)'; g.fillRect(0, 60, 128, 6); }
    else if (tipo === 'agua') { g.fillStyle = '#d0d0d0'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(Math.random() * 128, Math.random() * 128, 6 + Math.random() * 14, 1.5); } ruido(10); }
    else if (tipo === 'cesped') { ruido(40); for (let i = 0; i < 500; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(80,80,80,.22)' : 'rgba(255,255,255,.2)'; g.fillRect(Math.random() * 128, Math.random() * 128, 1, 2 + Math.random() * 4); } }
    else if (tipo === 'tierra') { ruido(55); for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(90,60,20,.18)'; g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 6, 0, 7); g.fill(); } }
    else ruido(28);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
    return texCache[tipo] = t;
  }
  const TIPO = { 14: 'ladrillo', 1: 'ladrillo', 2: 'madera', 9: 'madera', 3: 'chapa', 4: 'chapa', 5: 'chapa', 6: 'chapa', 10: 'chapa' };
  const matCache = {};
  function matCaja(c) { return matCache[c] || (matCache[c] = new T.MeshPhongMaterial({ color: W.PAL[c], map: tex(TIPO[c] || 'ruido'), shininess: 6, specular: 0x111111 })); }
  function cajaGeo(w, h, d) {
    const g = new T.BoxGeometry(w, h, d), uv = g.attributes.uv;
    const esc2 = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * esc2[f][0] / 2, uv.getY(i) * esc2[f][1] / 2); }
    return g;
  }

  // ================= el mapa =================
  function cargarMapa(id) {
    if (mapaId === id && mapGroup) return;
    ruinasSoltar();
    if (mapGroup) { scene.remove(mapGroup); mapGroup.traverse(o => o.geometry && o.geometry.dispose()); }
    mapaId = id; kitVe = null; const M = W.mapa(id), cfg = CIELO[id] || M.cielo || CIELO.mercado;
    M.piso = cfg[2]; if (EF) EF.limpiar();
    puertasB = {};
    // reflectores de algunos mapas (la fachada de la Basílica)
    mapGroup = new T.Group();
    for (const [x, y, z, col, it, dist] of (M.luces || [])) { const l = new T.PointLight(col, it, dist, 1.5); l.position.set(x, y, z); mapGroup.add(l); }
    scene.background = new T.Color(cfg[0]); scene.fog = new T.Fog(cfg[0], 45, 150);
    let ft; if (cfg[2] === 'estadio') ft = pisoEstadio(M); else { ft = tex(cfg[2]).clone(); ft.needsUpdate = true; ft.repeat.set(M.S, M.S); }
    const kit = KIT[id] && KITS[id] !== null;   // mapa con piezas propias: lo de abajo se ve solo hasta que cargan (o si no cargan)
    const piso = new T.Mesh(new T.PlaneGeometry(2 * M.S + 2, 2 * M.S + 2), new T.MeshPhongMaterial({ color: cfg[1], map: ft, shininess: 4, specular: 0x0a0a0a }));
    piso.rotation.x = -Math.PI / 2; mapGroup.add(piso);
    // afuera: agua en el puerto, campo en las demás
    const afuera = new T.Mesh(new T.PlaneGeometry(600, 600), new T.MeshLambertMaterial({ color: { puerto: '#3b6f8f', chaco: '#9a7a3e', laberinto: '#4f7a3a', estadio: '#55585e' }[id] || (M.cielo && M.cielo[3]) || '#6f8a52' }));
    afuera.rotation.x = -Math.PI / 2; afuera.position.y = -0.05; mapGroup.add(afuera);
    // partes del piso pintadas (asfalto, arena, agua...)
    for (const [x0, z0, x1, z1, col, tx] of (M.suelos || [])) {
      const t2 = tex(tx || 'ruido').clone(); t2.needsUpdate = true; t2.repeat.set((x1 - x0) / 2, (z1 - z0) / 2);
      const pl = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), new T.MeshPhongMaterial({ color: col, map: t2, shininess: tx === 'agua' ? 60 : 4, specular: tx === 'agua' ? 0x335566 : 0x0a0a0a }));
      pl.rotation.x = -Math.PI / 2; pl.position.set((x0 + x1) / 2, 0.012, (z0 + z1) / 2); mapGroup.add(pl);
    }
    for (const b of M.boxes) {
      if (b[7]) continue;
      const w = b[3] - b[0], h = b[4] - b[1], d = b[5] - b[2];
      const m = new T.Mesh(cajaGeo(w, h, d), matCaja(b[6]));
      m.position.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2); mapGroup.add(m);
    }
    // árboles y cerros de lejos para que no se vea vacío
    const tronco = new T.MeshLambertMaterial({ color: '#6b4a2b' }), copa = new T.MeshLambertMaterial({ color: id === 'chaco' ? '#7d8f3a' : '#3f7d3a' });
    const adentro = id === 'c_bunker' || id === 'c_itaipu';
    for (let i = 0; i < (adentro ? 0 : 40); i++) {
      const a = i / 40 * Math.PI * 2 + Math.random() * 0.1, r = M.S + 10 + Math.random() * 30;
      const x = Math.cos(a) * r, z = Math.sin(a) * r, h = 4 + Math.random() * 6;
      const t1 = new T.Mesh(new T.BoxGeometry(0.6, h, 0.6), tronco); t1.position.set(x, h / 2, z); mapGroup.add(t1);
      const t2 = new T.Mesh(new T.BoxGeometry(3 + Math.random() * 3, 2.5, 3 + Math.random() * 3), copa); t2.position.set(x, h + 1, z); mapGroup.add(t2);
    }
    // bandera paraguaya en un mástil
    const mastil = new T.Mesh(new T.BoxGeometry(0.15, 9, 0.15), new T.MeshLambertMaterial({ color: '#dddddd' })); mastil.position.set(M.S - 3, 4.5, -M.S + 3); mapGroup.add(mastil);
    const bc = document.createElement('canvas'); bc.width = 90; bc.height = 60; const bg = bc.getContext('2d');
    bg.fillStyle = '#d52b1e'; bg.fillRect(0, 0, 90, 20); bg.fillStyle = '#fff'; bg.fillRect(0, 20, 90, 20); bg.fillStyle = '#0038a8'; bg.fillRect(0, 40, 90, 20);
    bg.fillStyle = '#f5c518'; bg.beginPath(); bg.arc(45, 30, 6, 0, 7); bg.fill();
    const band = new T.Mesh(new T.PlaneGeometry(2.4, 1.6), new T.MeshLambertMaterial({ map: new T.CanvasTexture(bc), side: T.DoubleSide }));
    band.position.set(M.S - 3 - 1.25, 8, -M.S + 3); mapGroup.add(band);
    scene.add(mapGroup);
    // objetos 3D: mientras cargan se ven cajas, después los modelos
    propsGroup = null;
    const base = mapGroup.children.filter(o => o !== afuera);
    const objetos = () => {
      if (!(M.props && M.props.length)) return;
      const tipos = [...new Set(M.props.filter(p => !enKit(p)).map(p => p.t))];
      if (tipos.every(t => t in GLBP)) ponerProps(M);
      else { ponerProps(M); Promise.all(tipos.map(cargarProp)).then(() => { if (mapaId === id && mapGroup === mio) ponerProps(M); }); }
    };
    const mio = mapGroup;
    if (!kit) return objetos();
    const poner = () => {
      try { const g = kitJunto(KIT[id](M, KITS[id]), KITS[id]); for (const o of base) { mio.remove(o); o.traverse(q => q.geometry && q.geometry.dispose()); } mio.add(g); kitVe = id; }
      catch (e) { console.warn('piezas del mapa', e); KITS[id] = null; kitVe = null; }
      objetos();
    };
    if (KITS[id]) return poner();
    ponerProps(M);
    cargarKit(id).then(() => { if (mapaId !== id || mapGroup !== mio) return; if (KITS[id]) poner(); else objetos(); });
  }

  // ---------- mapas armados con piezas propias (modelos/mapas/<id>.glb): solo cambia el dibujo, los choques son los de siempre ----------
  const celuGLB = () => matchMedia('(pointer:coarse)').matches ? '_movil' : '';
  const KITS = {}, kitBaja = {}; let kitVe = null;   // KITS[id]: piezas por nombre, o null si no se pudo
  function cargarKit(id) {
    return kitBaja[id] || (kitBaja[id] = bajar('modelos/mapas/' + id + celuGLB() + '.glb?v=70').then(g => {
      if (!g) { delete kitBaja[id]; return; }   // sin conexión: quedan las cajas y se vuelve a probar en la próxima partida
      const P = {}; for (const o of g.scene.children) P[o.name] = o;
      g.scene.traverse(o => { if (o.isMesh) { const m = o.material; if (m.map) m.map.anisotropy = 4; if (m.transparent) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; } } });
      KITS[id] = P;
    }));
  }
  const EN_KIT = { c_mercado4: ['puesto_feria', 'cajon', 'barril', 'basurero', 'televisor', 'ropa', 'barrera', 'feria', 'estante'] };
  const enKit = p => kitVe && kitVe === mapaId && EN_KIT[kitVe].includes(p.t);
  const KIT = {
    c_mercado4(M, P) {   // [pieza, x, y, z, giro, escala]
      const L = [], S = M.S;
      const pon = (n, x, y, z, ry = 0, e) => { if (!P[n]) throw new Error('falta la pieza ' + n); L.push([n, x, y, z, ry, e]); };
      pon('Suelo', 0, 0, 0); pon('Postes', 0, 0, 0); pon('Sombra_piso', 0, 0, 0);
      // cada techo del mapa marca un grupo de cuatro puestos
      const cen = M.boxes.filter(b => Math.abs(b[1] - 2.9) < 0.01 && Math.abs(b[3] - b[0] - 6.6) < 0.01).map(b => [(b[0] + b[3]) / 2, (b[2] + b[5]) / 2, b[6]]);
      cen.forEach(([x, z, c], i) => {
        const k = i + 1; pon('Puestos_' + k % 8, x, 0, z); pon('Techo_' + c + (k % 2 ? '_cartel' : ''), x, 0, z);
        if (P.Banderines && k % 4) {
          if (cen.some(q => q[0] === x + 9 && q[1] === z)) pon('Banderines', x + 4.5, 0, z);
          if (cen.some(q => q[0] === x && q[1] === z - 9)) pon('Banderines', x, 0, z - 4.5, Math.PI / 2);
        }
      });
      // las casas de alrededor
      for (let i = 0; i < 8; i++) { const a = -S + 8.5 * i + 4.25, f = q => 'Fachada_' + ((i + q) % 8 + 1); pon(f(0), a, 0, -S); pon(f(3), -a, 0, S, Math.PI); pon(f(5), -S, 0, -a, Math.PI / 2); pon(f(2), S, 0, a, -Math.PI / 2); }
      for (const b of M.boxes) if (!b[7] && Math.abs(b[4] - 3.2) < 0.01) pon('Muro_' + Math.round(b[3] - b[0]), (b[0] + b[3]) / 2, 0, (b[2] + b[5]) / 2);
      const CJ = ['Cajon_cerrado', 'Cajon_tomates', 'Cajon_naranjas', 'Cajon_gris'], BA = ['Barril_azul', 'Barril_oxido', 'Barril_verde', 'Barril_gris'];
      M.props.forEach((p, i) => {
        const h = p.q * Math.PI / 2, r = i + 1;
        if (p.t === 'puesto_feria') return;
        if (p.t === 'cajon') pon(CJ[r * 7 % 4], p.x, p.y, p.z, h, [p.w, p.h, p.d]);
        else if (p.t === 'barril') pon(BA[r * 3 % 4], p.x, p.y, p.z, 0, [p.w / 0.675, p.h / 1.1, p.d / 0.675]);
        else if (p.t === 'publi') pon('Cartel_' + p.w, p.x, p.y, p.z, h);
        else if (EN_KIT.c_mercado4.includes(p.t)) pon(p.t[0].toUpperCase() + p.t.slice(1), p.x, p.y, p.z, h);
      });
      return L;
    },
  };
  function kitJunto(L, P) {   // todo junto, una malla por material
    const G = new T.Group(), R = new T.Group();
    for (const [n, x, y, z, ry, e] of L) { const o = P[n].clone(true); o.position.set(x, y, z); o.rotation.y = ry; if (e) o.scale.set(e[0], e[1], e[2]); G.add(o); }
    fundir(G, R); return R;
  }
  // ---------- Mercado 4 en calidad alta (mercado_escena.js): solo computadora, con gráficos en Automático, Alto o Ultra ----------
  const HD_CAMP = ['c_mercado4']; let hdLento = false, hdDesde = 0, hdMal = 0;
  const hdQuiere = () => HD_CAMP.includes(mapaId) && !noche && !J.esCelu && !celuGLB() && !hdLento && ['auto', 'alto', 'ultra'].includes(graf) && ren.capabilities.isWebGL2 && !!ren.extensions.get('EXT_color_buffer_float');
  const hdNivel = () => graf === 'ultra' ? 2 : 1;
  let hdBaja = null; const hdJs = () => hdBaja || (hdBaja = bajaJs('mercado_escena.js?v=70').catch(e => { hdBaja = null; throw e; }));
  async function hdArmar(id) {
    const M = W.mapa(id), otros = M.props.filter(p => !EN_KIT[id].includes(p.t));
    await Promise.all([cargarKit(id), hdJs(), ...[...new Set(otros.map(p => p.t))].map(cargarProp)]);
    if (!KITS[id]) throw new Error('sin piezas');
    const autos = new T.Group();
    for (const p of otros) {
      const piv = new T.Group(); piv.rotation.y = p.q * Math.PI / 2; piv.position.set(p.x, p.y, p.z);
      if (p.t === 'publi') { const v = cartelPubli({ ...p, w: p.w - 0.12, h: p.h - 0.12, d: p.d + 0.02 }); v.position.y += 0.06; piv.add(v); }
      else if (GLBP[p.t]) piv.add(aMedida(p)); else continue;
      autos.add(piv);
    }
    return { M, piezas: KITS[id], lista: KIT[id](M, KITS[id]), autos };
  }
  function hdFps(prom, meta) {   // en automático: si no llega, primero baja los efectos y después vuelve al dibujo liviano
    if (!RU || !RU.calidad || performance.now() - hdDesde < 6000) return false;
    if (prom >= meta * 0.75) { hdMal = 0; return false; }
    if (++hdMal < 2) return true;
    hdMal = 0; hdDesde = performance.now();
    if (RU.calidad() > 0) RU.calidad(RU.calidad() - 1); else { hdLento = true; ruinasVer(); }
    return true;
  }

  // ================= mapas de alta calidad: Ruinas Jesuíticas y Playa de Contenedores (solo computadora) =================
  // Se baja solo al elegir el mapa. En calidad alta va en una escena aparte; de noche (zombis) usa la normal, con la linterna.
  J.esCelu = (() => { const n = navigator, u = n.userAgent || ''; return !!(n.userAgentData && n.userAgentData.mobile) || /Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i.test(u) || (/Macintosh/.test(u) && n.maxTouchPoints > 1); })();
  let RU = null, ruBaja = null, ruTurno = 0, ruCal = store.get('tg_ruinas', 'alta');
  const bajaJs = u => new Promise((si, no) => { const s = document.createElement('script'); s.src = u; s.onload = si; s.onerror = () => no(new Error(u)); document.head.appendChild(s); });
  const bajaBin = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.arrayBuffer(); });
  let plBaja = null;
  function playaBajar() {
    if (plBaja) return plBaja;
    plBaja = Promise.all([bajaBin('modelos/playa/piezas.glb?v=70'), bajaJs('playa_dibujo.js?v=70'), bajaJs('playa_escena.js?v=70')]).then(a => ({ piezas: a[0] }));
    plBaja.catch(() => { plBaja = null; });
    return plBaja;
  }
  function ruinasBajar() {
    if (ruBaja) return ruBaja;
    const js = bajaJs, bin = bajaBin;
    ruBaja = Promise.all([bin('modelos/ruinas/ruinas.glb'), bin('modelos/ruinas/piezas.glb'), bin('modelos/props/cajon.glb'), js('ruinas_arboles.js?v=70'), js('ruinas_lujo.js?v=70'), js('ruinas_escena.js?v=70')]).then(a => ({ ruinas: a[0], piezas: a[1], cajon: a[2] }));
    ruBaja.catch(() => { ruBaja = null; });
    return ruBaja;
  }
  J.bajarMapa = S => { const m = S.settings.map; if ((m === 'ruinas' || m === 'playa') && S.settings.mode !== 'campana' && !J.esCelu) (m === 'playa' ? playaBajar : ruinasBajar)().catch(() => { }); };
  function ruinasSoltar() { ruTurno++; $('#cargaMapa').classList.add('hidden'); if (!RU) return; if (RU.grupo && mapGroup) mapGroup.remove(RU.grupo); if (RU.calidad && mapGroup) { mapGroup.visible = true; const M = W.mapa(mapaId), c = M.cielo || CIELO.mercado; scene.background = new T.Color(c[0]); scene.fog = new T.Fog(c[0], 45, 150); } RU.soltar(); RU = null; fogVisto = 0; if (luz.sol) luz.sol.position.set(30, 60, 18); }
  function ruinasLuz() {   // con la calidad alta el cielo y la niebla son de la otra escena; los personajes toman el mismo sol
    if (!RU || !RU.hd) return;
    if (RU.oscuro) RU.oscuro(noche);
    scene.background = null; if (noche) return;   // de noche queda la niebla negra del juego
    scene.fog = null;
    if (RU.calidad) { luz.sol.position.copy(RU.DIR).multiplyScalar(80); luz.sol.color.set('#ffdcae'); luz.sol.intensity = 0.95; luz.cielo.color.set('#d3dfef'); luz.cielo.groundColor.set('#8b7a66'); luz.cielo.intensity = 0.7; return; }
    if (RU.id === 'playa') { luz.sol.position.copy(RU.DIR).multiplyScalar(80); luz.sol.color.set('#ffe2bd'); luz.sol.intensity = 0.85; luz.cielo.color.set('#d5dde8'); luz.cielo.groundColor.set('#8d8274'); luz.cielo.intensity = 0.72; return; }
    luz.sol.position.copy(RU.DIR).multiplyScalar(80); luz.sol.color.set('#ffe0b0'); luz.sol.intensity = 0.95;
    luz.cielo.color.set('#cfdcf2'); luz.cielo.groundColor.set('#b98f6a'); luz.cielo.intensity = 0.72;
  }
  let hdArma = null;
  const hdLuzComun = () => { if (C && C.S()) ambiente(C.S()); };
  function ruinasVer() {
    const pl = mapaId === 'playa';
    if (HD_CAMP.includes(mapaId)) {   // mapas de la campaña: el dibujo liviano ya está puesto; el de calidad alta lo tapa
      const hd = hdQuiere(); if (!hd) { if (RU) { ruinasSoltar(); hdLuzComun(); } return; }
      if (RU && RU.id === mapaId) { RU.calidad(Math.min(hdNivel(), graf === 'auto' ? RU.calidad() : 2)); ruinasLuz(); return; }
      if (hdArma === mapaId) return; ruinasSoltar(); const t = ruTurno, id = hdArma = mapaId, el = $('#cargaMapa'); el.classList.remove('hidden'); el.querySelector('span').textContent = '🌇'; el.querySelector('b').textContent = 'Preparando el Mercado 4…';
      hdArmar(id).then(d => new Promise(si => setTimeout(() => si(d), 80))).then(d => t === ruTurno && MercadoEscena.armar({ T, W, ren, luz, juego: scene, cam, nivel: hdNivel(), ...d })).then(r => {
        if (hdArma === id) hdArma = null; if (!r) return; if (t !== ruTurno || !hdQuiere()) { r.soltar(); if (t === ruTurno) el.classList.add('hidden'); return; }
        RU = r; mapGroup.visible = false; ruinasLuz(); fogVisto = 0; hdDesde = performance.now(); hdMal = 0; el.classList.add('hidden');
      }).catch(e => { console.warn('mercado', e); if (hdArma === id) hdArma = null; hdLento = true; if (t === ruTurno) el.classList.add('hidden'); });   // queda el dibujo liviano
      return;
    }
    if ((mapaId !== 'ruinas' && !pl) || J.esCelu) return;
    if (pl && !ren.capabilities.isWebGL2) return;   // queda el dibujo simple de cajas
    const hd = pl || (!noche && ruCal === 'alta' && ren.capabilities.isWebGL2);
    if (RU && RU.hd === hd) { ruinasLuz(); return; }
    ruinasSoltar(); const t = ruTurno, el = $('#cargaMapa'); el.classList.remove('hidden'); el.querySelector('span').textContent = pl ? '🏗️' : '🏛️'; el.querySelector('b').textContent = pl ? 'Preparando la Playa de Contenedores…' : 'Preparando las Ruinas Jesuíticas…';
    (pl ? playaBajar : ruinasBajar)().then(datos => new Promise(si => setTimeout(() => si(datos), 80))).then(datos => t === ruTurno && (pl ? PlayaEscena.armar({ T, ren, datos, luz, niebla: () => scene.fog, cam, noche }) : RuinasEscena.armar({ T, ren, M: W.mapa('ruinas'), datos, hd }))).then(r => {
      if (!r) return; if (t !== ruTurno) { r.soltar(); return; }
      mapGroup.children.slice().forEach(o => { mapGroup.remove(o); o.traverse(q => q.geometry && q.geometry.dispose()); });   // afuera las cajas provisorias
      RU = r; if (r.grupo) mapGroup.add(r.grupo); ruinasLuz(); fogVisto = 0; el.classList.add('hidden');
    }).catch(e => { console.warn('mapa', e); if (t === ruTurno) { el.classList.add('hidden'); aviso('⚠️ No se pudo cargar el dibujo del mapa', 'Revisá la conexión y volvé a entrar'); } });
  }
  const sombras = []; let sombraM = null;
  function sombrasPies() {   // sombra suave debajo de cada uno
    if (!sombraM) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), q = x.createRadialGradient(32, 32, 4, 32, 32, 31); q.addColorStop(0, 'rgba(20,10,4,.75)'); q.addColorStop(1, 'rgba(20,10,4,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); sombraM = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); }
    let i = 0; const M = W.mapa(mapaId);
    for (const r of remotos.values()) { if (!RU || !r.g.visible || !r.cur) continue;
      let s = sombras[i]; if (!s) { s = sombras[i] = new T.Mesh(new T.PlaneGeometry(1.15, 1.15), sombraM); s.rotation.x = -Math.PI / 2; scene.add(s); }
      s.visible = true; s.position.set(r.cur.x, W.piso(M, r.cur.x, r.cur.z, r.cur.y + 0.1) + 0.07, r.cur.z); i++; }
    if (RU && RU.calidad) for (const z of zombis.values()) { if (!z.cur || z.muerto || !z.g.visible) continue;
      let s = sombras[i]; if (!s) { s = sombras[i] = new T.Mesh(new T.PlaneGeometry(1.15, 1.15), sombraM); s.rotation.x = -Math.PI / 2; scene.add(s); }
      s.visible = true; s.position.set(z.g.position.x, W.piso(M, z.g.position.x, z.g.position.z, z.g.position.y + 0.1) + 0.05, z.g.position.z); i++; }
    for (; i < sombras.length; i++) sombras[i].visible = false;
  }

  // ================= objetos 3D de los mapas =================
  // Modelos gratis de Poly Pizza (Quaternius, Isa y Kay: CC0; los demás CC-BY, nombrados en los créditos)
  const GLBP = {}, cargaP = {};
  const TINTE = {
    lapacho: c => { if (c.r > c.g * 1.4) c.set('#f06aae'); },
    columna: c => c.lerp(new T.Color('#b9b2a5'), 0.7),
    fuente: c => c.lerp(new T.Color('#d8d2c4'), 0.3),
  };
  let propsGroup = null, lamparas = [], humeantes = [];
  const VEH_GLB = { colectivo: 'bus', helicoptero: 'helicoptero', jeep: 'jeep' };   // vehículos propios (modelos/vehiculos, con versión para celular)
  function cargarProp(t) {
    if (cargaP[t]) return cargaP[t];
    if (!T.GLTFLoader || W.PROPS[t].archivo === false) { GLBP[t] = null; return cargaP[t] = Promise.resolve(null); }
    return cargaP[t] = new Promise(res => new T.GLTFLoader().load(VEH_GLB[t] ? 'modelos/vehiculos/' + VEH_GLB[t] + celuGLB() + '.glb?v=70' : 'modelos/props/' + t + '.glb', g => {
      prepararGLB(g); g.scene.updateMatrixWorld(true);
      // retoques de color: lapacho bien rosado, columnas de piedra clara
      if (TINTE[t]) { const vistos = new Set(); g.scene.traverse(o => { if (o.isMesh) [].concat(o.material).forEach(m => { if (!vistos.has(m) && m.color) { vistos.add(m); TINTE[t](m.color); } }); }); }
      g.caja = new T.Box3().setFromObject(g.scene); GLBP[t] = g; res(g);
    }, null, () => { GLBP[t] = null; res(null); }));
  }
  let lampMat = null;
  const lampCol = {};
  function brilloLampara(col) {
    if (col) { if (!lampCol[col]) lampCol[col] = new T.SpriteMaterial({ map: brillo(col), blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false }); return new T.Sprite(lampCol[col]); }
    if (!lampMat) {
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
      const gr = g.createRadialGradient(32, 32, 1, 32, 32, 31); gr.addColorStop(0, 'rgba(255,250,225,1)'); gr.addColorStop(0.25, 'rgba(255,220,140,.55)'); gr.addColorStop(1, 'rgba(255,190,90,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      lampMat = new T.SpriteMaterial({ map: new T.CanvasTexture(c), blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
    }
    return new T.Sprite(lampMat);
  }
  function aMedida(p) {   // el modelo estirado a la medida del mapa
    const g = GLBP[p.t], c = g.caja, sz = c.getSize(new T.Vector3()), ce = c.getCenter(new T.Vector3());
    const sx = p.w / sz.x, sy = p.h / sz.y, sz2 = p.d / sz.z, hold = new T.Group(); hold.add(g.scene.clone(true));
    hold.scale.set(sx, sy, sz2); hold.position.set(-ce.x * sx, -c.min.y * sy, -ce.z * sz2); return hold;
  }
  function ponerProps(M) {
    if (propsGroup) { mapGroup.remove(propsGroup); propsGroup.traverse(o => { if (o.geometry && o.userData.propio) o.geometry.dispose(); }); }
    propsGroup = new T.Group(); lamparas = []; humeantes = []; puertasP = {};
    const sueltos = new T.Group();
    for (const p of M.props) {
      if (enKit(p)) continue;
      const P = W.PROPS[p.t], piv = new T.Group();
      piv.rotation.y = p.q * Math.PI / 2; piv.position.set(p.x, p.y, p.z);
      if (P.brillo) {
        const b = brilloLampara(P.color), k = p.t === 'torre_luz' ? 7 : P.color ? 1 : 1.3;
        b.scale.set(k, k, 1); b.position.set(P.brillo[0] * p.w, P.brillo[1] * p.h, P.brillo[2] * p.d); b.visible = noche || !!P.color;
        const bp = new T.Group(); bp.rotation.y = p.q * Math.PI / 2; bp.position.set(p.x, p.y, p.z); bp.add(b); propsGroup.add(bp); lamparas.push(b); b.userData.siempre = !!P.color;
      }
      if (p.humo) humeantes.push([p.x, p.y + p.h * 0.7, p.z]);
      let dest = sueltos;
      if (p.puerta) {
        piv.userData.abre = p.abre; dest = propsGroup;
        if ((M.abiertas || []).includes(p.puerta)) { if (p.abre && p.abre[1] < -1) continue; if (p.abre) { piv.position.x += p.abre[0]; piv.position.y += p.abre[1]; piv.position.z += p.abre[2]; } }
        else (puertasP[p.puerta] = puertasP[p.puerta] || []).push(piv);
      }
      if (p.t === 'publi') {
        if (kitVe && kitVe === mapaId) { const v = cartelPubli({ ...p, w: p.w - 0.12, h: p.h - 0.12, d: p.d + 0.02 }); v.position.y += 0.06; piv.add(v); }   // las letras van sobre la tabla con marco
        else piv.add(cartelPubli(p));
        propsGroup.add(piv); continue;
      }
      const g = GLBP[p.t];
      if (!g) {
        // todavía no cargó (o no hay internet): una caja del color del objeto
        if (P.solido === false) continue;
        const col = P.col || [1, 1, 1], w = p.w * col[0], h = p.h * col[1], d = p.d * col[2];
        const m = new T.Mesh(cajaGeo(w, h, d), matCaja(P.c)); m.position.y = h / 2; m.userData.propio = true; piv.add(m); propsGroup.add(piv);
        continue;
      }
      piv.add(aMedida(p)); dest.add(piv);
      if (false) {
        const b = brilloLampara(), k = p.t === 'torre_luz' ? 7 : 1.3;
        b.scale.set(k, k, 1); b.position.set(P.brillo[0] * p.w, P.brillo[1] * p.h, P.brillo[2] * p.d); b.visible = noche;
        const bp = new T.Group(); bp.rotation.y = p.q * Math.PI / 2; bp.position.set(p.x, p.y, p.z); bp.add(b); propsGroup.add(bp); lamparas.push(b);
      }
    }
    fundir(sueltos, propsGroup);
    mapGroup.add(propsGroup);
  }
  // junta todos los objetos que comparten material en una sola malla (mucho más liviano para el celular)
  function fundir(raiz, destino) {
    raiz.updateMatrixWorld(true);
    const grupos = new Map();
    raiz.traverse(o => {
      if (!o.isMesh) return;
      if (Array.isArray(o.material) || o.isSkinnedMesh || o.morphTargetInfluences) {
        const c = new T.Mesh(o.geometry, o.material); c.matrixAutoUpdate = false; c.matrix.copy(o.matrixWorld); destino.add(c); return;
      }
      const at = ['position', 'normal', 'uv', 'color'].filter(a => o.geometry.attributes[a]);
      const k = o.material.uuid + '|' + at.join(',') + '|' + at.map(a => o.geometry.attributes[a].itemSize).join(',');
      if (!grupos.has(k)) grupos.set(k, { mat: o.material, at, list: [] });
      grupos.get(k).list.push(o);
    });
    const v = new T.Vector3(), nm = new T.Matrix3();
    const den = a => !a.normalized ? 1 : a.array instanceof Uint8Array ? 255 : a.array instanceof Uint16Array ? 65535 : a.array instanceof Int8Array ? 127 : a.array instanceof Int16Array ? 32767 : 1;
    for (const gr of grupos.values()) {
      let nv = 0, ni = 0;
      for (const o of gr.list) { const g = o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
      const out = {}; for (const a of gr.at) out[a] = new Float32Array(nv * gr.list[0].geometry.attributes[a].itemSize);
      const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let ov = 0, oi = 0;
      for (const o of gr.list) {
        const g = o.geometry, n = g.attributes.position.count; nm.getNormalMatrix(o.matrixWorld);
        for (const a of gr.at) {
          const src = g.attributes[a], is = src.itemSize, dst = out[a], q = den(src);
          for (let i = 0; i < n; i++) {
            const j = (ov + i) * is;
            if (a === 'position') { v.fromBufferAttribute(src, i).applyMatrix4(o.matrixWorld); dst[j] = v.x; dst[j + 1] = v.y; dst[j + 2] = v.z; }
            else if (a === 'normal') { v.fromBufferAttribute(src, i).applyMatrix3(nm).normalize(); dst[j] = v.x; dst[j + 1] = v.y; dst[j + 2] = v.z; }
            else { dst[j] = src.getX(i) / q; if (is > 1) dst[j + 1] = src.getY(i) / q; if (is > 2) dst[j + 2] = src.getZ(i) / q; if (is > 3) dst[j + 3] = src.getW(i) / q; }
          }
        }
        if (g.index) for (let k = 0; k < g.index.count; k++) idx[oi + k] = g.index.getX(k) + ov;
        else for (let k = 0; k < n; k++) idx[oi + k] = ov + k;
        ov += n; oi += g.index ? g.index.count : n;
      }
      const geo = new T.BufferGeometry();
      for (const a of gr.at) geo.setAttribute(a, new T.BufferAttribute(out[a], gr.list[0].geometry.attributes[a].itemSize));
      geo.setIndex(new T.BufferAttribute(idx, 1)); geo.computeBoundingSphere();
      const m = new T.Mesh(geo, gr.mat); m.userData.propio = true; destino.add(m);
    }
  }
  // carteles de publicidad del estadio
  const publiCache = {};
  function cartelPubli(p) {
    const n = Object.keys(publiCache).length;
    if (!publiCache[p.txt]) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
      const fondo = ['#c8241a', '#1d4fd8', '#f4f4f4'][n % 3], letra = n % 3 === 2 ? '#c8241a' : '#ffffff';
      g.fillStyle = fondo; g.fillRect(0, 0, 512, 96);
      g.fillStyle = letra; g.font = 'bold 54px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (p.est === 'letras') { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 96); const cs = ['#e63946', '#f4a261', '#2a9d8f', '#1d4fd8', '#9b5de5', '#f15bb5', '#00a86b']; let x = 22; g.font = 'bold 66px Arial, sans-serif'; g.textAlign = 'left'; for (let i = 0; i < p.txt.length; i++) { const ch = p.txt[i]; g.fillStyle = ch === '♥' ? '#d62828' : cs[i % cs.length]; g.fillText(ch, x, 52); x += g.measureText(ch).width + 2; } }
      else g.fillText(p.txt, 256, 50, 490);
      publiCache[p.txt] = new T.MeshPhongMaterial({ map: new T.CanvasTexture(c), shininess: 20 });
    }
    const lado = matCaja(8), mats = [lado, lado, lado, lado, publiCache[p.txt], publiCache[p.txt]];
    const m = new T.Mesh(new T.BoxGeometry(p.w, p.h, p.d), mats); m.position.y = p.h / 2; m.userData.propio = true;
    return m;
  }
  // la cancha pintada (pasto a rayas y las líneas blancas)
  function pisoEstadio(M) {
    const R = 1024, L = 2 * M.S + 2, k = R / L, X = x => (x + M.S + 1) * k;
    const c = document.createElement('canvas'); c.width = c.height = R; const g = c.getContext('2d');
    g.fillStyle = '#80838a'; g.fillRect(0, 0, R, R);
    for (let i = 0; i < 9000; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.06)'; g.fillRect(Math.random() * R, Math.random() * R, 2, 2); }
    g.fillStyle = '#2f7230'; g.fillRect(X(-25), X(-14.6), 50 * k, 29.2 * k);
    for (let x = -25, i = 0; x < 25; x += 4, i++) if (i % 2) { g.fillStyle = '#367d35'; g.fillRect(X(x), X(-14.6), Math.min(4, 25 - x) * k, 29.2 * k); }
    for (let i = 0; i < 14000; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(0,40,0,.12)' : 'rgba(200,255,160,.08)'; g.fillRect(X(-25) + Math.random() * 50 * k, X(-14.6) + Math.random() * 29.2 * k, 1, 3); }
    g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = 0.14 * k;
    const rect = (x0, z0, x1, z1) => g.strokeRect(X(x0), X(z0), (x1 - x0) * k, (z1 - z0) * k);
    rect(-22.4, -13, 22.4, 13);
    g.beginPath(); g.moveTo(X(0), X(-13)); g.lineTo(X(0), X(13)); g.stroke();
    g.beginPath(); g.arc(X(0), X(0), 4.5 * k, 0, 7); g.stroke();
    [-1, 1].forEach(sg => {
      rect(sg > 0 ? 22.4 - 6.5 : -22.4, -8, sg > 0 ? 22.4 : -22.4 + 6.5, 8);
      rect(sg > 0 ? 22.4 - 2.5 : -22.4, -4, sg > 0 ? 22.4 : -22.4 + 2.5, 4);
      g.beginPath(); g.arc(X(sg * 17.2), X(0), 4.5 * k, sg > 0 ? Math.PI * 0.71 : -Math.PI * 0.29, sg > 0 ? Math.PI * 1.29 : Math.PI * 0.29); g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(X(sg * 16.9), X(0), 0.2 * k, 0, 7); g.fill();
    });
    g.fillStyle = '#fff'; g.beginPath(); g.arc(X(0), X(0), 0.22 * k, 0, 7); g.fill();
    const t = new T.CanvasTexture(c); t.anisotropy = 8;
    return t;
  }

  // ================= muñecos de los otros =================
  const skinM = new T.MeshLambertMaterial({ color: '#c99a73' }), pantsM = new T.MeshLambertMaterial({ color: '#2d3340' }), negroM = new T.MeshLambertMaterial({ color: '#1b1b1b' });
  let rayadaTex = null;
  function matCamisa(p, modo) {
    if (modo === 'equipos' && p.team === 'r') {
      if (!rayadaTex) { const c = document.createElement('canvas'); c.width = 64; c.height = 16; const g = c.getContext('2d'); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#d52b1e'; g.fillRect(i * 8, 0, 8, 16); } rayadaTex = new T.CanvasTexture(c); }
      return new T.MeshLambertMaterial({ map: rayadaTex });
    }
    return new T.MeshLambertMaterial({ color: modo === 'equipos' ? TEAM[p.team] : CAMIS[p.col % CAMIS.length] });
  }
  function cartel(txt, color) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
    g.font = 'bold 34px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(txt, 128, 32); g.fillStyle = color; g.fillText(txt, 128, 32);
    const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthWrite: false, transparent: true }));
    s.scale.set(1.7, 0.42, 1); return s;
  }
  function muneco(p, modo) {
    if (modelosListos) { const m = modeloDe(p, modo); if (m) return m; }
    const g = new T.Group(), camisa = matCamisa(p, modo), skin = skinM.clone(), pants = pantsM.clone(), negro = negroM.clone();
    const pierna1 = new T.Mesh(new T.BoxGeometry(0.22, 0.82, 0.24), pants), pierna2 = pierna1.clone();
    pierna1.position.set(-0.14, 0.41, 0); pierna2.position.set(0.14, 0.41, 0);
    const arriba = new T.Group(); arriba.position.y = 0.82;
    const torso = new T.Mesh(new T.BoxGeometry(0.62, 0.62, 0.34), camisa); torso.position.y = 0.31;
    const cabeza = new T.Mesh(new T.BoxGeometry(0.4, 0.4, 0.4), skin); cabeza.position.y = 0.83;
    const pelo = new T.Mesh(new T.BoxGeometry(0.42, 0.12, 0.42), negro); pelo.position.y = 1.06;
    const ojo1 = new T.Mesh(new T.BoxGeometry(0.07, 0.07, 0.02), negro), ojo2 = ojo1.clone();
    ojo1.position.set(-0.09, 0.86, -0.205); ojo2.position.set(0.09, 0.86, -0.205);
    const brazos = new T.Group(); brazos.position.y = 0.5;
    const b1 = new T.Mesh(new T.BoxGeometry(0.16, 0.16, 0.5), camisa), b2 = b1.clone();
    b1.position.set(-0.3, 0, -0.2); b2.position.set(0.22, 0, -0.25);
    const arma = new T.Mesh(new T.BoxGeometry(0.09, 0.12, 0.75), negro); arma.position.set(0.05, 0.02, -0.55);
    brazos.add(b1, b2, arma);
    arriba.add(torso, cabeza, pelo, ojo1, ojo2, brazos);
    g.add(pierna1, pierna2, arriba);
    const nom = cartel(p.name, modo === 'equipos' ? (p.team === 'r' ? '#ff8a80' : '#8ab4ff') : '#ffffff'); nom.position.y = 2.15; g.add(nom);
    const haz = hazDeLuz(); g.add(haz);
    g.userData = { arriba, brazos, pierna1, pierna2, nom, cabeza, camisa, arma, armaMat: negro, haz };
    scene.add(g);
    return g;
  }
  function remoto(p) {
    const S = C.S(); let r = remotos.get(p.id);
    const key = (S.settings.mode === 'equipos' ? p.team : 'c' + p.col) + p.name + (modelosListos ? 'M' + (p.skin || '') + (EXTRA.includes(p.skin) && !GLB[p.skin] ? '?' : '') : 'B');
    if (r && r.key !== key) { scene.remove(r.g); r = null; }
    if (!r) {
      r = { g: muneco(p, S.settings.mode), key, buf: [], alive: false, hp: 100, w: 0, crouch: false, prot: false, caida: 0, team: p.team, cur: null, paso: 0 };
      r.g.visible = false; remotos.set(p.id, r);
    }
    r.team = p.team; r.name = p.name; r.avatar = p.avatar;
    return r;
  }

  // ================= personajes y armas en 3D =================
  // Modelos "Toon Shooter Game Kit" de Quaternius (licencia CC0, uso libre): modelos/*.glb.
  // Cada personaje trae todas las armas en la mano derecha; se muestra solo la que usa.
  // Si no cargan (sin internet para el cargador), quedan los muñecos de cajas.
  const ARCHIVOS = { soldado: 'modelos/soldado.glb', cortas: 'modelos/armas_cortas.glb', granadas: 'modelos/granadas.glb',
    armasN: matchMedia('(pointer:coarse)').matches ? 'modelos/armas_nuevas_movil.glb' : 'modelos/armas_nuevas.glb' };   // armasN: con cargador y piezas que se mueven
    // soldado: es lo que se ve mientras baja un personaje propio
  // personajes propios (no son de Quaternius): se bajan solo cuando alguien los usa en la sala
  const EXTRA = ['tiradora', 'ninja', 'callejera', 'comando', 'bombero', 'mercenario', 'comandante'];   // los dos últimos son enemigos de la campaña
  const PERSONAJES = {
    soldado:   { base: 'soldado' },
    tiradora:  { base: 'tiradora' }, ninja: { base: 'ninja' }, callejera: { base: 'callejera' }, comando: { base: 'comando' }, bombero: { base: 'bombero' },
    mercenario: { base: 'mercenario' }, comandante: { base: 'comandante' },
  };
  const MAIN = { soldado: 'Character_Main' };
  for (const k of EXTRA) MAIN[k] = 'Ropa_Equipo';
  const PASO = { tiradora: 3.9, ninja: 3.9, callejera: 3.85, comando: 3.6, bombero: 2.65, mercenario: 3.65, comandante: 4.2 };   // cuánto avanza cada uno por segundo al correr (para que no patine)
  const ARMA_NODO = { fusil: 'AK', subfusil: 'SMG', escopeta: 'Shotgun', franco: 'Sniper', pistola: 'Pistol', cuchillo: 'Knife_1' };
  const NODOS_ARMA = ['AK', 'SMG', 'Shotgun', 'Sniper', 'Sniper_2', 'Pistol', 'Revolver', 'Revolver_Small', 'GrenadeLauncher', 'ShortCannon', 'RocketLauncher', 'Shovel', 'Knife_1', 'Knife_2'];
  const GLB = {}; let modelosListos = false, cargando = null;
  J.cargarModelos = () => {
    if (cargando) return cargando;
    if (!T.GLTFLoader || !T.SkeletonUtils) return Promise.resolve(false);
    const L = new T.GLTFLoader();
    cargando = Promise.all(Object.entries(ARCHIVOS).map(([k, u]) => new Promise(res =>
      L.load(u + '?v=70', g => { prepararGLB(g); GLB[k] = g; res(); }, null, () => k === 'armasN' ? L.load('modelos/armas.glb?v=70', q => { prepararGLB(q); GLB.armas = q; res(); }, null, () => res()) : res()))))
      .then(() => {
        modelosListos = !!GLB.soldado;
        if (modelosListos) { try { armasVM(); } catch (e) { console.warn('armas 3D', e); } rehacer(); }
        return modelosListos;
      });
    return cargando;
  };
  J.modelosListos = () => modelosListos;
  // los colores de los modelos vienen "lineales": se pasan a como se ve el resto del juego
  function prepararGLB(g) {
    const vistos = new Set();
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      for (const m of [].concat(o.material)) { if (vistos.has(m)) continue; vistos.add(m); if (m.color) m.color.convertLinearToSRGB(); if (m.map) { m.map.encoding = T.LinearEncoding; m.needsUpdate = true; } if (m.emissiveMap) m.emissiveMap.encoding = T.LinearEncoding; m.metalness = 0; m.roughness = /^Eagle_(Acero|Oscuro)/.test(m.name) ? 0.42 : /^Arma_/.test(m.name) ? 0.5 : 0.8; }
    });
  }
  // baja un personaje propio (y sus armas, una sola vez); mientras tanto se ve al soldado
  const cargaX = {}, LIVIANO = ['comando', 'mercenario', 'comandante'];   // los que tienen una versión más liviana para celulares (<nombre>_movil.glb)
  const bajar = u => new Promise(res => new T.GLTFLoader().load(u, g => { prepararGLB(g); res(g); }, null, () => res(null)));
  function cargarExtra(k) {
    if (cargaX[k] || !EXTRA.includes(k) || !T.GLTFLoader || !T.SkeletonUtils) return cargaX[k];
    return cargaX[k] = Promise.all([bajar('modelos/' + k + (LIVIANO.includes(k) && matchMedia('(pointer:coarse)').matches ? '_movil' : '') + '.glb?v=70'), J.cargarModelos()]).then(([g]) => {
      if (!g) { delete cargaX[k]; return; }
      if (window.crearSalto) try { crearSalto.pelo(T, g, k); } catch (e) { console.warn('pelo de ' + k, e); }   // antes de copiarlo
      try { armasExtra(g, GLB.armasN || GLB.armas); } catch (e) { console.warn('armas de ' + k, e); }
      GLB[k] = g; subirTex(g);
      if (k === 'mercenario' || k === 'comandante') for (const [id, r] of mercs) if (r.alive && r.g.userData.falta === k) { scene.remove(r.g); if (r.laser) scene.remove(r.laser); mercs.delete(id); }   // se rehacen con su modelo
      if (activo && C && C.S()) J.estado(C.S());
    });
  }
  // manda las texturas grandes a la placa mientras se espera, así no hay un tirón la primera vez que aparece alguien
  function subirTex(g) {
    if (!ren || !g) return;
    g.scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) { const t = m[k]; if (t && t.image && !t.subida) { t.subida = true; ren.initTexture(t); } } });
  }
  J.precargar = L => { for (const p of L) if (EXTRA.includes(p.skin) && !GLB[p.skin]) cargarExtra(p.skin); };
  // copia de un arma lista para colgar; la bala, el peine y el cargador de la pistola se ven solo al recargar
  function mallaArma(nodo, ar) {
    const o = (ar && ar.scene.getObjectByName('arma_' + nodo)) || (GLB.cortas && GLB.cortas.scene.getObjectByName('arma_' + nodo)); if (!o) return null;
    const m = o.clone(); m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1);
    const cg = nodo === 'Pistol' && GLB.armasN && window.crearRecargas && GLB.armasN.scene.getObjectByName('Pistol_cargador');
    if (cg) { const k = cg.clone(), P = window.crearRecargas.DATOS.pistola.cargador; k.position.fromArray(P.p); k.rotation.set(P.r[0] * Math.PI / 180, 0, 0); m.add(k); }
    for (const n of ['Sniper_peine', 'Shotgun_cartucho', 'Pistol_cargador']) { const x = m.getObjectByName(n); if (x) x.visible = false; }
    return m;
  }
  // ---- recargas (recarga_armas.js): las piezas del arma se mueven, el cargador cae y las manos lo siguen ----
  let RG = null, cargP = null, cargV = null;
  const recG = () => RG || (RG = window.crearRecargas && GLB.armasN ? window.crearRecargas(T) : null);
  const MODW = { AK: 'fusil', SMG: 'subfusil', Shotgun: 'escopeta', Sniper: 'franco', Pistol: 'pistola' }, MALLA_N = { AK: 'Rifle' };
  function sueltaP(o, e) { if (!cargP) cargP = recG().cargadores(scene, { max: 10, suelo: (x, z, y) => W.piso(W.mapa(mapaId), x, z, y + 0.1) }); cargP.soltar(o, e); }
  function sueltaV(o, e) { if (!cargV) cargV = recG().cargadores(vmScene, { max: 4, suelo: () => -1.4, vida: 1.2 }); cargV.soltar(o, e); }
  // el módulo del arma que tiene en la mano otro personaje: se arma la primera vez que la saca
  function modDe(u, nodo) {
    if (!u.propio || !MODW[nodo] || !recG()) return null;
    if (nodo in u.mods) return u.mods[nodo];
    let mo = null; const lleva = u.armas[nodo], malla = lleva && lleva.getObjectByName('arma_' + (MALLA_N[nodo] || nodo));
    if (malla) try { mo = RG.arma(MODW[nodo], malla); mo.manos(u.cuerpoM, u.clips, lleva); mo.alSoltar = (o, e) => { if (u.cercaR) sueltaP(o, e); }; } catch (e) { console.warn('recarga de ' + nodo, e); mo = null; }
    return u.mods[nodo] = mo;
  }
  // recarga avisada por la sala: 0 = no recarga, si no cuántas balas mete (importa en la escopeta)
  function recargaDe(r, u, mo) {
    const n = r.alive ? r.rec | 0 : 0;
    if (n && !r.recV) { r.recV = n; r.recM = mo; if (mo) mo.recargar(n); }
    else if (!n && r.recV) { if (r.recM && r.recM.activa && r.recM.t < r.recM.act.dur * 0.85) r.recM.cancelar(); r.recV = 0; r.recM = null; }   // la cortó
  }
  // un arma del paquete nuevo, con el caño hacia `dir` (1: +z, -1: -z), de `largo` metros y centrada
  function armaNueva(nodo, largo, dir, ar) {
    const m = mallaArma(nodo, ar || GLB.armas); if (!m) return null;
    const h = new T.Group(); h.add(m); h.updateMatrixWorld(true);
    const b = new T.Box3().setFromObject(h), c = b.getCenter(new T.Vector3()); m.position.copy(c).negate();
    const g = new T.Group(); g.add(h); h.scale.setScalar(largo / (b.max.z - b.min.z)); if (dir < 0) h.rotation.y = Math.PI;
    g.updateMatrixWorld(true); return g;
  }
  // cuelga las armas en los lugares que trae el personaje; la pistola y el cuchillo se copian de la mano del soldado
  function armasExtra(g, ar) {
    for (const a of ['Rifle', 'SMG', 'Shotgun', 'Sniper']) {
      const nodo = g.scene.getObjectByName(a), malla = ar && mallaArma(a, ar);
      if (nodo && malla) nodo.add(malla);
    }
    // el fusil de los jugadores es el rifle de asalto (el AK queda para los mercenarios)
    const ak = g.scene.getObjectByName('AK'), rf = g.scene.getObjectByName('Rifle'); if (ak && rf) { ak.parent.remove(ak); rf.name = 'AK'; }
    for (const [nodo, malla] of [['Pistol', 'Pistol'], ['Knife_1', 'Knife']]) { const n = g.scene.getObjectByName(nodo), m = GLB.cortas && mallaArma(malla); if (n && m) n.add(m); }
    const gr = g.scene.getObjectByName('Grenade');
    if (gr) for (const t in NODO_G) { const m = granadaNueva(t, true); if (m) { m.name = 'mano_' + t; m.visible = false; gr.add(m); } }
  }
  // cuando terminan de cargar, se cambian los muñecos de cajas por los modelos
  function rehacer() {
    if (!scene || !C || !C.S()) return;
    for (const r of remotos.values()) scene.remove(r.g);
    remotos.clear();
    if (activo) J.estado(C.S());
  }
  function modeloDe(p, modo) {
    let per = PERSONAJES[p.skin] || PERSONAJES.soldado;
    if (!GLB[per.base]) { cargarExtra(per.base); per = PERSONAJES.soldado; }
    const gl = GLB[per.base];
    if (!gl) return null;
    const m = T.SkeletonUtils.clone(gl.scene);
    // materiales propios de este muñeco (para pintarlo y hacerlo transparente al reaparecer)
    const mats = new Map(), cm = x => { if (!mats.has(x)) mats.set(x, x.clone()); return mats.get(x); };
    m.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.material = Array.isArray(o.material) ? o.material.map(cm) : cm(o.material); } });
    const pintar = Object.assign({}, per.pintar || {});
    if (modo === 'equipos') pintar[MAIN[per.base]] = p.team === 'r' ? '#c8241a' : '#1d4fd8';
    mats.forEach(c => { if (pintar[c.name]) c.color.set(pintar[c.name]); });
    const g = new T.Group(), dentro = new T.Group();
    dentro.add(m); dentro.rotation.y = Math.PI; dentro.scale.setScalar(0.82); g.add(dentro);
    const armas = {};
    for (const n of NODOS_ARMA) { const o = m.getObjectByName(n); if (o) { o.visible = false; armas[n] = o; } }
    const mixer = new T.AnimationMixer(m), clip = re => gl.animations.find(a => re.test(a.name));
    const acc = {};
    for (const [k, re] of [['quieto', /(^|\|)Idle$/], ['corre', /(^|\|)Run_Gun$/], ['agacha', /(^|\|)Duck$/], ['muere', /(^|\|)Death$/], ['tira', /(^|\|)Idle_Shoot$/]]) {
      const c = clip(re); if (c) acc[k] = mixer.clipAction(c);
    }
    const cort = gl.animations.find(a => a.name === 'Attack_Knife'); if (cort) { acc.tajo_Knife_1 = mixer.clipAction(cort); acc.tajo_Knife_1.setLoop(T.LoopOnce, 1); acc.tajo_Knife_1.clampWhenFinished = true; }
    // los personajes propios agarran cada arma distinto: una animación por arma 
    if (EXTRA.includes(per.base)) for (const [k, n] of [['quieto', 'Idle'], ['corre', 'Run_Gun'], ['agacha', 'Duck'], ['tira', 'Idle_Shoot']])
      for (const [nodo, suf] of [['AK', 'Rifle'], ['SMG', 'SMG'], ['Shotgun', 'Shotgun'], ['Sniper', 'Sniper'], ['Pistol', 'Pistol'], ['Knife_1', 'Knife'], ['Grenade', 'Grenade']]) { const c = gl.animations.find(a => a.name === n + '_' + suf); if (c) acc[k + '_' + nodo] = mixer.clipAction(c); }
    // tirar una granada: solo el torso y los brazos, encima de lo que estén haciendo las piernas
    const tg = gl.animations.find(a => a.name === 'Throw_Grenade');
    if (tg) { if (!tg.arriba) tg.arriba = new T.AnimationClip('lanza', tg.duration, tg.tracks.filter(k => /^(Spine|Neck|Head|[LR]_(Clavicle|Upperarm|Elbow|Forearm|Hand|Thumb|Index|Mid|Ring|Pinky))/.test(k.name))); acc.lanza = mixer.clipAction(tg.arriba); acc.lanza.setLoop(T.LoopOnce, 1); acc.lanza.clampWhenFinished = true; }
    let gran = null, cuerpo = null;
    if (acc.lanza && window.cuerpoGranada) { for (const t in NODO_G) { const o = m.getObjectByName('mano_' + t); if (!o) continue; let an = null; o.traverse(x => { if (/_anilla$/.test(x.name)) an = x; }); if (an) (gran = gran || {})[t] = { g: o, an }; } if (gran) cuerpo = window.cuerpoGranada(T, m); }
    if (acc.muere) { acc.muere.setLoop(T.LoopOnce, 1); acc.muere.clampWhenFinished = true; }
    const nom = cartel(p.name, modo === 'equipos' ? (p.team === 'r' ? '#ff8a80' : '#8ab4ff') : '#ffffff'); nom.position.y = 2.1; g.add(nom);
    const haz = hazDeLuz(); g.add(haz);
    g.userData = { modelo: true, propio: EXTRA.includes(per.base), mods: {}, cuerpoM: m, salto: EXTRA.includes(per.base) && window.crearSalto ? crearSalto(T, m) : null, conPelo: !!m.getObjectByName('Pelo1'), clips: gl.animations, paso: PASO[per.base] || 5.5, mixer, acc, armas, gran, cuerpo, mats: [...mats.values()], nom, actual: null, armaVis: null, haz, torso: EXTRA.includes(per.base) ? ['Spine01', 'Spine02'].map(n => m.getObjectByName(n)).filter(Boolean).map(o => ({ o, q: o.quaternion.clone() })) : null };
    scene.add(g);
    return g;
  }
  // elige la animación según lo que hace y muestra el arma que tiene en la mano
  // a qué altura del piso va otro jugador. Se mide en cada foto que llega y no en el medio, así subir o bajar un escalón no parece un salto
  function altoDe(r, a, c, k) {
    const M = W.mapa(mapaId), al = f => f.al != null ? f.al : (f.al = Math.max(0, f.y - W.piso(M, f.x, f.z, f.y + 0.02))), h = al(a) + (al(c) - al(a)) * k;
    if (h < 0.03) r.salta = false; else if (h > 0.6 || (al(a) > 0.02 && c.y > a.y + 0.02)) r.salta = true;   // subir desde el piso puede ser un escalón
    return r.salta ? h : 0;
  }
  function animar(r, vel, dt) {
    const u = r.g.userData;
    const conG = u.cuerpo ? granadaAntes(r, u, dt) : (r.lanza = null);
    let nodo = ARMA_NODO[W.ARMA_IDS[r.w]] || 'AK';
    if (u.armaVis !== nodo) { if (u.armas[u.armaVis]) u.armas[u.armaVis].visible = false; if (u.armas[nodo]) u.armas[nodo].visible = true; u.armaVis = nodo; }
    if (r.tiroT > 0) r.tiroT -= dt;
    if (r.tajoT > 0) r.tajoT -= dt;
    const mo = modDe(u, nodo); if (u.mod !== mo) { if (u.mod) { u.mod.antes(); u.mod.cancelar(); } u.mod = mo; }
    recargaDe(r, u, mo);
    if (mo && (conG || !r.alive) && mo.activa) mo.cancelar();
    const dc = mo && cam ? Math.hypot(r.g.position.x - cam.position.x, r.g.position.z - cam.position.z) * cam.fov / 80 : 99; u.cercaR = dc < (tactil() ? 14 : 45);
    if (conG) nodo = 'Grenade';
    const q = !r.alive ? 'muere' : r.tajoT > 0 && u.acc.tajo_Knife_1 && nodo === 'Knife_1' ? 'tajo' : r.crouch ? 'agacha' : vel > 0.8 ? 'corre' : r.tiroT > 0 || r.apunta ? 'tira' : 'quieto', qa = u.acc[q + '_' + nodo] ? q + '_' + nodo : q;
    if (qa !== u.actual) {
      const antes = u.acc[u.actual], luego = u.acc[qa];
      if (luego && luego !== antes) {
        luego.reset(); luego.play();
        if (antes) antes.crossFadeTo(luego, q === 'muere' ? 0.08 : 0.18, false);
      }
      u.actual = qa;
    }
    if (u.cuerpo) granadaPeso(r, u);
    // agachado: se queda en la parte baja de la animación
    const an = u.acc[qa];
    if (q === 'agacha' && an && an.time >= 0.6) { an.time = 0.6; an.paused = true; }
    if (q === 'corre' && an) an.timeScale = Math.max(0.6, Math.min(u.paso < 5 ? 2.2 : 1.5, vel / u.paso));
    if (u.torso) for (const h of u.torso) h.o.quaternion.copy(h.q);   // sin la inclinación del cuadro anterior
    if (u.salto) u.salto.antes();
    if (u.cuerpo) u.cuerpo.antes();
    if (mo) mo.antes();
    u.mixer.update(dt);
    if (u.cuerpo) granadaDespues(r, u, q, dt);
    if (u.salto && r.alto != null && r.cur) u.salto.paso(dt, { y: r.cur.y, piso: r.cur.y - r.alto, vel, vivo: r.alive });   // las piernas al saltar y al caer
    if (mo) mo.paso(dt);
    if (u.cor) u.cor.paso(dt);
    if (u.torso) inclinar(r, u, q, dt);
    if (mo && r.alive && !conG && !(r.gT > 0) && u.cercaR && r.g.visible) { r.g.updateMatrixWorld(true); mo.agarrar(); }   // al final, con el torso ya inclinado
    if (u.conPelo && r.alive && r.g.visible) { r.g.updateMatrixWorld(true); u.salto.pelo(dt); }
  }
  // granada en la mano de los demás: la llevan, le sacan el seguro y la sostienen arriba, y la tiran (lanzar_granada.js)
  const TIPO_G = ['granada', 'humo', 'cegadora'];
  function granadaAntes(r, u, dt) {
    const g = r.alive ? r.gra | 0 : 0, tira = r.alive ? r.lanza : null, tipo = tira ? tira.tipo : g ? TIPO_G[(g - 1) % 3] : null;
    if (!r.alive) r.lanza = null;
    const antes = r.gT || 0;
    if (tira) { if (!tira.ya) { tira.ya = true; r.gT = 0.64; } r.gT += dt * 1.1; if (r.gT >= 1.3) { r.gT = 0; r.lanza = null; } }
    else if (g > 3) r.gT = Math.min(0.6, antes + dt);
    else r.gT = Math.max(0, Math.min(0.6, antes) - dt * 3);
    if (g > 3 && antes < 0.3 && r.gT >= 0.3 && r.cur) toca('seguro', 0.45 * aDistancia(r.cur), () => clic(0, 3200, 0.25 * aDistancia(r.cur)), ladoDe(r.cur));   // el seguro
    r.gTipo = tipo; r.gMano = !!tipo && !(tira && (r.gT > 0.76 || !r.lanza));
    return tipo;
  }
  function granadaPeso(r, u) {   // el brazo que lanza va encima de lo que hagan las piernas
    const a = u.acc.lanza, t = r.gT || 0;
    if (!(t > 0)) { if (u.gAct) { a.stop(); u.gAct = false; } return; }
    if (!u.gAct) { a.reset(); a.play(); u.gAct = true; }
    const k = t > 1.05 ? Math.max(0, (1.3 - t) / 0.25) : Math.min(1, t / 0.12);
    a.enabled = true; a.timeScale = 0; a.time = Math.min(t, 1.299); a.setEffectiveWeight(40 * k * k * k);
  }
  function granadaDespues(r, u, q, dt) {   // el peso del cuerpo, la anilla en la otra mano y qué se ve
    const t = r.gT || 0, quieto = q === 'quieto' || q === 'tira' ? 1 : 0;
    r.gPi = r.gPi == null ? quieto : r.gPi + (quieto - r.gPi) * Math.min(1, dt * 10);
    if (t > 0) { r.g.updateMatrixWorld(true); u.cuerpo.despues(t, r.gPi < 0.02 ? 0 : r.gPi, 1); }
    u.cuerpo.anilla(r.alive ? t : 0);
    for (const k in u.gran) { const m = u.gran[k]; m.g.visible = r.gMano && k === r.gTipo; m.an.visible = t < 0.3; }
    const arma = u.armas[u.armaVis]; if (arma) arma.visible = !r.gTipo;
  }
  // el torso sube o baja con la mirada, así los demás ven a dónde apunta el arma; cada tiro la sacude un poco
  const _ejeX = new T.Vector3(), _qp = new T.Quaternion(), _qi = new T.Quaternion();
  function inclinar(r, u, q, dt) {
    const fuerza = q === 'muere' ? 0 : q === 'quieto' ? 0.35 : 1, rx = r.cur ? r.cur.rx || 0 : 0;
    const meta = Math.max(-0.9, Math.min(0.9, rx)) * fuerza + (r.tiroT > 0.37 && q !== 'muere' ? 0.07 : 0);
    u.incl = (u.incl || 0) + (meta - (u.incl || 0)) * Math.min(1, dt * 16);
    for (const h of u.torso) h.q.copy(h.o.quaternion);
    if (Math.abs(u.incl) < 0.01) return;
    r.g.updateMatrixWorld(true); _ejeX.set(1, 0, 0).transformDirection(r.g.matrixWorld);
    for (const h of u.torso) {
      h.o.parent.getWorldQuaternion(_qp); const eje = _ejeX.clone().applyQuaternion(_qp.invert());
      h.o.quaternion.premultiply(_qi.setFromAxisAngle(eje, u.incl / u.torso.length));
    }
  }
  // armas 3D en primera persona: se sacan del soldado en pose de disparo para que apunten hacia adelante
  const LARGO = { fusil: 0.78, subfusil: 0.6, escopeta: 0.85, franco: 1.0, pistola: 0.3, cuchillo: 0.34 };
  function armasVM() {
    const gl = GLB.soldado, m = T.SkeletonUtils.clone(gl.scene), mix = new T.AnimationMixer(m);
    const c = gl.animations.find(a => /(^|\|)Idle_Shoot$/.test(a.name));
    if (c) { mix.clipAction(c).play(); mix.update(0); }
    m.updateMatrixWorld(true);
    const giro = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI);
    for (const w in ARMA_NODO) {
      if (w === 'cuchillo') continue;
      const src = m.getObjectByName(ARMA_NODO[w]); if (!src || !VM[w]) continue;
      const q = new T.Quaternion(), ws = new T.Vector3();
      src.getWorldQuaternion(q); src.getWorldScale(ws);
      const it = src.clone(); it.visible = true; it.position.set(0, 0, 0); it.quaternion.copy(giro.clone().multiply(q)); it.scale.copy(ws);
      const h = new T.Group(); h.add(it); h.updateMatrixWorld(true);
      let b = new T.Box3().setFromObject(h);
      const largo = Math.max(1e-6, b.max.z - b.min.z);
      it.scale.multiplyScalar(LARGO[w] / largo); h.updateMatrixWorld(true);
      b = new T.Box3().setFromObject(h);
      it.position.set(-(b.min.x + b.max.x) / 2, -b.max.y + 0.02, 0.12 - b.max.z);
      const g = VM[w];
      g.children.slice().forEach(ch => g.remove(ch));   // fuera el arma y las manos de cajas
      g.add(h);
      PUNTA[w] = 0.12 - LARGO[w];
    }
    // las armas nuevas en la mano propia
    const arN = GLB.armasN || GLB.armas;
    if (arN) for (const w of ['fusil', 'subfusil', 'escopeta', 'franco']) {
      const n = armaNueva(w === 'fusil' ? 'Rifle' : ARMA_NODO[w], LARGO[w], -1, arN); if (!n || !VM[w]) continue;
      const b = new T.Box3().setFromObject(n); n.position.set(0, -b.max.y + 0.02, 0.12 - b.max.z);
      const g = VM[w]; g.children.slice().forEach(ch => g.remove(ch)); g.add(n); modVM(w);
    }
    if (arN && GLB.cortas) {
      const p = armaNueva('Pistol', LARGO.pistola, -1, arN), k = GLB.cortas.scene.getObjectByName('arma_Knife');
      if (p && VM.pistola) { const b = new T.Box3().setFromObject(p); p.position.set(0, -b.max.y + 0.02, 0.12 - b.max.z); const g = VM.pistola; g.children.slice().forEach(ch => g.remove(ch)); g.add(p); pistolaVM(g); modVM('pistola'); }
      if (k && VM.cuchillo) {
        const c = k.clone(), h = new T.Group(), g = VM.cuchillo; c.position.set(0, 0, 0); c.quaternion.identity(); c.scale.set(1, 1, 1); h.add(c);
        h.scale.setScalar(0.3); h.rotation.set(0.25, Math.PI, 0, 'YXZ'); h.rotation.x = -0.25; h.position.set(0.01, -0.015, -0.01); g.children.slice().forEach(ch => g.remove(ch)); g.add(h);
      }
    }
    const rl = m.getObjectByName('RocketLauncher');
    if (rl) {
      const q = new T.Quaternion(), ws = new T.Vector3(); rl.getWorldQuaternion(q); rl.getWorldScale(ws);
      const it = rl.clone(); it.visible = true; it.position.set(0, 0, 0); it.quaternion.copy(q); it.scale.copy(ws);
      const h = new T.Group(); h.add(it); h.updateMatrixWorld(true);
      let b = new T.Box3().setFromObject(h); const sz = b.getSize(new T.Vector3());
      it.scale.multiplyScalar(1.1 / Math.max(1e-6, sz.x, sz.y, sz.z)); h.updateMatrixWorld(true);
      b = new T.Box3().setFromObject(h); const ce = b.getCenter(new T.Vector3());
      it.position.set(-ce.x, -b.min.y, -ce.z);
      BAZ = h;
      for (const x of items.values()) if (x.tipo === 'bazuca') { const p = x.g.position.clone(); scene.remove(x.g); x.g = itemNuevo('bazuca'); x.g.position.copy(p); }
    }
  }
  let BAZ = null;
  // mi arma en primera persona: dónde queda la boca (el fogonazo) y el módulo que mueve las piezas y mis manos
  const modsV = {}, BOCA = {}, vistaS = window.crearSalto ? crearSalto.vista() : null;
  function modVM(w) {
    const g = VM[w], suf = BR_SUF[w], b = g.getObjectByName(suf + '_boca'); delete modsV[w];
    if (b) { g.updateMatrixWorld(true); BOCA[w] = g.worldToLocal(new T.Vector3().setFromMatrixPosition(b.matrixWorld)); }
    if (recG()) { const a = RG.arma(w, g.getObjectByName('arma_' + suf)); a.alSoltar = sueltaV; modsV[w] = a; }
  }
  // Los brazos del personaje que usa uno, con las manos en el mismo agarre que ven los demás: se copian quietos
  // de la pose de disparo y se cuelgan del arma en primera persona.
  const BR_SUF = { fusil: 'Rifle', subfusil: 'SMG', escopeta: 'Shotgun', franco: 'Sniper', pistola: 'Pistol', cuchillo: 'Knife' };
  const brazos = {};   // arma -> { clave, g }
  function brazosVM(w) {
    const S = C && C.S(), p = S && S.players.find(x => x.id === C.me()); if (!p || !VM[w] || !BR_SUF[w]) return;
    const listo = EXTRA.includes(p.skin) && GLB[p.skin] && modelosListos, clave = listo ? p.skin + (S.settings.mode === 'equipos' ? p.team : '') : '';
    const b = brazos[w]; if (b && b.clave === clave && (!b.g || b.g.parent)) return;
    // los brazos comparten los vértices con el personaje: se sueltan sin borrarlos, porque si no otra arma podía quedar con la manga rota
    if (b && b.g) b.g.traverse(o => { if (o.isSkinnedMesh) { o.geometry.attributes = {}; o.skeleton.dispose(); } });
    if (b && b.g) { if (b.mod) b.mod.quitarBrazos(); if (b.g.parent) b.g.parent.remove(b.g); b.g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
    brazos[w] = { clave, g: null }; if (!clave) return;
    const mo = modsV[w];
    if (mo) {
      const modo = S.settings.mode;
      try { brazos[w].mod = mo; brazos[w].g = mo.brazos(GLB[p.skin], T.SkeletonUtils.clone, mat => { const m = mat.clone(); m.side = T.DoubleSide; if (modo === 'equipos' && m.name === MAIN[p.skin]) m.color.set(p.team === 'r' ? '#c8241a' : '#1d4fd8'); m.map = texturaPiel(p.skin, m.map); return m; }); VM[w].children.filter(c => c.userData.mano).forEach(c => { c.visible = false; }); return; }
      catch (e) { console.warn('brazos con recarga', e); mo.quitarBrazos(); brazos[w].mod = null; }
    }
    try { brazos[w].g = armarBrazos(w, p, S.settings.mode); } catch (e) { console.warn('brazos', e); }
  }
  // la piel de algunas texturas trae pintada una sombra naranja muy fuerte en la parte de afuera del brazo, que es
  // justo la que se ve en primera persona: se acerca al tono de piel del personaje
  const PIEL = { callejera: [186, 116, 82] }, pielTex = {};
  function texturaPiel(skin, map) {
    if (!PIEL[skin] || !map || !map.image || !map.image.width) return map;
    if (pielTex[skin]) return pielTex[skin];
    const N = Math.min(1024, map.image.width), c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.drawImage(map.image, 0, 0, N, N);
    const im = x.getImageData(0, 0, N, N), d = im.data, t = PIEL[skin];
    for (let i = 0; i < d.length; i += 4) if (d[i] > 80 && d[i] - d[i + 2] > 35 && d[i] > d[i + 1] + 15) { const l = 0.62 + 0.4 * d[i] / 255; for (let k = 0; k < 3; k++) d[i + k] = d[i + k] * 0.25 + Math.min(255, t[k] * l) * 0.75; }
    x.putImageData(im, 0, 0); const n = new T.CanvasTexture(c); n.flipY = map.flipY; n.wrapS = map.wrapS; n.wrapT = map.wrapT; n.encoding = map.encoding; return pielTex[skin] = n;
  }
  // las manos con la granada en primera persona (lanzar_granada.js): una por personaje y granada
  const brGra = {};
  function brazosGra(tipo) {
    const S = C && C.S(), p = S && S.players.find(x => x.id === C.me()); if (!p || !window.brazosGranada || !EXTRA.includes(p.skin) || !GLB[p.skin] || !GLB.granadas) return null;
    const eq = S.settings.mode === 'equipos', k = p.skin + tipo + (eq ? p.team : ''); if (k in brGra) return brGra[k];
    brGra[k] = null;
    try {
      const m = T.SkeletonUtils.clone(GLB[p.skin].scene); m.scale.setScalar(0.82); m.updateMatrixWorld(true);
      const b = window.brazosGranada(T, m, GLB[p.skin].animations, granadaNueva(tipo, true), typeof AJUSTE_GRANADA === 'undefined' ? undefined : AJUSTE_GRANADA[p.skin]);
      for (const l of [b.der, b.izq]) { for (const o of l.children) if (o.isMesh) { if (eq && o.material.name === MAIN[p.skin]) o.material.color.set(p.team === 'r' ? '#c8241a' : '#1d4fd8'); o.material.map = texturaPiel(p.skin, o.material.map); } l.visible = false; }
      b.caja = new T.Group(); b.caja.add(b.der, b.izq); vmScene.add(b.caja); brGra[k] = b;
    } catch (e) { console.warn('manos con la granada', e); }
    return brGra[k];
  }
  function armarBrazos(w, p, modo) {
    const gl = GLB[p.skin], m = T.SkeletonUtils.clone(gl.scene), mix = new T.AnimationMixer(m);
    mix.clipAction(gl.animations.find(a => a.name === 'Idle_Shoot_' + BR_SUF[w])).play(); mix.update(0.3); m.updateMatrixWorld(true);
    const ref = m.getObjectByName(ARMA_NODO[w]), pos0 = n => new T.Vector3().setFromMatrixPosition(m.getObjectByName(n).matrixWorld), out = new T.Group();
    const inv = new T.Matrix4().copy(ref.matrixWorld).invert();
    // el antebrazo se alarga hacia atrás para que no se vea dónde termina
    const br = {}; for (const l of ['R', 'L']) { const W0 = pos0(l + '_Hand'), u = pos0(l + '_Forearm').sub(W0), L = u.length(); br[l] = { W0, u: u.clone().divideScalar(L), L, d: u.clone().divideScalar(L).add(new T.Vector3(0, -0.25, 0)) }; }
    const lado = { R: /^R_(Hand|Forearm|Elbow|Thumb|Index|Mid|Ring|Pinky)/, L: /^L_(Hand|Forearm|Elbow|Thumb|Index|Mid|Ring|Pinky)/ };
    const quiere = w === 'cuchillo' ? ['R'] : ['R', 'L'], M = new T.Matrix4(), B = new T.Matrix4();
    m.traverse(o => { if (o.isSkinnedMesh) for (const l of quiere) lados(o, l); });
    function lados(o, L1) {
      const ge = o.geometry, P = ge.attributes.position, N = ge.attributes.normal, U = ge.attributes.uv, I = ge.attributes.skinIndex, G = ge.attributes.skinWeight, bs = o.skeleton.bones;
      const de = bs.map(h => lado.R.test(h.name) ? 'R' : lado.L.test(h.name) ? 'L' : ''), mats = bs.map((h, i) => new T.Matrix4().multiplyMatrices(h.matrixWorld, o.skeleton.boneInverses[i]).multiply(o.bindMatrix));
      const ii = i => [I.getX(i), I.getY(i), I.getZ(i), I.getW(i)], gg = i => [G.getX(i), G.getY(i), G.getZ(i), G.getW(i)];
      const lv = new Array(P.count); for (let i = 0; i < P.count; i++) { const a = ii(i), g = gg(i); let k = 0; for (let c = 1; c < 4; c++) if (g[c] > g[k]) k = c; lv[i] = de[a[k]]; }
      const ix = ge.index, mapa = new Map(), pos = [], nor = [], uv = [], idx = [], v = new T.Vector3();
      const pone = i => {
        if (mapa.has(i)) return mapa.get(i);
        const a = ii(i), g = gg(i); M.elements.fill(0); for (let c = 0; c < 4; c++) if (g[c]) for (let e = 0; e < 16; e++) M.elements[e] += mats[a[c]].elements[e] * g[c];
        B.multiplyMatrices(inv, M); v.fromBufferAttribute(P, i).applyMatrix4(M);
        const z = br[lv[i]], al = Math.max(0, Math.min(1, (v.clone().sub(z.W0).dot(z.u) / z.L - 0.75) / 0.2)); if (al > 0) v.addScaledVector(z.d, al * 0.5);
        v.applyMatrix4(inv); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(N, i).transformDirection(B); nor.push(v.x, v.y, v.z); if (U) uv.push(U.getX(i), U.getY(i));
        const n = pos.length / 3 - 1; mapa.set(i, n); return n;
      };
      for (let t = 0; t < ix.count; t += 3) { const a = ix.getX(t), b = ix.getX(t + 1), c = ix.getX(t + 2), l = lv[a]; if (l === L1 && lv[b] === l && lv[c] === l) idx.push(pone(a), pone(b), pone(c)); }
      if (!idx.length) return;
      const n = new T.BufferGeometry(); n.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); n.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); if (U) n.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); n.setIndex(idx);
      const mt = o.material.clone(); mt.side = T.DoubleSide; if (modo === 'equipos' && mt.name === MAIN[p.skin]) mt.color.set(p.team === 'r' ? '#c8241a' : '#1d4fd8');
      mt.map = texturaPiel(p.skin, mt.map);
      const me = new T.Mesh(n, mt); me.frustumCulled = false; out.add(me);
    }
    const arma = VM[w].getObjectByName(w === 'cuchillo' ? 'arma_Knife' : 'arma_' + BR_SUF[w]);
    (arma || VM[w]).add(out); VM[w].children.filter(c => c.userData.mano).forEach(c => { c.visible = false; });
    return out;
  }

  // ================= zombis (modo supervivencia) =================
  // Modelos propios, con una versión más liviana para celulares. 'teju' es la jefa final, la Bruja.
  const TIPOS_Z = ['zombi', 'gordo', 'brazo', 'medio', 'explosivo', 'teju'];
  const ARCH_Z = { zombi: 'comun', gordo: 'gordo', brazo: 'brazo', medio: 'medio', explosivo: 'explosivo', teju: 'bruja' };
  const ALTO_Z = { zombi: 1.8, gordo: 1.85, brazo: 2.05, medio: 1, explosivo: 1.8, teju: 2 };   // el que se arrastra se mide erguido: por el piso queda en unos 0,6 m
  const ALTO_TIRO = Object.assign({}, ALTO_Z, { medio: 0.75 });   // hasta dónde le entran los tiros
  const GLBZ = {}; let cargandoZ = null;
  const zombis = new Map();
  J.cargarZombis = () => {
    if (cargandoZ) return cargandoZ;
    if (!T.GLTFLoader || !T.SkeletonUtils) return Promise.resolve(false);
    const L = new T.GLTFLoader();
    cargandoZ = Promise.all(Object.entries(ARCH_Z).map(([k, u]) => new Promise(res =>
      L.load('modelos/zombis/zombi_' + u + (matchMedia('(pointer:coarse)').matches ? '_movil' : '') + '.glb?v=70', g => { prepararGLB(g); medirZ(g, k); GLBZ[k] = g; res(); }, null, () => res()))))
      .then(() => { for (const z of zombis.values()) scene.remove(z.g); zombis.clear(); return true; });
    return cargandoZ;
  };
  // escala para que cada zombi tenga su alto
  function medirZ(g, k) {
    g.scene.updateMatrixWorld(true);
    const b = new T.Box3().setFromObject(g.scene), h = Math.max(0.01, b.max.y - b.min.y);
    g.userData.escala = ALTO_Z[k] / h;
    g.userData.suelo = -b.min.y;
  }
  function zombiNuevo(tipo, caliente) {
    const gl = GLBZ[tipo] || GLBZ.zombi;
    const g = new T.Group(); let u;
    if (gl) {
      const m = T.SkeletonUtils.clone(gl.scene);
      m.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
      const dentro = new T.Group(); dentro.add(m); dentro.rotation.y = Math.PI;
      const e = gl.userData.escala || 1; dentro.scale.setScalar(e); dentro.position.y = (gl.userData.suelo || 0) * e;
      g.add(dentro);
      const mixer = new T.AnimationMixer(m), clip = re => gl.animations.find(a => re.test(a.name));
      const acc = {};
      const pide = { quieto: [/(^|\|)(Zombie)?Idle$/, /(^|\|)Flying_Idle$/], camina: [/(^|\|)Walk$/, /(^|\|)Crawl$/, /(^|\|)Flying_Idle$/], corre: [/(^|\|)Run_Arms$/, /(^|\|)Run$/, /(^|\|)Crawl$/, /(^|\|)Fast_Flying$/],
        ataca: [/(^|\|)Headbutt$/, /(^|\|)Punch$/, /(^|\|)Idle_Attack$/, /(^|\|)Run_Attack$/, /(^|\|)Attack$/, /(^|\|)Crawl$/], muere: [/(^|\|)Death$/], aturdido: [/(^|\|)HitReact$/] };
      if (tipo === 'medio') { pide.camina = [/(^|\|)Crawl$/]; pide.corre = [/(^|\|)Crawl$/]; pide.ataca = [/(^|\|)Punch$/, /(^|\|)Crawl$/]; }
      if (tipo === 'teju') { pide.rayo = [/^Rayos$/]; pide.invoca = [/^Invoca$/]; pide.bola = [/^Punch$/]; }
      for (const k in pide) { for (const re of pide[k]) { const c = clip(re); if (c) { acc[k] = mixer.clipAction(c); break; } } }
      if (acc.bola) acc.bola = mixer.clipAction(acc.bola.getClip().clone());   // la bola usa el mismo golpe, pero una sola vez
      for (const k of ['muere', 'rayo', 'invoca', 'bola']) if (acc[k]) { acc[k].setLoop(T.LoopOnce, 1); acc[k].clampWhenFinished = true; }
      u = { modelo: true, mixer, acc, actual: null };
      if (tipo === 'teju') {   // materiales propios: cuando queda al descubierto brilla toda de azul hielo
        const mats = [];
        m.traverse(o => { if (o.isMesh) { o.material = [].concat(o.material).map(x => { const c = x.clone(); if (brilloZ.has(x)) brilloZ.set(c, brilloZ.get(x)); mats.push(c); return c; }); if (o.material.length === 1) o.material = o.material[0]; } });
        u.mats = mats; u.manos = ['Dedos_L', 'Dedos_R'].map(n => m.getObjectByName(n));
      }
    } else {
      // sin modelos: un muñeco verde de cajas
      const mat = new T.MeshLambertMaterial({ color: '#5f8a3a' }), ropa = new T.MeshLambertMaterial({ color: '#4a3b2a' });
      const alto = ALTO_Z[tipo] || 1.8, c1 = new T.Mesh(new T.BoxGeometry(0.6, alto * 0.45, 0.35), ropa); c1.position.y = alto * 0.5;
      const c2 = new T.Mesh(new T.BoxGeometry(0.4, 0.4, 0.4), mat); c2.position.y = alto * 0.85;
      const b1 = new T.Mesh(new T.BoxGeometry(0.15, 0.15, 0.6), mat); b1.position.set(0.2, alto * 0.65, -0.3); const b2 = b1.clone(); b2.position.x = -0.2;
      g.add(c1, c2, b1, b2); u = { modelo: false };
      if (caliente) [mat, ropa].forEach(m => { m.emissive.set('#ff8a3a'); m.emissiveIntensity = 1.3; });
    }
    g.userData = u; scene.add(g);
    return g;
  }
  // el brillo de un zombi: con un color brilla entero; sin color vuelve al suyo (ojos, runas, panza)
  const brilloZ = new WeakMap();
  function brillaZ(m, color, k) {
    if (!m.emissive) return;
    let o = brilloZ.get(m); if (!o) brilloZ.set(m, o = { c: m.emissive.getHex(), k: m.emissiveIntensity, map: m.emissiveMap || null });
    const map = color ? null : o.map; if ((m.emissiveMap || null) !== map) { m.emissiveMap = map; m.needsUpdate = true; }
    if (color) m.emissive.set(color); else m.emissive.setHex(o.c); m.emissiveIntensity = color ? k : o.k;
  }
  function animarZ(z, dt) {
    const u = z.g.userData;
    if (!u.modelo) { if (z.estado === 2) z.g.rotation.x = -Math.min(1.5, (z.muerto || 0) * 4); return; }
    const PZ = { 6: 'rayo', 7: 'invoca', 8: 'bola' };
    const q = z.estado === 2 ? 'muere' : PZ[z.estado] ? PZ[z.estado] : z.estado === 4 && u.acc.aturdido ? 'aturdido' : z.estado === 1 || z.estado === 3 ? 'ataca' : z.estado === 5 || z.vel > 3 ? 'corre' : z.velS > 0.3 ? 'camina' : 'quieto';
    if (q !== u.actual) {
      const antes = u.acc[u.actual], luego = u.acc[q] || u.acc.camina;
      if (luego && luego !== antes) { luego.reset(); luego.play(); if (antes) antes.crossFadeTo(luego, q === 'muere' ? 0.1 : 0.25, false); }
      u.actual = q;
    }
    if (q === 'camina' && u.acc.camina) u.acc.camina.timeScale = Math.max(0.6, Math.min(1.6, z.velS / 1.8));
    u.mixer.update(dt);
  }
  function zombisSnap(Z) {
    const now = performance.now(), vistos = new Set();
    for (const e of Z) {
      const [id, ti, x, y, zz, ry, estado, vel] = e; vistos.add(id);
      let z = zombis.get(id);
      if (!z) { const tipo = TIPOS_Z[ti] || 'zombi'; z = { id, tipo, g: zombiNuevo(tipo, visionNoche), buf: [], estado: 0, vel: 0, velS: 0, cur: null, gruT: 2 + Math.random() * 5, muerto: 0 }; zombis.set(id, z); }
      if (!z.buf.length) { const i = salen.findIndex(p => Math.hypot(p.x - x, p.z - zz) < 1.2); if (i >= 0) { salen.splice(i, 1); z.sube = 0.9; } }
      if (estado === 2 && z.estado !== 2) { z.muerto = 0.001; if (ti === 5 && poderes()) PB.muerte(new T.Vector3(x, y, zz)); vozZ('zmuere', { x, z: zz }, tipo2(ti), 0.8); }
      z.estado = estado; z.vel = vel;
      z.buf.push({ t: now, x, y, z: zz, ry, rx: 0 }); if (z.buf.length > 30) z.buf.shift();
    }
    for (const [id, z] of zombis) if (!vistos.has(id)) { scene.remove(z.g); zombis.delete(id); }
  }
  function interp(buf, rt) {
    let a = buf[0], c = buf[buf.length - 1];
    for (let i = buf.length - 1; i >= 0; i--) if (buf[i].t <= rt) { a = buf[i]; c = buf[i + 1] || buf[i]; break; }
    const k = c.t > a.t ? Math.max(0, Math.min(1, (rt - a.t) / (c.t - a.t))) : 1;
    let dr = c.ry - a.ry; while (dr > Math.PI) dr -= 2 * Math.PI; while (dr < -Math.PI) dr += 2 * Math.PI;
    return { x: a.x + (c.x - a.x) * k, y: a.y + (c.y - a.y) * k, z: a.z + (c.z - a.z) * k, ry: a.ry + dr * k };
  }
  function zombisTick(dt, rt) {
    for (const z of zombis.values()) {
      if (!z.buf.length) continue;
      const cur = interp(z.buf, rt);
      const v = z.cur ? Math.hypot(cur.x - z.cur.x, cur.z - z.cur.z) / Math.max(dt, 0.001) : 0;
      z.velS = z.velS * 0.85 + Math.min(v, 10) * 0.15;
      z.cur = cur;
      if (z.estado === 2) z.muerto += dt;
      z.g.visible = z.estado !== 2 || z.muerto < (z.tipo === 'teju' ? 4.2 : 2.4);
      if (z.sube > 0) z.sube = Math.max(0, z.sube - dt);   // el invocado sale del piso
      z.g.position.set(cur.x, cur.y - (z.sube ? z.sube / 0.9 * 1.9 : 0), cur.z); z.g.rotation.y = cur.ry;
      animarZ(z, dt);
      if (z.tipo === 'teju') brujaTick(z);
      // gruñidos de vez en cuando (más seguido si está cerca)
      if (z.estado !== 2 && (z.gruT -= dt) <= 0) { z.gruT = 3 + Math.random() * 6; gruDe(z.cur, z.tipo); }
    }
  }
  // dónde está ahora la cabeza que se ve (se agacha, se adelanta al atacar...): ahí entra el tiro a la cabeza
  function cabezaZ(z) {
    const u = z.g.userData; if (!u.modelo) return null;
    if (u.cabeza === undefined) u.cabeza = z.g.getObjectByName('Head') || null;
    if (!u.cabeza) return null; u.cabeza.getWorldPosition(manoA); return [manoA.x, manoA.y + 0.08, manoA.z];
  }
  // ---------- los poderes de la Bruja (bruja_poderes.js dibuja; el daño lo decide el anfitrión) ----------
  let PB = null; const salen = [];
  function poderes() { if (!PB && window.crearPoderes && scene) PB = crearPoderes(T, scene, { movil: tactil(), tam: 0.55 }); return PB; }
  const manoA = new T.Vector3(), manoB = new T.Vector3();
  function brujaTick(z) {
    const u = z.g.userData; if (!u.mats) return;
    const ex = campC && campC[8] > 0 && z.estado !== 2;
    if (!visionNoche) for (const c of u.mats) brillaZ(c, ex ? '#7fd8ff' : null, 0.55 + Math.sin(performance.now() / 120) * 0.25);
    if (!poderes() || !u.manos[0] || !u.manos[1]) return;
    u.manos[0].getWorldPosition(manoA); u.manos[1].getWorldPosition(manoB);
    PB.manos(manoA, manoB, z.estado === 2 || ex ? 0 : z.estado >= 6 ? 1 : 0.25);
  }
  function poderBruja(m) {
    const P = poderes(); if (!P) return;
    const v = a => new T.Vector3(a[0], a[1], a[2]), d = a => cam ? Math.hypot(a[0] - cam.position.x, a[2] - cam.position.z) : 30, cerca = a => 1 / (1 + d(a) / 10), lado = a => ladoDe({ x: a[0], z: a[2] });
    if (m.ev === 'bola') {
      for (const a of m.a) P.orbe(v(m.o), v(a), { vel: 14, alLlegar: q => boomSnd(0.35 / (1 + d([q.x, 0, q.z]) / 10), d([q.x, 0, q.z]), ladoDe(q)) });
      const k = cerca(m.o); raspa(0, 0.45, 300, 1500, 0.4 * k); tono(520, 0, 0.35, 'sine', 0.12 * k);
    } else if (m.ev === 'rayo') {
      for (const a of m.a) {
        P.rayo(v(a), { aviso: m.aviso, radio: m.radio, alCaer: () => { luz.boom.position.set(a[0], a[1] + 2, a[2]); luz.boom.color.set('#a070ff'); luz.boom.intensity = 5; boomSnd(0.8 * cerca(a), d(a), lado(a)); metal(0, 0.3, 5200, 900, 0.5 * cerca(a), 1); if (d(a) < 8) yo.temblor = Math.max(yo.temblor || 0, 0.2); } });
        const k = cerca(a); tono(240, 0, m.aviso, 'sawtooth', 0.05 * k); tono(480, 0.4, m.aviso - 0.4, 'sine', 0.08 * k);
      }
    } else if (m.ev === 'invoca') { rugido(0.9); for (const a of m.a) { P.invoca(v(a), { dura: 1.6 }); salen.push({ x: a[0], z: a[2] }); } if (salen.length > 12) salen.splice(0, salen.length - 12); }
  }
  const tipo2 = ti => TIPOS_Z[ti] || 'zombi';
  // la voz de un zombi (que: zgru, zataca, zduele o zmuere); el gordo suena más grave y el medio cuerpo más agudo
  const VOZ_Z = { gordo: 0.74, brazo: 0.94, medio: 1.22, explosivo: 1.08, teju: 1.4 };
  const zVozT = {};
  function vozZ(que, p, tipo, vol) {
    if (!soundOn || !actx || !cam || !p) return true;
    const d = Math.hypot(p.x - cam.position.x, p.z - cam.position.z); if (d > 32) return true;
    const t = performance.now(); if (t - (zVozT[que] || 0) < (que === 'zmuere' ? 40 : 90)) return true;   // que una horda no suene toda junta
    if (!sonar(que, vol * Math.pow(1 - d / 32, 1.5), ladoDe(p), d > 6 ? Math.max(800, 12000 / (1 + (d - 6) / 6)) : 0, VOZ_Z[tipo] || 1)) return false;
    zVozT[que] = t; return true;
  }
  function gruDe(p, tipo, ataca) {
    if (!soundOn || !actx || !cam) return;
    if (vozZ(ataca ? 'zataca' : 'zgru', p, tipo, ataca ? 0.8 : 0.6)) return;
    const dx = p.x - cam.position.x, dz = p.z - cam.position.z, d = Math.hypot(dx, dz);
    if (d > 26) return;
    const vol = Math.pow(1 - d / 26, 1.5) * 0.5, rel = Math.atan2(-dx, -dz) - cam.rotation.y;
    try {
      const t = actx.currentTime, dur = 0.6 + Math.random() * 0.6, o = actx.createOscillator(), f = actx.createBiquadFilter(), g = actx.createGain();
      const base = tipo === 'gordo' ? 70 : tipo === 'brazo' ? 85 : tipo === 'medio' ? 140 : 105;
      o.type = 'sawtooth'; o.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.3), t); o.frequency.linearRampToValueAtTime(base * 0.75, t + dur);
      const lfo = actx.createOscillator(), lg = actx.createGain(); lfo.frequency.value = 7 + Math.random() * 6; lg.gain.value = base * 0.08; lfo.connect(lg); lg.connect(o.frequency);
      f.type = 'bandpass'; f.frequency.value = 450 + Math.random() * 300; f.Q.value = 3;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      let out = g; if (actx.createStereoPanner) { const pn = actx.createStereoPanner(); pn.pan.value = Math.max(-1, Math.min(1, -Math.sin(rel) * Math.min(1, d / 3))); g.connect(pn); out = pn; }
      o.connect(f); f.connect(g); out.connect(actx.destination);
      o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
    } catch (e) { }
  }
  const esZombi = id => typeof id === 'string' && zombis.has(id);

  // ================= granadas, molotov y ácido =================
  const PROY = ['granada', 'molotov', 'acido', 'ruido', 'humo', 'cohete', 'cegadora'];
  const NODO_G = { granada: 'granada_Frag', humo: 'granada_Humo', cegadora: 'granada_Cegadora' };
  // una granada de verdad; entera es con la anilla y la palanca, y si no, como sale volando
  function granadaNueva(tipo, entera) {
    const o = NODO_G[tipo] && GLB.granadas && GLB.granadas.scene.getObjectByName(NODO_G[tipo]); if (!o) return null;
    const m = o.clone(); m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1);
    m.traverse(x => { if (/_(anilla|palanca)$/.test(x.name)) x.visible = !!entera; }); return m;
  }
  const proys = new Map(), areas = [], humos = [];
  let geoG = null;
  function proyNuevo(tipo) {
    if (!geoG) geoG = { esfera: new T.SphereGeometry(1, 10, 8), botella: new T.CylinderGeometry(0.05, 0.07, 0.28, 8) };
    const g = new T.Group();
    const real = granadaNueva(tipo);
    if (real) { real.scale.setScalar(1.5); g.add(real); scene.add(g); return g; }
    const glp = (tipo === 'granada' || tipo === 'molotov') && GLBP['item_' + tipo];
    if (glp) { const m = glp.scene.clone(true), c = glp.caja, sz = c.getSize(new T.Vector3()), ce = c.getCenter(new T.Vector3()), k = (tipo === 'granada' ? 0.2 : 0.34) / sz.y; m.scale.setScalar(k); m.position.set(-ce.x * k, -ce.y * k, -ce.z * k); g.add(m); if (tipo === 'molotov') { const llama = new T.Sprite(new T.SpriteMaterial({ map: brillo('#ffb040'), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); llama.scale.set(0.35, 0.35, 1); llama.position.y = 0.2; g.add(llama); } }
    else if (tipo === 'granada') { g.add(new T.Mesh(geoG.esfera, new T.MeshPhongMaterial({ color: '#3d4a2a' }))); g.children[0].scale.setScalar(0.1); }
    else if (tipo === 'cohete') {
      const c = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.6, 8), new T.MeshPhongMaterial({ color: '#4d5a32' })); c.rotation.x = Math.PI / 2; g.add(c);
      const pu = new T.Mesh(new T.ConeGeometry(0.06, 0.18, 8), new T.MeshPhongMaterial({ color: '#8a2a1a' })); pu.rotation.x = -Math.PI / 2; pu.position.z = -0.38; g.add(pu);
      const ll = new T.Sprite(new T.SpriteMaterial({ map: brillo('#ffa030'), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); ll.scale.set(0.7, 0.7, 1); ll.position.z = 0.4; g.add(ll);
    }
    else if (tipo === 'bazuca') {
      const m = new T.MeshPhongMaterial({ color: '#4d5a32' }), t = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 1.1, 10), m); t.rotation.z = Math.PI / 2; g.add(t);
      const b = new T.Mesh(new T.CylinderGeometry(0.12, 0.09, 0.2, 10), m); b.rotation.z = Math.PI / 2; b.position.x = 0.6; g.add(b);
      const e = new T.Mesh(new T.BoxGeometry(0.08, 0.2, 0.06), new T.MeshPhongMaterial({ color: '#222' })); e.position.set(-0.1, -0.15, 0); g.add(e);
    }
    else if (tipo === 'molotov') {
      const b = new T.Mesh(geoG.botella, new T.MeshPhongMaterial({ color: '#6b3d12', transparent: true, opacity: 0.85 })); g.add(b);
      const llama = new T.Sprite(new T.SpriteMaterial({ map: brillo('#ffb040'), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); llama.scale.set(0.35, 0.35, 1); llama.position.y = 0.2; g.add(llama);
    } else if (tipo === 'ruido' || tipo === 'humo') {
      const b = new T.Mesh(geoG.botella, new T.MeshPhongMaterial({ color: tipo === 'ruido' ? '#b0281a' : '#8a8f96' })); g.add(b);
      if (tipo === 'ruido') { const l = new T.Sprite(new T.SpriteMaterial({ map: brillo('#ff3a20'), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); l.scale.set(0.4, 0.4, 1); g.add(l); }
    } else {
      const a = new T.Sprite(new T.SpriteMaterial({ map: brillo('#7dff3a'), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); a.scale.set(0.7, 0.7, 1); g.add(a);
      const c = new T.Mesh(geoG.esfera, new T.MeshBasicMaterial({ color: '#8cff2a' })); c.scale.setScalar(0.14); g.add(c);
    }
    scene.add(g); return g;
  }
  const brillos = {};
  function brillo(col) {
    if (brillos[col]) return brillos[col];
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 1, 32, 32, 30); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return brillos[col] = new T.CanvasTexture(c);
  }
  // una bocanada de humo: manchones blancos blandos, sin borde oscuro
  let nubeT = null;
  function nube() {
    if (nubeT) return nubeT;
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * 30, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, R = 18 + Math.random() * 14, v = 215 + Math.random() * 40 | 0, k = `${v},${v},${v}`;
      const gr = g.createRadialGradient(x, y, 1, x, y, R); gr.addColorStop(0, `rgba(${k},.5)`); gr.addColorStop(0.5, `rgba(${k},.28)`); gr.addColorStop(1, `rgba(${k},0)`); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    }
    return nubeT = new T.CanvasTexture(c);
  }
  function proysSnap(G) {
    const vistos = new Set();
    for (const [id, ti, x, y, z] of G) {
      vistos.add(id);
      let p = proys.get(id);
      if (!p) { p = { g: proyNuevo(PROY[ti] || 'granada'), tipo: PROY[ti], obj: [x, y, z] }; p.g.position.set(x, y, z); proys.set(id, p); }
      // el «tic» de la granada al picar en el piso
      if (NODO_G[p.tipo]) { const vy = y - p.obj[1]; if (p.vy < -0.12 && vy > p.vy * 0.5) { const v = aDistancia({ x, z }) * Math.min(1, -p.vy * 2.5); if (v > 0.03) toca('rebote', 0.7 * v, () => { metal(0, 0.05, 2600, 2100, 0.5 * v, 9); golpe(0, 0.12 * v); }, ladoDe({ x, z })); } p.vy = vy; }
      p.obj = [x, y, z];
    }
    for (const [id, p] of proys) if (!vistos.has(id)) { scene.remove(p.g); proys.delete(id); }
  }
  function proysTick(dt) {
    const k = Math.min(1, dt * 14);
    for (const p of proys.values()) {
      const lej = Math.hypot(p.obj[0] - p.g.position.x, p.obj[1] - p.g.position.y, p.obj[2] - p.g.position.z), gira = Math.min(1, lej * 5);   // quieta en el piso no gira
      p.g.position.x += (p.obj[0] - p.g.position.x) * k; p.g.position.y += (p.obj[1] - p.g.position.y) * k; p.g.position.z += (p.obj[2] - p.g.position.z) * k;
      if (p.tipo === 'cohete') { const dx = p.obj[0] - p.g.position.x, dy = p.obj[1] - p.g.position.y, dz = p.obj[2] - p.g.position.z; if (dx * dx + dy * dy + dz * dz > 1e-4) p.g.lookAt(p.g.position.x - dx, p.g.position.y - dy, p.g.position.z - dz); if (Math.random() < dt * 40) humoNegro(p.g.position.x, p.g.position.y, p.g.position.z); }
      else { p.g.rotation.x += dt * 9 * gira; p.g.rotation.z += dt * 6 * gira; }
    }
    // fuegos y charcos de ácido
    let fuegoCerca = null, fd = 1e9;
    for (let i = areas.length - 1; i >= 0; i--) {
      const a = areas[i]; a.t += dt;
      if (a.t >= a.dur) { scene.remove(a.g); areas.splice(i, 1); continue; }
      const fin = Math.min(1, (a.dur - a.t) / 0.8);
      a.g.children.forEach((c, j) => {
        if (c.isSprite) {
          const u = c.userData;
          if (a.tipo === 'fuego') { u.f += dt * (2 + u.v); const s = (0.9 + Math.sin(u.f * 5) * 0.25) * u.s * fin; c.scale.set(s, s * 1.5, 1); c.position.y = u.y + s * 0.5; }
          else if (a.tipo === 'humo') { u.f += dt; const s = Math.min(u.s, 1 + u.f * 3) * (0.9 + Math.sin(u.f + u.v * 6) * 0.08); c.scale.set(s, s, 1); c.position.y = u.y + u.f * 0.08; c.material.opacity = 0.95 * fin; c.material.rotation += dt * (u.v - 0.5) * 0.3; }
          else if (a.tipo === 'ruido') { c.material.opacity = (Math.sin(a.t * 14) > 0 ? 1 : 0.1) * fin; }
          else { u.f += dt * u.v; c.position.y = 0.05 + (u.f % 1) * 0.5; c.material.opacity = (1 - (u.f % 1)) * 0.8 * fin; }
        } else if (c.material) c.material.opacity = (a.tipo === 'fuego' ? 0.35 : 0.55) * fin;
      });
      if (a.tipo === 'ruido' && ((a.beepT = (a.beepT || 0) - dt) <= 0)) { a.beepT = 0.45; tono(1600, 0, 0.08, 'square', 0.06 * aDistancia(a) + 0.01); }
      if (a.tipo === 'fuego') { const d = cam ? Math.hypot(a.x - cam.position.x, a.z - cam.position.z) : 0; if (d < fd) { fd = d; fuegoCerca = a; } if ((a.crepT -= dt) <= 0) a.crepT = arde(a) ? 2.2 : (crepita(a), 0.12 + Math.random() * 0.25); }
    }
    if (luz.fuego) {
      if (fuegoCerca) { luz.fuego.position.set(fuegoCerca.x, fuegoCerca.y + 1, fuegoCerca.z); luz.fuego.intensity = (noche ? 2.2 : 1) * (0.8 + Math.random() * 0.4); }
      else luz.fuego.intensity = 0;
    }
    if (luz.boom && luz.boom.intensity > 0) luz.boom.intensity = Math.max(0, luz.boom.intensity - dt * 14);
    for (let i = humos.length - 1; i >= 0; i--) {
      const h = humos[i]; h.t += dt;
      if (h.t >= h.max) { scene.remove(h.o); humos.splice(i, 1); continue; }
      const k2 = h.t / h.max; h.o.scale.setScalar(h.s0 + h.s1 * k2); h.o.material.opacity = h.op * (1 - k2); h.o.position.y += dt * h.sube;
    }
  }
  function area(m) {
    const g = new T.Group(); g.position.set(m.x, m.y + 0.03, m.z);
    const a = { tipo: m.tipo, x: m.x, y: m.y, z: m.z, dur: (m.dur || 6000) / 1000, t: 0, g, crepT: 0 };
    if (m.tipo === 'humo') {
      for (let i = 0; i < 40; i++) { const an = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 3.7; const sp = new T.Sprite(new T.SpriteMaterial({ map: nube(), transparent: true, depthWrite: false, opacity: 0.95, rotation: Math.random() * 6.28 })); sp.material.color.set(noche ? '#3a3d40' : '#c4c8cc').multiplyScalar(0.88 + Math.random() * 0.12); sp.position.set(Math.cos(an) * r, 0.5 + Math.random() * 2.3, Math.sin(an) * r); sp.userData = { f: 0, v: Math.random(), s: 3.6 + Math.random() * 2, y: sp.position.y }; g.add(sp); }
      raspa(0, 1.5, 3000, 800, 0.2);
    } else if (m.tipo === 'ruido') {
      const l = new T.Sprite(new T.SpriteMaterial({ map: brillo('#ff3a20'), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); l.scale.set(1.6, 1.6, 1); l.position.y = 0.3; g.add(l);
    } else if (m.tipo === 'fuego') {
      const disco = new T.Mesh(new T.CircleGeometry(m.r, 24), new T.MeshBasicMaterial({ color: '#ff5a10', transparent: true, opacity: 0.35, blending: T.AdditiveBlending, depthWrite: false }));
      disco.rotation.x = -Math.PI / 2; g.add(disco);
      for (let i = 0; i < 16; i++) {
        const an = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * m.r * 0.9;
        const sp = new T.Sprite(new T.SpriteMaterial({ map: brillo(i % 3 ? '#ff8a1a' : '#ffd040'), blending: T.AdditiveBlending, depthWrite: false, transparent: true }));
        sp.position.set(Math.cos(an) * r, 0.3, Math.sin(an) * r); sp.userData = { f: Math.random() * 6, v: Math.random(), s: 0.7 + Math.random() * 0.8, y: 0 }; g.add(sp);
      }
      fuegoSnd(m);
    } else {
      const disco = new T.Mesh(new T.CircleGeometry(m.r, 24), new T.MeshBasicMaterial({ color: '#5aff1a', transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false }));
      disco.rotation.x = -Math.PI / 2; g.add(disco);
      for (let i = 0; i < 10; i++) {
        const an = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * m.r * 0.85;
        const sp = new T.Sprite(new T.SpriteMaterial({ map: brillo('#9dff4a'), blending: T.AdditiveBlending, depthWrite: false, transparent: true }));
        sp.scale.set(0.25, 0.25, 1); sp.position.set(Math.cos(an) * r, 0.05, Math.sin(an) * r); sp.userData = { f: Math.random(), v: 0.6 + Math.random() }; g.add(sp);
      }
      chisporrotea(m);
    }
    scene.add(g); areas.push(a);
  }
  function boom(m) {
    const d = cam ? Math.hypot(m.x - cam.position.x, m.y - cam.position.y, m.z - cam.position.z) : 30;
    if (luz.boom) { luz.boom.color.set('#ffa040'); luz.boom.position.set(m.x, m.y + 1.5, m.z); luz.boom.intensity = noche ? 9 : 5; }
    if (EF && !m.verde) {   // fuego, humo y tierra; la mancha en el piso solo si entra entera
      const M = W.mapa(mapaId), p = (x, z) => W.piso(M, x, z, m.y + 0.4), y = p(m.x, m.z), cerca = m.y - y < 1.6;
      const plano = cerca && [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].every(([a, c]) => Math.abs(p(m.x + a, m.z + c) - y) < 0.05);
      sinMarca(!plano, () => EF.explosion({ x: m.x, y: cerca ? y + 0.02 : m.y, z: m.z }));
    } else {
    const bola = new T.Sprite(new T.SpriteMaterial({ map: brillo(m.verde ? '#7dff3a' : '#ff9a2a'), blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 1 }));
    bola.position.set(m.x, m.y + 0.6, m.z); scene.add(bola); humos.push({ o: bola, t: 0, max: 0.45, s0: 1, s1: 9, op: 1, sube: 0 });
    for (let i = 0; i < 9; i++) {
      const h = new T.Mesh(polvoGeo, new T.MeshBasicMaterial({ color: '#3a3a3a', transparent: true }));
      h.position.set(m.x + (Math.random() - 0.5) * 2.5, m.y + 0.3 + Math.random(), m.z + (Math.random() - 0.5) * 2.5); scene.add(h);
      humos.push({ o: h, t: 0, max: 1.6 + Math.random(), s0: 4, s1: 10, op: 0.7, sube: 1.2 });
    }
    }
    if (d < 9) { yo.temblor = Math.max(yo.temblor || 0, (9 - d) / 9 * 0.35); }
    boomSnd(1 / (1 + d / 12), d, ladoDe(m));
  }
  // sonidos
  // de qué lado viene un sonido (-1 izquierda, 1 derecha)
  function ladoDe(m) { if (!cam) return 0; const an = Math.atan2(m.x - cam.position.x, m.z - cam.position.z) - cam.rotation.y - Math.PI; return Math.max(-0.8, Math.min(0.8, -Math.sin(an))); }
  // de cerca se escucha entera; de lejos, apagada y grave
  function boomSnd(vol, d, pan) {
    if (!soundOn || !actx) return;
    try {
      if (sonar('explosion', Math.min(1.1, vol * 1.25), pan || 0, d > 10 ? Math.max(350, 9000 / (1 + (d - 10) / 7)) : d == null ? 1200 : 0, 0.97)) return;
      const t = actx.currentTime, src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
      src.buffer = ruido(); f.type = 'lowpass'; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(120, t + 1.1);
      g.gain.setValueAtTime(0.9 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
      src.connect(f); f.connect(g); g.connect(actx.destination); src.start(t); src.stop(t + 1.3);
      const o = actx.createOscillator(), g2 = actx.createGain(); o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(28, t + 0.6);
      g2.gain.setValueAtTime(0.8 * vol, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.7); o.connect(g2); g2.connect(actx.destination); o.start(t); o.stop(t + 0.75);
    } catch (e) { }
  }
  function aDistancia(p) { if (!cam) return 0; const d = Math.hypot(p.x - cam.position.x, p.z - cam.position.z); return Math.max(0, 1 - d / 28); }
  function fuegoSnd(m) { const v = aDistancia(m); metal(0, 0.5, 600, 200, 0.5 * v, 1); golpe(0, 0.4 * v); raspa(0.02, 0.35, 3000, 900, 0.3 * v); }
  // el fuego ardiendo: la grabación se repite mientras dura y se corta cuando se apaga
  function arde(a) {
    const q = a.dur - a.t; if (!soundOn || !actx || q < 0.3 || !(grab.fuego && grab.fuego.length)) return false;
    const v = aDistancia(a); if (v > 0.02) { const s = sonar('fuego', 0.9 * v, ladoDe(a)); if (s && q < 2.8) s.stop(actx.currentTime + q); }
    return true;
  }
  function crepita(a) { const v = aDistancia(a) * 0.5; if (v > 0.02) clic(0, 1500 + Math.random() * 2500, 0.15 * v); }
  function chisporrotea(m) { const v = aDistancia(m); if (v <= 0) return; metal(0, 0.9, 5000, 2500, 0.35 * v, 1.5); }
  function escupeSnd(z) {
    if (!z || !z.cur) return; const v = aDistancia(z.cur); if (v <= 0.02 || !soundOn || !actx) return;
    try {
      if (vozZ('zataca', z.cur, z.tipo, 0.8)) { metal(0.45, 0.25, 1200, 400, 0.35 * v, 2); return; }
      const t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain(), f = actx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.5);
      f.type = 'lowpass'; f.frequency.value = 900; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35 * v, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      o.connect(f); f.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 0.6);
      metal(0.45, 0.25, 1200, 400, 0.35 * v, 2);
    } catch (e) { }
  }
  // granada cegadora: destello, visión doble, cámara mareada y zumbido (efecto_cegadora.js)
  let ceg = null, menosDestello = store.get('tg_menosdest', false), mareo = null;
  function cegadoraFx() {
    if (!ceg && window.crearCegadora) ceg = window.crearCegadora(ren.domElement, { z: 0 });
    if (ceg) Object.assign(ceg.op, { reducirDestello: menosDestello, sonido: soundOn && !!actx, audio: actx });
    return ceg;
  }
  function flash(m) {
    const d = cam ? Math.hypot(m.x - cam.position.x, m.y - cam.position.y, m.z - cam.position.z) : 30, v = 1 / (1 + d / 12);
    if (luz.boom) { luz.boom.color.set('#ffa040'); luz.boom.position.set(m.x, m.y + 1.5, m.z); luz.boom.intensity = 8; }
    const b = new T.Sprite(new T.SpriteMaterial({ map: brillo('#eaf4ff'), blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 1 }));
    b.position.set(m.x, m.y + 0.4, m.z); scene.add(b); humos.push({ o: b, t: 0, max: 0.35, s0: 2, s1: 7, op: 1, sube: 0 });
    for (let i = 0; i < 4; i++) { const h = new T.Mesh(polvoGeo, new T.MeshBasicMaterial({ color: '#c8ccd0', transparent: true })); h.position.set(m.x + (Math.random() - 0.5), m.y + 0.2 + Math.random() * 0.5, m.z + (Math.random() - 0.5)); scene.add(h); humos.push({ o: h, t: 0, max: 1.2, s0: 2, s1: 5, op: 0.5, sube: 0.8 }); }
    if (soundOn && actx && !sonar('cegadora', v, ladoDe(m), d > 10 ? Math.max(700, 14000 / (1 + (d - 10) / 8)) : 0)) { boomSnd(v * 0.7); metal(0, 0.25, 6500, 2500, 0.9 * v, 1); }
    const S = C.S(), me = S && S.players.find(p => p.id === C.me()), a = S && S.players.find(p => p.id === m.a);
    if (!me || C.obs() || !yo.alive || !yo.s) return;
    // a los compañeros no los marea, salvo con fuego amigo; al que la tiró, siempre
    if (m.a !== C.me() && !S.settings.fa && !['ffa', 'tiempo'].includes(S.settings.mode) && !(S.settings.mode === 'equipos' && a && a.team !== me.team)) return;
    const ojo = [yo.s.x, yo.s.y + yo.eye, yo.s.z], o = [m.x, m.y + 0.15, m.z], e = [o[0] - ojo[0], o[1] - ojo[1], o[2] - ojo[2]], L = Math.hypot(e[0], e[1], e[2]) || 1, f = W.dir(yo.ry, yo.rx), fx = cegadoraFx();
    if (fx) fx.cegar(fx.intensidad({ distancia: L, angulo: Math.acos(Math.max(-1, Math.min(1, (e[0] * f[0] + e[1] * f[1] + e[2] * f[2]) / L))), visible: W.seVe(W.mapa(mapaId), ojo, o) }));
  }
  // tirar (G granada, 3 humo, 4 cegadora, V molotov)
  const CUANTAS = { granada: 'gr', humo: 'hu', cegadora: 'ce', molotov: 'mo', ruido: 'ru', cohete: 'co' };
  // la granada propia: se elige (queda en la mano), se mantiene el disparo (saca el seguro) y se tira al soltar
  const LZ = window.crearLanzador ? window.crearLanzador({
    alSacarSeguro() { toca('seguro', 0.7, () => clic(0, 3200, 0.35)); metal(0.02, 0.12, 5200, 4600, 0.18, 12); },
    alSoltar() {
      const tipo = yo.gra, me = yoS(); yo.graQ = ((me && me[CUANTAS[tipo]]) | 0) - 1;
      C.send({ t: 'lanza', tipo, d: W.dir(yo.ry, yo.rx).map(v => Math.round(v * 1000) / 1000) }); raspa(0, 0.2, 400, 1600, 0.3);
    },
    alTerminar() { const me = yoS(); if (yo.graQ > 0 && me && me[CUANTAS[yo.gra]] > 0) LZ.sacar(); else guardarGra(); }
  }) : null;
  const yoS = () => { const S = C.S(); return S && S.players.find(p => p.id === C.me()); };
  const graVuela = () => yo.gra && LZ.estado === 'lanzando' && LZ.enMano;   // ya la está tirando: no se puede guardar
  function elegirGra(tipo) {
    const me = yoS(); if (!me || !yo.alive || yo.curando || C.obs()) return;
    if (yo.gra && LZ.estado !== 'lista' && LZ.estado !== 'sacando') return;
    if (yo.gra === tipo) { guardarGra(); return; }   // tocarla de nuevo la guarda
    if (!(me[CUANTAS[tipo]] > 0)) { SFX.vacio(); return; }
    yo.gra = tipo; yo.reloadT = 0; yo.tajo = null; LZ.sacar(); toca('cambio', 0.4, () => raspa(0, 0.15, 500, 1100, 0.2)); armaHUD(); tiraHUD();
  }
  function guardarGra() { if (!yo.gra) return; yo.gra = null; LZ.guardar(); yo.cambioT = 0.28; yo.latch = !!inp.fire; yo.nextFire = Math.max(yo.nextFire || 0, performance.now() + 280); armaHUD(); tiraHUD(); }
  function graBaja() { if (yo.gra) LZ.apretar(); }
  function graSube() { if (yo.gra) LZ.soltar(); }
  function graCancela() { if (yo.gra) LZ.cancelar(); }   // se perdió el mouse o el toque: no se tira sola
  function lanzar(tipo) {
    if (NODO_G[tipo] && LZ) { elegirGra(tipo); return; }
    if (graVuela()) return; guardarGra();
    const S = C.S(), ya = performance.now(); if (!S || !yo.alive || C.obs() || ya - (yo.tiroG || 0) < 650) return;
    if (!NODO_G[tipo] && S.settings.mode !== 'zombis' && S.settings.mode !== 'campana') return;
    const me = S.players.find(p => p.id === C.me()); if (!me || !(me[CUANTAS[tipo]] > 0)) return;
    yo.tiroG = ya;
    if (tipo === 'cohete') { boomSnd(0.25); raspa(0, 0.5, 900, 200, 0.4); yo.kick = (yo.kick || 0) + 0.25; yo.temblor = Math.max(yo.temblor || 0, 0.15); }
    C.send({ t: 'lanza', tipo, d: W.dir(yo.ry, yo.rx).map(v => Math.round(v * 1000) / 1000) });
    yo.cambioT = 0.35; raspa(0, 0.2, 400, 1600, 0.25);
  }
  J.lanzar = lanzar;
  function tiraHUD() {
    const S = C.S(), el = $('#aTira'); if (!S || !el) return;
    const z = S.settings.mode === 'zombis' || S.settings.mode === 'campana', me = S.players.find(p => p.id === C.me()), N = nivelDe(S), ru = !!(N && N.id >= 5);
    el.classList.toggle('hidden', !me || C.obs());
    const hum = S.settings.mode !== 'zombis', te = k => tactil() ? '' : ' (' + k + ')';
    if (me) el.textContent = `💣 ${me.gr | 0}${te('G')}` + (hum ? `   💨 ${me.hu | 0}${te(3)}` : '') + `   ⚡ ${me.ce | 0}${te(4)}` + (z ? `   🔥 ${me.mo | 0}${te('V')}` : '') + (ru ? `   📢 ${me.ru | 0}${te('B')}` : '');
    for (const t in NODO_G) document.querySelectorAll('[data-b="' + t + '"]').forEach(b => b.classList.toggle('eleg', yo.gra === t));
    document.querySelectorAll('[data-b="humo"]').forEach(b => b.classList.toggle('hidden', !hum));
    document.querySelectorAll('[data-b="molotov"]').forEach(b => b.classList.toggle('hidden', !z));
    document.querySelectorAll('[data-b="ruido"]').forEach(b => b.classList.toggle('hidden', !ru));
    document.querySelectorAll('[data-b="usar"]').forEach(b => b.classList.toggle('hidden', !z));
    document.querySelectorAll('[data-b="curar"]').forEach(b => b.classList.toggle('hidden', !(me && me.lim)));
    if (z && me && me.lim) el.textContent += `   💊 ${me.bq | 0}`;
    if (z && me && me.co > 0) el.textContent += `   🚀 ${me.co} (B)`;
    document.querySelectorAll('[data-b="cohete"]').forEach(b => b.classList.toggle('hidden', !(z && me && me.co > 0)));
  }
  function limpiarTiros() {
    if (casM) casM.limpiar(); if (casV) casV.limpiar();
    if (EF) EF.limpiar(); if (EFV) EFV.limpiar(); if (PB) PB.limpia(); salen.length = 0;
    if (cargP) cargP.limpiar(); if (cargV) cargV.limpiar();
    if (ceg) ceg.quitar();
    if (yo.gra) guardarGra();
    for (const p of proys.values()) scene.remove(p.g); proys.clear();
    for (const a of areas) scene.remove(a.g); areas.length = 0;
    for (const h of humos) scene.remove(h.o); humos.length = 0;
    if (luz.fuego) luz.fuego.intensity = 0; if (luz.boom) luz.boom.intensity = 0;
  }

  // ================= arma en la mano (primera persona) =================
  const VM = {};
  let vmGrupo;
  function armarVM() {
    vmGrupo = new T.Group(); vmGrupo.scale.setScalar(0.8); vmScene.add(vmGrupo);
    const met = new T.MeshLambertMaterial({ color: '#2a2d33' }), met2 = new T.MeshLambertMaterial({ color: '#4a4f58' }), mad = new T.MeshLambertMaterial({ color: '#7a4b26' }), piel = new T.MeshLambertMaterial({ color: '#c99a73' }), manga = new T.MeshLambertMaterial({ color: '#d52b1e' });
    const box = (g, w, h, d, x, y, z, m) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
    const mano = g => { box(g, 0.09, 0.09, 0.32, 0.02, -0.09, 0.12, piel).userData.mano = true; box(g, 0.11, 0.11, 0.3, 0.03, -0.12, 0.38, manga).userData.mano = true; };
    let g = new T.Group(); box(g, 0.07, 0.1, 0.46, 0, 0, -0.1, met); box(g, 0.035, 0.035, 0.3, 0, 0.02, -0.45, met2); box(g, 0.05, 0.15, 0.08, 0, -0.1, -0.08, met2); box(g, 0.05, 0.08, 0.14, 0, -0.02, 0.17, mad); box(g, 0.015, 0.04, 0.015, 0, 0.07, -0.3, met2); mano(g); VM.fusil = g;
    g = new T.Group(); box(g, 0.08, 0.08, 0.5, 0, 0, -0.2, met); box(g, 0.05, 0.05, 0.4, 0, -0.06, -0.3, mad); box(g, 0.07, 0.1, 0.25, 0, -0.03, 0.15, mad); mano(g); VM.escopeta = g;
    g = new T.Group(); box(g, 0.06, 0.08, 0.6, 0, 0, -0.18, met); box(g, 0.03, 0.03, 0.4, 0, 0.01, -0.65, met2); box(g, 0.05, 0.05, 0.28, 0, 0.08, -0.15, met2); box(g, 0.07, 0.1, 0.22, 0, -0.02, 0.22, mad); mano(g); VM.franco = g;
    g = new T.Group(); box(g, 0.05, 0.06, 0.2, 0, 0.02, -0.12, met); box(g, 0.045, 0.12, 0.06, 0, -0.06, -0.04, met2); mano(g); VM.pistola = g;
    g = new T.Group(); box(g, 0.065, 0.1, 0.32, 0, 0, -0.08, met); box(g, 0.03, 0.03, 0.12, 0, 0.02, -0.3, met2); box(g, 0.04, 0.2, 0.05, 0, -0.14, -0.12, met2); box(g, 0.04, 0.1, 0.05, 0, -0.08, 0.03, met2); box(g, 0.03, 0.03, 0.2, 0, 0.01, 0.17, met2); box(g, 0.015, 0.035, 0.015, 0, 0.065, -0.2, met2); mano(g); VM.subfusil = g;
    g = new T.Group(); box(g, 0.025, 0.05, 0.22, 0, 0.01, -0.2, met2); box(g, 0.035, 0.06, 0.13, 0, -0.01, -0.02, mad); mano(g); VM.cuchillo = g;
    for (const k in VM) { VM[k].visible = false; vmGrupo.add(VM[k]); }
  }
  const PUNTA = { fusil: -0.62, escopeta: -0.5, franco: -0.88, pistola: -0.24, subfusil: -0.37, cuchillo: -0.3 };

  // ================= fogonazo, impactos, trazadoras y explosión (efectos_tiro.js) =================
  const polvoGeo = new T.BoxGeometry(0.12, 0.12, 0.12);
  let EF = null, EFV = null;   // en el mapa y en la escena de la mano
  const v3 = a => new T.Vector3(a[0], a[1], a[2]);
  const cuantoEf = () => tactil() ? Math.min(0.45, gq().efx) : gq().efx;
  function armarEfectos() {
    if (!window.crearEfectos) return;
    const t = tactil();
    EF = window.crearEfectos(T, scene, { max: t ? 220 : 500, marcas: t ? 20 : 48, cantidad: cuantoEf(), suelo: (x, z, y) => W.piso(W.mapa(mapaId), x, z, y + 0.1) });
    EFV = window.crearEfectos(T, vmScene, { max: 120, marcas: 1, cantidad: cuantoEf(), suelo: () => -9 });
  }
  function sinMarca(si, f) { const n = EF.op.marcas; if (si) EF.op.marcas = 0; f(); EF.op.marcas = n; }
  const esMetal = id => { const z = zombis.get(id), r = mercs.get(id); return z ? z.tipo === 'teju' && !(campC && campC[8] > 0) : !!r && r.tipo === 'torreta'; };
  function pega(e, d) {   // un tiro contra el mapa; false si ahí no hay pared ni piso
    const g = W.golpe(W.mapa(mapaId), e, d); if (!g) return false;
    if (EF && g.mat !== 'nada') sinMarca(!g.marca, () => EF.impacto(v3(e), g.n, g.mat));
    return true;
  }
  const bocaP = new T.Vector3(), bocaD = new T.Vector3();
  function fogonMio() {   // con la mira del francotirador puesta el arma no se ve
    if (!EFV || (yo.w === 'franco' && yo.aimK > 0.85)) return;
    const g = VM[yo.w], b = BOCA[yo.w]; g.updateWorldMatrix(true, false);
    if (b) bocaP.copy(b); else bocaP.set(0, yo.w === 'pistola' ? bocaV.y : 0.03, PUNTA[yo.w]);
    EFV.fogonazo(g.localToWorld(bocaP), bocaD.set(0, 0, -1).transformDirection(g.matrixWorld), yo.w);
  }
  // quién está en ese punto (m.e no dice si el tiro pegó en alguien)
  function alguienEn(e, menos) {
    const en = (c, k, h) => c && Math.abs(c.x - e[0]) < k && Math.abs(c.z - e[2]) < k && e[1] > c.y - 0.2 && e[1] < c.y + h;
    for (const [id, z] of zombis) if (en(z.cur, 0.8, 2.2)) return id;
    for (const L of [remotos, mercs]) for (const [id, r] of L) if (id !== menos && r.alive && en(r.cur, 0.8, 2)) return id;
    return null;
  }
  function tiroVisto(r, m) {   // el tiro de otro
    if (!EF) return;
    const o = m.o, u = r.g.userData, cuch = m.w === 'cuchillo', lejos = cam ? Math.hypot(o[0] - cam.position.x, o[2] - cam.position.z) : 99;
    let desde = v3(o);
    if (!cuch && lejos < 40 && r.g.visible) {
      const a = u.armas && u.armas[u.armaVis], b = a && a.visible && a.getObjectByName(BR_SUF[m.w] + '_boca');
      if (b) { b.getWorldPosition(bocaP); if (bocaP.distanceTo(desde) < 2.5) desde = bocaP.clone(); }
      else if (m.e[0]) { desde.addScaledVector(v3(m.e[0]).sub(desde).normalize(), 0.95); desde.y -= 0.2; }   // los mercenarios no tienen marcada la punta del arma
      if (m.e[0]) EF.fogonazo(desde, v3(m.e[0]).sub(desde).normalize(), m.w, 1.6);
    }
    m.e.forEach((e, i) => {
      const d = [e[0] - o[0], e[1] - o[1], e[2] - o[2]], L = Math.hypot(d[0], d[1], d[2]) || 1; for (let k = 0; k < 3; k++) d[k] /= L;
      if (!cuch && i % 3 === 0) EF.trazadora(desde, v3(e));
      const id = alguienEn(e, m.id);
      if (id) EF.impacto(v3(e), { x: -d[0], y: -d[1], z: -d[2] }, esMetal(id) ? 'metal' : 'cuerpo'); else if (!cuch) pega(e, d);
    });
  }
  // la pistola: la corredera va y viene en cada tiro y el casquillo sale volando (casquillo.js)
  let casM = null, casV = null, corV = null; const bocaV = new T.Vector3(0, 0.03, 0);
  const tintin = v => { if (soundOn && actx && v > 0.05 && window.sonidoCasquillo) try { window.sonidoCasquillo(actx, v, salida()); } catch (e) { } };
  function pistolaVM(g) {
    if (!window.crearCorredera) return; corV = window.crearCorredera(g);
    const b = g.getObjectByName('Pistol_boca'); if (b) { g.updateMatrixWorld(true); bocaV.setFromMatrixPosition(b.matrixWorld); g.worldToLocal(bocaV); PUNTA.pistola = bocaV.z; }
  }
  function pistolaMia() {   // mi tiro: el casquillo salta por la derecha, en la escena de la mano
    if (corV) corV.disparar();
    if (!casV && window.crearCasquillos) casV = window.crearCasquillos(T, vmScene, { max: 10, vida: 1.2, suelo: () => -1.3, alCaer: (p, f) => tintin(f * 0.8) });
    if (casV && VM.pistola.visible) casV.expulsar(VM.pistola, { lado: 0.5, alto: 1.5, escala: 1.3 });
  }
  function pistolaDe(r) {   // el tiro de otro
    const u = r.g.userData, a = u.armas && u.armas.Pistol; if (!a || !r.cur || !window.crearCorredera || !a.getObjectByName('Pistol_expulsion')) return;
    if (!u.cor) u.cor = window.crearCorredera(a); u.cor.disparar();
    if (!r.g.visible || !a.visible || !cam || Math.hypot(r.cur.x - cam.position.x, r.cur.z - cam.position.z) > (tactil() ? 10 : 22)) return;
    if (!casM) casM = window.crearCasquillos(T, scene, { suelo: (x, z, y) => W.piso(W.mapa(mapaId), x, z, y + 0.1), alCaer: (p, f) => tintin(f * aDistancia(p)) });
    casM.expulsar(a, { escala: 1.15 });
  }
  function efectosTick(dt) {
    if (cargP) cargP.paso(dt); if (cargV) cargV.paso(dt);
    if (casM) casM.paso(dt); if (casV) casV.paso(dt); if (corV) corV.paso(dt);
    if (EF) { EF.paso(dt, cam); EFV.paso(dt, vmCam); }
    if (PB) { const hay = [...zombis.values()].some(z => z.tipo === 'teju'); if (!hay && PB.hay) PB.manos(manoA, manoB, 0); PB.hay = hay; if (hay || PB.vivos.length || PB.particulas) PB.paso(dt); }
  }

  // ================= sonido =================
  let actx = null, ruidoBuf = null, soundOn = store.get('tg_sound', true);
  J.audio = () => { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); cargarSonidos(); } catch (e) { } };
  J.sonido = v => { if (v != null) { soundOn = v; store.set('tg_sound', v); } return soundOn; };
  function ruido() {
    if (ruidoBuf) return ruidoBuf;
    ruidoBuf = actx.createBuffer(1, actx.sampleRate * 0.5, actx.sampleRate); const d = ruidoBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return ruidoBuf;
  }
  // un paso: ruido corto filtrado + golpe grave; el piso cambia el sonido (tierra más suave)
  function pasoSnd(vol, pan) {
    if (!soundOn || !actx || vol < 0.01) return;
    try {
      if (sonar('paso_' + (PISO[mapaId] || 'cemento'), vol * 1.3, pan)) return;
      const t = actx.currentTime, src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
      const tierra = mapaId === 'chaco' || mapaId === 'laberinto' || mapaId === 'estadio';
      src.buffer = ruido(); f.type = 'bandpass'; f.frequency.value = (tierra ? 320 : 650) + Math.random() * 250; f.Q.value = 1.2;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + (tierra ? 0.12 : 0.08));
      let out = g;
      if (actx.createStereoPanner) { const p = actx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); out = p; }
      out.connect(actx.destination);
      src.connect(f); f.connect(g); src.start(t, Math.random() * 0.3); src.stop(t + 0.15);
      const o = actx.createOscillator(), g2 = actx.createGain(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.07);
      g2.gain.setValueAtTime(vol * 0.8, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.09); o.connect(g2);
      if (out !== g) { const p2 = actx.createStereoPanner(); p2.pan.value = Math.max(-1, Math.min(1, pan)); g2.connect(p2); p2.connect(actx.destination); } else g2.connect(actx.destination);
      o.start(t); o.stop(t + 0.1);
    } catch (e) { }
  }
  // pasos de otro jugador: más fuerte cuanto más cerca, y del lado donde está
  // deslizarse: nubecitas de polvo en los pies y un roce largo
  let polvoTex = null;
  function polvoPies(x, y, z) {
    if (Math.random() > gq().efx) return;
    if (!polvoTex) {
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
      const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64); polvoTex = new T.CanvasTexture(c);
    }
    const col = noche ? '#4a463f' : { chaco: '#c9a079', laberinto: '#9c9a78', estadio: '#a9b090' }[mapaId] || '#c8c2b4';
    const h = new T.Sprite(new T.SpriteMaterial({ map: polvoTex, color: col, transparent: true, depthWrite: false, opacity: 0.6 }));
    h.position.set(x + (Math.random() - 0.5) * 0.5, y + 0.15 + Math.random() * 0.2, z + (Math.random() - 0.5) * 0.5); scene.add(h);
    humos.push({ o: h, t: 0, max: 0.55 + Math.random() * 0.3, s0: 0.35, s1: 1.1, op: 0.6, sube: 0.5 });
  }
  function deslizSnd(vol, pan) {
    if (!soundOn || !actx || vol < 0.01) return;
    try {
      const t = actx.currentTime, src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
      const tierra = mapaId === 'chaco' || mapaId === 'laberinto' || mapaId === 'estadio';
      src.buffer = ruido(); f.type = 'bandpass'; f.Q.value = 0.9;
      f.frequency.setValueAtTime(tierra ? 900 : 1500, t); f.frequency.exponentialRampToValueAtTime(tierra ? 260 : 420, t + 0.55);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      let out = g;
      if (actx.createStereoPanner) { const p = actx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); out = p; }
      out.connect(actx.destination);
      src.connect(f); f.connect(g); src.start(t, Math.random() * 0.2); src.stop(t + 0.65);
    } catch (e) {}
  }
  function deslizDe(p) {
    const dx = p.x - cam.position.x, dz = p.z - cam.position.z, d = Math.hypot(dx, dz);
    if (d > 32) return;
    const rel = Math.atan2(-dx, -dz) - cam.rotation.y;
    deslizSnd(Math.pow(1 - d / 32, 1.5) * 0.6, -Math.sin(rel) * Math.min(1, d / 3));
  }
  function pasoDe(p, vel) {
    const dx = p.x - cam.position.x, dz = p.z - cam.position.z, d = Math.hypot(dx, dz);
    if (d > 30) return;
    const vol = Math.pow(1 - d / 30, 1.6) * 0.75 * Math.min(1, vel / 6);
    const rel = Math.atan2(-dx, -dz) - cam.rotation.y;
    pasoSnd(vol, -Math.sin(rel) * Math.min(1, d / 3));
  }
  // ---------- sonidos grabados ----------
  // disparos: Free Firearm Sound Library (CC0); pisadas: "Footsteps on different surfaces" (CC-BY 3.0, en los créditos).
  // recargas, voces y caídas: OpenGameArt (CC0; las voces de mujer, en los créditos).
  // Se bajan una vez al empezar; si alguno no cargó, suena el fabricado de siempre.
  const GRAB = { tiro_fusil: 3, tiro_ak: 3, tiro_subfusil: 3, tiro_escopeta: 2, tiro_franco: 2, tiro_pistola: 2, paso_cemento: 5, paso_tierra: 5, paso_pasto: 5, paso_metal: 5, explosion: 3, cegadora: 2,
    rec_saca: 2, rec_mete: 3, rec_cerrojo: 1, rec_corredera: 2, rec_cartucho: 3, rec_bombeo: 2, rec_franco_arriba: 1, rec_franco_atras: 1, rec_franco_adelante: 1, rec_franco_abajo: 1, muere_el: 4, muere_ella: 4, cuerpo: 2,
    duele_el: 4, duele_ella: 4, impacto: 3, cabeza: 2, rebote: 3, vacio: 2, cambio: 3, seguro: 1, piedras: 3,
    zgru: 6, zataca: 4, zmuere: 4, zduele: 3, rugido: 2, tajo: 2, fuego: 1 };
  const grab = {}; let grabYa = false;
  function cargarSonidos() {
    if (grabYa || !actx) return; grabYa = true;
    for (const n in GRAB) { grab[n] = []; for (let i = 1; i <= GRAB[n]; i++) fetch('sonidos/' + n + i + '.mp3?v=70').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((ok, no) => actx.decodeAudioData(b, ok, no))).then(buf => {
      // el MP3 agrega un poquito de silencio adelante: se arranca justo donde empieza el sonido
      const d = buf.getChannelData(0); let k = 0; while (k < d.length && Math.abs(d[k]) < 0.03) k++;
      grab[n].push({ buf, desde: k < d.length ? Math.max(0, k / buf.sampleRate - 0.002) : 0 });
    }).catch(() => { }); }
  }
  let mezcla = null;   // un compresor para que muchos tiros juntos no saturen
  const salida = () => { if (!mezcla) { mezcla = actx.createDynamicsCompressor(); mezcla.threshold.value = -10; mezcla.ratio.value = 6; mezcla.attack.value = 0.002; mezcla.release.value = 0.12; mezcla.connect(actx.destination); } return mezcla; };
  // toca una de las grabaciones de n (nunca la misma dos veces seguidas), con un tono apenas distinto; corte: apaga los agudos de lejos
  function sonar(n, vol, pan, corte, vel, t0) {
    const L = grab[n]; if (!L || !L.length) return false;
    let i = Math.floor(Math.random() * L.length); if (L.length > 1 && i === L.ult) i = (i + 1) % L.length; L.ult = i;
    const t = actx.currentTime + (t0 || 0), src = actx.createBufferSource(), g = actx.createGain(); src.buffer = L[i].buf; src.playbackRate.value = (vel || 1) * (0.96 + Math.random() * 0.08); g.gain.value = vol;
    let o = src; if (corte) { const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = corte; o.connect(f); o = f; }
    o.connect(g); o = g; if (pan && actx.createStereoPanner) { const p = actx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); o.connect(p); o = p; }
    o.connect(salida()); src.start(t, L[i].desde); return src;
  }
  const PISO = { chaco: 'tierra', laberinto: 'pasto', estadio: 'pasto', ruinas: 'tierra', c_aregua: 'tierra', c_mbaracayu: 'pasto', c_trinidad: 'pasto', c_transchaco: 'tierra', c_bunker: 'metal' };
  const VOLT = { fusil: 0.8, ak: 0.85, subfusil: 0.75, escopeta: 0.95, franco: 1, pistola: 0.75 };
  function tiroSnd(w, vol, lejos, pan) {
    if (!soundOn || !actx || vol < 0.02) return;
    try {
      if (VOLT[w] && sonar('tiro_' + w, VOLT[w] * vol, pan, lejos > 8 ? Math.max(700, 16000 / (1 + (lejos - 8) / 9)) : 0)) return;
      if (w === 'ak') w = 'fusil';
      const t = actx.currentTime, src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
      // de lejos: más grave y apagado; y se escucha del costado de donde viene
      const ap = lejos ? 1 / (1 + lejos / 12) : 1, sal = pan && actx.createStereoPanner ? actx.createStereoPanner() : null;
      const dest = sal ? (sal.pan.value = pan, sal.connect(actx.destination), sal) : actx.destination;
      src.buffer = ruido();
      if (w === 'cuchillo') { if (sonar('tajo', 0.55 * vol, pan)) return; raspa(0, 0.12, 4000, 1500, 0.18 * vol); return; }
      const cfg = { fusil: [1400, 0.12], escopeta: [700, 0.28], franco: [900, 0.45], pistola: [2000, 0.1], subfusil: [2400, 0.07] }[w] || [1200, 0.15];
      f.type = 'lowpass'; f.frequency.setValueAtTime(Math.max(200, cfg[0] * 2 * ap), t); f.frequency.exponentialRampToValueAtTime(Math.max(120, cfg[0] / 3 * ap), t + cfg[1]);
      g.gain.setValueAtTime(0.5 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + cfg[1]);
      src.connect(f); f.connect(g); g.connect(dest); src.start(t); src.stop(t + cfg[1] + 0.05);
      const o = actx.createOscillator(), g2 = actx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
      g2.gain.setValueAtTime(0.35 * vol * ap, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.14); o.connect(g2); g2.connect(dest); o.start(t); o.stop(t + 0.16);
    } catch (e) { }
  }
  // ruiditos de metal para recargar: golpe seco, clic, raspado del cerrojo
  function metal(t0, dur, f0, f1, vol, q) {
    if (!soundOn || !actx) return;
    try {
      const t = actx.currentTime + t0, src = actx.createBufferSource(), fl = actx.createBiquadFilter(), g = actx.createGain();
      src.buffer = ruido(); fl.type = 'bandpass'; fl.Q.value = q || 4;
      fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(fl); fl.connect(g); g.connect(actx.destination); src.start(t, Math.random() * 0.3); src.stop(t + dur + 0.02);
    } catch (e) { }
  }
  const clic = (t, f, v) => { metal(t, 0.025, f || 3200, (f || 3200) * 0.8, v || 0.35, 8); tono((f || 3200) / 2, t, 0.02, 'square', (v || 0.35) * 0.08); };
  const golpe = (t, v) => { metal(t, 0.07, 900, 300, v || 0.4, 2); tono(160, t, 0.08, 'sine', (v || 0.4) * 0.35); };
  const raspa = (t, dur, f0, f1, v) => metal(t, dur, f0, f1, v || 0.22, 3);
  // cada arma suena distinto al recargar (los tiempos siguen lo que dura la recarga)
  // Son grabaciones de las piezas (cargador, cerrojo, cartuchos...); si alguna no cargó, suena la fabricada.
  let recSrc = [];   // lo que está sonando de la recarga: se corta si cambia de arma o cae
  function pieza(n, t, vol, si) {
    if (!soundOn || !actx) return;
    const src = sonar('rec_' + n, vol, 0, 0, 1, t); if (src) recSrc.push(src); else if (si) si();
  }
  function cortaRec() { for (const x of recSrc) try { x.stop(); } catch (e) { } recSrc = []; }
  const RECARGA = {
    // fusil: saca el cargador, mete el nuevo y tira del cerrojo
    fusil: () => { pieza('saca', 0.08, 0.6, () => clic(0.08, 2600)); pieza('mete', 0.85, 0.75, () => golpe(0.85, 0.45)); pieza('cerrojo', 1.32, 0.75, () => { clic(1.4, 3600, 0.4); golpe(1.52, 0.3); }); },
    // subfusil: lo mismo pero más rápido
    subfusil: () => { pieza('saca', 0.06, 0.55, () => clic(0.06, 3200)); pieza('mete', 0.6, 0.7, () => golpe(0.6, 0.35)); pieza('corredera', 1.05, 0.7, () => { clic(1.08, 4200, 0.4); golpe(1.13, 0.25); }); },
    // escopeta: un cartucho por vez y al final "chik-chak" de la corredera
    escopeta: n => {
      const k = Math.max(1, Math.min(6, n || 6)), paso = 1.5 / k;
      for (let i = 0; i < k; i++) { const t = 0.15 + i * paso; pieza('cartucho', t, 0.6, () => { raspa(t, 0.09, 700, 1400, 0.2); golpe(t + 0.07, 0.3); }); }
      pieza('bombeo', 1.78, 0.8, () => chikChak(1.75));
    },
    // francotirador: levanta el cerrojo, lo tira atrás, mete el cargador, adelante y abajo
    franco: () => {
      pieza('franco_arriba', 0.1, 0.7, () => clic(0.1, 2200, 0.4)); pieza('franco_atras', 0.3, 0.7, () => clic(0.38, 3400));
      pieza('saca', 0.75, 0.55); pieza('mete', 1.3, 0.75, () => golpe(1.3, 0.3));
      pieza('franco_adelante', 1.95, 0.7, () => golpe(2.1, 0.35)); pieza('franco_abajo', 2.2, 0.75, () => clic(2.25, 2000, 0.45));
    },
    // pistola: cargador afuera, adentro y suelta la corredera
    pistola: () => { pieza('saca', 0.07, 0.55, () => clic(0.07, 3400)); pieza('mete', 0.55, 0.7, () => golpe(0.6, 0.35)); pieza('corredera', 0.93, 0.75, () => clic(1.0, 4400, 0.45)); },
  };
  // corredera de la escopeta después de cada tiro: atrás y adelante
  function chikChak(t) { if (soundOn && actx && sonar('rec_bombeo', 0.65, 0, 0, 1.05, t)) return; raspa(t, 0.09, 900, 2200, 0.32); golpe(t + 0.06, 0.35); raspa(t + 0.16, 0.08, 2200, 900, 0.32); golpe(t + 0.22, 0.45); clic(t + 0.23, 2600, 0.3); }
  // cerrojo del francotirador después de cada tiro
  function cerrojo(t) {
    if (soundOn && actx && sonar('rec_franco_arriba', 0.6, 0, 0, 1, t)) { sonar('rec_franco_atras', 0.6, 0, 0, 1, t + 0.1); sonar('rec_franco_adelante', 0.6, 0, 0, 1, t + 0.32); sonar('rec_franco_abajo', 0.65, 0, 0, 1, t + 0.5); return; }
    clic(t, 2200, 0.35); raspa(t + 0.06, 0.12, 1000, 2600, 0.28); raspa(t + 0.26, 0.12, 2600, 1000, 0.28); golpe(t + 0.38, 0.3); clic(t + 0.44, 2000, 0.35);
  }
  // ---------- cuando alguien cae: el quejido y después el golpe del cuerpo contra el piso ----------
  const ELLAS = { tiradora: 1, ninja: 1, callejera: 1 };
  function muereSnd(skin, vol, pan, corte) {
    if (!soundOn || !actx || vol < 0.02) return false;
    try { const v = sonar('muere_' + (ELLAS[skin] ? 'ella' : 'el'), vol, pan, corte); sonar('cuerpo', vol * 0.9, pan, corte, 1, 0.5); return !!v; } catch (e) { return false; }
  }
  const skinDe = id => { const p = (C.S().players || []).find(x => x.id === id); return p && p.skin; };
  // toca una grabación si se puede; si no cargó, la fabricada
  function toca(n, vol, si, pan, corte) { if (!soundOn || !actx || vol < 0.01) return; if (!sonar(n, vol, pan, corte) && si) si(); }
  // me pegaron: el golpe y un quejido (no en cada bala, para que no sea un griterío); fuego y ácido no dan golpe
  let quejaT = 0, golpeT = 0, pegueT = 0;   // los perdigones de un mismo tiro suenan una sola vez
  function dueleSnd(m) {
    const quema = m.w === 'molotov' || m.w === 'acido';
    const t = performance.now(); if (!quema && t - golpeT > 40) golpeT = t, toca('impacto', 0.75, () => tono(120, 0, 0.18, 'sawtooth', 0.12));
    if (!(m.hp > 0) || t < quejaT) return;
    quejaT = t + 700 + Math.random() * 500; toca('duele_' + (ELLAS[skinDe(C.me())] ? 'ella' : 'el'), 0.7, quema ? () => tono(120, 0, 0.18, 'sawtooth', 0.12) : null);
  }
  // le pegué a alguien: el impacto allá donde está y, si sigue vivo, su quejido
  function pegueSnd(m) {
    const z = zombis.get(m.id), r = remotos.get(m.id) || mercs.get(m.id), p = (z || r || {}).cur; if (!p || !cam) return;
    const d = Math.hypot(p.x - cam.position.x, p.z - cam.position.z), lej = Math.max(0.12, 1 / (1 + d / 14)), corte = d > 6 ? Math.max(1200, 14000 / (1 + (d - 6) / 10)) : 0, pan = ladoDe(p);
    if (r && r.g && r.g.userData.torreta) { toca('rebote', 0.5 * lej, null, pan, corte); return; }
    const t = performance.now();
    if (z && z.tipo !== 'teju' && !m.kill && t > (z.quejaT || 0)) { z.quejaT = t + 700 + Math.random() * 600; vozZ('zduele', p, z.tipo, 0.6); }
    if (t - pegueT > 40 || m.head) { pegueT = t; toca('impacto', 0.7 * lej, null, pan, corte); } if (m.head) toca('cabeza', 0.7 * lej, null, pan, corte);
    if (z || m.kill || t < (r.quejaT || 0)) return;
    r.quejaT = t + 900 + Math.random() * 700; toca('duele_' + (ELLAS[skinDe(m.id)] ? 'ella' : 'el'), 0.75 * lej, null, pan, corte);
  }
  // otro jugador o mercenario: más bajo y apagado cuanto más lejos, y del lado donde está
  function muereDe(r, skin, p) {
    p = p || r.cur; const ya = performance.now(); if (!p || !cam || ya - (r.vozT || -9e9) < 2500) return; r.vozT = ya;
    const d = Math.hypot(p.x - cam.position.x, p.z - cam.position.z); if (d > 45) return;
    muereSnd(skin, 0.85 * Math.pow(1 - d / 45, 1.4), ladoDe(p), d > 6 ? Math.max(900, 14000 / (1 + (d - 6) / 7)) : 0);
  }
  function tono(f, t0, dur, type, vol) {
    if (!soundOn || !actx) return;
    try {
      const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + t0;
      o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(vol || 0.1, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { }
  }
  const SFX = {
    hit: () => tono(1500, 0, 0.04, 'square', 0.022), head: () => { tono(1900, 0, 0.05, 'square', 0.03); tono(2500, 0.05, 0.07, 'square', 0.028); },
    baja: () => { tono(880, 0, 0.1, 'triangle', 0.12); tono(1320, 0.08, 0.18, 'triangle', 0.12); },
    muero: () => { if (!muereSnd(skinDe(C.me()), 0.9)) SFX.falla(); }, falla: () => { tono(300, 0, 0.3, 'sawtooth', 0.1); tono(180, 0.25, 0.5, 'sawtooth', 0.1); },
    recarga: () => { tono(600, 0, 0.04, 'square', 0.05); tono(420, 0.25, 0.05, 'square', 0.05); }, vacio: () => toca('vacio', 0.7, () => tono(900, 0, 0.03, 'square', 0.04)),
    aparece: () => { tono(520, 0, 0.1); tono(780, 0.1, 0.15); }, fin: () => [523, 659, 784, 1046].forEach((f, i) => tono(f, i * 0.12, 0.3, 'triangle', 0.12)),
  };
  J.sfx = n => SFX[n] && SFX[n]();

  // ================= entrar / salir =================
  // supervivencia zombi: de noche, solo se ve con la linterna del arma
  function ambiente(S) {
    if (!scene) return;
    const NV = nivelDe(S);
    noche = S.settings.mode === 'zombis' || !!(NV && NV.noche);
    const cfg = CIELO[mapaId] || (mapaId && W.mapa(mapaId).cielo) || CIELO.mercado;
    if (noche) {
      scene.background = new T.Color('#04060c'); scene.fog = new T.Fog('#04060c', 4, 34);
      luz.cielo.intensity = 0.07; luz.cielo.color.set('#6b7fb0'); luz.cielo.groundColor.set('#120d08');
      luz.sol.intensity = 0.12; luz.sol.color.set('#7f93c8');
      luz.vm1.intensity = 0.16; luz.vm2.intensity = 0.1;
      if (NV && NV.niebla) { scene.background = new T.Color(NV.niebla[0]); scene.fog = new T.Fog(NV.niebla[0], NV.niebla[1], NV.niebla[2]); }
      if (NV && NV.luna) { luz.cielo.intensity = NV.luna; luz.cielo.color.set(NV.id === 10 ? '#4aa0c8' : '#8a9ad0'); }
    } else {
      scene.background = new T.Color(cfg[0]); scene.fog = new T.Fog(cfg[0], 45, 150);
      luz.cielo.intensity = 0.8; luz.cielo.color.set(0xe8f0ff); luz.cielo.groundColor.set(0x6a5532);
      luz.sol.intensity = 0.75; luz.sol.color.set(0xfff4e0);
      luz.vm1.intensity = 1.0; luz.vm2.intensity = 0.5;
      if (NV && NV.niebla) { scene.background = new T.Color(NV.niebla[0]); scene.fog = new T.Fog(NV.niebla[0], NV.niebla[1], NV.niebla[2]); luz.sol.color.set('#ffcf8a'); }
      else if (NV && NV.id === 2) { luz.sol.color.set('#ffd0a0'); }
    }
    if (EF) { EF.brillo(noche ? 0.3 : 1); EFV.brillo(noche ? 0.3 : 1); }
    luz.linterna.intensity = noche && linternaOn ? 2.6 : 0;
    for (const r of remotos.values()) if (r.g.userData.haz) r.g.userData.haz.visible = noche;
    for (const b of lamparas) b.visible = noche || b.userData.siempre;
    ruinasVer();
  }
  // mira nocturna del francotirador: imagen verde que ve lejos, y los zombis brillan por el calor
  let visionNoche = false;
  function visionNocturna(on) {
    visionNoche = on;
    $('#nv').classList.toggle('hidden', !on);
    ren.domElement.style.filter = on ? 'grayscale(1) sepia(1) hue-rotate(70deg) saturate(3) brightness(0.95) contrast(1.6)' : '';
    if (on) {
      luz.cielo.intensity = 0.4; luz.cielo.color.set('#ffffff'); luz.cielo.groundColor.set('#333333'); luz.sol.intensity = 0.22;
      for (const r of remotos.values()) if (r.g.userData.haz) r.g.userData.haz.visible = false;   // los haces de las linternas encandilan
      scene.fog = new T.Fog('#04060c', 70, 260);
    } else if (C && C.S()) ambiente(C.S());
    calor(on);
  }
  // los zombis "calientes": brillan en naranja (en la imagen verde se ven casi blancos)
  function calor(on) {
    const vistos = new Set();
    const pinta = m => { if (!m || vistos.has(m) || !m.emissive) return; vistos.add(m); brillaZ(m, on ? '#ffb070' : null, 2); };
    for (const k in GLBZ) GLBZ[k].scene.traverse(o => { if (o.isMesh) [].concat(o.material).forEach(pinta); });
    for (const z of zombis.values()) z.g.traverse(o => { if (o.isMesh) [].concat(o.material).forEach(pinta); });
  }
  J.linterna = () => { linternaOn = !linternaOn; if (luz.linterna) luz.linterna.intensity = noche && linternaOn ? 2.6 : 0; return linternaOn; };
  // haz de luz de los demás: un cono transparente que sale del arma (no ilumina, pero se ve)
  let hazGeo = null, hazMat = null, brilloMat = null;
  function hazDeLuz() {
    if (!hazGeo) {
      hazGeo = new T.ConeGeometry(2.2, 13, 18, 1, true); hazGeo.translate(0, -6.5, 0); hazGeo.rotateX(Math.PI / 2);
      hazMat = new T.MeshBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0.07, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
      const gr = g.createRadialGradient(32, 32, 1, 32, 32, 30); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.3, 'rgba(255,230,160,.6)'); gr.addColorStop(1, 'rgba(255,200,100,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      brilloMat = new T.SpriteMaterial({ map: new T.CanvasTexture(c), blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
    }
    const h = new T.Group(); h.add(new T.Mesh(hazGeo, hazMat));
    const b = new T.Sprite(brilloMat); b.scale.set(0.5, 0.5, 1); h.add(b);
    h.position.set(0.15, 1.35, -0.35); h.visible = noche;
    return h;
  }
  J.entrar = S => {
    crear(); J.audio(); J.cargarModelos(); avisoPlaca();
    cargarMapa(S.settings.map);
    ambiente(S);
    J.estado(S);
    $('#juego').classList.remove('hidden');
    const obs = C.obs();
    if (!yo.s) yo.s = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ground: true, crouch: false, slideT: 0 };
    $('#hud').classList.toggle('obs', obs);
    $('#tctl').classList.toggle('hidden', !tactil() || obs);
    if (S.settings.mode === 'campana') ['torreta', 'escudo', 'blindado', 'palmera', 'helicoptero', 'jeep', 'locomotora', 'colectivo', 'camion_militar', 'humvee'].forEach(cargarProp);
    if (S.settings.mode === 'campana' && S.camp && !activo) setTimeout(() => briefing(S.camp.n), 300);
    if (!activo) { activo = true; last = performance.now(); raf = requestAnimationFrame(loop); }
    if (!obs && !tactil() && !yo.alive) { /* espera el spawn */ }
    pausa(!tactil() && !obs && document.pointerLockElement !== ren.domElement);
    medir();
  };
  J.salir = () => {
    activo = false; cancelAnimationFrame(raf);
    for (const r of remotos.values()) scene.remove(r.g); remotos.clear();
    for (const z of zombis.values()) scene.remove(z.g); zombis.clear(); yo.ola = null;
    limpiarTiros(); campLimpiar();
    if (visionNoche) visionNocturna(false);
    yo.alive = false; yo.caido = null; yo.curando = null; inp.fire = false; inp.aim = false; $('#caido').classList.add('hidden');
    if (yo.s) Object.assign(yo.s, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
    if (document.pointerLockElement) document.exitPointerLock();
    $('#juego').classList.add('hidden'); $('#muerte').classList.add('hidden'); $('#pausa').classList.add('hidden');
    $('#feed').innerHTML = ''; $('#clog').innerHTML = '';
  };
  J.activo = () => activo;
  J.estado = S => {
    if (S.settings.mode === 'zombis' || S.settings.mode === 'campana') { J.cargarZombis(); cargarItems(); }
    if (S.settings.mode === 'campana') { cargarExtra('mercenario'); cargarExtra('comandante'); }
    if (!scene) return;
    const NV = nivelDe(S), quiereNoche = S.settings.mode === 'zombis' || !!(NV && NV.noche);
    if (S.settings.map !== mapaId) { cargarMapa(S.settings.map); ambiente(S); }
    else if (quiereNoche !== noche || (NV && NV.niebla)) ambiente(S);
    J.campAbiertas(S);
    document.querySelectorAll('[data-b="luz"]').forEach(b => b.classList.toggle('hidden', !quiereNoche));
    const ids = new Set();
    for (const p of S.players) { if (p.id === C.me()) { yo.prim = p.prim; continue; } ids.add(p.id); remoto(p); }
    for (const [id, r] of remotos) if (!ids.has(id)) { scene.remove(r.g); remotos.delete(id); }
    marcador(); tabla(); tiraHUD();
  };

  // ================= mensajes de la sala =================
  J.msg = m => {
    const me = C.me();
    switch (m.t) {
      case 'snap': {
        const now = performance.now();
        for (const e of m.P) {
          const [id, x, y, z, ry, rx, hp, alive, w, c, prot, cai, cprog, apu] = e;
          if (id === me) {
            yo.hp = hp;
            if (cai) { yo.caidoS = cai; yo.caidoP = cprog || 0; if (!yo.caido) caer(); }
            else if (yo.caido && alive) levantado();
            else if (!alive && yo.alive) morir(null);
            continue;
          }
          const r = remotos.get(id); if (!r) continue;
          r.caido = cai || 0; r.cprog = cprog || 0;
          if (cai && r.alive) { r.alive = false; r.caida = 0.001; muereDe(r, skinDe(id), { x, y, z }); }
          if (alive && !r.alive) { r.buf = []; r.caida = 0; }
          r.alive = !!alive; r.hp = hp; r.w = w; r.crouch = !!c; r.prot = !!prot; r.apunta = !!apu; r.gra = e[14] | 0; r.rec = e[15] | 0;
          if (alive) { r.buf.push({ t: now, x, y, z, ry, rx }); if (r.buf.length > 30) r.buf.shift(); }
        }
        yo.tl = m.tl; yo.tlAt = performance.now();
        if (m.Z) { zombisSnap(m.Z); yo.ola = m.ol; marcador(); } else if (zombis.size) zombisSnap([]);
        if (m.G) proysSnap(m.G); else if (proys.size) proysSnap([]);
        if (m.C || mercs.size || campK) J.campSnap(m);
        break;
      }
      case 'spawn': {
        if (m.id === me) {
          Object.assign(yo.s, { x: m.p[0], y: m.p[1], z: m.p[2], vx: 0, vy: 0, vz: 0, crouch: false, slideT: 0, ground: true });
          yo.aparecio = { x: m.p[0], y: m.p[1], z: m.p[2] }; yo.bueno = null;
          soltarTodo(); guardarGra(); yo.ry = m.ry; yo.rx = 0; yo.alive = true; yo.hp = 100; yo.reloadT = 0; yo.w = yo.prim; yo.kick = 0; yo.bloom = 0;
          yo.ammo = { [yo.prim]: A[yo.prim].mag, pistola: A.pistola.mag };
          yo.res = m.res ? Object.assign({}, m.res) : null;
          $('#muerte').classList.add('hidden'); yo.caido = null; $('#caido').classList.add('hidden'); SFX.aparece(); armaHUD();
          // si no volvió a agarrar el mouse mientras estaba muerto, se le pide un clic
          if (!tactil() && !C.obs() && document.pointerLockElement !== ren.domElement && !chatAbierto()) pausa(true);
        } else { const r = remotos.get(m.id); if (r) { r.buf = [{ t: performance.now(), x: m.p[0], y: m.p[1], z: m.p[2], ry: m.ry, rx: 0 }]; r.alive = true; r.caida = 0; } }
        break;
      }
      case 'fx': {
        const r = remotos.get(m.id) || mercs.get(m.id); if (!r) break;
        const o = m.o;
        tiroVisto(r, m);
        const d = Math.hypot(o[0] - (yo.s ? yo.s.x : 0), o[2] - (yo.s ? yo.s.z : 0));
        const dd = Math.max(0, d - 6), vt = d > 90 ? 0 : 1 / (1 + Math.pow(dd / 8, 1.5));
        const ang = Math.atan2(o[0] - (yo.s ? yo.s.x : 0), o[2] - (yo.s ? yo.s.z : 0)) - yo.ry - Math.PI;
        tiroSnd(m.w === 'fusil' && mercs.has(m.id) ? 'ak' : m.w, vt, d, Math.max(-0.85, Math.min(0.85, -Math.sin(ang))));
        if (m.w === 'cuchillo') { r.tajoT = 0.5; const u = r.g.userData; if (u.actual === 'tajo_Knife_1') u.acc.tajo_Knife_1.reset(); } else r.fuego = 0.06;
        if (m.w === 'pistola') pistolaDe(r);
        else { const u = r.g.userData; if (u.mod && MODW[u.armaVis] === m.w) u.mod.disparo(); }   // el cerrojo del francotirador y la corredera de la escopeta
        r.tiroT = 0.45;
        break;
      }
      case 'kill': feedKill(m); break;
      case 'marca': nuevaMarca(m); break;
      case 'pos': if (yo.s && yo.alive) { Object.assign(yo.s, { x: m.p[0], y: m.p[1], z: m.p[2], vx: 0, vy: 0, vz: 0 }); yo.bueno = null; } break;
      case 'dar': if (m.res) yo.res = Object.assign({}, m.res); aviso(m.txt, ''); if (m.recibe) { tono(880, 0, 0.06, 'triangle', 0.08); tono(1175, 0.07, 0.1, 'triangle', 0.08); } armaHUD(); break;
      case 'item': { if (m.res) yo.res = Object.assign({}, m.res); const t = { balas: ['📦 +1 cargador', 'para cada arma'], botiquin: ['💊 Botiquín guardado', 'Usalo con H (o 💊)'], granada: ['💣 +1 granada', ''], molotov: ['🔥 +1 molotov', ''], bazuca: ['🚀 ¡Agarraste una bazuca!', (tactil() ? 'Tocá 🚀' : 'Apretá B') + ' para tirar un cohete (tenés 2). Mejor cuando el jefe está al descubierto'] }[m.tipo] || ['+1', '']; aviso(t[0], t[1]); toca('cambio', 0.6, () => metal(0, 0.08, 1800, 900, 0.15, 3)); tono(880, 0.05, 0.08, 'triangle', 0.08); armaHUD(); break; }
      case 'curado': yo.hp = m.hp; aviso('💊 +60 de vida', ''); tono(660, 0, 0.12, 'sine', 0.1); tono(990, 0.1, 0.2, 'sine', 0.1); break;
      case 'cnivel': case 'cfase': case 'cfin': case 'cfalla': case 'cpunto': case 'abrir': case 'jefe': case 'final': J.campMsg(m); break;
      case 'ola': if (m.n) { aviso('🧟 ¡Oleada ' + m.n + '!', 'Vienen zombis...'); SFX.aparece(); } else if (m.fin) aviso('✅ ¡Pasaron la oleada ' + m.fin + '!', 'Respiren: la próxima en 8 segundos'); break;
      case 'boom': boom(m); break;
      case 'flash': flash(m); break;
      case 'area': area(m); break;
      case 'escupe': escupeSnd(zombis.get(m.id)); break;
      case 'tira': { if (m.id !== C.me()) { const r = remotos.get(m.id); if (r && r.cur) raspa(0, 0.2, 400, 1600, 0.25 * aDistancia(r.cur)); if (r && r.alive && NODO_G[m.tipo]) r.lanza = { tipo: m.tipo }; } break; }
      case 'muerde': { const z = zombis.get(m.id); if (z && z.cur) gruDe(z.cur, z.tipo, true); break; }
      case 'hurt': {
        yo.hp = m.hp; dueleSnd(m);
        const v = $('#dano'); v.style.opacity = Math.min(0.85, 0.35 + (100 - m.hp) / 200); clearTimeout(v._t); v._t = setTimeout(() => v.style.opacity = 0, 350);
        if (m.from && yo.s) {
          const dx = m.from[0] - yo.s.x, dz = m.from[1] - yo.s.z, ang = Math.atan2(-dx, -dz) - yo.ry;
          const fl = $('#flecha'); fl.style.transform = `rotate(${-ang}rad)`; fl.style.opacity = 1; clearTimeout(fl._t); fl._t = setTimeout(() => fl.style.opacity = 0, 900);
        }
        break;
      }
      case 'hitm': {
        const h = $('#hitm'); h.className = m.kill ? 'kill' : m.bl ? 'bl' : m.head ? 'head' : '';
        if (m.bl && !m.kill) { toca('rebote', 0.25, () => metal(0, 0.06, 3000, 1800, 0.12, 6)); break; } h.style.opacity = 1; clearTimeout(h._t); h._t = setTimeout(() => h.style.opacity = 0, 160);
        (m.head ? SFX.head : SFX.hit)(); pegueSnd(m);
        break;
      }
    }
  };
  function nombre(id, vn) { if (vn) return (id && id[0] === 'm' ? '🪖 ' : '🧙‍♀️ ') + vn; const mr = mercs.get(id); if (mr) return '🪖 ' + CAMP().MT[mr.tipo].n; const zz = zombis.get(id); if (zz && zz.tipo === 'teju') return '🧙‍♀️ La Bruja'; if (zz && zz.tipo === 'explosivo') return '💥 Zombi explosivo'; if (esZombi(id) || /^z\d+$/.test(id || '')) return '🧟 Zombi'; const p = (C.S().players || []).find(x => x.id === id); return p ? p.name : '¿?'; }
  function colorDe(id) {
    const S = C.S(), p = S.players.find(x => x.id === id); if (!p) return /^z\d+$/.test(id || '') ? '#9ccc65' : /^m\d+$/.test(id || '') ? '#ff8a80' : '#fff';
    return S.settings.mode === 'equipos' ? (p.team === 'r' ? '#ff8a80' : '#8ab4ff') : CAMIS_TXT[p.col % CAMIS_TXT.length];
  }
  function feedKill(m) {
    const me = C.me(), w = { zombi: { ico: '🧟' }, granada: { ico: '💣' }, molotov: { ico: '🔥' }, cohete: { ico: '🚀' }, acido: { ico: '🧪' }, hack: { ico: '✋🔧' }, explosivo: { ico: '💥' }, derrumbe: { ico: '🪨' } }[m.w] || A[m.w] || A.fusil;
    const d = document.createElement('div'); d.className = 'fk' + (m.a === me || m.v === me ? ' mio' : '');
    d.innerHTML = m.a && m.a !== m.v ? `<b style="color:${colorDe(m.a)}">${esc(nombre(m.a, m.an))}</b> <span>${w.ico}${m.h ? '🎯' : ''}</span> <b style="color:${colorDe(m.v)}">${esc(nombre(m.v, m.vn))}</b>` : `💀 <b>${esc(nombre(m.v))}</b>`;
    const f = $('#feed'); f.prepend(d); while (f.children.length > 5) f.lastChild.remove();
    setTimeout(() => d.remove(), 6000);
    if (m.v === me) morir(m);
    if (m.a === me && m.v !== me) {
      SFX.baja(); aviso(`${m.h ? '🎯 ¡A la cabeza! ' : ''}${m.w === 'hack' ? 'Desactivaste' : 'Bajaste a'} ${nombre(m.v, m.vn)}`, m.msg);
    }
    const r = remotos.get(m.v); if (r) { r.alive = false; r.caida = 0.001; muereDe(r, skinDe(m.v)); }
  }
  function aviso(t, t2) {
    const a = $('#aviso'); a.innerHTML = esc(t) + (t2 ? `<div class="racha">${esc(t2)}</div>` : '');
    a.classList.remove('ver'); void a.offsetWidth; a.classList.add('ver');
  }
  function morir(m) {
    if (!yo.alive && !m) return;
    const estaba = yo.alive || !!yo.caido; if (yo.caido) { yo.caido = null; $('#caido').classList.add('hidden'); }
    yo.alive = false; yo.deadAt = performance.now(); inp.fire = false; yo.curando = null; yo.tajo = null; guardarGra();
    if (estaba) SFX.muero();
    if (m && m.a && m.a !== C.me()) yo.killer = m.a; else if (m) yo.killer = null;
    const w = m && A[m.w];
    $('#mTxt').innerHTML = m && m.w === 'explosivo' ? 'Te voló un zombi explosivo 💥' : m && m.w === 'derrumbe' ? 'Te agarró el derrumbe del búnker 🪨' : m && m.a && /^m\d+$/.test(m.a) ? `Te bajó un ${esc(nombre(m.a, m.an))}${m.h ? ' <b>¡a la cabeza!</b> 🎯' : ''}` : m && m.w === 'acido' ? 'Te derritió el ácido de un zombi 🧪' : m && m.w === 'zombi' ? 'Te agarró un zombi 🧟' : m && m.a && m.a !== m.v ? `Te bajó <b style="color:${colorDe(m.a)}">${esc(nombre(m.a))}</b> con ${w ? w.ico + ' ' + w.n : 'un tiro'}${m.h ? ' <b>¡a la cabeza!</b> 🎯' : ''}` : 'Caíste 💀';
    $('#muerte').classList.remove('hidden');
    // en la PC se suelta el mouse para poder tocar el arma de la próxima vida
    if (document.pointerLockElement) document.exitPointerLock();
    pintarElegir();
  }
  function pintarElegir() {
    document.querySelectorAll('#mArmas [data-w], #cArmas [data-w]').forEach(b => b.classList.toggle('sel', b.dataset.w === yo.prim));
  }
  J.elegirArma = w => { if (!A[w] || w === 'pistola') return; yo.prim = w; store.set('tg_prim', w); C.send({ t: 'prim', w }); pintarElegir(); };

  // ================= controles =================
  // al aparecer (o al volver a la página) no queda nada apretado de antes: si no, el personaje camina o tira solo
  let palancaSuelta = () => { inp.mx = inp.mz = 0; };
  function soltarTodo() {
    inp.keys.clear(); inp.fire = inp.aim = inp.jumpQ = inp.crouchT = false; yo.latch = false; palancaSuelta();
    document.querySelectorAll('#tctl [data-b="crouch"], #tctl [data-b="aim"], #tctl [data-b="fire"]').forEach(b => b.classList.remove('on'));
  }
  function pausa(v) { $('#pausa').classList.toggle('hidden', !v); }
  let pcCompleta = store.get('tg_pcfull', true);
  const TECLAS_LOCK = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyT', 'KeyN', 'KeyF', 'KeyG', 'KeyH', 'KeyB', 'KeyV', 'KeyC', 'Tab', 'Space', 'Digit1', 'Digit2', 'Digit3', 'Digit4'];
  function teclado() { try { if (navigator.keyboard && navigator.keyboard.lock) navigator.keyboard.lock(TECLAS_LOCK).catch(() => { }); } catch (e) { } }
  function bloquear() {
    if (tactil() || !ren || !activo || C.obs()) return;
    if (pcCompleta && !document.fullscreenElement && document.documentElement.requestFullscreen) { try { document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(teclado).catch(() => { }); } catch (e) { } }
    else if (document.fullscreenElement) teclado();
    try { const p = ren.domElement.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (e) { }
  }
  J.bloquear = bloquear;
  function chatAbierto() { return document.activeElement === $('#cin'); }
  function controles() {
    const cv = ren.domElement;
    cv.addEventListener('click', () => { J.audio(); if (C.obs()) { mira++; return; } if (!tactil() && document.pointerLockElement !== cv) bloquear(); });
    // muerto: al tocar un arma (o cualquier lugar) se vuelve a agarrar el mouse para seguir jugando
    $('#muerte').addEventListener('click', () => setTimeout(bloquear, 0));
    $('#pausa').addEventListener('click', e => { if (e.target.closest('.no-lock')) return; J.audio(); bloquear(); });
    document.addEventListener('pointerlockchange', () => {
      const ok = document.pointerLockElement === cv;
      if (!ok) { graCancela(); inp.fire = false; inp.aim = false; inp.keys.clear(); }
      if (activo && !C.obs() && !tactil()) pausa(!ok && !chatAbierto() && yo.alive);
    });
    document.addEventListener('mousemove', e => {
      if (document.pointerLockElement !== cv) return;
      const z = 1 + (A[yo.w].zoom - 1) * yo.aimK, k = 0.0022 * sens / z * (mareo ? mareo.sens : 1);
      yo.ry -= e.movementX * k; yo.rx = Math.max(-1.5, Math.min(1.5, yo.rx - e.movementY * k));
    });
    cv.addEventListener('mousedown', e => {
      if (document.pointerLockElement !== cv) return;
      if (e.button === 0) { inp.fire = true; graBaja(); }
      if (e.button === 2) inp.aim = aimToggle ? !inp.aim : true;
      if (e.button === 1) { e.preventDefault(); marcar(); }
    });
    addEventListener('mouseup', e => { if (e.button === 0) { graSube(); inp.fire = false; yo.latch = false; } if (e.button === 2 && !aimToggle) inp.aim = false; });
    // el menú del clic derecho se come el «solté la tecla»: jugando no se abre en ningún lado
    document.addEventListener('contextmenu', e => { if (e.target === cv || (activo && e.target.id !== 'cin')) e.preventDefault(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) soltarTodo(); });
    cv.addEventListener('wheel', e => { if (activo && document.pointerLockElement === cv) cambiar(); }, { passive: true });
    addEventListener('keydown', e => {
      if (!activo) return;
      if ((e.ctrlKey || e.metaKey) && !chatAbierto() && e.code !== 'KeyC' && e.code !== 'KeyV') e.preventDefault();
      if (chatAbierto()) { if (e.key === 'Escape') { $('#cin').value = ''; $('#cin').blur(); bloquear(); } return; }
      if (e.key === 'Enter' || (e.key === 't' && document.pointerLockElement)) { e.preventDefault(); abrirChat(); return; }
      if (C.obs()) { if (e.key === 'ArrowRight' || e.key === ' ') mira++; if (e.key === 'ArrowLeft') mira--; if (e.key === 'Tab') { e.preventDefault(); inp.tabla = true; tabla(); } return; }
      const k = e.code;
      if (k === 'Tab') { e.preventDefault(); inp.tabla = true; tabla(); return; }
      // muerto: 1, 2, 3 o 4 elige el arma de la próxima vida
      if (yo.caido && k === 'KeyX') { C.send({ t: 'rendirse' }); return; }
      if (!yo.alive && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(k)) { const w = ['fusil', 'subfusil', 'escopeta', 'franco'][+k.slice(5) - 1]; const b = document.querySelector(`${yo.caido ? '#cArmas' : '#mArmas'} [data-w="${w}"]`); if (b) b.click(); else J.elegirArma(w); return; }
      if (!yo.alive || (!tactil() && !$('#pausa').classList.contains('hidden'))) return;   // caído o en el menú: no se camina
      inp.keys.add(k);
      if (k === 'Space') { inp.jumpQ = true; e.preventDefault(); }
      if (k === 'KeyR') recargar();
      if (k === 'KeyF' && noche) J.linterna();
      if (k === 'KeyG') lanzar('granada'); if (k === 'Digit3') lanzar('humo'); if (k === 'Digit4') lanzar('cegadora');
      if (k === 'KeyB') lanzar('cohete');
      if (k === 'KeyB') lanzar('ruido');
      if (k === 'KeyH') J.curar();
      if (k === 'KeyE') usar(true);
      if (k === 'KeyZ') marcar();
      if (k === 'KeyY') dar('balas');
      if (k === 'KeyU') dar('botiquin');
      if (k === 'KeyV') lanzar('molotov');
      if (k === 'Digit1') ponerArma(yo.prim); if (k === 'Digit2') ponerArma('pistola'); if (k === 'KeyQ') cambiar();
    });
    addEventListener('keyup', e => { inp.keys.delete(e.code); if (e.code === 'KeyE') usar(false); if (e.code === 'Tab') { inp.tabla = false; tabla(); } });
    addEventListener('blur', () => { if (inp.tabla && !tactil()) { inp.tabla = false; tabla(); } graCancela(); inp.keys.clear(); inp.fire = false; });
    $('#chatF').addEventListener('submit', e => { e.preventDefault(); const v = $('#cin').value.trim(); if (v) C.send({ t: 'chat', text: v }); $('#cin').value = ''; $('#cin').blur(); $('#chatF').classList.remove('abierto'); bloquear(); });
    $('#cin').addEventListener('blur', () => setTimeout(() => $('#chatF').classList.remove('abierto'), 100));
    // ajustes
    $('#sSens').value = sens; $('#sSens').oninput = e => { sens = +e.target.value; store.set('tg_sens', sens); $('#vSens').textContent = sens.toFixed(1); };
    $('#vSens').textContent = sens.toFixed(1);
    $('#sTsens').value = tsens; $('#sTsens').oninput = e => { tsens = +e.target.value; store.set('tg_tsens', tsens); $('#vTsens').textContent = tsens.toFixed(1); };
    $('#vTsens').textContent = tsens.toFixed(1);
    $('#sFov').value = fovBase; $('#sFov').oninput = e => { fovBase = +e.target.value; store.set('tg_fov', fovBase); $('#vFov').textContent = fovBase; };
    $('#vFov').textContent = fovBase;
    const notaG = () => { $('#gNota').textContent = ({ auto: 'Baja o sube la resolución según cómo ande tu equipo', bajo: 'Menos resolución, menos distancia y menos humo y polvo', medio: 'Resolución y distancia intermedias', alto: 'Buena resolución y distancia', ultra: 'Para equipos potentes' }[graf]) + (ren && quiereAA() && !ren.aa ? ' · Recargá la página para suavizar los bordes' : ''); };
    $('#sGraf').value = graf; $('#sGraf').onchange = e => { graf = e.target.value; store.set('tg_graf', graf); aplicarGraf(); notaG(); };
    notaG();
    $('#ajRuinas').classList.toggle('hidden', J.esCelu); $('#sRuinas').value = ruCal; $('#sRuinas').onchange = e => { ruCal = e.target.value; store.set('tg_ruinas', ruCal); if (C && C.S()) ambiente(C.S()); };
    $('#sFpsLim').value = String(fpsLim); $('#sFpsLim').onchange = e => { fpsLim = +e.target.value; store.set('tg_fpslim', fpsLim); };
    $('#sDest').checked = menosDestello; $('#sDest').onchange = e => { menosDestello = e.target.checked; store.set('tg_menosdest', menosDestello); };
    $('#sFps').checked = verFps; $('#sFps').onchange = e => { verFps = e.target.checked; store.set('tg_verfps', verFps); $('#fps').classList.toggle('hidden', !verFps); };
    $('#fps').classList.toggle('hidden', !verFps);
    $('#sPcFull').checked = pcCompleta; $('#sPcFull').onchange = e => { pcCompleta = e.target.checked; store.set('tg_pcfull', pcCompleta); if (!pcCompleta && document.fullscreenElement && !tactil()) { try { navigator.keyboard && navigator.keyboard.unlock(); } catch (x) { } document.exitFullscreen().catch(() => { }); } };
    $('#sAimTog').checked = aimToggle; $('#sAimTog').onchange = e => { aimToggle = e.target.checked; store.set('tg_aimtog', aimToggle); };
    tactilCtl();
  }
  function abrirChat() {
    $('#chatF').classList.add('abierto');
    if (document.pointerLockElement) document.exitPointerLock();
    setTimeout(() => $('#cin').focus(), 30);
  }
  J.abrirChat = abrirChat;
  // ---------- celular: palanca a la izquierda, mirar arrastrando a la derecha ----------
  function tactilCtl() {
    const z = $('#tctl'), pal = $('#palanca'), bolita = $('#bolita');
    let palId = null, p0 = null, R = 55; const miradas = new Map();
    const editando = () => document.body.classList.contains('editando');
    // la palanca: fija en su lugar o aparece donde se apoya el dedo (se elige en "Acomodar controles")
    const moverPal = (t) => {
      let dx = t.clientX - p0.x, dy = t.clientY - p0.y; const L = Math.hypot(dx, dy);
      if (L > R) { dx = dx / L * R; dy = dy / L * R; }
      bolita.style.transform = `translate(${dx}px,${dy}px)`;
      inp.mx = dx / R; inp.mz = dy / R;
    };
    // si el dedo ya no está en la pantalla (el aviso de que se levantó se perdió), la palanca vuelve al medio
    const palFin = () => { palId = null; inp.mx = inp.mz = 0; pal.classList.remove('on'); bolita.style.transform = ''; if (window.ctAplicar) window.ctAplicar(); };
    const palMira = e => { if (palId != null && ![...e.touches].some(t => t.identifier === palId)) palFin(); };
    palancaSuelta = palFin;
    document.addEventListener('touchstart', palMira, { capture: true, passive: true }); document.addEventListener('touchend', palMira, { passive: true }); document.addEventListener('touchcancel', palMira, { passive: true });
    z.addEventListener('touchstart', e => {
      if (editando()) { e.preventDefault(); return; }
      J.audio();
      for (const t of e.changedTouches) {
        const btn = t.target.closest && t.target.closest('[data-b]');
        if (btn) {
          const b = btn.dataset.b; btn.classList.add('on');
          if (b === 'fire') { inp.fire = true; graBaja(); miradas.set(t.identifier, { x: t.clientX, y: t.clientY }); }
          else if (b === 'aim') inp.aim = !inp.aim;
          else if (b === 'jump') inp.jumpQ = true;
          else if (b === 'crouch') inp.crouchT = !inp.crouchT;
          else if (b === 'reload') recargar();
          else if (b === 'swap') cambiar();
          else if (b === 'tabla') { inp.tabla = !inp.tabla; tabla(); }
          else if (b === 'chat') abrirChat();
          else if (b === 'luz') { if (noche) J.linterna(); }
          else if (b === 'granada' || b === 'humo' || b === 'cegadora' || b === 'molotov' || b === 'ruido' || b === 'cohete') lanzar(b);
          else if (b === 'usar') usar(true);
          else if (b === 'marca') marcar();
          else if (b === 'dar') darMenu();
          else if (b === 'curar') J.curar();
          continue;
        }
        if (C.obs()) { mira++; continue; }
        const rr = pal.getBoundingClientRect(), pr = rr.width / 2, pcx = rr.left + pr, pcy = rr.top + pr;
        const fija = document.body.classList.contains('palfija');
        if (palId == null && (fija ? Math.hypot(t.clientX - pcx, t.clientY - pcy) < pr * 1.4 : t.clientX < innerWidth * 0.42)) {
          palId = t.identifier; R = pr; pal.classList.add('on'); bolita.style.transform = '';
          if (fija) { p0 = { x: pcx, y: pcy }; moverPal(t); }
          else { p0 = { x: t.clientX, y: t.clientY }; pal.style.left = (t.clientX - R) + 'px'; pal.style.top = (t.clientY - R) + 'px'; pal.style.right = pal.style.bottom = 'auto'; }
        } else miradas.set(t.identifier, { x: t.clientX, y: t.clientY });
      }
      e.preventDefault();
    }, { passive: false });
    z.addEventListener('touchmove', e => {
      if (editando()) { e.preventDefault(); return; }
      for (const t of e.changedTouches) {
        if (t.identifier === palId) moverPal(t);
        else if (miradas.has(t.identifier)) {
          const m = miradas.get(t.identifier), dx = t.clientX - m.x, dy = t.clientY - m.y; m.x = t.clientX; m.y = t.clientY;
          const zz = 1 + (A[yo.w].zoom - 1) * yo.aimK, k = 0.0055 * tsens / zz * (mareo ? mareo.sens : 1);
          yo.ry -= dx * k; yo.rx = Math.max(-1.5, Math.min(1.5, yo.rx - dy * k));
        }
      }
      e.preventDefault();
    }, { passive: false });
    const fin = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === palId) palFin();
        if (miradas.has(t.identifier)) miradas.delete(t.identifier);
        const btn = t.target.closest && t.target.closest('[data-b]');
        if (btn) { btn.classList.remove('on'); if (btn.dataset.b === 'fire') { if (e.type === 'touchcancel') graCancela(); else graSube(); inp.fire = false; yo.latch = false; } if (btn.dataset.b === 'usar') usar(false); }
      }
      z.querySelectorAll('[data-b="aim"]').forEach(b => b.classList.toggle('on', inp.aim));
      z.querySelectorAll('[data-b="crouch"]').forEach(b => b.classList.toggle('on', inp.crouchT));
    };
    z.addEventListener('touchend', fin); z.addEventListener('touchcancel', fin);
  }

  // ================= armas =================
  function ponerArma(w) {
    if (yo.gra) { if (graVuela()) return; guardarGra(); }
    if (!yo.alive || yo.w === w || (w !== yo.prim && w !== 'pistola' && !(w === 'cuchillo' && esCamp()))) return;
    yo.w = w; yo.reloadT = 0; yo.nextFire = Math.max(yo.nextFire, performance.now() + 280); yo.cambioT = 0.28; toca('cambio', 0.5);
    if (yo.ammo[w] == null) yo.ammo[w] = A[w].mag;
    armaHUD();
  }
  function cambiar() { if (yo.gra) { if (!graVuela()) guardarGra(); return; } if (esCamp()) ponerArma(yo.w === yo.prim ? 'pistola' : yo.w === 'pistola' ? 'cuchillo' : yo.prim); else ponerArma(yo.w === 'pistola' ? yo.prim : 'pistola'); }
  function recargar() {
    const w = A[yo.w]; if (!yo.alive || yo.gra || yo.reloadT > 0 || w.melee || yo.ammo[yo.w] >= w.mag) return;
    if (yo.res && (yo.res[yo.w] | 0) <= 0) { SFX.vacio(); if (!yo.avisoBal || performance.now() - yo.avisoBal > 3000) { yo.avisoBal = performance.now(); aviso('🎒 Sin cargadores de ' + w.n, 'Buscá cajas de balas en el suelo'); } return; }
    yo.reloadT = yo.reloadOf = w.rec / 1000;
    const r = RECARGA[yo.w], n = w.mag - (yo.ammo[yo.w] | 0); if (r) r(n); else SFX.recarga();
    if (yo.recA) yo.recA.cancelar(); yo.recA = modsV[yo.w] || null; if (yo.recA) yo.recA.recargar(n); yo.recN = Math.max(1, Math.min(6, n));
  }
  function disparar(now) {
    const w = A[yo.w];
    if (yo.reloadT > 0 || now < yo.nextFire) return;
    if (!w.auto && yo.latch) return;
    if (!w.melee && (yo.ammo[yo.w] | 0) <= 0) {
      SFX.vacio(); yo.latch = true;
      if (yo.res && (yo.res[yo.w] | 0) <= 0) { const otra = yo.w === yo.prim ? 'pistola' : yo.prim; if ((yo.ammo[otra] | 0) > 0 || (yo.res[otra] | 0) > 0) ponerArma(otra); else { ponerArma('cuchillo'); aviso('🔪 ¡Sin balas!', 'A cuchillo hasta encontrar munición'); } return; }
      recargar(); return;
    }
    yo.latch = true; yo.nextFire = now + w.cad; if (!w.melee) yo.ammo[yo.w]--;
    const s = yo.s, mov = Math.hypot(s.vx, s.vz) > 1, apunta = yo.aimK > 0.8;
    let sp = (apunta ? w.aim : w.hip) * (mov ? 1.5 : 1) * (s.ground ? 1 : 2.2) + yo.bloom;
    if (s.crouch && s.slideT <= 0) sp *= 0.75;
    const o = [s.x, s.y + yo.eye, s.z], d0 = W.dir(yo.ry, yo.rx);
    const S = C.S(), eq = S.settings.mode === 'equipos', miEq = (S.players.find(p => p.id === C.me()) || {}).team;
    const cuerpos = [];
    const zomb = S.settings.mode === 'zombis' || S.settings.mode === 'campana';
    const fa = !!S.settings.fa;   // fuego amigo: también se le puede pegar a los compañeros
    if (!zomb || fa) for (const [id, r] of remotos) if (r.alive && r.cur && (fa || !(eq && r.team === miEq))) cuerpos.push({ id, x: r.cur.x, y: r.cur.y, z: r.cur.z, crouch: r.crouch });
    for (const [id, z] of zombis) if (z.estado !== 2 && z.cur) cuerpos.push(Object.assign({ id, x: z.cur.x, y: z.cur.y, z: z.cur.z, cab: cabezaZ(z) }, z.tipo === 'teju' ? { alto: 2, ancho: 0.4, cabR: 0.28 } : { alto: ALTO_TIRO[z.tipo] || 1.75 }));
    for (const [id, r] of mercs) if (r.alive && r.cur) cuerpos.push(r.tipo === 'torreta' ? { id, x: r.cur.x, y: r.cur.y, z: r.cur.z, alto: 1.15, ancho: 0.6, cabR: 0.32 } : { id, x: r.cur.x, y: r.cur.y, z: r.cur.z, crouch: r.crouch, cab: cabezaZ(r), ancho: r.tipo === 'comandante' ? 0.39 : 0.34 });
    const M = W.mapa(mapaId), hits = [], ends = [];
    for (let i = 0; i < w.pel; i++) {
      const d = W.desvio(d0, sp), tw = W.rayMundo(M, o, d, w.range), h = W.rayCuerpos(cuerpos, o, d, tw), t = h ? h.t : tw;
      const e = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
      ends.push(e.map(v => Math.round(v * 100) / 100));
      if (h) { hits.push([h.id, h.head ? 1 : 0]); if (EF) EF.impacto(v3(e), { x: -d[0], y: -d[1], z: -d[2] }, esMetal(h.id) ? 'metal' : 'cuerpo'); } else if (t < w.range) pega(e, d);
      // el rastro sale un poco abajo a la derecha (del caño)
      const right = [Math.cos(yo.ry), 0, -Math.sin(yo.ry)], k = apunta ? 0 : 0.18;
      if (EF && !w.melee && i % 3 === 0) EF.trazadora(...[[o[0] + right[0] * k + d0[0] * 0.6, o[1] - (apunta ? 0.06 : 0.14) + d0[1] * 0.6, o[2] + right[2] * k + d0[2] * 0.6], e].map(v3));
    }
    C.send({ t: 'fire', w: yo.w, o: o.map(v => Math.round(v * 100) / 100), e: ends, hits });
    tiroSnd(yo.w, 0.8);
    if (yo.w === 'pistola') pistolaMia();
    if (w.melee) { yo.tajo = { t: 0, lado: yo.tajo && yo.tajo.lado > 0 ? -1 : 1 }; } else yo.kick = Math.min(0.5, yo.kick + w.kick * (apunta ? 0.6 : 1));
    if (!w.melee) { yo.rx = Math.min(1.5, yo.rx + w.kick * (apunta ? 0.45 : 0.7)); yo.ry += (Math.random() - 0.5) * w.kick * 0.4; }
    if (w.auto) yo.bloom = Math.min(0.05, yo.bloom + 0.004);
    if (!w.melee) fogonMio(); if (luz.destello && !w.melee) luz.destello.intensity = noche ? 3 : 1.2;
    if (yo.ammo[yo.w] > 0 && modsV[yo.w]) modsV[yo.w].disparo();
    if (yo.ammo[yo.w] > 0) { if (yo.w === 'escopeta') chikChak(0.32); else if (yo.w === 'franco') cerrojo(0.42); }
    if (yo.ammo[yo.w] <= 0 && !w.melee) setTimeout(recargar, 120);
    armaHUD();
  }

  // ================= bucle =================
  function loop(t) {
    if (!activo) return;
    raf = requestAnimationFrame(loop);
    if (fpsLim && t - lastDraw < 1000 / fpsLim - 3) return;
    lastDraw = t;
    const dt = Math.max(0, Math.min(0.05, (t - last) / 1000)); last = Math.max(last, t);
    fpsTick(t); distTick();
    const now = performance.now(), obs = C.obs();
    if (cine) { cineTick(dt); return; }
    if (yo.gra && (obs || !yo.alive)) guardarGra();
    if (recSrc.length && !(yo.alive && yo.reloadT > 0)) cortaRec();
    if (yo.recA && !(yo.alive && yo.reloadT > 0)) { yo.recA.cancelar(); yo.recA = null; }
    if (C.S() && C.S().phase === 'over') { inp.keys.clear(); inp.fire = false; inp.mx = inp.mz = 0; inp.jumpQ = false; }   // terminó: nadie camina ni tira
    if (!obs && yo.alive) jugar(dt, now);
    else if (!obs) camMuerto(dt, now);
    // otros jugadores (con 110 ms de atraso para que se vean suaves)
    const rt = now - 110;
    for (const [id, r] of remotos) {
      const g = r.g, u = g.userData;
      if (!r.alive) {
        if (r.caida > 0 && r.cur) {
          r.caida += dt; g.visible = r.caida < (u.modelo ? 2 : 1.4); g.position.y = r.cur.y;
          if (r.caido) g.visible = true;   // caído: queda tirado hasta que lo levantan
          if (u.modelo) animar(r, 0, dt); else g.rotation.x = -Math.min(1.5, r.caida * 4);
        }
        else g.visible = false;
        continue;
      }
      const b = r.buf; if (!b.length) { g.visible = false; continue; }
      let a = b[0], c = b[b.length - 1];
      for (let i = b.length - 1; i >= 0; i--) if (b[i].t <= rt) { a = b[i]; c = b[i + 1] || b[i]; break; }
      const k = c.t > a.t ? Math.max(0, Math.min(1, (rt - a.t) / (c.t - a.t))) : 1;
      let dr = c.ry - a.ry; while (dr > Math.PI) dr -= 2 * Math.PI; while (dr < -Math.PI) dr += 2 * Math.PI;
      const cur = { x: a.x + (c.x - a.x) * k, y: a.y + (c.y - a.y) * k, z: a.z + (c.z - a.z) * k, ry: a.ry + dr * k, rx: a.rx + (c.rx - a.rx) * k };
      const vel0 = r.cur ? Math.hypot(cur.x - r.cur.x, cur.z - r.cur.z) / Math.max(dt, 0.001) : 0;
      const vel = vel0 > 15 ? 0 : vel0;   // un salto grande es que reapareció: no es caminar
      const enPiso = !r.cur || Math.abs(cur.y - r.cur.y) < 0.03;
      r.velS = (r.velS || 0) * 0.85 + vel * 0.15;
      r.cur = cur; r.alto = altoDe(r, a, c, k);
      // pasos: se escuchan si camina o corre parado (agachado no hace ruido)
      const st = Math.floor(r.paso * 3 / Math.PI);
      if (st !== r.st) { r.st = st; if (r.velS > 2.2 && !r.crouch && enPiso) pasoDe(cur, r.velS); }
      g.visible = !(obs && mirado() === id);
      if (r.crouch && vel > 6.2 && enPiso) r.deslT = 0.15; else r.deslT = (r.deslT || 0) - dt;
      const desl = r.deslT > 0;
      if (desl && !r.desl) deslizDe(cur);
      r.desl = desl;
      r.deslK = (r.deslK || 0) + ((desl ? 1 : 0) - (r.deslK || 0)) * Math.min(1, dt * 12);
      if (desl) { r.polvoT = (r.polvoT || 0) - dt; if (r.polvoT <= 0) { r.polvoT = 0.035; polvoPies(cur.x, cur.y, cur.z); } }
      g.position.set(cur.x, cur.y, cur.z); g.rotation.order = 'YXZ'; g.rotation.set(r.deslK * 0.75, cur.ry, 0);
      r.paso += Math.min(vel, 8) * dt * 1.6;
      if (u.modelo) {
        u.nom.position.y = r.crouch ? 1.6 : 2.1;
        if (u.haz) { u.haz.rotation.x = cur.rx; u.haz.position.y = r.crouch ? 0.95 : 1.35; }
        animar(r, r.velS, dt);
        if (r.prot || r.eraProt) { r.eraProt = r.prot; const op = r.prot ? 0.45 + 0.25 * Math.sin(now / 80) : 1; for (const m of u.mats) { m.transparent = r.prot; m.opacity = op; } }
        if (r.fuego > 0) r.fuego -= dt;
        continue;
      }
      const ag = r.crouch ? 0.55 : 1;
      u.pierna1.scale.y = u.pierna2.scale.y = ag; u.pierna1.position.y = u.pierna2.position.y = 0.41 * ag; u.arriba.position.y = 0.82 * ag;
      u.nom.position.y = r.crouch ? 1.75 : 2.15;
      u.brazos.rotation.x = cur.rx;
      if (u.haz) { u.haz.rotation.x = cur.rx; u.haz.position.y = r.crouch ? 0.95 : 1.35; }
      const sw = vel > 0.5 ? Math.sin(r.paso * 3) * 0.5 : 0;
      u.pierna1.rotation.x = sw; u.pierna2.rotation.x = -sw;
      if (r.prot || r.eraProt) { r.eraProt = r.prot; const op = r.prot ? 0.45 + 0.25 * Math.sin(now / 80) : 1; const vistos = new Set(); g.traverse(o => { if (o.material && o !== u.nom && !vistos.has(o.material)) { vistos.add(o.material); o.material.transparent = r.prot; o.material.opacity = op; } }); }
      if (r.fuego > 0) { r.fuego -= dt; u.arma.material = r.fuego > 0 ? fuegoMat : u.armaMat; }
    }
    if (zombis.size) zombisTick(dt, rt);
    campTick(dt, rt);
    for (const h of humeantes) if (Math.random() < dt * 4) humoNegro(h[0], h[1], h[2]);
    if (proys.size || areas.length || humos.length || (luz.boom && luz.boom.intensity > 0)) proysTick(dt);
    if (obs) camObs(dt);
    efectosTick(dt);
    if (luz.destello && luz.destello.intensity > 0) luz.destello.intensity = Math.max(0, luz.destello.intensity - dt * 50);
    // reloj del HUD
    const NVL = nivelDe(C.S());
    if (NVL) { const f = faseAct(); $('#tReloj').textContent = f && (f.tipo === 'aguantar' || f.tipo === 'escapar') ? '⏱️ ' + campC[4] + ' s' : '🎖️ Nivel ' + NVL.id; }
    else if (C.S() && C.S().settings.mode === 'zombis') $('#tReloj').textContent = yo.ola ? (yo.ola[2] ? '⏸️ Descanso' : '🧟 Oleada ' + yo.ola[0]) : '🧟 Preparense';
    else if (yo.tl != null) { const ms = Math.max(0, yo.tl - (now - yo.tlAt)), s = Math.ceil(ms / 1000); const tx = `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`; $('#tReloj').textContent = tx; const tt = inp.tabla && $('#tabT'); if (tt && tt.textContent) tt.textContent = '⏱️ ' + tx; }
    // mareado por una cegadora: la cámara se balancea solo al dibujar (la puntería no cambia)
    if (ceg && ceg.activa() && (obs || !yo.alive)) ceg.quitar();
    mareo = ceg && ceg.activa() ? ceg.paso(dt) : null;
    if (mareo) { cam.rotation.x += mareo.pitch; cam.rotation.y += mareo.yaw; cam.rotation.z += mareo.roll; }
    const pinta = () => { ren.render(scene, cam); if (!obs && yo.alive && !(yo.w === 'franco' && yo.aimK > 0.85)) { ren.clearDepth(); ren.render(vmScene, vmCam); } };
    if (RU) { RU.tick(now / 1000, cam); const lb = luz.boom.intensity, ld = luz.destello.intensity; RU.luz(Math.max(lb, ld) * 1.5, lb >= ld ? luz.boom.position : cam.position); }
    if (RU || sombras.length) sombrasPies();
    ren.clear(); if (RU && RU.hd) RU.render(cam, pinta); else pinta();
    if (mareo) ceg.dibujar();
    $('#mirilla').classList.toggle('hidden', !(yo.alive && !obs && yo.w === 'franco' && yo.aimK > 0.85));
    // de noche, la mira del francotirador ve en la oscuridad y muestra el calor de los zombis
    const nv = noche && yo.alive && !obs && yo.w === 'franco' && yo.aimK > 0.85;
    if (nv !== visionNoche) visionNocturna(nv);
  }
  const fuegoMat = new T.MeshBasicMaterial({ color: '#ffd04a' });

  // los personajes que me frenan al chocar: jugadores, mercenarios y zombis que estén vivos
  function solidosCerca(s) {
    const L = [], S = C.S(), eq = S && S.settings.mode === 'equipos', todos = S && ['ffa', 'tiempo'].includes(S.settings.mode), me = S && S.players.find(p => p.id === C.me());
    const pone = (c, r, h, pasa) => { if (c && Math.abs(c.x - s.x) < 3 && Math.abs(c.z - s.z) < 3) L.push({ x: c.x, y: c.y, z: c.z, r, h, pasa }); };
    for (const r of remotos.values()) if (r.alive) pone(r.cur, 0.7, r.crouch ? 1.1 : 1.6, !(todos || (eq && me && r.team !== me.team)));
    for (const r of mercs.values()) if (r.alive) pone(r.cur, r.tipo === 'torreta' ? 0.85 : 0.7, r.tipo === 'torreta' ? 1.1 : 1.6, false);
    for (const z of zombis.values()) if (z.estado !== 2) pone(z.cur, z.tipo === 'gordo' || z.tipo === 'teju' ? 0.8 : 0.6, z.tipo === 'medio' ? 0.6 : 1.6, z.tipo !== 'teju');
    return L;
  }
  const VI0 = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
  function jugar(dt, now) {
    const s = yo.s, w = A[yo.w];
    // mover
    let fx = 0, fz = 0;
    const K = inp.keys;
    if (K.has('KeyW') || K.has('ArrowUp')) fz -= 1; if (K.has('KeyS') || K.has('ArrowDown')) fz += 1;
    if (K.has('KeyA') || K.has('ArrowLeft')) fx -= 1; if (K.has('KeyD') || K.has('ArrowRight')) fx += 1;
    fx += inp.mx; fz += inp.mz;
    let L = Math.hypot(fx, fz); if (L > 1) { fx /= L; fz /= L; }
    if (mareo) { fx *= mareo.vel; fz *= mareo.vel; }
    const c = Math.cos(yo.ry), sn = Math.sin(yo.ry);
    const mx = fx * c + fz * sn, mz = -fx * sn + fz * c;
    const crouch = inp.crouchT || K.has('ShiftLeft') || K.has('ShiftRight') || K.has('KeyC') || K.has('ControlLeft');
    const aim = inp.aim && yo.reloadT <= 0 && !yo.gra;
    const antX = s.x, antZ = s.z;
    W.mover(W.mapa(mapaId), s, { mx, mz, jump: inp.jumpQ || K.has('Space'), crouch, aim }, dt);
    W.separar(W.mapa(mapaId), s, antX, antZ, solidosCerca(s), dt);
    inp.jumpQ = false;
    if (s.slideT > 0 && !yo.desl) deslizSnd(0.35, 0);
    yo.desl = s.slideT > 0;
    // por las dudas: si la posición se rompe (NaN), vuelve a la última buena
    if (!Number.isFinite(s.x + s.y + s.z + s.vx + s.vy + s.vz)) { const b = yo.bueno || yo.aparecio || { x: 0, y: 0, z: 0 }; Object.assign(s, { x: b.x, y: b.y, z: b.z, vx: 0, vy: 0, vz: 0, ground: true }); }
    else yo.bueno = { x: s.x, y: s.y, z: s.z };
    // y si quedó metido adentro de algo, se sale solo
    W.liberar(W.mapa(mapaId), s);
    yo.eye += ((s.crouch ? 0.95 : 1.55) - yo.eye) * Math.min(1, dt * 14);
    yo.aimK += ((aim ? 1 : 0) - yo.aimK) * Math.min(1, dt * 14);
    yo.bloom = Math.max(0, yo.bloom - dt * 0.06);
    // armas
    if (yo.reloadT > 0) { yo.reloadT -= dt; if (yo.reloadT <= 0) { recSrc = []; if (yo.res) { const n = Math.min(w.mag - (yo.ammo[yo.w] | 0), yo.res[yo.w] | 0); yo.ammo[yo.w] = (yo.ammo[yo.w] | 0) + n; yo.res[yo.w] = (yo.res[yo.w] | 0) - n; C.send({ t: 'recarga', w: yo.w, n }); } else yo.ammo[yo.w] = w.mag; armaHUD(); } }
    if (yo.recA && yo.reloadT <= 0) { yo.recA.cancelar(); yo.recA = null; }   // terminó o la cortó
    if (yo.cambioT > 0) yo.cambioT -= dt;
    if (yo.gra) { LZ.paso(dt); const me = yo.gra && LZ.estado === 'lista' && yoS(); if (me && !(me[CUANTAS[yo.gra]] > 0)) guardarGra(); }
    if (yo.curando) curaTick(dt);
    else if (inp.fire && !yo.gra) disparar(now);
    // avisar a la sala 20 veces por segundo
    yo.mvT -= dt;
    if (yo.mvT <= 0) { yo.mvT = 0.05; C.send({ t: 'mv', p: [s.x, s.y, s.z].map(v => Math.round(v * 100) / 100), ry: Math.round(yo.ry * 100) / 100, rx: Math.round(yo.rx * 100) / 100, c: s.crouch, w: yo.w, a: aim ? 1 : 0, r: yo.reloadT > 0 ? yo.recN | 0 : 0, g: yo.gra && LZ.enMano ? TIPO_G.indexOf(yo.gra) + 1 + (LZ.estado === 'lista' || LZ.estado === 'sacando' ? 0 : 3) : 0 }); }
    // cámara
    yo.kick = Math.max(0, yo.kick - dt * 3);
    const z = 1 + (w.zoom - 1) * yo.aimK;
    cam.fov = fovBase / z; cam.updateProjectionMatrix();
    cam.position.set(s.x, s.y + yo.eye, s.z); cam.rotation.set(yo.rx, yo.ry, s.slideT > 0 ? 0.06 : 0);
    // temblor de una explosión cerca
    if (yo.temblor > 0) { yo.temblor = Math.max(0, yo.temblor - dt * 0.8); cam.position.x += (Math.random() - 0.5) * yo.temblor; cam.position.y += (Math.random() - 0.5) * yo.temblor; }
    // arma en la mano: balanceo al caminar, retroceso, apuntar al medio
    const v = Math.hypot(s.vx, s.vz); yo.bob += dt * v * (s.ground ? 1.7 : 0);
    // mis propios pasos, más bajitos
    const mp = Math.floor(yo.bob / Math.PI);
    if (mp !== yo.mp) { yo.mp = mp; if (v > 2.2 && s.ground && !s.crouch) pasoSnd(0.16 * Math.min(1, v / 6), 0); }
    for (const k in VM) VM[k].visible = k === yo.w && !yo.curando && !yo.gra;
    brazosVM(yo.w);
    const bx = Math.sin(yo.bob) * 0.012 * (1 - yo.aimK), vs = vistaS ? (vistaS.paso(dt, { vy: s.vy, suelo: s.ground }), vistaS) : VI0, vk = 1 - 0.6 * yo.aimK, by = Math.abs(Math.cos(yo.bob)) * 0.012 * (1 - yo.aimK) + vs.y * vk;   // vs: el arma se mueve al saltar y al caer
    const hip = [0.16, -0.16, -0.4], ads = [0, yo.w === 'pistola' ? -0.115 : -0.105, -0.34];
    const mo = modsV[yo.w]; if (yo.modV !== mo) { if (yo.modV) yo.modV.cancelar(); yo.modV = mo; } if (mo) mo.paso(dt);
    const vi = mo ? mo.vista : VI0, r = !mo && yo.reloadT > 0 ? Math.sin(Math.min(1, 1 - yo.reloadT / yo.reloadOf) * Math.PI) : 0, cb = Math.max(0, yo.cambioT || 0) / 0.28;
    vmGrupo.position.set(hip[0] + (ads[0] - hip[0]) * yo.aimK + bx + vi.x, hip[1] + (ads[1] - hip[1]) * yo.aimK + by - r * 0.12 - cb * 0.25 + vi.y, hip[2] + (ads[2] - hip[2]) * yo.aimK + yo.kick * 0.25 + vi.z);
    vmGrupo.rotation.set(yo.kick * 0.9 + r * 0.6 + vi.rx + (vs.rx || 0) * vk, vi.ry, r * 0.4 + vi.rz, yo.w === 'cuchillo' ? 'XYZ' : 'YXZ');
    // la granada en la mano
    const bg = yo.gra ? brazosGra(yo.gra) : null;
    for (const k in brGra) if (brGra[k]) brGra[k].caja.visible = brGra[k] === bg && !yo.curando;
    if (bg) { bg.pose(LZ); bg.caja.position.set(bx, by - 0.012, 0); }
    // cuchillo: quieto se lleva abajo a la derecha; al atacar hace un tajo de lado a lado
    if (yo.w === 'cuchillo') {
      vmGrupo.position.set(0.2 + bx, -0.24 + by, -0.38); vmGrupo.rotation.set(0.75, 0.2, -0.3);
      if (yo.tajo) {
        yo.tajo.t += dt; const p = Math.min(1, yo.tajo.t / 0.3), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2, L = yo.tajo.lado;
        const ida = Math.sin(p * Math.PI);
        vmGrupo.position.set(0.06 + L * (0.22 - e * 0.44), -0.2 - e * 0.08 + ida * 0.04, -0.44 - ida * 0.12);
        vmGrupo.rotation.set(0.8 - e * 0.6, L * (0.3 - e * 0.6), L * (-1.1 + e * 2));
        if (yo.tajo.t >= 0.42) yo.tajo = null;
      }
    }
    // curándose: el arma baja y aparece la venda, la pastilla o el inyectable
    if (yo.curando) curaVM(dt);
    else if (vmCura) vmCura.visible = false;
    if (mo && VM[yo.w].visible) { vmGrupo.updateMatrixWorld(true); mo.agarrar(); }   // las manos, siempre después de mover el arma
    hud(dt);
  }
  // ---------- caído ----------
  function caer() {
    yo.caido = { t0: performance.now() }; yo.alive = false; yo.deadAt = performance.now(); inp.fire = false; yo.curando = null; yo.tajo = null; guardarGra(); usar(false);
    SFX.muero(); $('#caido').classList.remove('hidden'); $('#muerte').classList.add('hidden');
    $('#cNota').textContent = esCamp() ? 'Así volvés en 15 s al lado de un compañero, en vez de esperar' : 'Igual volvés recién en la próxima oleada';
    document.querySelectorAll('#cArmas [data-w]').forEach(b => b.classList.toggle('sel', b.dataset.w === yo.prim));
    if (document.pointerLockElement) document.exitPointerLock();
  }
  function levantado() {
    yo.caido = null; yo.alive = true; $('#caido').classList.add('hidden'); soltarTodo();
    if (yo.s) { yo.s.vx = yo.s.vy = yo.s.vz = 0; }
    SFX.aparece(); aviso('🙌 ¡Te levantaron!', 'Volvés con poca vida: cubrite'); armaHUD();
    if (!tactil() && !C.obs() && document.pointerLockElement !== ren.domElement && !chatAbierto()) pausa(true);
  }
  function camCaido(dt, now) {
    const s = yo.s, t = (now - yo.caido.t0) / 1000, k = Math.min(1, t / 0.6);
    cam.position.set(s.x, s.y + 1.55 - k * 1.25, s.z);
    cam.rotation.set(-0.12 * k + Math.sin(t * 1.3) * 0.03, yo.ry + Math.sin(t * 0.7) * 0.05, 0.42 * k);
    cam.fov = fovBase; cam.updateProjectionMatrix();
    $('#cTxt').textContent = (yo.caidoP > 0 ? 'No te muevas...' : 'Tus compañeros te pueden levantar') + ' · te quedan ' + (yo.caidoS || 0) + ' s';
    $('#caido .cbar i').style.width = Math.round((yo.caidoP || 0) * 100) + '%';
    $('#cLev').textContent = yo.caidoP > 0 ? '🙌 Te están levantando...' : '';
    hud(dt);
  }
  function camMuerto(dt, now) {
    if (!yo.s) return;
    if (yo.caido) return camCaido(dt, now);
    const r = yo.killer && remotos.get(yo.killer), s = yo.s;
    const k = Math.min(1, (now - yo.deadAt) / 1200);
    cam.position.set(s.x, s.y + 1.55 + k * 2.5, s.z);
    if (r && r.cur) {
      const dx = r.cur.x - s.x, dz = r.cur.z - s.z, dy = r.cur.y + 1.2 - cam.position.y;
      const ry = Math.atan2(-dx, -dz), rx = Math.atan2(dy, Math.hypot(dx, dz));
      cam.rotation.set(cam.rotation.x + (rx - cam.rotation.x) * Math.min(1, dt * 4), ry, 0);
    } else cam.rotation.set(-0.5 * k, yo.ry, 0);
    cam.fov = fovBase; cam.updateProjectionMatrix();
    const left = Math.max(0, 3.5 - (now - yo.deadAt) / 1000);
    $('#mCuenta').textContent = esCamp() ? (Math.max(0, 15 - (now - yo.deadAt) / 1000) > 0 ? `Volvés en ${Math.ceil(15 - (now - yo.deadAt) / 1000)} s al lado de un compañero 🎖️` : 'Volviendo…') : C.S() && C.S().settings.mode === 'zombis' ? 'Volvés cuando empiece la próxima oleada 🧟' : left > 0 ? `Volvés en ${Math.ceil(left)}…` : 'Volviendo…';
    hud(dt);
  }
  // espectador: sigue a un jugador vivo, desde sus ojos
  function vivos() { return [...remotos.entries()].filter(([, r]) => r.alive && r.cur); }
  function mirado() { const v = vivos(); if (!v.length) return null; mira = ((mira % v.length) + v.length) % v.length; return v[mira][0]; }
  function camObs(dt) {
    const id = mirado(), r = id && remotos.get(id);
    if (r && r.cur) {
      cam.position.set(r.cur.x, r.cur.y + (r.crouch ? 0.95 : 1.55), r.cur.z); cam.rotation.set(r.cur.rx, r.cur.ry, 0);
      $('#obsTxt').innerHTML = `👀 Mirando a <b style="color:${colorDe(id)}">${esc(r.name)}</b> · ❤️ ${r.hp} <small>(tocá o ←/→ para cambiar)</small>`;
    } else {
      const M = W.mapa(mapaId); cam.position.set(0, M.S * 0.9, M.S * 0.9); cam.rotation.set(-0.75, 0, 0);
      $('#obsTxt').innerHTML = '👀 Mirando la partida';
    }
    cam.fov = fovBase; cam.updateProjectionMatrix();
  }

  // ================= carteles =================
  function armaHUD() {
    const w = A[yo.w];
    if (yo.gra) { $('#aNom').textContent = { granada: '💣 Granada', humo: '💨 Granada de humo', cegadora: '⚡ Granada cegadora' }[yo.gra]; $('#aBal').innerHTML = '<small style="font-size:13px">mantené ' + (tactil() ? '🔫' : 'el clic') + ' y soltá para tirar</small>'; return; }
    $('#aNom').textContent = `${w.ico} ${w.n}`;
    $('#aBal').innerHTML = w.melee ? '<b>∞</b>' : `<b>${yo.ammo[yo.w] ?? w.mag}</b> / ${yo.res ? (yo.res[yo.w] | 0) + ' 🎒' : w.mag}`;
  }
  function hud(dt) {
    const v = Math.max(0, Math.round(yo.hp));
    $('#vBar').style.width = v + '%'; $('#vBar').style.background = v > 60 ? '#2ecc71' : v > 30 ? '#f1c40f' : '#e74c3c'; $('#vNum').textContent = v;
    const w = A[yo.w], s = yo.s;
    let sp = (yo.aimK > 0.8 ? w.aim : w.hip) * (s && Math.hypot(s.vx, s.vz) > 1 ? 1.5 : 1) * (s && !s.ground ? 2.2 : 1) + yo.bloom;
    const gap = 5 + sp * 700;
    const m = $('#mira'); m.style.setProperty('--g', gap + 'px'); m.style.opacity = yo.alive ? (yo.aimK > 0.6 ? 0.25 : 1) : 0;
    const rl = $('#aRec');
    if (yo.reloadT > 0) { rl.style.display = 'block'; rl.firstChild.style.width = (100 * (1 - yo.reloadT / yo.reloadOf)) + '%'; } else rl.style.display = 'none';
  }
  function marcador() {
    const S = C.S(); if (!S) return;
    const st = S.settings, el = $('#tScore');
    if (st.mode === 'campana') { const me = S.players.find(p => p.id === C.me()), N = nivelDe(S); el.innerHTML = N ? `🎖️ Nivel <b>${N.id}</b>/10 · ${campC ? campC[1] + 1 : 1}/${N.fases.length}` + (me && !C.obs() ? ` · <b>vos ${me.k}</b>` : '') : '🎖️ Operación Yvy'; }
    else if (st.mode === 'zombis') { const me = S.players.find(p => p.id === C.me()), o = yo.ola; el.innerHTML = (o ? `🧟 quedan <b>${o[1]}</b>` : '🧟 ya vienen...') + (me && !C.obs() ? ` · <b>vos ${me.k}</b>` : ''); }
    else if (st.mode === 'equipos') el.innerHTML = `<span class="tr">🔴 ${S.score.r}</span> <small>/${st.goal}</small> <span class="ta">${S.score.a} 🔵</span>`;
    else {
      const L = S.players.slice().sort((a, b) => b.k - a.k), me = S.players.find(p => p.id === C.me());
      el.innerHTML = `🥇 ${esc(L[0] ? L[0].name : '')} ${L[0] ? L[0].k : 0}${st.mode === 'tiempo' ? '' : `<small>/${st.goal}</small>`}` + (me && !C.obs() ? ` · <b>vos ${me.k}</b>` : '');
    }
  }
  function tabla() {
    const S = C.S(), t = $('#tabla'); if (!S || !activo) return;
    t.classList.toggle('hidden', !inp.tabla);
    if (!inp.tabla) return;
    const num = S.settings.mode !== 'equipos', cab = `<tr>${num ? '<th class="pos">#</th>' : ''}<th class="nom">Jugador</th><th>Bajas</th><th>Caídas</th></tr>`;
    const fila = (p, i) => `<tr class="${p.id === C.me() ? 'me' : ''}">${num ? `<td class="pos">${['🥇', '🥈', '🥉'][i] || i + 1}</td>` : ''}<td class="nom">${esc(p.avatar)} <span style="color:${colorDe(p.id)}">${esc(p.name)}</span>${p.bot ? ' 🤖' : ''}${!p.connected ? ' ⚠️' : ''}</td><td>${p.k}</td><td>${p.d}</td></tr>`;
    const orden = l => l.slice().sort((a, b) => b.k - a.k || a.d - b.d);
    if (S.settings.mode === 'equipos') {
      t.innerHTML = ['r', 'a'].map(tm => `<h3 class="${tm === 'r' ? 'tr' : 'ta'}">${tm === 'r' ? '🔴 Albirroja' : '🔵 Azules'} · ${S.score[tm]}</h3><table>${cab}${orden(S.players.filter(p => p.team === tm)).map(fila).join('')}</table>`).join('');
    } else t.innerHTML = `<h3><span>📋 Puntajes · ${esc(W.mapa(S.settings.map).n)}</span><span id="tabT">${S.settings.mode === 'tiempo' || S.settings.mode === 'ffa' ? '⏱️ ' + esc($('#tReloj').textContent) : ''}</span></h3><table>${cab}${orden(S.players).map(fila).join('')}</table>`;
  }
  J.tabla = tabla;
  J.chat = m => {
    const d = document.createElement('div'); d.className = 'cl';
    if (m.kind === 'msg') d.innerHTML = `<b style="color:${colorDe(m.id)}">${esc(m.name)}:</b> ${esc(m.text)}`; else d.innerHTML = `<i>${esc(m.text)}</i>`;
    const b = $('#clog'); b.appendChild(d); while (b.children.length > 7) b.firstChild.remove();
    setTimeout(() => d.classList.add('viejo'), 9000);
  };
  // ================= CAMPAÑA "OPERACIÓN YVY" =================
  const CAMP = () => window.TiroCampana;
  const mercs = new Map(); let camion = null, campC = null, campK = null, abriendo = [], cine = null, ambT = 6, derrumbeT = 3, usarOn = false;
  let puertasB = {}, puertasP = {};
  const ICO_P = { generador: '⚡', tablero: '⚡', terminal: '💻', camion: '🧪', helicoptero: '📡', valvula: '❄️', bloqueo: '🚧' };
  const VERBO = { generador: 'arrancar el generador', tablero: 'cortar el tablero', terminal: 'hackear la terminal', camion: 'sacar las muestras', helicoptero: 'recuperar las coordenadas', valvula: 'abrir la válvula de agua helada', bloqueo: 'despejar el bloqueo', torreta: 'desactivar la torreta' };
  function nivelDe(S) {
    const c = CAMP(); if (!c || !S || S.settings.mode !== 'campana') return null;
    return c.NIVELES[S.camp ? S.camp.n : (S.settings.nivel || 0)] || null;
  }
  J.nivelDe = nivelDe;
  const esCamp = () => { const S = C.S(); return !!(S && S.settings.mode === 'campana'); };
  const faseAct = () => { const N = nivelDe(C.S()); return N && campC ? N.fases[campC[1]] : null; };
  function puntosDe(f) { return !f ? [] : f.paradas ? f.paradas.map(p => [p.punto[0], p.punto[1], 'bloqueo']) : (f.puntos || []); }

  // ---------- mercenarios ----------
  function mercsSnap(L) {
    const now = performance.now(), vistos = new Set(), TM = CAMP().TIPOS_M;
    for (const e of L) {
      const [id, ti, x, y, z, ry, estado, cr, rx, hp, hack] = e; vistos.add(id);
      let r = mercs.get(id);
      if (!r) r = mercNuevo(id, TM[ti] || 'merc');
      const vivo = estado !== 2;
      if (!vivo && r.alive) { r.caida = 0.001; if (!r.g.userData.torreta) muereDe(r, 'enemigo', { x, y, z }); }
      r.alive = vivo; r.estado = estado; r.apunta = estado === 1 || estado === 4; r.crouch = !!cr; r.hp = hp; r.hack = hack;
      r.buf.push({ t: now, x, y, z, ry, rx }); if (r.buf.length > 30) r.buf.shift();
    }
    for (const [id, r] of mercs) if (!vistos.has(id)) { scene.remove(r.g); if (r.laser) scene.remove(r.laser); mercs.delete(id); }
  }
  function mercNuevo(id, tipo) {
    const T2 = CAMP().MT[tipo];
    let g;
    if (tipo === 'torreta') {
      g = new T.Group(); const gl = GLBP.torreta;
      if (gl) { const m = gl.scene.clone(true), c = gl.caja, sz = c.getSize(new T.Vector3()), k = 1.3 / Math.max(sz.x, sz.z); m.scale.setScalar(k); m.position.y = -c.min.y * k; g.add(m); }
      else { const b = new T.Mesh(new T.BoxGeometry(0.9, 0.6, 0.9), matCaja(8)); b.position.y = 0.3; g.add(b); }
      const cano = new T.Mesh(new T.BoxGeometry(0.12, 0.12, 0.9), new T.MeshLambertMaterial({ color: '#222' })); cano.position.set(0, 0.62, -0.55); g.add(cano);
      const nom = cartel('🔧 Torreta', '#ff9a8a'); nom.position.y = 1.7; g.add(nom);
      g.userData = { modelo: false, torreta: true, nom };
      scene.add(g);
    } else {
      const cual = tipo === 'comandante' ? 'comandante' : 'mercenario';
      g = muneco({ id, name: T2.n, skin: cual, team: 'r', col: 3 }, 'campana');
      const u = g.userData; if (!GLB[cual]) u.falta = cual; if (u.nom) { g.remove(u.nom); u.nom = cartel(T2.n, tipo === 'comandante' ? '#ffd24a' : '#ff8a80'); u.nom.position.y = 2.15; g.add(u.nom); }
      if (tipo === 'comandante') g.scale.setScalar(1.15);
      if (tipo === 'escudo') {
        let e; const gl = GLBP.escudo;
        if (gl) { e = gl.scene.clone(true); const c = gl.caja, sz = c.getSize(new T.Vector3()); e.scale.set(0.9 / sz.x, 1.3 / sz.y, 0.18 / sz.z); e.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.set('#3a3f47'); } }); }
        else e = new T.Mesh(new T.BoxGeometry(0.9, 1.3, 0.08), new T.MeshPhongMaterial({ color: '#3a3f47', shininess: 40 }));
        const h = new T.Group(); h.add(e); e.position.set(0, 0, 0); h.position.set(0.05, 0.75, -0.55); g.add(h); u.escudo = h;
      }
    }
    const r = { id, tipo, g, buf: [], alive: true, crouch: false, w: Math.max(0, W.ARMA_IDS.indexOf(T2.w)), tiroT: 0, cur: null, velS: 0, caida: 0, paso: 0, estado: 0 };
    if (tipo === 'franco') {
      const geo = new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3(0, 0, -1)]);
      r.laser = new T.Line(geo, new T.LineBasicMaterial({ color: '#ff2a1a', transparent: true, opacity: 0.85, fog: false }));
      r.laser.visible = false; scene.add(r.laser);
    }
    mercs.set(id, r); return r;
  }
  function mercsTick(dt, rt) {
    const M = W.mapa(mapaId);
    // con muchas linternas apuntando a la vez, cada haz se ve más suave: si no, se suman y encandilan toda la pantalla
    if (hazMat) { let n = 0; for (const r of mercs.values()) if (r.alive && !r.g.userData.torreta) n++; hazMat.opacity = 0.07 * Math.min(1, 2 / Math.max(1, n)); }
    for (const r of mercs.values()) {
      if (!r.buf.length) continue;
      const cur = interp(r.buf, rt), last = r.buf[r.buf.length - 1]; cur.rx = last.rx || 0;
      const v = r.cur ? Math.hypot(cur.x - r.cur.x, cur.z - r.cur.z) / Math.max(dt, 0.001) : 0;
      r.velS = r.velS * 0.85 + Math.min(v, 10) * 0.15; r.cur = cur;
      const g = r.g, u = g.userData;
      if (!r.alive) { r.caida += dt; g.visible = r.caida < 3; if (u.escudo) { const k = Math.min(1, r.caida / 0.55), e = k * k; u.escudo.rotation.x = -Math.PI / 2 * e; u.escudo.position.y = 0.75 - 0.63 * e; } if (r.laser) r.laser.visible = false; if (u.modelo) animar(r, 0, dt); else if (!u.torreta) g.rotation.x = -Math.min(1.5, r.caida * 4); continue; }
      g.visible = true;
      g.position.set(cur.x, cur.y, cur.z); g.rotation.y = cur.ry;
      if (u.torreta) { if (r.hack > 0) g.rotation.z = Math.sin(performance.now() / 40) * 0.04; continue; }
      if (u.haz) { u.haz.rotation.x = cur.rx; u.haz.position.y = r.crouch ? 0.95 : 1.35; u.haz.visible = noche; }
      if (u.modelo) animar(r, r.velS, dt); else if (u.brazos) u.brazos.rotation.x = cur.rx;
      if (r.fuego > 0) r.fuego -= dt;
      r.paso += Math.min(r.velS, 8) * dt * 1.6;
      const st = Math.floor(r.paso * 3 / Math.PI); if (st !== r.st) { r.st = st; if (r.velS > 2.2 && !r.crouch) pasoDe(cur, r.velS); }
      // el láser rojo del francotirador cuando apunta (aviso para cubrirse)
      if (r.laser) {
        r.laser.visible = r.estado === 1;
        if (r.laser.visible) {
          const o = [cur.x, cur.y + 1.5, cur.z], d = W.dir(cur.ry, cur.rx), L = W.rayMundo(M, o, d, 140);
          r.laser.position.set(o[0], o[1], o[2]); r.laser.lookAt(o[0] - d[0], o[1] - d[1], o[2] - d[2]); r.laser.scale.set(1, 1, L);
        }
      }
    }
  }
  // ---------- el camión blindado ----------
  function camionTick(dt) {
    const MM = mapaId && W.mapa(mapaId);
    if (MM) MM.movil = campK ? [W.cajaCamion(campK[0], campK[1], campK[2])] : null;
    if (!campK) { if (camion) { scene.remove(camion.g); camion = null; } return; }
    if (!camion) {
      const g = new T.Group(), gl = GLBP.blindado;
      if (gl) { const m = gl.scene.clone(true), c = gl.caja, sz = c.getSize(new T.Vector3()), ce = c.getCenter(new T.Vector3()); const k = 6 / sz.z; m.scale.setScalar(k); m.position.set(-ce.x * k, -c.min.y * k, -ce.z * k); g.add(m); }
      else { const b = new T.Mesh(cajaGeo(2.8, 2.6, 6), matCaja(13)); b.position.y = 1.3; g.add(b); }
      g.position.set(campK[0], 0, campK[1]); scene.add(g); camion = { g, humoT: 0 };
    }
    const g = camion.g, k = Math.min(1, dt * 6);
    g.position.x += (campK[0] - g.position.x) * k; g.position.z += (campK[1] - g.position.z) * k;
    let dr = campK[2] - g.rotation.y; while (dr > Math.PI) dr -= 2 * Math.PI; while (dr < -Math.PI) dr += 2 * Math.PI; g.rotation.y += dr * k;
    if (campK[3] < 45 && (camion.humoT -= dt) <= 0) { camion.humoT = 0.2; humoNegro(g.position.x, 2.6, g.position.z); }
  }
  function humoNegro(x, y, z) {
    if (Math.random() > gq().efx) return;
    const h = new T.Sprite(new T.SpriteMaterial({ map: brillo('#555555'), transparent: true, depthWrite: false, opacity: 0.6 }));
    h.material.color.set('#222'); h.position.set(x + (Math.random() - 0.5) * 0.6, y, z + (Math.random() - 0.5) * 0.6); scene.add(h);
    humos.push({ o: h, t: 0, max: 2.5, s0: 1, s1: 3, op: 0.55, sube: 1.4 });
  }
  // ---------- puertas que se abren (vagón, bloqueos, compuerta) ----------
  function abrirVisual(id, ya) {
    const L = (puertasB[id] || []).concat(puertasP[id] || []); delete puertasB[id]; delete puertasP[id];
    for (const o of L) {
      const a = o.userData.abre || [0, -3.5, 0];
      if (ya) { o.position.x += a[0]; o.position.y += a[1]; o.position.z += a[2]; o.rotation.y += a[3] || 0; if (a[1] < -1) o.visible = false; }
      else abriendo.push({ o, a, t: 0, desde: o.position.clone(), ry: o.rotation.y });
    }
    if (!ya && L.length) { raspa(0, 2.2, 150, 500, 0.35); metal(0.1, 1.8, 90, 60, 0.25, 3); }
  }
  function abriendoTick(dt) {
    for (let i = abriendo.length - 1; i >= 0; i--) {
      const b = abriendo[i]; b.t = Math.min(1, b.t + dt / 3.5); const e = b.t * b.t * (3 - 2 * b.t);
      b.o.position.set(b.desde.x + b.a[0] * e, b.desde.y + b.a[1] * e, b.desde.z + b.a[2] * e);
      // empujado de costado: se sacude, gira un poco y levanta tierra
      if (Math.abs(b.a[1]) < 0.5) {
        b.o.rotation.y = b.ry + (b.a[3] || 0) * e;
        b.o.rotation.z = b.t < 1 ? Math.sin(b.t * 60) * 0.025 * (1 - b.t) : 0;
        if (b.t < 0.9 && Math.random() < dt * 14) polvoPies(b.o.position.x + (Math.random() - 0.5) * 3, b.o.position.y, b.o.position.z + (Math.random() - 0.5) * 3);
      }
      if (b.t >= 1) { if (b.a[1] < -1) b.o.visible = false; abriendo.splice(i, 1); }
    }
  }
  // ---------- cartel del objetivo, marcas en el mundo y el ✋ ----------
  function campHUD() {
    const S = C.S(), N = nivelDe(S), el = $('#obj');
    if (!N || !campC || cine) { el.classList.add('hidden'); $('#jefeBar').classList.add('hidden'); return; }
    const f = N.fases[campC[1]]; if (!f) return;
    el.classList.remove('hidden');
    let extra = '';
    if (f.tipo === 'aguantar' || f.tipo === 'escapar') extra += ` ⏱️ ${campC[4]} s`;
    if (f.tipo === 'activar') extra += ` · ${campC[3].filter(v => v === -1).length}/${campC[3].length}`;
    if (f.tipo === 'matar') extra += ` · ${Math.round(campC[2] * 100)}%`;
    if (campC[6] >= 0) extra += ` · ⛪ ${campC[6]}%`;
    if (campK && (f.tipo === 'escoltar' || f.defiende)) extra += ` · 🚚 ${campK[3]}%` + (campK[4] && f.tipo === 'escoltar' ? ' ⏸️' : '');
    const html = `<small>Nivel ${N.id}/10 · ${esc(N.n)} · ${esc(N.lugar)}</small>🎯 ${esc(f.txt)}<b>${extra}</b>`;
    if (el._h !== html) { el._h = html; $('#objT').innerHTML = html; }
    $('#objB').style.width = Math.round(Math.min(1, Math.max(0, campC[2])) * 100) + '%';
    const j = $('#jefeBar'); j.classList.toggle('hidden', campC[7] < 0);
    if (campC[7] >= 0) { j.querySelector('i').style.width = campC[7] + '%'; j.querySelector('span').textContent = campC[8] > 0 ? `❄️⚡ ¡AL DESCUBIERTO! Tírenle a la cabeza · ${campC[8]} s` : '🛡️ Protegida por su magia: activen DOS consolas a la vez (✋)'; j.classList.toggle('exp', campC[8] > 0); }
  }
  // ---------- marcas: lugar (📍) o enemigo (⚠️) para los compañeros ----------
  const pings = [];
  let marcaT = 0;
  function marcar() {
    const now = performance.now(); if (!yo.alive || C.obs() || !mapaId || now - marcaT < 400) return; marcaT = now;
    const o = cam.position, d = new T.Vector3(); cam.getWorldDirection(d);
    const M = W.mapa(mapaId), lejos = W.rayMundo(M, [o.x, o.y, o.z], [d.x, d.y, d.z], 150);
    // ¿hay un enemigo en la mira?
    const S = C.S(), me = S && S.players.find(p => p.id === C.me()), cand = [];
    for (const z of zombis.values()) if (z.estado !== 2 && z.cur) cand.push([z.id, z.cur, 1.1]);
    for (const r of mercs.values()) if (r.alive && r.cur) cand.push([r.id, r.cur, 1.2]);
    if (S && S.settings.mode !== 'zombis' && S.settings.mode !== 'campana') for (const [id, r] of remotos) { const p = S.players.find(x => x.id === id); if (r.alive && r.cur && p && !(S.settings.mode === 'equipos' && me && p.team === me.team)) cand.push([id, r.cur, 1.2]); }
    let best = null, bt = lejos + 1.5;
    for (const [id, c, h] of cand) {
      const px = c.x - o.x, py = c.y + h - o.y, pz = c.z - o.z, t = px * d.x + py * d.y + pz * d.z;
      if (t <= 0 || t >= bt) continue;
      const qx = px - d.x * t, qy = py - d.y * t, qz = pz - d.z * t;
      if (Math.hypot(qx, qy, qz) < 1.1 + t * 0.015) { best = [id, c]; bt = t; }
    }
    if (best) C.send({ t: 'marca', e: best[0], p: [best[1].x, best[1].y, best[1].z] });
    else { const t = Math.min(lejos, 140) - 0.3; C.send({ t: 'marca', p: [o.x + d.x * t, o.y + d.y * t, o.z + d.z * t] }); }
  }
  J.marcar = marcar;
  // ---------- pasarle balas o un botiquín a un compañero ----------
  function companeroCerca() {
    const S = C.S(); if (!S || !yo.alive || !yo.s) return null;
    let best = null, bd = 3.5;
    for (const [id, r] of remotos) { const p = S.players.find(x => x.id === id); if (!p || p.bot || !p.lim || !r.alive || !r.cur) continue; const d = Math.hypot(r.cur.x - yo.s.x, r.cur.z - yo.s.z); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  function dar(tipo) {
    const S = C.S(), me = S && S.players.find(p => p.id === C.me()); if (!me || !me.lim) return;
    const q = companeroCerca(); if (!q) { aviso('🎁 Acercate a un compañero', 'para pasarle balas o un botiquín'); return; }
    C.send({ t: 'dar', a: q.id, tipo }); $('#darMenu').classList.add('hidden');
  }
  function darMenu() {
    const q = companeroCerca(); if (!q) { aviso('🎁 Acercate a un compañero', 'para pasarle balas o un botiquín'); return; }
    $('#darA').textContent = '🎁 ¿Qué le pasás a ' + q.name + '?'; $('#darMenu').classList.remove('hidden');
    $('#darBalas').onclick = () => dar('balas'); $('#darBq').onclick = () => dar('botiquin'); $('#darNo').onclick = () => $('#darMenu').classList.add('hidden');
  }
  function nuevaMarca(m) {
    const now = performance.now();
    const mias = pings.filter(p => p.quien === m.id); if (mias.length >= 2) pings.splice(pings.indexOf(mias[0]), 1);
    pings.push({ quien: m.id, e: m.e, x: m.p[0], y: m.p[1], z: m.p[2], hasta: now + (m.e ? 9000 : 14000) });
    if (m.e) { tono(880, 0, 0.07, 'square', 0.05); tono(660, 0.09, 0.09, 'square', 0.05); } else { tono(1320, 0, 0.06, 'sine', 0.09); tono(1760, 0.07, 0.1, 'sine', 0.08); }
  }
  function pingsLista() {
    const now = performance.now(), L = [];
    for (let i = pings.length - 1; i >= 0; i--) {
      const p = pings[i]; if (now > p.hasta) { pings.splice(i, 1); continue; }
      let x = p.x, y = p.y + 0.6, z = p.z;
      if (p.e) {
        const z2 = zombis.get(p.e), mr = mercs.get(p.e), rr = remotos.get(p.e), q = z2 && z2.estado !== 2 ? z2.cur : mr && mr.alive ? mr.cur : rr && rr.alive ? rr.cur : null;
        if (!q) { pings.splice(i, 1); continue; }
        x = q.x; y = q.y + 2.4; z = q.z;
      }
      const quien = p.quien === C.me() ? 'vos' : nombre(p.quien);
      L.push([x, y, z, p.e ? '⚠️' : '📍', (p.e ? nombre(p.e) + ' · ' : '') + quien, p.e ? 'peligro' : 'ping']);
    }
    return L;
  }
  function marcasTick() {
    const f = faseAct(), cont = $('#marcas'), L = [];
    if (!cine) L.push(...pingsLista());
    if (!cine) for (const r of remotos.values()) if (r.caido && r.cur) L.push([r.cur.x, r.cur.y + 1.1, r.cur.z, '💔', (r.cprog > 0 ? '🙌 ' + Math.round(r.cprog * 100) + '% · ' : '') + r.caido + ' s']);
    if (f && campC[5] === 0 && !cine) {
      if (f.zona) L.push([f.zona[0], 1.6, f.zona[1], f.tipo === 'escapar' ? '🛗' : f.tipo === 'aguantar' ? '🛡️' : '🏁', '']);
      puntosDe(f).forEach(([x, z, t], i) => { const v = campC[3][i]; if (v === -1 || v === -2 || v == null) return; L.push([x, 1.4, z, ICO_P[t] || '✋', v > 0 ? Math.round(v * 100) + '%' : '']); });
      if (f.puerta) L.push([f.puerta[0], 3, f.puerta[1], '⛪', campC[6] + '%']);
      if (campK && (f.tipo === 'escoltar' || f.defiende)) L.push([campK[0], 3.4, campK[1], '🚚', campK[3] + '%']);
      if (f.tipo === 'matar') for (const r of mercs.values()) if (r.alive && r.tipo === 'torreta' && r.cur) L.push([r.cur.x, r.cur.y + 1.5, r.cur.z, '🔧', '']);
      for (const it of items.values()) if (it.tipo === 'bazuca') L.push([it.g.position.x, it.y + 1.2, it.g.position.z, '🚀', 'bazuca']);
    }
    while (cont.children.length < L.length) { const d = document.createElement('div'); d.className = 'marca'; cont.appendChild(d); }
    const W2 = innerWidth, H2 = innerHeight, v = new T.Vector3();
    [...cont.children].forEach((d, i) => {
      const m = L[i]; if (!m) { d.style.display = 'none'; return; }
      v.set(m[0], m[1], m[2]).project(cam);
      let x = (v.x * 0.5 + 0.5) * W2, y = (-v.y * 0.5 + 0.5) * H2;
      if (v.z > 1) { x = W2 - x; y = H2 - 60; }
      x = Math.max(26, Math.min(W2 - 26, x)); y = Math.max(70, Math.min(H2 - 50, y));
      const dist = Math.round(Math.hypot(m[0] - cam.position.x, m[2] - cam.position.z));
      d.style.display = ''; d.style.transform = `translate(${x}px,${y}px)`; const cl = 'marca' + (m[5] ? ' ' + m[5] : ''); if (d.className !== cl) d.className = cl;
      const html = `${m[3]}<small>${m[4] ? m[4] + ' · ' : ''}${dist} m</small>`; if (d._h !== html) { d._h = html; d.innerHTML = html; }
    });
  }
  function usarTick() {
    if (yo.curando) return;   // mientras se cura, el cartel muestra la curación
    const f = faseAct(); let txt = '', prog = 0, cerca = null;
    if (yo.alive && yo.s && !C.obs()) for (const r of remotos.values()) if (r.caido && r.cur && Math.hypot(r.cur.x - yo.s.x, r.cur.z - yo.s.z) < 2.2) cerca = r;
    if (cerca) { txt = 'levantar a ' + (cerca.name || 'tu compañero'); prog = cerca.cprog; }
    const cq = !cerca && companeroCerca(), meS = C.S() && C.S().players.find(p => p.id === C.me());
    document.querySelectorAll('[data-b="dar"]').forEach(b => b.classList.toggle('hidden', !(meS && meS.lim)));
    if (!cq) $('#darMenu').classList.add('hidden');
    else if (f && campC[5] === 0 && yo.alive && yo.s && !C.obs()) {
      const s = yo.s;
      puntosDe(f).forEach(([x, z, t], i) => { const v = campC[3][i]; if (v === -1 || v === -2) return; if (Math.hypot(x - s.x, z - s.z) < 2.6) { txt = VERBO[t]; prog = Math.max(0, v); } });
      if (f.tipo === 'matar') for (const r of mercs.values()) if (r.alive && r.tipo === 'torreta' && r.cur && Math.hypot(r.cur.x - s.x, r.cur.z - s.z) < 2.4) { txt = VERBO.torreta; prog = r.hack || 0; }
    }
    const el = $('#usar');
    el.classList.toggle('hidden', !txt);
    if (!txt && cq && meS && meS.lim && !tactil()) { el.classList.remove('hidden'); const t3 = '🎁 ' + cq.name + ' — Y: pasar un cargador · U: pasar un botiquín'; if (el._t !== t3) { el._t = t3; el.querySelector('span').textContent = t3; } el.querySelector('i').style.width = '0%'; return; }
    if (txt) { const t2 = (tactil() ? 'Mantené ✋ para ' : 'Mantené E para ') + txt; if (el._t !== t2) { el._t = t2; el.querySelector('span').textContent = t2; } el.querySelector('i').style.width = Math.round(Math.min(1, prog) * 100) + '%'; }
    document.querySelectorAll('[data-b="usar"]').forEach(b => b.classList.toggle('lista', !!txt));
  }
  function usar(on) { if (on === usarOn) return; usarOn = on; C.send({ t: 'usar', on }); }
  J.usar = usar;
  J.curar = () => {
    const S = C.S(), me = S && S.players.find(p => p.id === C.me()); if (!me || !me.lim || !yo.alive || yo.curando) return;
    if ((me.bq | 0) <= 0) { aviso('💊 No tenés botiquines', 'Buscalos en el suelo'); return; }
    if (yo.hp >= 100) { aviso('💊 Tenés la vida llena', ''); return; }
    const tipo = ['venda', 'pastilla', 'inyectable'][(Math.random() * 3) | 0];
    if (graVuela()) return; guardarGra();
    yo.curando = { t: 0, tipo }; yo.reloadT = 0; inp.fire = false;
    ['cura_venda', 'cura_pastilla', 'cura_inyectable'].forEach(cargarProp);
    if (tipo === 'venda') raspa(0, 1.6, 2500, 900, 0.22); else if (tipo === 'pastilla') { for (let i = 0; i < 5; i++) metal(0.1 + i * 0.09, 0.05, 2600, 2000, 0.08, 6); } else { metal(0.2, 0.06, 3000, 2600, 0.12, 5); raspa(0.9, 0.7, 6000, 3000, 0.08); }
  };
  // ---------- curarse (2 segundos) ----------
  let vmCura = null;
  const CURA_TXT = { venda: '🩹 Vendándote...', pastilla: '💊 Tomando la pastilla...', inyectable: '💉 Poniéndote el inyectable...' };
  function curaTick(dt) {
    const c = yo.curando; c.t += dt;
    const el = $('#usar'); el.classList.remove('hidden'); el._t = null; el.querySelector('span').textContent = CURA_TXT[c.tipo]; el.querySelector('i').style.width = Math.min(100, c.t / 2 * 100) + '%';
    if (c.t >= 2) { yo.curando = null; C.send({ t: 'curar' }); el.classList.add('hidden'); }
  }
  function curaVM(dt) {
    const c = yo.curando, gl = GLBP['cura_' + c.tipo];
    if (!vmCura) { vmCura = new T.Group(); vmScene.add(vmCura); }
    if (vmCura.userData.tipo !== c.tipo) {
      vmCura.children.slice().forEach(ch => vmCura.remove(ch));
      if (gl) {
        const m = gl.scene.clone(true), cj = gl.caja, sz = cj.getSize(new T.Vector3()), ce = cj.getCenter(new T.Vector3());
        const largo = { venda: 0.3, pastilla: 0.12, inyectable: 0.2 }[c.tipo], k = largo / Math.max(sz.x, sz.y, sz.z);
        m.scale.setScalar(k); m.position.set(-ce.x * k, -ce.y * k, -ce.z * k);
        const h = new T.Group(); h.add(m); if (c.tipo === 'venda') h.rotation.x = Math.PI / 2; vmCura.add(h);
      } else { const b = new T.Mesh(new T.BoxGeometry(0.06, 0.1, 0.06), new T.MeshLambertMaterial({ color: '#eee' })); vmCura.add(b); }
      const mano = new T.Mesh(new T.BoxGeometry(0.08, 0.08, 0.2), new T.MeshLambertMaterial({ color: '#c99a73' })); mano.position.set(0.03, -0.06, 0.12); vmCura.add(mano);
      vmCura.userData.tipo = c.tipo;
    }
    vmCura.visible = true;
    const p = Math.min(1, c.t / 2), sube = Math.min(1, c.t / 0.35), baja = c.t > 1.7 ? (c.t - 1.7) / 0.3 : 0, en = sube * (1 - baja);
    if (c.tipo === 'pastilla') {
      // se lleva el frasco a la boca y se inclina
      vmCura.position.set(0.12 - en * 0.1, -0.32 + en * 0.2, -0.32);
      vmCura.rotation.set(en * 0.4 + Math.max(0, Math.sin((p - 0.3) * Math.PI * 1.6)) * 0.9, 0, en * 0.5);
    } else if (c.tipo === 'inyectable') {
      // abajo a la izquierda, se clava en el brazo y se aprieta
      const pica = c.t > 0.5 && c.t < 1.5 ? Math.min(1, (c.t - 0.5) / 0.2) : c.t >= 1.5 ? 1 - Math.min(1, (c.t - 1.5) / 0.2) : 0;
      vmCura.position.set(-0.08 - pica * 0.05, -0.3 + en * 0.1, -0.34 + pica * 0.06);
      vmCura.rotation.set(0.3, 0.8, 1.2 + pica * 0.3);
    } else {
      // la venda da vueltas alrededor del brazo
      const a = c.t * 7;
      vmCura.position.set(0.02 + Math.cos(a) * 0.05 * en, -0.3 + en * 0.08 + Math.sin(a) * 0.04 * en, -0.34);
      vmCura.rotation.set(0.6, a * 0.3, Math.sin(a) * 0.4);
    }
    vmGrupo.position.y -= 0.4 * en;
  }
  // ---------- cosas tiradas en el suelo (dificultad normal y difícil) ----------
  const items = new Map(); let itemGeo = null;
  const ALTO_I = { balas: 0.5, botiquin: 0.42, granada: 0.3, molotov: 0.45 };
  const ITEMS_GLB = ['item_balas', 'item_botiquin', 'item_granada', 'item_molotov'];
  // cuando terminan de bajar los modelos, se cambian las cosas del suelo
  function cargarItems() { Promise.all(ITEMS_GLB.map(cargarProp)).then(() => { for (const it of items.values()) { const p = it.g.position.clone(); scene.remove(it.g); it.g = itemNuevo(it.tipo); it.g.position.copy(p); } }); }
  J.cargarItems = cargarItems;
  function itemNuevo(tipo) {
    if (!itemGeo) {
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
      g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#d62828'; g.fillRect(24, 10, 16, 44); g.fillRect(10, 24, 44, 16);
      itemGeo = { cruz: new T.MeshPhongMaterial({ map: new T.CanvasTexture(c) }), caja: new T.MeshPhongMaterial({ color: '#4a5a2a' }), fr: new T.MeshPhongMaterial({ color: '#e0b020' }) };
    }
    const g = new T.Group(), gl = GLBP['item_' + tipo];
    if (tipo === 'bazuca' && BAZ) { const b = BAZ.clone(); b.position.y = 0.05; g.add(b); }
    else if (gl) {
      // modelos bajados: caja de balas (Zsky), botiquín (Quaternius), granada y molotov (CreativeTrio)
      const m = gl.scene.clone(true), c = gl.caja, sz = c.getSize(new T.Vector3()), ce = c.getCenter(new T.Vector3()), k = ALTO_I[tipo] / sz.y;
      m.scale.setScalar(k); m.position.set(-ce.x * k, -c.min.y * k, -ce.z * k); g.add(m);
    }
    else if (tipo === 'balas') { const b = new T.Mesh(new T.BoxGeometry(0.55, 0.3, 0.32), itemGeo.caja); b.position.y = 0.15; g.add(b); const f = new T.Mesh(new T.BoxGeometry(0.56, 0.06, 0.33), itemGeo.fr); f.position.y = 0.2; g.add(f); }
    else if (tipo === 'botiquin') { const b = new T.Mesh(new T.BoxGeometry(0.5, 0.32, 0.36), itemGeo.cruz); b.position.y = 0.16; g.add(b); }
    else { const p = proyNuevo(tipo); scene.remove(p); p.scale.setScalar(tipo === 'bazuca' ? 1 : 1.6); p.position.y = 0.2; g.add(p); }
    const brillo2 = new T.Sprite(new T.SpriteMaterial({ map: brillo(tipo === 'botiquin' ? '#ff6a6a' : tipo === 'balas' ? '#ffe070' : tipo === 'bazuca' ? '#7dff6a' : '#ffb040'), blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
    brillo2.scale.set(1.3, 1.3, 1); brillo2.position.y = 0.25; g.add(brillo2);
    scene.add(g); return g;
  }
  function itemsSnap(L) {
    const vistos = new Set(), TI = CAMP().TIPOS_I;
    for (const [id, ti, x, y, z] of L) { vistos.add(id); if (!items.has(id)) { const g = itemNuevo(TI[ti]); g.position.set(x, y, z); items.set(id, { g, y, tipo: TI[ti] }); } }
    for (const [id, it] of items) if (!vistos.has(id)) { scene.remove(it.g); items.delete(id); }
  }
  function itemsTick() { const t = performance.now() / 1000; for (const it of items.values()) { it.g.rotation.y = t * 1.5; it.g.position.y = it.y + 0.08 + Math.sin(t * 2.5) * 0.06; } }
  // ---------- sonidos de la campaña ----------
  function rugido(vol) {
    if (!soundOn || !actx) return;
    try {
      if (sonar('rugido', 0.95 * vol, 0, 0, 0.85)) return;
      const t = actx.currentTime, o = actx.createOscillator(), f = actx.createBiquadFilter(), g = actx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(38, t + 1.6);
      const lfo = actx.createOscillator(), lg = actx.createGain(); lfo.frequency.value = 18; lg.gain.value = 14; lfo.connect(lg); lg.connect(o.frequency);
      f.type = 'lowpass'; f.frequency.value = 700; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5 * vol, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
      o.connect(f); f.connect(g); g.connect(actx.destination); o.start(t); lfo.start(t); o.stop(t + 1.8); lfo.stop(t + 1.8);
      raspa(0, 1.2, 300, 120, 0.25 * vol);
    } catch (e) { }
  }
  function silbido() {   // el silbido del Pombero, de lejos y de algún costado
    if (!soundOn || !actx) return;
    try {
      const t = actx.currentTime, pan = actx.createStereoPanner ? actx.createStereoPanner() : null;
      for (let i = 0; i < 2; i++) {
        const o = actx.createOscillator(), g = actx.createGain(), t0 = t + i * 0.42;
        o.type = 'sine'; o.frequency.setValueAtTime(1900 + i * 300, t0); o.frequency.linearRampToValueAtTime(2500 + i * 200, t0 + 0.25);
        g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.05, t0 + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.32);
        o.connect(g); if (pan) { g.connect(pan); } else g.connect(actx.destination); o.start(t0); o.stop(t0 + 0.35);
      }
      if (pan) { pan.pan.value = Math.random() < 0.5 ? -0.85 : 0.85; pan.connect(actx.destination); }
    } catch (e) { }
  }
  function grillo() {
    if (!soundOn || !actx) return;
    try {
      const t = actx.currentTime;
      for (let i = 0; i < 4; i++) { const o = actx.createOscillator(), g = actx.createGain(), t0 = t + i * 0.09; o.frequency.value = 4200 + Math.random() * 300; g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.012, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06); o.connect(g); g.connect(actx.destination); o.start(t0); o.stop(t0 + 0.07); }
    } catch (e) { }
  }
  function ambienteTick(dt) {
    const N = nivelDe(C.S()); if (!N || cine) return;
    ambT -= dt;
    if (ambT <= 0) {
      ambT = 4 + Math.random() * 8;
      if (N.selva) (Math.random() < 0.45 ? silbido : grillo)();
      else if (N.noche && N.id !== 10 && N.id !== 6) grillo();
    }
    // autodestrucción del búnker: temblores y piedras que caen
    const f = faseAct();
    if (f && f.tipo === 'escapar' && campC[5] === 0) {
      derrumbeT -= dt;
      if (derrumbeT <= 0) {
        derrumbeT = 2 + Math.random() * 3; yo.temblor = Math.max(yo.temblor || 0, 0.18); boomSnd(0.25); toca('piedras', 0.6, null, Math.random() * 1.4 - 0.7);
        if (yo.s) for (let i = 0; i < 6; i++) { const h = new T.Mesh(polvoGeo, new T.MeshBasicMaterial({ color: '#6a6258', transparent: true })); h.position.set(yo.s.x + (Math.random() - 0.5) * 12, 7 + Math.random() * 3, yo.s.z + (Math.random() - 0.5) * 12); scene.add(h); humos.push({ o: h, t: 0, max: 1.4, s0: 2, s1: 3, op: 0.9, sube: -6 }); }
      }
    }
  }
  // ---------- pantallas de la historia ----------
  function briefing(n) {
    const N = CAMP().NIVELES[n]; if (!N) return;
    $('#briefBox').innerHTML = `<div class="nv">NIVEL ${N.id} DE 10</div><h2>${esc(N.n)}</h2><div class="lugar">📍 ${esc(N.lugar)}</div><p>${esc(N.historia)}</p><div class="enem">${esc(N.enemigos)}</div><ol>${N.fases.map(f => `<li>${esc(f.txt)}</li>`).join('')}</ol><button class="btn-ok jugar" id="briefOk">¡Vamos! 💪</button>`;
    $('#brief').classList.remove('hidden');
    $('#briefOk').onclick = e => { e.stopPropagation(); $('#brief').classList.add('hidden'); bloquear(); };
    clearTimeout(briefing._t); briefing._t = setTimeout(() => $('#brief').classList.add('hidden'), 16000);
    if (document.pointerLockElement) document.exitPointerLock();
  }
  function finNivel(n) {
    const c = CAMP(), N = c.NIVELES[n], sig = c.NIVELES[n + 1];
    const el = $('#cfin');
    el.innerHTML = `<div class="card"><h2>✅ ¡Nivel ${N.id} completado!</h2><p>${esc(N.fin)}</p>${sig ? `<p class="sig">Siguiente: <b>Nivel ${sig.id} · ${esc(sig.n)}</b> — ${esc(sig.lugar)}</p>` : ''}</div>`;
    el.classList.remove('hidden'); clearTimeout(finNivel._t); finNivel._t = setTimeout(() => el.classList.add('hidden'), 9500);
    SFX.fin();
  }
  // ---------- final: amanecer en el Chaco con tereré ----------
  J.final = () => {
    const S = C.S(); if (!S || !scene) return;
    const sc = new T.Scene(); cine = { t: 0, sc, rs: [] };
    sc.background = new T.Color('#f0a25c'); sc.fog = new T.Fog('#f0a25c', 18, 80);
    sc.add(new T.HemisphereLight(0xffe0bc, 0x7a4a2a, 1.05)); const sol = new T.DirectionalLight(0xffc27a, 0.95); sol.position.set(-20, 8, -40); sc.add(sol);
    const ft = tex('tierra').clone(); ft.needsUpdate = true; ft.repeat.set(40, 40);
    const piso = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshLambertMaterial({ color: '#b8784a', map: ft })); piso.rotation.x = -Math.PI / 2; sc.add(piso);
    const ruta = new T.Mesh(new T.PlaneGeometry(6, 200), new T.MeshLambertMaterial({ color: '#4a4a4a' })); ruta.rotation.x = -Math.PI / 2; ruta.position.set(-7, 0.02, 0); sc.add(ruta);
    const s2 = new T.Sprite(new T.SpriteMaterial({ map: brillo('#ffd890'), blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s2.scale.set(26, 26, 1); s2.position.set(-30, 3, -70); sc.add(s2);
    if (GLBP.palmera) for (let i = 0; i < 14; i++) { const p = GLBP.palmera.scene.clone(true), a = i / 14 * 6.28, r = 14 + (i % 3) * 7; p.scale.setScalar(2 + (i % 2)); p.position.set(Math.cos(a) * r, 0, Math.sin(a) * r - 6); sc.add(p); }
    // la escotilla del búnker por donde salieron
    const esco = new T.Mesh(new T.BoxGeometry(2.6, 0.5, 2.6), matCaja(8)); esco.position.set(3.5, 0.25, -3); sc.add(esco);
    // los 4 del escuadrón
    const gente = S.players.filter(p => !p.bot).concat(S.players.filter(p => p.bot)).slice(0, 4);
    gente.forEach((p, i) => {
      const g = muneco(p, 'campana'); sc.add(g);
      const a = (i - (gente.length - 1) / 2) * 0.55; g.position.set(Math.sin(a) * 3, 0, Math.cos(a) * 3 - 3); g.rotation.y = a + Math.PI;
      if (g.userData.haz) g.userData.haz.visible = false; if (g.userData.nom) g.userData.nom.visible = false;
      cine.rs.push({ g, w: 0, alive: true, crouch: false, tiroT: 0, velS: 0 });
    });
    // el tereré: termo abollado y guampa con bombilla
    const termo = new T.Mesh(new T.CylinderGeometry(0.09, 0.1, 0.42, 10), new T.MeshPhongMaterial({ color: '#c9cdd2', shininess: 60 })); termo.rotation.z = 0.12;
    const guampa = new T.Mesh(new T.CylinderGeometry(0.07, 0.055, 0.14, 10), new T.MeshPhongMaterial({ color: '#7a4a24' }));
    const bombilla = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 0.2, 5), new T.MeshPhongMaterial({ color: '#d8d8d8', shininess: 80 })); bombilla.position.set(0.02, 0.12, 0); bombilla.rotation.z = -0.25; guampa.add(bombilla);
    const r0 = cine.rs[0];
    if (r0) { termo.position.set(r0.g.position.x + 0.45, 0.21, r0.g.position.z + 0.3); guampa.position.set(r0.g.position.x + 0.25, 1.15, r0.g.position.z + 0.35); }
    sc.add(termo, guampa); cine.guampa = guampa;
    document.body.classList.add('cine');
    const textos = ['🧉 Operación Yvy — Cumplida', 'Amanece en el Chaco. Los cuatro salen a la superficie, agotados y llenos de polvo.', 'El acuífero está a salvo: el agua de todos queda limpia.', 'Uno saca una guampa y un termo abollado...', '...y ceban el primer tereré de la victoria. 🧉', 'Gracias por jugar · Tiro Guasu · juegospy.com'];
    const el = $('#cine'); el.innerHTML = textos.map((t, i) => `<p style="animation-delay:${1 + i * 4}s"${i === 0 ? ' class="tit"' : ''}>${esc(t)}</p>`).join('');
    el.classList.remove('hidden');
    if (document.pointerLockElement) document.exitPointerLock();
    SFX.fin();
  };
  function cineTick(dt) {
    if (cine.escape) return escapeTick(dt);
    cine.t += dt;
    const a = -0.9 + cine.t * 0.045, R = 6.5 - Math.min(2, cine.t * 0.06);
    cam.position.set(Math.sin(a) * R, 1.7 + Math.sin(cine.t * 0.2) * 0.15, Math.cos(a) * R - 3); cam.lookAt(0, 1.1, -3);
    cam.fov = fovBase; cam.updateProjectionMatrix();
    for (const r of cine.rs) if (r.g.userData.modelo) animar(r, 0, dt);
    if (cine.guampa) cine.guampa.position.y = 1.15 + Math.sin(cine.t * 1.3) * 0.05;
    ren.clear(); ren.render(cine.sc, cam);
  }
  // ---------- al terminar cada nivel: el escuadrón se escapa del lugar ----------
  // medidas de cada vehículo; frente: hacia dónde mira el modelo (0 = +z)
  const VEHI = {
    helicoptero: { w: 9.92, h: 4.7, d: 11, sube: true, frente: 0, asientos: [[-0.55, 0.97, 1.25, 1], [0.55, 0.97, 1.25, -1], [-0.55, 0.97, 0.5, 1], [0.55, 0.97, 0.5, -1]] },
    jeep: { h: 2.33, frente: 0, asientos: [[-0.4, 0.74, -0.32], [0.4, 0.74, -0.32], [-0.33, 0.92, -1.17], [0.33, 0.92, -1.17]] },
    colectivo: { w: 2.9, h: 3.1, d: 9.5, frente: 0 },
    camion_militar: { h: 2.8, frente: 0 },
    humvee: { h: 2, frente: Math.PI / 2, asientos: [[-0.48, 0.12, 0.25], [0.48, 0.12, 0.25], [-0.48, 0.12, -0.75], [0.48, 0.12, -0.75]] },
    blindado: { h: 2.9, frente: Math.PI },
  };
  // punto y dirección a una distancia d del recorrido
  function enRuta(R, d) {
    for (let i = 0; i < R.length - 1; i++) {
      const [x0, z0] = R[i], [x1, z1] = R[i + 1], L = Math.hypot(x1 - x0, z1 - z0);
      if (d <= L || i === R.length - 2) { const k = Math.min(1, d / L); return [x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, (x1 - x0) / L, (z1 - z0) / L]; }
      d -= L;
    }
    return [R[0][0], R[0][1], 0, 1];
  }
  const largoRuta = R => { let L = 0; for (let i = 0; i < R.length - 1; i++) L += Math.hypot(R[i + 1][0] - R[i][0], R[i + 1][1] - R[i][1]); return L; };
  // el helicóptero viene en una sola pieza: se separan los triángulos de arriba (las aspas) para hacerlos girar
  function separarRotor(piv) {
    piv.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(piv), alto = box.max.y - box.min.y, corte = box.max.y - alto * 0.12;
    const inv = new T.Matrix4().copy(piv.matrixWorld).invert(), va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3();
    const rot = {};   // material -> posiciones de las aspas (en coordenadas de piv)
    const mallas = []; piv.traverse(o => { if (o.isMesh) mallas.push(o); });
    for (const o of mallas) {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      const pos = g.attributes.position, mats = [].concat(o.material), n = pos.count / 3;
      const grupos = g.groups.length ? g.groups : [{ start: 0, count: pos.count, materialIndex: 0 }];
      const queda = new Uint8Array(n).fill(1);
      for (const gr of grupos) for (let t = gr.start / 3; t < (gr.start + gr.count) / 3; t++) {
        va.fromBufferAttribute(pos, t * 3).applyMatrix4(o.matrixWorld); vb.fromBufferAttribute(pos, t * 3 + 1).applyMatrix4(o.matrixWorld); vc.fromBufferAttribute(pos, t * 3 + 2).applyMatrix4(o.matrixWorld);
        if (va.y > corte && vb.y > corte && vc.y > corte) {
          queda[t] = 0; const m = mats[gr.materialIndex] || mats[0], k = m.uuid;
          if (!rot[k]) rot[k] = { m, p: [] };
          for (const v of [va, vb, vc]) { v.applyMatrix4(inv); rot[k].p.push(v.x, v.y, v.z); }
        }
      }
      if (queda.every(x => x)) continue;
      // lo que queda del helicóptero, sin las aspas
      const ng = new T.BufferGeometry();
      for (const nom in g.attributes) {
        const at = g.attributes[nom], sz = at.itemSize, out = [];
        for (let t = 0; t < n; t++) if (queda[t]) for (let j = 0; j < 3; j++) for (let c = 0; c < sz; c++) out.push(at.array[(t * 3 + j) * sz + c]);
        ng.setAttribute(nom, new T.Float32BufferAttribute(out, sz));
      }
      let base = 0;
      for (const gr of grupos) { let c = 0; for (let t = gr.start / 3; t < (gr.start + gr.count) / 3; t++) if (queda[t]) c += 3; if (c) ng.addGroup(base, c, gr.materialIndex); base += c; }
      o.geometry = ng;
    }
    const ks = Object.keys(rot); if (!ks.length) return null;
    // las aspas giran alrededor de su centro
    let sx = 0, sz = 0, sy = 0, cnt = 0;
    for (const k of ks) for (let i = 0; i < rot[k].p.length; i += 3) { sx += rot[k].p[i]; sy += rot[k].p[i + 1]; sz += rot[k].p[i + 2]; cnt++; }
    const cx = sx / cnt, cy = sy / cnt, cz = sz / cnt, rotor = new T.Group(); rotor.position.set(cx, cy, cz);
    for (const k of ks) {
      const p = rot[k].p; for (let i = 0; i < p.length; i += 3) { p[i] -= cx; p[i + 1] -= cy; p[i + 2] -= cz; }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); geo.computeVertexNormals();
      const m = rot[k].m.clone(); m.side = T.DoubleSide; rotor.add(new T.Mesh(geo, m));
    }
    // un disco borroso que aparece cuando giran rápido
    let R = 0; for (const k of ks) { const p = rot[k].p; for (let i = 0; i < p.length; i += 3) R = Math.max(R, Math.hypot(p[i], p[i + 2])); }
    const disco = new T.Mesh(new T.CircleGeometry(R, 32), new T.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }));
    disco.rotation.x = -Math.PI / 2; rotor.add(disco); rotor.userData.disco = disco;
    piv.add(rotor);
    return rotor;
  }
  J.finNivel = n => {
    const c = CAMP(), N = c.NIVELES[n], S = C.S(), E = N && N.esc, V = E && VEHI[E.v];
    if (!E || !V || !scene || !mapaId) return finNivel(n);
    if (cine) campLimpiar();
    const grupo = new T.Group(); scene.add(grupo);
    // el vehículo: el modelo queda con lo largo hacia +z y la trompa adelante
    const veh = new T.Group(), gl = GLBP[E.v];
    if (gl) {
      const m = gl.scene.clone(true), cj = gl.caja, sz = cj.getSize(new T.Vector3()), ce = cj.getCenter(new T.Vector3());
      const k = V.h / sz.y, sx = V.w ? V.w / sz.x : k, sz2 = V.d ? V.d / sz.z : k;
      const hold = new T.Group(); hold.add(m); hold.scale.set(sx, k, sz2); hold.position.set(-ce.x * sx, -cj.min.y * k, -ce.z * sz2);
      const piv = new T.Group(); piv.add(hold); piv.rotation.y = V.frente; veh.add(piv);
      // las partes que se mueven vienen sueltas en el modelo: ruedas, volante y aspas
      const giran = veh.userData.giran = { ruedas: [], cola: null, volante: m.getObjectByName('Volante') || null };
      m.traverse(o => { if (/^Rueda_/.test(o.name)) giran.ruedas.push(o); });
      if (V.sube) {
        const rt = m.getObjectByName('Rotor'); giran.cola = m.getObjectByName('RotorCola') || null;
        if (rt) {
          const R = V.w / 2 / sx, disco = new T.Mesh(new T.CircleGeometry(R, 32), new T.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }));
          disco.rotation.x = -Math.PI / 2; rt.add(disco); rt.userData.disco = disco; veh.userData.rotor = rt;
        } else { try { veh.userData.rotor = separarRotor(piv); } catch (e) { console.warn('rotor', e); } }
      }
    } else { const b = new T.Mesh(cajaGeo(2.6, 2.4, 5), matCaja(13)); b.position.y = 1.2; veh.add(b); }
    const p0 = enRuta(E.ruta, 0);
    veh.position.set(p0[0], V.sube ? 0.2 : 0, p0[1]); veh.rotation.y = Math.atan2(p0[2], p0[3]); grupo.add(veh);
    if (camion) camion.g.visible = false;   // el camión de la escolta queda escondido (va el de la escena)
    // el escuadrón sale de donde terminó la misión y camina hasta la puerta del vehículo
    const M = W.mapa(mapaId), [gx, gz] = E.gente;
    let ax = p0[0] - gx, az = p0[1] - gz; const aL = Math.hypot(ax, az) || 1; ax /= aL; az /= aL;
    const puerta = [p0[0] - ax * 2.2, p0[1] - az * 2.2];
    const gente = S.players.filter(p => !p.bot).concat(S.players.filter(p => p.bot)).slice(0, 4), rs = [];
    gente.forEach((p, i) => {
      const g = muneco(p, 'campana'); scene.remove(g); grupo.add(g);
      const lado = (i - (gente.length - 1) / 2) * (E.sep || 1.3), px = gx - az * lado, pz = gz + ax * lado;
      g.position.set(px, W.piso(M, px, pz, 1), pz); g.rotation.y = Math.atan2(-ax, -az);   // los muñecos miran hacia -z
      if (g.userData.nom) g.userData.nom.visible = false; if (g.userData.haz) g.userData.haz.visible = noche;
      rs.push({ g, w: 0, alive: true, crouch: false, tiroT: 0, velS: 3, desde: g.position.clone(), hasta: [puerta[0] - az * lado * 0.4, puerta[1] + ax * lado * 0.4] });
    });
    for (const r of remotos.values()) r.g.visible = false;
    cine = { escape: true, t: 0, t0: performance.now(), grupo, veh, rs, E, V, L: largoRuta(E.ruta), d: 0, y0: veh.position.y, N, rotor: veh.userData.rotor || null };
    document.body.classList.add('cine');
    const el = $('#cine'); el.innerHTML = '<p class="tit" style="animation-delay:.6s">✅ ¡Nivel ' + N.id + ' completado!</p><p style="animation-delay:2.2s">' + esc(E.txt) + '</p><p style="animation-delay:4.4s">' + esc(N.fin) + '</p>';
    el.classList.remove('hidden'); el.style.background = '';
    if (document.pointerLockElement) document.exitPointerLock();
    SFX.fin();
  };
  J._cine = () => cine;
  function escapeTick() {
    // con el reloj de verdad (en un celular lento la escena no se atrasa)
    const c = cine, nt = (performance.now() - c.t0) / 1000, dt = Math.min(0.2, Math.max(0, nt - c.t)); c.t = nt;
    const veh = c.veh, E = c.E;
    // 0 a 2,6 s: caminan hasta la puerta; después suben (desaparecen)
    c.rs.forEach((r, i) => {
      if (r.sentado) { if (r.g.userData.modelo) animar(r, 0, dt); return; }
      const k = Math.min(1, c.t / 2.6);
      r.g.position.x = r.desde.x + (r.hasta[0] - r.desde.x) * k; r.g.position.z = r.desde.z + (r.hasta[1] - r.desde.z) * k;
      // los vehículos abiertos (jeep, humvee, helicóptero): se los ve sentados adentro
      const as = c.V.asientos && c.V.asientos[i];
      if (as && c.t >= 2.8 + i * 0.12) {
        if (!r.sentado) { r.sentado = true; (c.V.sube && veh.userData.giran ? veh.children[0] : veh).add(r.g); r.g.position.set(as[0], as[1], as[2]); r.g.rotation.set(0, as[3] ? as[3] * Math.PI / 2 : Math.PI, 0); r.crouch = true; }
        if (r.g.userData.modelo) animar(r, 0, dt);
        return;
      }
      r.g.visible = c.t < 2.8 + i * 0.12;
      if (r.g.userData.modelo) animar(r, k < 1 ? 3.5 : 0, dt);
    });
    // después el vehículo arranca despacio y sigue el recorrido (al final del camino se queda quieto)
    const v = Math.max(0, c.t - 3.2);
    // las aspas: arrancan despacio y antes de despegar ya giran a full
    if (c.rotor) {
      const vel = 4 + Math.min(1, c.t / 3) * 34; c.rotor.rotation.y += vel * dt;
      const d = c.rotor.userData.disco; if (d) d.material.opacity = Math.min(0.35, Math.max(0, (vel - 15) / 50));
    }
    const gi = veh.userData.giran; if (gi && gi.cola) gi.cola.rotation.x += 40 * dt;
    if (c.V.sube) {
      // el helicóptero sube derecho y después avanza
      const p = enRuta(E.ruta, Math.min(c.L, v * v * 0.35));
      veh.position.set(p[0], c.y0 + v * v * 0.9, p[1]); veh.rotation.x = 0; veh.rotation.z = 0;
      veh.children[0].rotation.x = Math.min(0.22, v * 0.06);
      if (v > 0 && Math.random() < dt * 9) tono(70, 0, 0.08, 'sawtooth', 0.05);
    } else {
      const vel = Math.min(7, v * 2.2), d0 = c.d; c.d = Math.min(c.L, c.d + vel * dt);
      if (gi) for (const o of gi.ruedas) o.rotation.x += (c.d - d0) / 0.52;
      const p = enRuta(E.ruta, c.d), q = enRuta(E.ruta, Math.min(c.L, c.d + 3));
      veh.position.set(p[0], W.piso(W.mapa(mapaId), p[0], p[1], 1), p[1]);
      const hx = q[0] - p[0], hz = q[1] - p[1];
      if (Math.hypot(hx, hz) > 0.3) { let dr = Math.atan2(hx, hz) - veh.rotation.y; while (dr > Math.PI) dr -= 2 * Math.PI; while (dr < -Math.PI) dr += 2 * Math.PI; veh.rotation.y += dr * Math.min(1, dt * 5); if (gi && gi.volante) { const a = Math.max(-1.6, Math.min(1.6, dr * 3)), w = c.vol || 0, n = w + (a - w) * Math.min(1, dt * 6); gi.volante.rotateY(n - w); c.vol = n; } }
      if (v > 0 && !c.motor) { c.motor = true; raspa(0, 5, 160, 420, 0.25); }
    }
    // la cámara mira al vehículo
    const [cx, cy, cz] = E.cam;
    cam.position.set(cx, cy + Math.min(3, v * 0.3), cz);
    cam.lookAt(veh.position.x, veh.position.y + 1.5, veh.position.z);
    cam.fov = fovBase; cam.updateProjectionMatrix();
    // al final, la pantalla se pone negra
    if (c.t > 8.5) $('#cine').style.background = 'rgba(0,0,0,' + Math.min(1, (c.t - 8.5) / 1.5) + ')';
    if (zombis.size) zombisTick(dt, performance.now() - 110);
    ren.clear(); if (RU && RU.hd) { RU.tick(performance.now() / 1000, cam); RU.luz(0); RU.render(cam, () => ren.render(scene, cam)); } else ren.render(scene, cam);
  }
  function campLimpiar() {
    for (const r of mercs.values()) { scene.remove(r.g); if (r.laser) scene.remove(r.laser); } mercs.clear();
    if (camion) { scene.remove(camion.g); camion = null; } for (const it of items.values()) scene.remove(it.g); items.clear(); campC = null; campK = null; abriendo.length = 0;
    if (cine) { if (cine.grupo) scene.remove(cine.grupo); cine = null; document.body.classList.remove('cine'); $('#cine').classList.add('hidden'); $('#cine').style.background = ''; }
    $('#obj').classList.add('hidden'); $('#jefeBar').classList.add('hidden'); $('#usar').classList.add('hidden'); $('#marcas').innerHTML = '';
    usar(false);
  }
  J.campMsg = m => {
    const c = CAMP(); if (!c) return;
    switch (m.t) {
      case 'cnivel': {
        const N = c.NIVELES[m.n]; if (!N) break;
        W.reiniciarMapa(N.mapa); mapaId = null;
        campLimpiar(); briefing(m.n);
        ['torreta', 'escudo', 'blindado', 'palmera', 'helicoptero', 'jeep', 'locomotora', 'colectivo', 'camion_militar', 'humvee'].forEach(cargarProp);
        break;
      }
      case 'cfase': {
        const f = c.NIVELES[m.n].fases[m.f]; if (!f) break;
        if (m.f > 0) { aviso('🎯 Nuevo objetivo', f.txt); SFX.aparece(); }
        if (f.aviso) setTimeout(() => aviso('⚠️ ' + f.aviso, f.txt), m.f > 0 ? 2200 : 0);
        if (f.tipo === 'jefe') rugido(1);
        break;
      }
      case 'cfin': J.finNivel(m.n); break;
      case 'cfalla': aviso('💀 ' + m.motivo, 'Reintentan desde el último punto de control...'); SFX.falla(); break;
      case 'cpunto': SFX.baja(); if (!m.jefe) aviso('✅ ¡Listo!', 'Sigan con el objetivo'); break;
      case 'abrir': { const M = W.mapa(mapaId); W.abrir(M, m.id); abrirVisual(m.id); break; }
      case 'jefe': {
        const j = [...zombis.values()].find(z => z.tipo === 'teju');
        if (m.ev === 'expuesto') { aviso('❄️⚡ ¡La Bruja al descubierto!', '¡Tírenle a la cabeza ahora!'); metal(0, 1.2, 2400, 300, 0.3, 4); if (j && j.cur) for (let i = 0; i < 16; i++) { const h = new T.Sprite(new T.SpriteMaterial({ map: brillo(m.tipo === 'valvula' ? '#bfefff' : '#9ad0ff'), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); h.position.set(j.cur.x + (Math.random() - 0.5) * 1.6, 0.3 + Math.random() * 2, j.cur.z + (Math.random() - 0.5) * 1.6); scene.add(h); humos.push({ o: h, t: 0, max: 1.5 + Math.random(), s0: 0.6, s1: 2, op: 0.9, sube: 0.6 }); } }
        else if (m.ev === 'golpe') { gruDe({ x: m.x, z: m.z }, 'teju', true); if (yo.s && Math.hypot(m.x - yo.s.x, m.z - yo.s.z) < 2.6) yo.temblor = Math.max(yo.temblor || 0, 0.2); }
        else poderBruja(m);
        break;
      }
      case 'final': J.final(); break;
    }
  };
  J.campSnap = m => { if (m.I) itemsSnap(m.I); if (m.M) mercsSnap(m.M); else if (mercs.size) mercsSnap([]); if (m.C) { campC = m.C; campHUD(); } campK = m.K || null; };
  J.campAbiertas = S => {
    if (!S.camp || !S.camp.ab || !mapaId) return;
    const M = W.mapa(mapaId);
    for (const id of S.camp.ab) if (W.abrir(M, id) || puertasB[id] || puertasP[id]) abrirVisual(id, true);
  };
  function campTick(dt, rt) {
    if (mercs.size) mercsTick(dt, rt); else if (hazMat) hazMat.opacity = 0.07;
    camionTick(dt); abriendoTick(dt); if (items.size) itemsTick();
    if (esCamp()) { marcasTick(); usarTick(); ambienteTick(dt); }
    else if (C.S() && C.S().settings.mode === 'zombis') { marcasTick(); usarTick(); }
    else if (pings.length || $('#marcas').children.length) marcasTick();
  }

  J._dbg = { get RU() { return RU; }, ren: () => ren, luces: () => luz, esc: () => scene,  tiroMio: () => pistolaMia(), tiroDe: r => pistolaDe(r), efec: d => efectosTick(d), get EF() { return EF; }, get EFV() { return EFV; }, get PB() { return PB; }, mercs, visionNocturna, GLBZ, boom, vmEsc: () => vmScene, casq: () => [casV && casV.cuantos(), casM && casM.cuantos()], animar, LZ, brGra, brazosGra, graBaja, graSube, graCancela, flash, get ceg() { return ceg; }, brazos, brazosVM, modsV, cargs: () => [cargP && cargP.cuantos(), cargV && cargV.cuantos()], GLB, yo, inp, remotos, VM, mercs, zombis, cam: () => cam };   // para probar desde la consola
  J.vivo = () => yo.alive;
  J.prim = () => yo.prim;
  J.setPrim = w => { if (A[w]) yo.prim = w; };
})();
