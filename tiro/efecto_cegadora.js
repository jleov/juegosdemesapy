/* Granada cegadora: destello, visión doble, mareo de cámara y zumbido. Sin dependencias.
   const cg = crearCegadora(renderer.domElement);
   cg.cegar(cg.intensidad({distancia, angulo, visible}));      // al explotar
   const e = cg.paso(dt);                                       // cada fotograma, antes de render
   // aplicar e.yaw, e.pitch, e.roll a la cámara SOLO al dibujar; multiplicar la sensibilidad por e.sens y la velocidad por e.vel
   renderer.render(escena, camara); cg.dibujar();               // justo después de render
   cg.quitar();                                                 // al morir, reaparecer o salir                                   */
function crearCegadora(lienzo, op) {
  op = Object.assign({ radio: 14, reducirDestello: false, sonido: true, contenedor: lienzo.parentNode, z: 5 }, op);
  const capa = document.createElement('div'), doble = document.createElement('canvas'), x = doble.getContext('2d');
  const base = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none;z-index:';
  doble.style.cssText = base + op.z; capa.style.cssText = base + (op.z + 1);
  op.contenedor.append(doble, capa);
  let I = 0, t = 0, audio = null, nodos = null;
  const lim = v => Math.max(0, Math.min(1, v)), suave = v => { v = lim(v); return v * v * (3 - 2 * v); };
  const blanco = () => 0.18 + 1.1 * I, funde = () => 0.5 + 1.7 * I, total = () => 1.5 + 5 * I;
  function callar() { if (nodos) { try { nodos.forEach(n => n.stop()); } catch (e) {} nodos = null; } }
  function zumbar() {
    if (!op.sonido) return;
    try {
      audio = op.audio || audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      callar(); const a = audio.currentTime, d = total(), g = audio.createGain();
      g.gain.setValueAtTime(0.0001, a); g.gain.exponentialRampToValueAtTime(0.045 * I + 0.004, a + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, a + d);
      g.connect(audio.destination);
      nodos = [3150, 3172].map(f => { const o = audio.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(g); o.start(a); o.stop(a + d); return o; });
    } catch (e) {}
  }
  const api = {
    op,
    /* distancia en metros; angulo en radianes entre la mirada y la granada; visible = sin pared en medio */
    intensidad({ distancia, angulo = 0, visible = true }) {
      if (!visible) return 0;
      const cerca = lim(1 - distancia / op.radio), mira = 0.25 + 0.75 * suave((Math.cos(angulo) + 0.35) / 1.1);
      const v = Math.pow(cerca, 0.6) * mira; return v < 0.06 ? 0 : v;
    },
    cegar(v) { v = lim(v); if (v <= 0) return; if (I && t < total() && v < I * (1 - t / total())) return; I = v; t = 0; zumbar(); },
    activa: () => I > 0,
    /* para efectos del juego: bajar el volumen general mientras dura */
    volumen: () => I ? 1 - 0.75 * I * (1 - suave((t / total() - 0.35) / 0.65)) : 1,
    paso(dt) {
      if (!I) return { yaw: 0, pitch: 0, roll: 0, sens: 1, vel: 1 };
      t += dt; if (t >= total()) { api.quitar(); return { yaw: 0, pitch: 0, roll: 0, sens: 1, vel: 1 }; }
      const b = t < blanco() ? 1 : Math.pow(1 - lim((t - blanco()) / funde()), 1.6);
      capa.style.display = b > 0.004 ? 'block' : 'none';
      capa.style.background = op.reducirDestello ? '#6f7072' : '#fffdf6'; capa.style.opacity = b * (0.55 + 0.45 * lim(I * 1.6));
      const m = I * (1 - suave((t / total() - 0.35) / 0.65));
      return { yaw: m * (0.07 * Math.sin(t * 1.5) + 0.025 * Math.sin(t * 3.1 + 1)), pitch: m * 0.045 * Math.sin(t * 1.9 + 0.6), roll: m * (0.13 * Math.sin(t * 1.15 + 0.3) + 0.03 * Math.sin(t * 2.7)), sens: 1 - 0.5 * m, vel: 1 - 0.35 * m };
    },
    dibujar() {
      const m = I ? I * (1 - suave((t / total() - 0.35) / 0.65)) : 0;
      if (m < 0.03) { doble.style.display = 'none'; return; }
      const w = Math.max(1, Math.round(lienzo.width * Math.min(1, 640 / lienzo.width))), h = Math.max(1, Math.round(w * lienzo.height / lienzo.width));
      if (doble.width !== w || doble.height !== h) { doble.width = w; doble.height = h; }
      doble.style.display = 'block'; x.globalAlpha = 1; x.clearRect(0, 0, w, h);
      const d = w * 0.06 * m, a = t * 1.3;
      x.globalAlpha = 0.42 * lim(m * 1.7); x.drawImage(lienzo, d * Math.cos(a) + d * 0.6, d * 0.5 * Math.sin(a), w, h);
      x.globalAlpha = 0.3 * lim(m * 1.7); x.drawImage(lienzo, -d * Math.cos(a) - d * 0.6, -d * 0.5 * Math.sin(a), w, h);
    },
    quitar() { I = 0; t = 0; callar(); capa.style.display = doble.style.display = 'none'; }
  };
  return api;
}
if (typeof module !== 'undefined') module.exports = { crearCegadora };
