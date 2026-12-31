// Señal Cero y el panel del dueño (juegospy.com/dueno/).
// El juego en sí es de Godot: este archivo solo mira las salas de salas.js y se las cuenta
// al panel con ../dueno-link.js, igual que los otros juegos. También cuenta las entradas
// para el gráfico de los juegos más jugados. No cambia nada del juego.
// OJO al volver a exportar el juego: index.html tiene que seguir cargando
//   <script src="../dueno-link.js"></script> y <script src="dueno.js"></script> después de salas.js
(function () {
  const S = window.Salas;
  if (!S) return;
  let sala = null;   // {code, started, jugadores} cuando este aparato creó una sala

  const escuchar = S.escuchar, crear = S.crear, cerrar = S.cerrar;
  S.escuchar = f => escuchar((que, valor, n) => {
    if (que === 'sala') sala = { code: valor, started: Date.now(), jugadores: 1 };
    else if (que === 'entra' && sala && n >= 2) { sala.jugadores = Math.max(sala.jugadores, n); if (window.DuenoLink) DuenoLink.report(); }
    f(que, valor, n);
  });
  S.crear = () => { sala = null; crear(); };
  S.cerrar = () => { sala = null; cerrar(); };
  S.unirse = (u => c => { sala = null; u(c); })(S.unirse);

  if (window.DuenoLink) DuenoLink.start({
    game: 'senalcero',
    info() {
      if (!sala) return null;
      const players = [{ n: 'Anfitrión', conn: true }];
      for (let i = 2; i <= sala.jugadores; i++) players.push({ n: 'Jugador ' + i, conn: true });
      return { code: sala.code, phase: sala.jugadores > 1 ? 'play' : 'lobby', started: sala.started, host: 'Anfitrión', players };
    }
  });

  // entradas para el gráfico del panel (como inicio.js en los otros juegos)
  const h = location.hostname;
  if (!h || /^(localhost|127\.|\[::1\])/.test(h)) return;
  const API = /(^|\.)juegospy\.com$|\.pages\.dev$/.test(h) ? '/api/stats' : 'https://juegospy.com/api/stats';
  window.JPY_CONTAR = (e, j) => {
    try {
      const o = { g: 'senalcero', e };
      if (Array.isArray(j) && j.length) o.j = j.slice(0, 12).map(p => ({ n: String(p.n || '').slice(0, 24), b: p.b ? 1 : 0 }));
      const body = JSON.stringify(o);
      if (navigator.sendBeacon && navigator.sendBeacon(API, new Blob([body], { type: 'text/plain' }))) return;
      fetch(API, { method: 'POST', body, keepalive: true }).catch(() => {});
    } catch (err) {}
  };
  let ya = false; try { ya = sessionStorage.getItem('jpy_cnt_senalcero') === '1'; sessionStorage.setItem('jpy_cnt_senalcero', '1'); } catch (e) {}
  if (!ya) setTimeout(() => window.JPY_CONTAR('v'), 2500);
})();
