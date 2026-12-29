// Salas con código. PeerJS solo presenta a los dos navegadores (igual que en los otros
// juegos de la página); la partida va después por la conexión directa de Godot (scripts/red.gd).
window.Salas = (() => {
  const PREFIJO = 'senalcero27-', LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const STUN = [{urls: 'stun:stun.cloudflare.com:3478'}, {urls: 'stun:stun.l.google.com:19302'}];
  let avisar = () => {}, peer = null, con = null, vez = 0;

  // Respaldo del sitio para redes que no dejan conectar directo
  const hielo = () => Promise.race([
    /(^|\.)juegospy\.com$|\.pages\.dev$/.test(location.hostname)
      ? fetch('/api/turn', {cache: 'no-store'}).then(r => r.ok ? r.json() : null).catch(() => null) : null,
    new Promise(r => setTimeout(r, 4000, null))
  ]).then(d => STUN.concat(((d && d.iceServers) || []).filter(s => s && s.urls)));

  const cerrar = () => { vez++; if (peer) peer.destroy(); peer = con = null; };

  const conectar = (c, servidores, mia) => {
    c.on('open', () => { if (mia === vez) avisar('entra', JSON.stringify({iceServers: servidores})); });
    c.on('data', d => {
      if (mia !== vez || typeof d !== 'string' || d.length > 100000) return;
      if (d === 'LLENA') avisar('error', 'La sala ya está completa'); else avisar('mensaje', d);
    });
    c.on('close', () => { if (con === c) con = null; });
  };

  const abrir = async (id, listo, alFallar) => {
    cerrar();
    const mia = vez, servidores = await hielo();
    if (mia !== vez) return;
    const p = peer = new Peer(id, {debug: 1, config: {iceServers: servidores}});
    p.on('open', () => { if (mia === vez) listo(p, servidores, mia); });
    p.on('disconnected', () => {
      if (mia === vez) setTimeout(() => { if (mia === vez && !p.destroyed) p.reconnect(); }, 2000);
    });
    p.on('error', e => { if (mia === vez) alFallar(e); });
  };

  const crear = () => {
    const codigo = Array.from(crypto.getRandomValues(new Uint8Array(5)), n => LETRAS[n % LETRAS.length]).join('');
    let abierta = false;
    abrir(PREFIJO + codigo, (p, servidores, mia) => {
      if (abierta) return;  // volvió a conectarse con el servicio de salas
      abierta = true;
      p.on('connection', c => {
        if (con && con.open) return c.on('open', () => { c.send('LLENA'); setTimeout(() => c.close(), 500); });
        con = c;
        conectar(c, servidores, mia);
      });
      avisar('sala', codigo);
    }, e => {
      if (abierta) return;
      if (e.type === 'unavailable-id') crear();
      else avisar('error', 'No se pudo crear la sala. Revisa tu conexión');
    });
  };

  const unirse = codigo => {
    codigo = String(codigo).toUpperCase().replace(/[^A-Z0-9]/g, '');
    let pedida = false;
    abrir(undefined, (p, servidores, mia) => {
      if (pedida) return;
      pedida = true;
      con = p.connect(PREFIJO + codigo, {reliable: true});
      conectar(con, servidores, mia);
    }, e => {
      if (e.type === 'peer-unavailable') avisar('error', 'No existe la sala ' + codigo);
      else if (!pedida) avisar('error', 'No se pudo conectar. Revisa tu conexión');
    });
  };

  return {
    invitacion: (new URLSearchParams(location.search).get('sala') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8),
    escuchar: f => { avisar = (que, valor) => f(que, valor); },
    crear: () => { crear(); },
    unirse: c => { unirse(c); },
    cerrar,
    enviar: t => { if (con && con.open) con.send(t); }
  };
})();
