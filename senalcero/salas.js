// Salas con código. PeerJS solo presenta a los dos navegadores (igual que en los otros
// juegos de la página); la partida va después por la conexión directa de Godot (scripts/red.gd).
window.Salas = (() => {
  const PREFIJO = 'senalcero29-', LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const STUN = [{urls: 'stun:stun.cloudflare.com:3478'}, {urls: 'stun:stun.l.google.com:19302'}];
  let avisar = () => {}, peer = null, vez = 0, ultimo = 1;
  // El que crea la sala tiene un enlace por invitado (número 2, 3...); el invitado, solo el 1
  const AFORO = 2, enlaces = new Map();

  // Respaldo del sitio para redes que no dejan conectar directo
  const hielo = () => Promise.race([
    /(^|\.)juegospy\.com$|\.pages\.dev$/.test(location.hostname)
      ? fetch('/api/turn', {cache: 'no-store'}).then(r => r.ok ? r.json() : null).catch(() => null) : null,
    new Promise(r => setTimeout(r, 4000, null))
  ]).then(d => STUN.concat(((d && d.iceServers) || []).filter(s => s && s.urls)));

  const cerrar = () => { vez++; if (peer) peer.destroy(); peer = null; ultimo = 1; enlaces.clear(); };

  const entra = (servidores, yo, n) => avisar('entra', JSON.stringify({hielo: {iceServers: servidores}, yo}), n);

  // Lado de quien crea la sala
  const recibir = (c, servidores, mia) => {
    let n = 0;
    c.on('open', () => {
      if (mia !== vez) return;
      if (enlaces.size >= AFORO) return rechazar(c);
      n = ++ultimo;
      enlaces.set(n, c);
      c.send('ERES ' + n);
      entra(servidores, 1, n);
    });
    c.on('data', d => { if (n && mia === vez && typeof d === 'string' && d.length < 100000) avisar('mensaje', d, n); });
    c.on('close', () => { if (enlaces.get(n) === c) enlaces.delete(n); });
  };
  const rechazar = c => { c.send('LLENA'); setTimeout(() => c.close(), 500); };

  // Lado del invitado
  const conectar = (c, servidores, mia) => {
    c.on('data', d => {
      if (mia !== vez || typeof d !== 'string' || d.length > 100000) return;
      if (d === 'LLENA') avisar('error', 'La sala ya está completa');
      else if (/^ERES \d+$/.test(d)) { enlaces.set(1, c); entra(servidores, +d.slice(5), 1); }
      else avisar('mensaje', d, 1);
    });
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
      p.on('connection', c => recibir(c, servidores, mia));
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
      conectar(p.connect(PREFIJO + codigo, {reliable: true}), servidores, mia);
    }, e => {
      if (e.type === 'peer-unavailable') avisar('error', 'No existe la sala ' + codigo);
      else if (!pedida) avisar('error', 'No se pudo conectar. Revisa tu conexión');
    });
  };

  return {
    invitacion: (new URLSearchParams(location.search).get('sala') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8),
    escuchar: f => { avisar = (que, valor, n = 0) => f(que, valor, n); },
    crear: () => { crear(); },
    unirse: c => { unirse(c); },
    cerrar,
    enviar: (n, t) => { const c = enlaces.get(n); if (c && c.open) c.send(t); },
    llena: n => { const c = enlaces.get(n); if (c && c.open) rechazar(c); }
  };
})();
