/* =====================================================================
   Salas de Voz
   - Conexión entre aparatos con PeerJS (cada uno se conecta con todos).
     El primero que entra a una sala guarda la lista de presentes con el id
     «salapy26-<sala>-reg»; si se va, otro toma su lugar solo.
   - Voz con quitado de ruido RNNoise (vendor/), más un corte de silencio.
   - Varias pantallas por persona: cada pantalla viaja en su propia llamada.
   - Subtítulos: quien comparte manda el sonido de su pantalla a Deepgram,
     traduce al español lo que no está en español y reparte el texto a todos.
   ===================================================================== */
import { RnnoiseWorkletNode, loadRnnoise } from './vendor/ns.js';

const PFX = 'salapy26-';
const API = (/(^|\.)juegospy\.com$|\.pages\.dev$/.test(location.hostname) ? '/api/' : 'https://juegosdemesapy.pages.dev/api/');   // el servidor del mismo sitio (desde GitHub, el de Cloudflare)
const ROOMS = [['general', 'General'], ['peliculas', 'Películas'], ['juegos', 'Juegos'], ['charla', 'Charla']];
const $ = s => document.querySelector(s);
const rand = n => Math.random().toString(36).slice(2, 2 + n).padEnd(n, '0');
const slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const colorOf = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `hsl(${h % 360} 55% 45%)`; };

const ICON = {
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8"/></svg>',
  micOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 9.3V5a3 3 0 0 0-5.7-1.3M9 9v2a3 3 0 0 0 5.1 2.1M17 16.9A7 7 0 0 1 5 12v-2M19 10v2c0 .8-.1 1.5-.4 2.2M12 19v3M8 22h8M2 2l20 20"/></svg>',
  head: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z"/></svg>',
  headOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 18v-6a9 9 0 0 1 15.4-6.4M21 12v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3zM2 2l20 20"/></svg>',
  full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/></svg>',
  people: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M17 11a3 3 0 1 0 0-6M22 21a6 6 0 0 0-4-5.6"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9.9 4.2A10 10 0 0 1 12 4c7 0 10 8 10 8a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3 8 10 8a9.7 9.7 0 0 0 5.4-1.6M2 2l20 20M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3-8 10-8 10 8 10 8-3 8-10 8S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  focus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="13" rx="2"/><path d="M7 21h10"/></svg>',
  stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  vol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>',
  cc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M10 10.5a2.5 2.5 0 1 0 0 3M17 10.5a2.5 2.5 0 1 0 0 3"/></svg>',
};

/* ---------------- ajustes guardados ---------------- */
const cfg = Object.assign({
  name: '', mic: '', btMode: 'both', out: '', ns: 'ia', gate: -58, quality: 'motion', res: 'q1080', autoSub: true, subLang: 'multi', subs: true, subSize: '1', vols: {},
}, (() => { try { return JSON.parse(localStorage.getItem('salas_cfg') || '{}'); } catch (e) { return {}; } })());
const saveCfg = () => { try { localStorage.setItem('salas_cfg', JSON.stringify(cfg)); } catch (e) {} };

// vista TV (?tv=1): entra a la sala sin micrófono y muestra solo lo compartido, para mandarla al Chromecast
const TV = new URLSearchParams(location.search).get('tv') === '1';
const tvVoices = { on: new URLSearchParams(location.search).get('voces') === '1' };
const isTvName = n => /^📺/.test(String(n || ''));

/* ---------------- estado ---------------- */
const S = {
  room: '', name: '', me: null, reg: null, regConn: null, regTimer: 0, left: false,
  roster: [],                 // [{id,name}] según la lista de la sala
  peers: new Map(),           // id -> {id, conn, name, muted, deaf, vol}
  pending: new Map(),         // id -> momento en que se intentó conectar
  local: new Map(),           // sid -> {sid, kind, stream, label, calls:Map, sub}
  remote: new Map(),          // "peer|sid" -> {key, peer, sid, kind, stream, call, el, an, label, hasAudio}
  tiles: new Map(),           // key -> elemento del cuadro
  focus: '',                  // cuadro agrandado
  muted: false, deaf: false, shares: 0, unread: 0,
  vcap: {},                   // amigo -> cuánto bajo mis pantallas para cuidar la voz
  hidden: new Set(),          // pantallas de otros que oculté ("peer|sid")
};
const regId = () => PFX + S.room + '-reg';

// calidades para compartir pantalla: tamaño máximo, cuadros por segundo y velocidad (kbps) por cada amigo que mira
const QUAL = {
  q720: { w: 1280, h: 720, fps: 30, kbps: 2500 },
  q1080: { w: 1920, h: 1080, fps: 30, kbps: 5000 },
  'q1080-60': { w: 1920, h: 1080, fps: 60, kbps: 8000 },
  q1440: { w: 2560, h: 1440, fps: 60, kbps: 12000 },
  max: { w: 3840, h: 2160, fps: 60, kbps: 16000 },
};
const qual = k => QUAL[k] || QUAL.q1080;

// salas privadas: el nombre de la sala es «priv-» + un código al azar
const PRIV = 'priv-';
const newCode = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = new Uint8Array(6); crypto.getRandomValues(b); return [...b].map(x => A[x % A.length]).join(''); };
const codeOf = room => room.startsWith(PRIV) ? room.slice(PRIV.length).toUpperCase() : '';

/* ---------------- avisos ---------------- */
let toastT = 0;
function toast(msg, ms = 3500) {
  const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), ms);
}
function netState(txt, ok) { const n = $('#netState'); n.textContent = txt; n.classList.toggle('ok', !!ok); }

/* =====================================================================
   PANTALLA DE ENTRADA
   ===================================================================== */
(function home() {
  if (TV) { setTimeout(() => enterTv().catch(e => { console.error(e); toast('No se pudo abrir la vista TV: ' + (e && e.message || e), 8000); })); return; }
  const params = new URLSearchParams(location.search);
  let pick = slug(params.get('sala')) || 'general';
  $('#inName').value = cfg.name || '';
  const box = $('#roomPick');
  ROOMS.forEach(([id, name]) => {
    const b = document.createElement('button');
    b.innerHTML = `<span style="color:var(--muted)">🔊</span><span class="rn"><b>${esc(name)}</b><small class="who" data-room="${id}">Mirando…</small></span>`;
    b.dataset.id = id;
    b.onclick = () => { pick = id; $('#inRoom').value = ''; mark(); };
    box.appendChild(b);
  });
  if (codeOf(pick)) { $('#inCode').value = codeOf(pick); pick = 'general'; }
  else if (!ROOMS.some(r => r[0] === pick)) $('#inRoom').value = pick;
  const mark = () => box.querySelectorAll('button').forEach(b => b.classList.toggle('sel', !$('#inRoom').value.trim() && !$('#inCode').value.trim() && b.dataset.id === pick));
  $('#inRoom').oninput = $('#inCode').oninput = mark;
  mark();
  const go = () => {
    const name = $('#inName').value.trim();
    const err = $('#homeErr');
    if (!name) { err.textContent = 'Escribí tu nombre.'; err.classList.remove('hidden'); $('#inName').focus(); return; }
    const code = $('#inCode').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if ($('#inCode').value.trim() && code.length < 4) { err.textContent = 'El código tiene que tener al menos 4 letras o números.'; err.classList.remove('hidden'); return; }
    let room = code ? PRIV + code.toLowerCase() : (slug($('#inRoom').value) || pick);
    if (room.startsWith(PRIV) && !code) room = 'sala-' + room;   // nadie entra a una privada escribiendo el nombre
    cfg.name = name; saveCfg();
    enter(name, room).catch(e => {
      console.error(e);
      err.textContent = 'No se pudo entrar: ' + (e && e.message || e); err.classList.remove('hidden');
    });
  };
  $('#btnEnter').onclick = go;
  $('#btnCreate').onclick = () => { $('#inCode').value = newCode(); $('#inRoom').value = ''; mark(); go(); };
  $('#inName').onkeydown = $('#inRoom').onkeydown = $('#inCode').onkeydown = e => { if (e.key === 'Enter') go(); };
  setTimeout(watchRooms, 0);
  if (!navigator.mediaDevices || !window.RTCPeerConnection) {
    $('#homeErr').textContent = 'Este navegador no permite llamadas. Usá Chrome, Edge o Firefox actualizados.';
    $('#homeErr').classList.remove('hidden');
  }
})();

// desde la entrada: quién está en cada sala (pregunta a quien guarda la lista de cada una)
function watchRooms() {
  if (!window.Peer) return;
  const w = S.watch = new Peer(PFX + 'ver-' + rand(10), peerOpts());
  const show = (id, list) => {
    const el = document.querySelector(`.who[data-room="${id}"]`); if (!el) return;
    if (!list.length) { el.textContent = 'Vacía'; el.classList.remove('busy'); return; }
    el.textContent = `${list.length} · ` + list.map(m => m.name).join(', ');
    el.title = list.map(m => m.name).join('\n');
    el.classList.add('busy');
  };
  const pend = {};   // un solo reintento esperando por sala
  const again = (id, ms = 8000) => {
    if (pend[id]) return; pend[id] = true;
    setTimeout(() => { pend[id] = false; if (S.watch === w && !w.destroyed) peek(id); }, ms);
  };
  const peek = id => {
    if (w.destroyed || w.disconnected) return again(id);
    const c = w.connect(PFX + id + '-reg', { reliable: true });
    if (!c) return again(id);
    let got = false;
    let old = false;
    c.on('open', () => {
      c.send({ t: 'peek' });
      // la lista la tiene alguien con la página vieja (no entiende «peek»): se pregunta como antes,
      // presentándose un instante como «👀 mirando», y se corta apenas llega la lista
      setTimeout(() => { if (!got && c.open) { old = true; c.send({ t: 'hello', name: '👀 mirando' }); } }, 3000);
    });
    c.on('data', d => {
      if (!d || d.t !== 'list' || !Array.isArray(d.list)) return;
      got = true;
      show(id, d.list.filter(m => m.id !== w.id && !String(m.id).includes('-ver-')));
      if (old) { try { c.close(); } catch (e) {} }   // al cerrar se vuelve a preguntar en unos segundos
    });
    c.on('close', () => again(id, old ? 15000 : 8000));   // se fue quien tenía la lista (o era la vieja): se vuelve a preguntar
    setTimeout(() => {
      if (got) return;
      if (c.open) { const el = document.querySelector(`.who[data-room="${id}"]`); if (el) { el.textContent = 'Hay gente'; el.classList.add('busy'); } }
      try { c.close(); } catch (e) {}
    }, 9000);
  };
  w.on('open', () => ROOMS.forEach(([id]) => peek(id)));
  w.on('error', e => {
    const m = String(e.message || '').match(/salapy26-([a-z0-9-]+)-reg/);
    if (e.type === 'peer-unavailable' && m) { show(m[1], []); again(m[1]); }
  });
  w.on('disconnected', () => { if (!w.destroyed) setTimeout(() => !w.destroyed && w.reconnect(), 2000); });
}

async function enter(name, room) {
  try{ window.JPY_CONTAR && window.JPY_CONTAR('p'); }catch(e){}   // contador del panel del dueño
  if (S.watch) { try { S.watch.destroy(); } catch (e) {} S.watch = null; }
  S.name = name; S.room = room;
  $('#btnEnter').disabled = true;
  try { await audioStart(); }
  catch (e) {
    $('#btnEnter').disabled = false;
    if (e && e.name === 'NotAllowedError') throw new Error('hay que permitir el micrófono');
    throw e;
  }
  history.replaceState(null, '', location.pathname + '?sala=' + room);
  $('#home').classList.add('hidden');
  $('#room').classList.remove('hidden');
  const code = codeOf(room);
  const nice = code ? 'Sala privada' : (ROOMS.find(r => r[0] === room) || [0, room])[1];
  $('#roomName').textContent = nice;
  if (code) {
    $('#roomCode').classList.remove('hidden');
    $('#roomCode b').textContent = code;
    $('#roomCode').onclick = () => navigator.clipboard.writeText(code).then(() => toast('Código copiado: ' + code)).catch(() => {});
  }
  document.title = nice + ' · Salas de Voz';
  if (!navigator.mediaDevices.getDisplayMedia && !navigator.mediaDevices.getUserMedia) $('#btnShare').classList.add('hidden');
  S.local.set('mic', { sid: 'mic', kind: 'mic', stream: A.dest.stream, label: 'voz', calls: new Map() });
  renderBar(); render();
  netStart();
  mediaSession();
  muUI();
  sysMsg('Entraste a la sala.');
}

// la vista TV: no manda nada, solo recibe las pantallas (con su sonido) y, si se quiere, las voces
async function enterTv() {
  const p = new URLSearchParams(location.search);
  S.room = slug(p.get('sala')) || 'general';
  S.name = ('📺 TV' + (p.get('de') ? ' de ' + String(p.get('de')).trim() : '')).slice(0, 24);
  S.muted = true;
  document.body.classList.add('tv');
  $('#home').classList.add('hidden');
  $('#room').classList.remove('hidden');
  document.title = '📺 TV · Salas de Voz';
  $('#roomName').textContent = 'TV';
  const receiver = !!(navigator.presentation && navigator.presentation.receiver);
  document.body.insertAdjacentHTML('beforeend', `
    <div id="tvBar"><button id="tvVoices"></button><button id="tvFull">⛶ Pantalla completa</button></div>
    ${receiver ? '' : `<div id="tvHelp">📺 <b>Para verlo en la tele:</b> tocá el menú <b>⋮</b> de Chrome (arriba a la derecha) → <b>Transmitir, guardar y compartir</b> → <b>Transmitir…</b> → elegí tu Chromecast.
      Si aparece «Fuentes», elegí <b>«Transmitir pestaña»</b>. Así va la imagen y el sonido de lo que se comparte.<br>
      <button class="btn">Entendido</button></div>`}`);
  const paintVoices = () => { $('#tvVoices').textContent = tvVoices.on ? '🔊 Voces de la sala: sí' : '🔇 Voces de la sala: no'; };
  paintVoices();
  $('#tvVoices').onclick = () => { tvVoices.on = !tvVoices.on; paintVoices(); S.remote.forEach(applyVolume); };
  $('#tvFull').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); };
  if ($('#tvHelp')) $('#tvHelp button').onclick = () => $('#tvHelp').remove();
  // los botones de arriba se esconden solos; reaparecen al mover el mouse
  let hideT = 0;
  const wake = () => { $('#tvBar').classList.remove('hide'); clearTimeout(hideT); hideT = setTimeout(() => $('#tvBar').classList.add('hide'), 3500); };
  document.addEventListener('pointermove', wake); document.addEventListener('pointerdown', wake); wake();
  // al tocar en cualquier lado se destraban los videos que el navegador no dejó arrancar con sonido
  document.addEventListener('pointerdown', () => { document.querySelectorAll('video,audio').forEach(v => v.paused && v.play().catch(() => {})); A.ctx && A.ctx.resume().catch(() => {}); });
  try { A.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}   // solo para ver quién habla
  setInterval(talkTick, 120);
  render();
  netStart();
}

/* =====================================================================
   MICRÓFONO: RNNoise + corte de silencio
   ===================================================================== */
const A = { ctx: null, raw: null, src: null, rn: null, rnBin: null, rnReady: false, gate: null, an: null, dest: null, loop: false, open: false, lastLoud: 0, db: -100 };

async function audioStart() {
  A.ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000 });
  A.gate = A.ctx.createGain(); A.gate.gain.value = 0;
  A.an = A.ctx.createAnalyser(); A.an.fftSize = 1024;
  A.dest = A.ctx.createMediaStreamDestination();
  A.gate.connect(A.dest);
  await micOpen();
  // con «Automático», si ya hay un auricular conectado se elige según el modo
  if (!cfg.mic) { const id = await autoMicId(); if (id && id !== A.micId) await micOpen(id).catch(() => {}); }
  knownIns = await audioInputs();
  if (A.ctx.state === 'suspended') await A.ctx.resume();
  setInterval(gateTick, 20);
  setInterval(talkTick, 120);
  navigator.mediaDevices.addEventListener && navigator.mediaDevices.addEventListener('devicechange', onDevices);
}

// id: micrófono a usar en este momento (sin guardarlo); si no se pasa, el elegido en Ajustes
async function micOpen(id = cfg.mic) {
  const want = { echoCancellation: true, noiseSuppression: cfg.ns === 'nav', autoGainControl: true, channelCount: 1 };
  let raw;
  try { raw = await navigator.mediaDevices.getUserMedia({ audio: id ? { ...want, deviceId: { exact: id } } : want }); }
  catch (e) {
    if (!id || e.name === 'NotAllowedError') throw e;
    if (id === cfg.mic) { cfg.mic = ''; saveCfg(); }   // el micrófono elegido ya no está: se usa el normal
    raw = await navigator.mediaDevices.getUserMedia({ audio: want });
  }
  if (A.raw) A.raw.getTracks().forEach(t => t.stop());
  A.raw = raw;
  const tr = raw.getAudioTracks()[0];
  A.micId = tr && tr.getSettings ? tr.getSettings().deviceId : '';
  A.micLabel = tr ? tr.label : '';
  await micWire();
  // si la app está minimizada en el celular, se manda directo el micrófono nuevo
  if (typeof bgRaw !== 'undefined' && bgRaw && tr) { tr.enabled = !S.muted; micSenders().forEach(s => s.replaceTrack(tr).catch(() => {})); }
}

/* ---------------- auriculares (Bluetooth o con cable) ---------------- */
const HEADSET = /bluetooth|headset|hands-?free|auricular|airpods|buds|headphone|\bbt\b/i;
let knownIns = null;
const audioInputs = async () => {
  try {
    return (await navigator.mediaDevices.enumerateDevices())
      .filter(d => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications');
  } catch (e) { return []; }
};
// con «Automático»: auricular conectado → su micrófono (modo «both») o el del celular (modo «listen»)
async function autoMicId(list) {
  const ins = list || await audioInputs();
  const head = ins.find(d => HEADSET.test(d.label));
  if (!head) return '';
  if (cfg.btMode === 'listen') { const phone = ins.find(d => !HEADSET.test(d.label)); return phone ? phone.deviceId : ''; }
  return head.deviceId;
}
async function onDevices() {
  fillMics();
  if (!A.ctx || !S.me || S.left) return;
  const ins = await audioInputs();
  const prev = knownIns || [];
  knownIns = ins;
  const added = ins.filter(d => !prev.some(p => p.deviceId === d.deviceId));
  const removed = prev.filter(p => !ins.some(d => d.deviceId === p.deviceId));
  const head = added.find(d => HEADSET.test(d.label));
  const lostMine = removed.some(d => d.deviceId === A.micId);
  if (cfg.mic && !lostMine) return;   // eligió un micrófono fijo en Ajustes y sigue conectado
  try {
    if (head) {
      await micOpen(await autoMicId(ins));
      toast(cfg.btMode === 'listen'
        ? `🎧 Se conectó «${head.label}»: escuchás por el auricular y hablás con el micrófono del celular.`
        : `🎧 Se conectó «${head.label}»: hablás y escuchás por el auricular.`, 6000);
    } else if (lostMine || removed.some(d => HEADSET.test(d.label))) {
      await micOpen(await autoMicId(ins));
      toast('Se desconectó el auricular: ahora usás el micrófono y el altavoz del aparato.', 6000);
    }
  } catch (e) { toast('No se pudo cambiar el micrófono: ' + e.message); }
  fillMics();
}

/* ---------------- por dónde se escucha ---------------- */
const canSink = 'setSinkId' in HTMLMediaElement.prototype;
function applySink(el) { if (canSink && el && cfg.out && !TV) el.setSinkId(cfg.out).catch(() => {}); }
function applySinkAll() {
  S.remote.forEach(r => r.el && (canSink ? r.el.setSinkId(cfg.out || '').catch(() => {}) : 0));
  if (A.ctx && A.ctx.setSinkId) A.ctx.setSinkId(cfg.out || '').catch(() => {});
}

async function micWire() {
  try { A.src && A.src.disconnect(); } catch (e) {}
  if (A.rn) { try { A.rn.disconnect(); A.rn.destroy(); } catch (e) {} A.rn = null; }
  A.src = A.ctx.createMediaStreamSource(A.raw);
  let out = A.src;
  if (cfg.ns === 'ia') {
    try {
      if (!A.rnReady) {
        A.rnBin = await loadRnnoise({ url: 'vendor/rnnoise.wasm', simdUrl: 'vendor/rnnoise_simd.wasm' });
        await A.ctx.audioWorklet.addModule('vendor/rnnoise-worklet.js');
        A.rnReady = true;
      }
      A.rn = new RnnoiseWorkletNode(A.ctx, { wasmBinary: A.rnBin, maxChannels: 1 });
      A.src.connect(A.rn); out = A.rn;
    } catch (e) {
      console.warn('RNNoise no cargó', e);
      toast('No se pudo activar el quitado de ruido inteligente; se usa el del navegador.');
    }
  }
  out.connect(A.an); out.connect(A.gate);
}

const levelDb = (an, buf) => {
  an.getFloatTimeDomainData(buf);
  let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
  return 10 * Math.log10(s / buf.length + 1e-12);
};
const gBuf = new Float32Array(1024);
function gateTick() {
  if (!A.an) return;
  const now = performance.now();
  A.db = levelDb(A.an, gBuf);
  if (A.db > cfg.gate) { A.lastLoud = now; A.open = true; }
  else if (A.open && now - A.lastLoud > 700) A.open = false;   // espera un poco para no cortar el final de las palabras
  const on = A.open && !S.muted;
  const t = A.ctx.currentTime;
  A.gate.gain.setTargetAtTime(on ? 1 : 0, t, on ? 0.004 : 0.12);
  if (dlgOpen) {
    const pct = v => Math.max(0, Math.min(100, (v + 90) / 70 * 100));
    $('#meter i').style.width = pct(A.db) + '%';
    $('#meter i').style.background = A.db > cfg.gate ? 'var(--green)' : '#4e5058';
    $('#meter b').style.left = pct(cfg.gate) + '%';
  }
}

/* quién está hablando: brillo verde en su cuadro y en la lista */
const tBuf = new Float32Array(1024);
const talking = new Map();
function talkTick() {
  const set = (id, on) => {
    if (talking.get(id) === on) return; talking.set(id, on);
    document.querySelectorAll(`[data-talk="${CSS.escape(id)}"]`).forEach(el => el.classList.toggle('talk', on));
  };
  set('me', A.open && !S.muted);
  S.remote.forEach(r => { if (r.kind === 'mic' && r.an) set(r.peer, levelDb(r.an, tBuf) > -55); });
}

function setMuted(v) {
  S.muted = v;
  A.dest.stream.getAudioTracks().forEach(t => t.enabled = !v);
  if (bgRaw && A.raw) A.raw.getAudioTracks().forEach(t => t.enabled = !v);
  mediaMic();
  broadcast({ t: 'state', muted: S.muted, deaf: S.deaf });
  renderBar(); renderMembers();
}
function setDeaf(v) {
  S.deaf = v;
  if (v) { S.wasMuted = S.muted; setMuted(true); } else setMuted(!!S.wasMuted);
  S.remote.forEach(applyVolume);
  broadcast({ t: 'state', muted: S.muted, deaf: S.deaf });
  muVol();
  renderBar(); renderMembers();
}
// volumen de 0 a 200 % (como Discord): hasta 100 lo hace el reproductor; más arriba el sonido pasa por
// un amplificador del AudioContext y el reproductor queda mudo (sigue conectado para que Chrome reciba el sonido)
const VOL_MAX = 200;
function applyVolume(r) {
  if (!r.el) return;
  const off = S.deaf || (TV && r.kind === 'mic' && !tvVoices.on);
  const v = Math.max(0, Math.min(VOL_MAX, r.kind === 'mic' ? (cfg.vols[r.peerName || ''] ?? 100) : (r.vol ?? 100)));
  if (v > 100 && !r.boost && A.ctx && r.stream.getAudioTracks().length) {
    try {
      const gain = A.ctx.createGain(); gain.gain.value = 0;
      A.ctx.createMediaStreamSource(r.stream).connect(gain).connect(A.ctx.destination);
      r.boost = gain;
      if (A.ctx.setSinkId && cfg.out && !TV) A.ctx.setSinkId(cfg.out).catch(() => {});
      if (A.ctx.state === 'suspended') A.ctx.resume().catch(() => {});
    } catch (e) {}
  }
  const boosted = v > 100 && !!r.boost;
  r.el.muted = off || boosted;
  r.el.volume = boosted ? 1 : v / 100;
  if (r.boost) r.boost.gain.setTargetAtTime(boosted && !off ? v / 100 : 0, A.ctx.currentTime, 0.02);
}
// la etiqueta «150 %» al lado de cada barrita de volumen; doble clic vuelve a 100 %
function volInput(value, label, onChange) {
  const w = document.createElement('span'); w.className = 'volctl';
  w.innerHTML = `<input type="range" min="0" max="${VOL_MAX}" step="5" value="${value}" aria-label="${esc(label)}"><small>${value}%</small>`;
  const inp = w.querySelector('input'), pct = w.querySelector('small');
  const set = v => { inp.value = v; pct.textContent = v + '%'; pct.classList.toggle('hot', v > 100); onChange(v); };
  pct.classList.toggle('hot', value > 100);
  inp.oninput = () => set(+inp.value);
  inp.ondblclick = () => set(100);
  inp.title = 'Doble clic: volver a 100 %';
  return w;
}

/* =====================================================================
   RED: lista de la sala + conexiones con cada uno
   ===================================================================== */
const peerOpts = () => ({ config: { iceServers: window.ICE_SERVERS }, debug: 1 });

function netStart() {
  netState('Conectando…');
  const me = S.me = new Peer(PFX + S.room + '-' + rand(8), peerOpts());
  me.on('open', () => { netState('Conectado', true); joinRegistry(); });
  me.on('connection', setupConn);
  me.on('call', onCall);
  me.on('disconnected', () => {
    if (S.left) return;
    netState('Reconectando…');
    setTimeout(() => { if (!me.destroyed && me.disconnected) me.reconnect(); }, 1500);
  });
  me.on('error', e => {
    if (e.type === 'peer-unavailable') {
      const who = String(e.message || '').match(/salapy26-[a-z0-9-]+/);
      if (who && who[0] === regId()) { if (S.regConn) { const c = S.regConn; S.regConn = null; try { c.close(); } catch (x) {} } becomeRegistry(); }
      else if (who) S.pending.delete(who[0]);
      return;
    }
    console.warn('peer', e.type, e);
    if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) netState('Sin conexión con el servidor, reintentando…');
  });
  // aviso de vida a la lista y reintento con los que faltan
  setInterval(() => {
    if (S.regConn && S.regConn.open) try { S.regConn.send({ t: 'ping', c: performance.now() }); } catch (e) {}
    onList(S.roster);
  }, 4000);
}

function joinRegistry() {
  if (S.left || !S.me || S.me.destroyed) return;
  clearTimeout(S.regTimer);
  if (S.regConn) { const old = S.regConn; S.regConn = null; try { old.close(); } catch (e) {} }
  const c = S.me.connect(regId(), { reliable: true });
  if (!c) return;
  S.regConn = c;
  let opened = false;
  c.on('open', () => { opened = true; c.send({ t: 'hello', name: S.name, mus: muWants(), mu: muCarry() }); muClockStart(); });
  c.on('data', d => {
    if (!d) return;
    if (d.t === 'list') onList(d.list);
    else if (d.t === 'mu') onMu(d.st);
    else if (d.t === 'pong') onPong(d);
  });
  c.on('close', () => {
    if (S.regConn !== c || S.left) return;
    S.regConn = null;
    // se fue quien tenía la lista: alguien la toma (al azar para no chocar)
    S.regTimer = setTimeout(becomeRegistry, 300 + Math.random() * 1500);
  });
  setTimeout(() => { if (!opened && S.regConn === c) { S.regConn = null; try { c.close(); } catch (e) {} becomeRegistry(); } }, 9000);
}

function becomeRegistry() {
  if (S.left) return;
  if (S.reg && !S.reg.destroyed) return joinRegistry();
  const r = S.reg = new Peer(regId(), peerOpts());
  const members = new Map();
  const watchers = new Set();   // los que miran desde la entrada quién está, sin entrar
  const send = () => {
    const list = [...members].map(([id, m]) => ({ id, name: m.name }));
    members.forEach(m => { try { m.conn.open && m.conn.send({ t: 'list', list }); } catch (e) {} });
    watchers.forEach(c => { try { c.open && c.send({ t: 'list', list }); } catch (e) {} });
  };
  r.on('open', () => joinRegistry());
  r.on('error', e => {
    if (e.type === 'unavailable-id') {   // otro ya la tomó
      clearInterval(r._iv); clearInterval(r._iv3); r.destroy(); if (S.reg === r) S.reg = null;
      setTimeout(joinRegistry, 300 + Math.random() * 700);
    } else console.warn('lista', e.type);
  });
  r.on('disconnected', () => { if (!r.destroyed) setTimeout(() => { if (!r.destroyed && r.disconnected) r.reconnect(); }, 1500); });
  const mu = muRegistry(members);
  r.on('connection', c => {
    c.on('data', d => {
      if (!d) return;
      if (d.t === 'hello') {
        const name = String(d.name || '?').slice(0, 24);
        members.set(c.peer, { name, conn: c, seen: Date.now(), mus: d.mus !== false && !isTvName(name) });
        send(); mu.hello(c, d.mu);
      }
      else if (d.t === 'peek') { watchers.add(c); c.send({ t: 'list', list: [...members].map(([id, m]) => ({ id, name: m.name })) }); }
      else {
        const m = members.get(c.peer); if (m) m.seen = Date.now();
        if (d.t === 'ping' && d.c) { try { c.send({ t: 'pong', c: d.c, s: performance.now() }); } catch (e) {} }
        else if (d.t === 'mcmd' && m) mu.cmd(d, m, c.peer);
      }
    });
    c.on('close', () => { watchers.delete(c); const m = members.get(c.peer); if (m && m.conn === c) { members.delete(c.peer); send(); mu.check(); } });
  });
  r._iv3 = setInterval(mu.check, 500);
  r._iv = setInterval(() => {
    let ch = false;
    members.forEach((m, id) => { if (Date.now() - m.seen > 15000) { members.delete(id); try { m.conn.close(); } catch (e) {} ch = true; } });
    if (ch) send();
  }, 5000);
}

function onList(list) {
  if (!Array.isArray(list) || !S.me || !S.me.id) return;
  const changed = JSON.stringify(list) !== JSON.stringify(S.roster);
  S.roster = list;
  list.forEach(m => {
    if (m.id === S.me.id || S.peers.has(m.id)) return;
    if (S.me.id < m.id) return;                       // conecta el de id mayor
    const t = S.pending.get(m.id);
    if (t && Date.now() - t < 12000) return;
    S.pending.set(m.id, Date.now());
    const c = S.me.connect(m.id, { reliable: true });
    if (c) setupConn(c);
  });
  if (changed) renderMembers();
}

function setupConn(c) {
  c.on('open', () => {
    S.pending.delete(c.peer);
    const old = S.peers.get(c.peer);
    if (old && old.conn !== c && old.conn.open) {
      // conexión doble: las dos puntas se quedan con la de id más chico
      if (c.connectionId > old.conn.connectionId) { c.close(); return; }
      old.conn.close();
    }
    const fromList = S.roster.find(m => m.id === c.peer);
    const p = old || { id: c.peer, name: fromList ? fromList.name : '…', muted: false, deaf: false };
    p.conn = c;
    S.peers.set(c.peer, p);
    c.send({ t: 'hi', name: S.name, muted: S.muted, deaf: S.deaf });
    // le mando mis transmisiones: voz y cada pantalla
    S.local.forEach(ls => callStream(c.peer, ls));
    if (!old) sysMsg(`${p.name} entró a la sala.`);
    render();
  });
  c.on('data', d => onData(c.peer, d));
  c.on('close', () => { const p = S.peers.get(c.peer); if (p && p.conn === c) dropPeer(c.peer); });
  c.on('error', e => console.warn('conn', e));
}

function dropPeer(id) {
  const p = S.peers.get(id);
  S.peers.delete(id); S.pending.delete(id);
  S.local.forEach(ls => { const call = ls.calls.get(id); if (call) { ls.calls.delete(id); try { call.close(); } catch (e) {} } });
  [...S.remote.values()].filter(r => r.peer === id).forEach(r => removeRemote(r.key));
  if (p) sysMsg(`${p.name} salió de la sala.`);
  render();
}

function broadcast(msg) { S.peers.forEach(p => { try { p.conn && p.conn.open && p.conn.send(msg); } catch (e) {} }); }

function onData(from, d) {
  if (!d || typeof d !== 'object') return;
  const p = S.peers.get(from);
  switch (d.t) {
    case 'hi':
      if (p) { p.name = String(d.name || '?').slice(0, 24); p.muted = !!d.muted; p.deaf = !!d.deaf; }
      S.remote.forEach(r => { if (r.peer === from) { r.peerName = p && p.name; applyVolume(r); } });
      render(); break;
    case 'state':
      if (p) { p.muted = !!d.muted; p.deaf = !!d.deaf; renderMembers(); renderTiles(); } break;
    case 'unshare':
      removeRemote(from + '|' + d.sid); break;
    case 'sub':
      showSub(from + '|' + d.sid, d.seg | 0, String(d.text || '').slice(0, 400), !!d.pend); break;
    case 'chat':
      addMsg(p ? p.name : '?', String(d.text || '').slice(0, 500)); break;
    case 'pause': {
      const ls = S.local.get(d.sid); if (!ls || ls.kind !== 'screen') break;
      ls.paused = ls.paused || new Set();
      if (d.on) ls.paused.add(from); else ls.paused.delete(from);
      applyPause(ls, from);
      break;
    }
  }
}

/* ---------------- llamadas (una por transmisión) ---------------- */
function callStream(pid, ls) {
  if (!S.me || !ls.stream) return;
  const old = ls.calls.get(pid); if (old) { try { old.close(); } catch (e) {} }
  const kbps = ls.kind === 'screen' ? qual(ls.q).kbps : 0;
  const call = S.me.call(pid, ls.stream, {
    metadata: { kind: ls.kind, sid: ls.sid, label: ls.label, audio: ls.stream.getAudioTracks().length > 0, kbps },
    sdpTransform: sdp => sdpBoost(sdp, kbps, ls.kind === 'screen'),
  });
  if (!call) return;
  ls.calls.set(pid, call);
  const pc = call.peerConnection;
  if (pc) pc.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'connected') { tune(pc, ls, pid); applyPause(ls, pid); } });
  // si la voz se corta sola (por ejemplo, el celular cambió de wifi a datos) y el amigo sigue en la sala, se vuelve a llamar
  const again = () => setTimeout(() => {
    const p = S.peers.get(pid);
    if (ls.kind === 'mic' && S.local.get(ls.sid) === ls && p && p.conn && p.conn.open && !S.left && (!ls.calls.get(pid) || ls.calls.get(pid) === call)) callStream(pid, ls);
  }, 2500);
  if (pc) pc.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'failed') again(); });
  call.on('close', () => { if (ls.calls.get(pid) === call) { ls.calls.delete(pid); again(); } });
  call.on('error', e => console.warn('call', e));
}

// calidad de las pantallas y su sonido; la voz siempre con prioridad alta y la pantalla baja.
// S.vcap[amigo] (0,1–1) baja la velocidad de mis pantallas para ese amigo cuando la voz se corta.
function tune(pc, ls, pid) {
  const q = qual(ls.q);
  const f = ls.kind === 'screen' ? (S.vcap[pid] ?? 1) : 1;
  pc.getSenders().forEach(s => {
    const kind = s.track ? s.track.kind : (s._orig && s._orig.kind);
    if (!kind) return;
    const p = s.getParameters(); if (!p.encodings || !p.encodings.length) p.encodings = [{}];
    const e = p.encodings[0];
    if (kind === 'video') {
      e.maxBitrate = Math.max(300, Math.round(q.kbps * f)) * 1000;
      e.maxFramerate = f < 0.5 ? Math.min(q.fps, 30) : q.fps;
      e.scaleResolutionDownBy = 1;
      e.priority = e.networkPriority = 'low';
      p.degradationPreference = ls.hint === 'detail' ? 'maintain-resolution' : 'balanced';
    } else if (ls.kind === 'screen') {
      e.maxBitrate = (f < 0.5 ? 64 : 128) * 1000;
      e.priority = e.networkPriority = 'low';
    } else {
      e.maxBitrate = 64_000;
      e.priority = e.networkPriority = 'high';   // la voz primero
    }
    s.setParameters(p).catch(() => {});
  });
}

// Si la voz con un amigo se corta (sonido perdido o con demoras) mientras comparto, bajo la calidad
// de mis pantallas para ese amigo; cuando se normaliza la subo de a poco.
const voiceBad = p => (p.loss || 0) > 2 || (p.jitter || 0) > 45 || (p.outLoss || 0) > 2 || (p.outJitter || 0) > 45;
function voiceGuard() {
  const sharing = [...S.local.values()].some(l => l.kind === 'screen');
  if (!sharing || cfg.voiceFirst === false) { if (Object.keys(S.vcap).length) { S.vcap = {}; S.peers.forEach((p, id) => applyCaps(id)); } return; }
  // si a mí me llega cortada la voz de cualquiera, puede ser que mi subida esté llena (Wi-Fi): bajo para todos
  const mine = [...S.peers.values()].some(p => (p.loss || 0) > 2 || (p.jitter || 0) > 45);
  S.peers.forEach((p, id) => {
    const old = S.vcap[id] ?? 1;
    const f = (voiceBad(p) || mine) ? Math.max(0.1, old * 0.6) : Math.min(1, old + 0.08);
    if (Math.abs(f - old) > 0.02) { S.vcap[id] = f; applyCaps(id); }
  });
}
function applyCaps(pid) {
  S.local.forEach(ls => {
    if (ls.kind !== 'screen') return;
    const c = ls.calls.get(pid), pc = c && c.peerConnection;
    if (pc && pc.connectionState === 'connected') tune(pc, ls, pid);
  });
}

// un amigo ocultó una de mis pantallas: dejo de mandársela (imagen y sonido) hasta que la vuelva a mostrar
function applyPause(ls, pid) {
  const c = ls.calls.get(pid), pc = c && c.peerConnection; if (!pc) return;
  const off = !!(ls.paused && ls.paused.has(pid));
  pc.getSenders().forEach(s => {
    if (s.track) s._orig = s.track;
    if (!s._orig) return;
    const want = off ? null : s._orig;
    if (s.track !== want) s.replaceTrack(want).catch(() => {});
  });
}

// ocultar / mostrar una pantalla de otro
function hideScreen(key, on) {
  if (on) S.hidden.add(key); else S.hidden.delete(key);
  const [peer, sid] = key.split('|');
  const p = S.peers.get(peer);
  try { p && p.conn && p.conn.open && p.conn.send({ t: 'pause', sid, on }); } catch (e) {}
  if (S.focus === key) S.focus = '';
  renderTiles();
}

// arranca la imagen con buena velocidad desde el principio (si no, empieza borrosa unos segundos)
// y manda el sonido de la pantalla en estéreo
function sdpBoost(sdp, kbps, stereo) {
  if (!kbps) return sdp;
  const lines = sdp.split('\r\n'), pts = {}, out = [];
  lines.forEach(l => { const m = l.match(/^a=rtpmap:(\d+) ([\w-]+)\//); if (m) pts[m[1]] = m[2].toUpperCase(); });
  const hasFmtp = new Set(lines.filter(l => l.startsWith('a=fmtp:')).map(l => l.slice(7).split(' ')[0]));
  const bw = `x-google-start-bitrate=${Math.round(kbps * 0.6)};x-google-min-bitrate=${Math.round(kbps * 0.15)};x-google-max-bitrate=${kbps}`;
  const vid = ['VP8', 'VP9', 'H264', 'AV1'];
  let sect = '';
  for (const l of lines) {
    if (l.startsWith('m=')) sect = l.slice(2).split(' ')[0];
    let m = l.match(/^a=fmtp:(\d+) (.*)$/);
    if (m && sect === 'video' && vid.includes(pts[m[1]]) && !/x-google-max-bitrate/.test(l)) { out.push(l + ';' + bw); continue; }
    if (m && sect === 'audio' && stereo && pts[m[1]] === 'OPUS') {
      out.push(l.replace(/;?(stereo|sprop-stereo|maxaveragebitrate)=\d+/g, '') + ';stereo=1;sprop-stereo=1;maxaveragebitrate=128000'); continue;
    }
    out.push(l);
    m = l.match(/^a=rtpmap:(\d+) ([\w-]+)\//);
    if (m && sect === 'video' && vid.includes(pts[m[1]]) && !hasFmtp.has(m[1])) out.push(`a=fmtp:${m[1]} ${bw}`);
  }
  return out.join('\r\n');
}

function onCall(call) {
  const md = call.metadata || {};
  const sid = String(md.sid || 'mic');
  const key = call.peer + '|' + sid;
  const kbps = md.kind === 'screen' ? Math.min(20000, Math.max(0, md.kbps | 0)) : 0;
  call.answer(undefined, { sdpTransform: sdp => sdpBoost(sdp, kbps, md.kind === 'screen') });
  let done = false;
  call.on('stream', st => {
    if (md.kind === 'screen' && !st.getVideoTracks().length) return;   // espera a que llegue la imagen
    if (done) return; done = true;
    addRemote(key, call, md, st);
  });
  call.on('close', () => { const r = S.remote.get(key); if (r && r.call === call) removeRemote(key); });
  call.on('error', e => console.warn('call', e));
}

function addRemote(key, call, md, st) {
  removeRemote(key, true);
  const [peer, sid] = key.split('|');
  const p = S.peers.get(peer);
  const r = { key, peer, sid, kind: md.kind === 'screen' ? 'screen' : 'mic', stream: st, call, label: String(md.label || 'Pantalla').slice(0, 40), hasAudio: !!md.audio, peerName: p && p.name, vol: 100 };
  if (r.kind === 'mic') {
    r.el = new Audio(); r.el.autoplay = true; r.el.srcObject = st; applySink(r.el);
    r.el.play().catch(() => { if (!TV) toast('Tocá la pantalla para escuchar a los demás.'); });
    try { const src = A.ctx.createMediaStreamSource(st); r.an = A.ctx.createAnalyser(); r.an.fftSize = 1024; src.connect(r.an); } catch (e) {}
  } else {
    sysMsg(`${p ? p.name : 'Alguien'} compartió ${r.label.toLowerCase()}.`);
    // si la tenía oculta (por ejemplo, se reconectó), se le vuelve a pedir que no la mande
    if (S.hidden.has(key)) try { p && p.conn.open && p.conn.send({ t: 'pause', sid, on: true }); } catch (e) {}
  }
  S.remote.set(key, r);
  applyVolume(r);
  renderTiles(); renderMembers();
}

function removeRemote(key, quiet) {
  const r = S.remote.get(key); if (!r) return;
  S.remote.delete(key);
  try { r.call && r.call.close(); } catch (e) {}
  if (r.el) { r.el.pause(); r.el.srcObject = null; }
  if (r.boost) { try { r.boost.disconnect(); } catch (e) {} r.boost = null; }
  if (S.focus === key) S.focus = '';
  subLines.delete(key);
  if (!quiet) { renderTiles(); renderMembers(); }
}

/* =====================================================================
   COMPARTIR PANTALLA (varias a la vez)
   ===================================================================== */
async function shareScreen() {
  // el traductor de Chrome necesita un toque del usuario para bajarse la primera vez
  if (cfg.autoSub) chromeTranslator(cfg.subLang === 'multi' ? 'en' : cfg.subLang);
  let st;
  const qk = cfg.res, q = qual(qk);
  // el sonido de toda la PC se puede capturar una sola vez: si otra pantalla mía ya lo manda, esta no lo pide
  const sysAudioBusy = [...S.local.values()].some(l => l.kind === 'screen' && l.stream.getAudioTracks().length &&
    (l.stream.getVideoTracks()[0] || { getSettings: () => ({}) }).getSettings().displaySurface === 'monitor');
  const opts = audio => ({
    video: { frameRate: { ideal: q.fps, max: q.fps }, width: { ideal: q.w, max: q.w }, height: { ideal: q.h, max: q.h } },
    audio: audio ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: tvOn(), restrictOwnAudio: true } : false,
    systemAudio: sysAudioBusy ? 'exclude' : 'include', selfBrowserSurface: 'exclude', surfaceSwitching: 'include', monitorTypeSurfaces: 'include',
  });
  try {
    st = await navigator.mediaDevices.getDisplayMedia(opts(true));
  } catch (e) {
    if (!e || e.name === 'NotAllowedError') return;   // canceló el cuadro de Chrome
    // a veces Chrome no deja capturar sonido otra vez: se comparte la imagen sin sonido
    try { st = await navigator.mediaDevices.getDisplayMedia(opts(false)); toast('Esta pantalla se comparte sin sonido (el sonido ya lo manda otra pantalla tuya).', 6000); }
    catch (e2) { if (e2 && e2.name !== 'NotAllowedError') toast('No se pudo compartir: ' + (e2.message || e.message) + '. Tocá de nuevo el botón de pantalla.', 7000); return; }
  }
  const v = st.getVideoTracks()[0];
  const surf = v && v.getSettings ? v.getSettings().displaySurface : '';
  const ls = addShare(st, surf === 'browser' ? 'Pestaña ' : surf === 'window' ? 'Ventana ' : 'Pantalla ', qk);
  if (!st.getAudioTracks().length && !sysAudioBusy) toast('Se comparte sin sonido. Para compartir el sonido elegí una pestaña o «Toda la pantalla» y marcá «Compartir audio».', 7000);
  shareHint(ls);
}

// una pantalla o dispositivo nuevo: se manda a todos y se muestra (cada uno viaja en su propia llamada)
function addShare(st, kindLabel, qk) {
  const v = st.getVideoTracks()[0];
  if (v) v.contentHint = cfg.quality === 'detail' ? 'detail' : 'motion';
  S.shares++;
  const ls = { sid: 's' + rand(6), kind: 'screen', stream: st, label: kindLabel + S.shares, calls: new Map(), sub: null, q: qk, hint: cfg.quality };
  S.local.set(ls.sid, ls);
  if (v) v.addEventListener('ended', () => stopShare(ls.sid));
  S.peers.forEach((p, id) => callStream(id, ls));
  S.focus = '';   // se ven todas las pantallas juntas en cuadrícula
  if (st.getAudioTracks().length && cfg.autoSub) startSubs(ls);
  renderBar(); renderTiles(); renderMembers();
  return ls;
}
function shareHint(ls) {
  if ([...S.local.values()].filter(l => l.kind === 'screen').length !== 1) return;
  setTimeout(() => toast('¿Querés compartir otra cosa a la vez? Tocá de nuevo el botón de pantalla (+).', 6000), ls.stream.getAudioTracks().length ? 0 : 7500);
}

/* ---------------- 📹 compartir un dispositivo: capturadora USB (consola, deco, HDMI) o cámara ----------------
   Como «Compartir dispositivo» de Discord: la imagen sale de una entrada de video y el sonido de su entrada
   de audio (la capturadora suele traer las dos, con el mismo grupo o un nombre parecido). */
const CAPTURE = /usb video|capture|captura|cam link|hdmi|elgato|avermedia|digital audio interface|ezcap|uvc|game/i;
const dev = { prev: null, meter: null, iv: 0 };
function devPreviewStop() {
  clearInterval(dev.iv);
  if (dev.prev) dev.prev.getTracks().forEach(t => t.stop());
  if (dev.meter) { try { dev.meter.ctx.close(); } catch (e) {} }
  dev.prev = dev.meter = null;
  $('#devPrev').srcObject = null;
  $('#devMeter i').style.width = '0';
}
async function devList() {
  let all = await navigator.mediaDevices.enumerateDevices();
  // sin permiso de cámara los nombres vienen vacíos: se pide una vez para poder mostrarlos
  if (all.some(d => d.kind === 'videoinput' && !d.label)) {
    try { (await navigator.mediaDevices.getUserMedia({ video: true })).getTracks().forEach(t => t.stop()); } catch (e) {}
    all = await navigator.mediaDevices.enumerateDevices();
  }
  return all;
}
function devAudioFor(vid, all) {
  const v = all.find(d => d.deviceId === vid);
  const ins = all.filter(d => d.kind === 'audioinput' && d.deviceId !== 'default' && d.deviceId !== 'communications');
  if (!v) return '';
  const same = ins.find(a => a.groupId && a.groupId === v.groupId);
  if (same) return same.deviceId;
  if (CAPTURE.test(v.label)) { const c = ins.find(a => CAPTURE.test(a.label) && a.deviceId !== A.micId); if (c) return c.deviceId; }
  return '';
}
// abre la capturadora en su mejor modo panorámico (16:9) hasta la calidad elegida en Ajustes:
// muchas capturadoras arrancan en 640×480 (4:3) si no se les pide un tamaño exacto
async function devOpen(vid, aid, q, forShare) {
  const st = await navigator.mediaDevices.getUserMedia({
    video: { deviceId: { exact: vid }, width: { ideal: q.w }, height: { ideal: q.h }, aspectRatio: { ideal: 16 / 9 }, frameRate: { ideal: q.fps } },
    audio: aid ? { deviceId: { exact: aid }, echoCancellation: false, noiseSuppression: false, autoGainControl: false, ...(forShare ? { channelCount: { ideal: 2 }, sampleRate: { ideal: 48000 } } : {}) } : false,
  });
  const v = st.getVideoTracks()[0];
  if (v) await devBestMode(v, q);
  return st;
}
async function devBestMode(v, q) {
  const wide = s => s.width && s.height && Math.abs(s.width / s.height - 16 / 9) < 0.05;
  let s = v.getSettings();
  if (wide(s) && s.width >= Math.min(q.w, 1920)) return;
  const caps = v.getCapabilities ? v.getCapabilities() : {};
  const maxW = (caps.width && caps.width.max) || 1920, maxH = (caps.height && caps.height.max) || 1080;
  const modes = [[q.w, q.h], [1920, 1080], [1600, 900], [1280, 720], [960, 540], [854, 480]]
    .filter(([w, h], i, a) => w <= q.w && w <= maxW && h <= maxH && a.findIndex(m => m[0] === w) === i);
  // primero un modo propio de la capturadora (sin estirar); si no tiene, uno escalado por el navegador
  for (const resizeMode of ['none', 'crop-and-scale']) {
    for (const [w, h] of modes) {
      try {
        await v.applyConstraints({ width: { exact: w }, height: { exact: h }, frameRate: { ideal: q.fps }, resizeMode });
        if (wide(v.getSettings())) return;
      } catch (e) {}
    }
  }
}
const devInfo = st => { const s = (st.getVideoTracks()[0] || { getSettings: () => ({}) }).getSettings(); return s.width ? `${s.width}×${s.height}${s.frameRate ? ' · ' + Math.round(s.frameRate) + ' fps' : ''}` : ''; };

async function devPreview() {
  devPreviewStop();
  const vid = $('#devVideo').value, aid = $('#devAudio').value;
  if (!vid) return;
  $('#devInfo').textContent = 'Abriendo…';
  try { dev.prev = await devOpen(vid, aid, qual(cfg.res)); }
  catch (e) { $('#devInfo').textContent = ''; toast('No se pudo abrir ese dispositivo: ' + (e.message || e.name) + '. Fijate que no lo esté usando otro programa (OBS, Discord…).', 8000); return; }
  $('#devPrev').srcObject = dev.prev;
  const s = dev.prev.getVideoTracks()[0].getSettings();
  $('#devInfo').textContent = 'Se va a ver en ' + devInfo(dev.prev) + (s.width && s.width / s.height < 1.5 ? ' (4:3: esta capturadora no ofrece pantalla ancha)' : '');
  if (dev.prev.getAudioTracks().length) {
    // barrita que se mueve si llega sonido del dispositivo
    const ctx = new AudioContext(), an = ctx.createAnalyser(), buf = new Float32Array(1024);
    an.fftSize = 1024; ctx.createMediaStreamSource(dev.prev).connect(an);
    dev.meter = { ctx };
    dev.iv = setInterval(() => { $('#devMeter i').style.width = Math.max(0, Math.min(100, (levelDb(an, buf) + 70) * 1.6)) + '%'; }, 80);
  }
}
async function openDevice() {
  let all;
  try { all = await devList(); } catch (e) { toast('Este navegador no deja usar dispositivos de video.'); return; }
  const vids = all.filter(d => d.kind === 'videoinput');
  if (!vids.length) { toast('No encontré ninguna capturadora ni cámara. Conectala por USB y volvé a intentar.', 7000); return; }
  const auds = all.filter(d => d.kind === 'audioinput' && d.deviceId !== 'default' && d.deviceId !== 'communications');
  const vSel = $('#devVideo'), aSel = $('#devAudio');
  vSel.innerHTML = vids.map((d, i) => `<option value="${esc(d.deviceId)}">${esc(d.label || 'Dispositivo de video ' + (i + 1))}</option>`).join('');
  aSel.innerHTML = '<option value="">Sin sonido</option>' + auds.map((d, i) => `<option value="${esc(d.deviceId)}">${esc(d.label || 'Entrada de sonido ' + (i + 1))}${d.deviceId === A.micId ? ' (tu micrófono)' : ''}</option>`).join('');
  // la última que se usó; si no, la que parece capturadora
  const pick = vids.find(d => d.deviceId === cfg.devVideo) || vids.find(d => CAPTURE.test(d.label)) || vids[0];
  vSel.value = pick.deviceId;
  aSel.value = (cfg.devVideo === pick.deviceId && auds.some(a => a.deviceId === cfg.devAudio)) ? cfg.devAudio : devAudioFor(pick.deviceId, all);
  $('#devListen').checked = !!cfg.devListen;
  vSel.onchange = () => { aSel.value = devAudioFor(vSel.value, all); devPreview(); };
  aSel.onchange = devPreview;
  $('#dlgDev').showModal();
  devPreview();
}
$('#devCancel').onclick = () => $('#dlgDev').close();
$('#dlgDev').addEventListener('close', devPreviewStop);
$('#devGo').onclick = async () => {
  const vid = $('#devVideo').value, aid = $('#devAudio').value;
  cfg.devVideo = vid; cfg.devAudio = aid; cfg.devListen = $('#devListen').checked; saveCfg();
  $('#dlgDev').close();
  const qk = cfg.res, q = qual(qk);
  let st;
  try { st = await devOpen(vid, aid, q, true); }
  catch (e) { toast('No se pudo compartir el dispositivo: ' + (e.message || e.name) + '. Fijate que no lo esté usando otro programa.', 8000); return; }
  const ls = addShare(st, 'Dispositivo ', qk);
  toast('📹 Compartiendo el dispositivo en ' + devInfo(st), 5000);
  if (cfg.devListen && st.getAudioTracks().length) {
    ls.monitor = new Audio(); ls.monitor.srcObject = new MediaStream(st.getAudioTracks()); applySink(ls.monitor);
    ls.monitor.play().catch(() => {});
  }
  if (!aid) toast('Se comparte la imagen sin sonido (elegiste «Sin sonido»).', 5000);
};

// el botón de pantalla abre un menú: pantalla/ventana/pestaña o un dispositivo de video
function shareMenu(e) {
  e.stopPropagation();
  const old = $('#shareMenu'); if (old) { old.remove(); return; }
  const canScreen = !!navigator.mediaDevices.getDisplayMedia;
  if (!canScreen) return openDevice();   // en el celular solo se pueden compartir dispositivos
  const m = document.createElement('div'); m.id = 'shareMenu';
  const item = (title, sub, fn) => { const b = document.createElement('button'); b.innerHTML = `${title}<small>${sub}</small>`; b.onclick = () => { m.remove(); fn(); }; m.appendChild(b); };
  item('🖥️ Pantalla, ventana o pestaña', 'Lo que se ve en tu PC, con su sonido.', shareScreen);
  item('📹 Dispositivo', 'Capturadora USB (consola, deco, HDMI) o cámara, con su sonido.', openDevice);
  document.body.appendChild(m);
  setTimeout(() => document.addEventListener('click', function close(ev) { if (!m.contains(ev.target)) { m.remove(); document.removeEventListener('click', close); } }), 0);
}

function stopShare(sid) {
  const ls = S.local.get(sid); if (!ls || ls.kind !== 'screen') return;
  S.local.delete(sid);
  stopSubs(ls);
  ls.stream.getTracks().forEach(t => t.stop());
  if (ls.monitor) { ls.monitor.pause(); ls.monitor.srcObject = null; }
  ls.calls.forEach(c => { try { c.close(); } catch (e) {} });
  broadcast({ t: 'unshare', sid });
  const key = 'me|' + sid;
  subLines.delete(key);
  if (S.focus === key) S.focus = '';
  renderBar(); renderTiles(); renderMembers();
}

/* =====================================================================
   SUBTÍTULOS: Deepgram + traducción al español
   ===================================================================== */
const pickMime = () => ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';

function startSubs(ls) {
  if (ls.sub && ls.sub.on) return;
  if (!ls.stream.getAudioTracks().length) { toast('Esta pantalla no comparte sonido, no hay nada para subtitular.'); return; }
  if (!window.MediaRecorder) { toast('Este navegador no puede enviar el sonido para subtitular.'); return; }
  ls.sub = { on: true, ws: null, rec: null, seg: 0, tries: 0, ka: 0 };
  subConnect(ls);
  renderTiles();
}

function stopSubs(ls) {
  const sub = ls.sub; if (!sub) return;
  sub.on = false;
  subClose(sub);
  ls.sub = null;
  renderTiles();
}

function subClose(sub) {
  clearInterval(sub.ka);
  try { sub.rec && sub.rec.state !== 'inactive' && sub.rec.stop(); } catch (e) {}
  sub.rec = null;
  try { sub.ws && sub.ws.readyState < 2 && (sub.ws.send(JSON.stringify({ type: 'CloseStream' })), sub.ws.close()); } catch (e) {}
}

async function subConnect(ls) {
  const sub = ls.sub; if (!sub || !sub.on || !S.local.has(ls.sid)) return;
  let token;
  try {
    const r = await fetch(API + 'deepgram', { cache: 'no-store' });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.token) throw new Error(d.error || ('error ' + r.status));
    token = d.token;
  } catch (e) {
    toast('No se pudieron activar los subtítulos: ' + e.message, 6000);
    stopSubs(ls); return;
  }
  if (!sub.on) return;
  const lang = cfg.subLang || 'multi';
  const q = new URLSearchParams({ model: 'nova-3', language: lang, smart_format: 'true', punctuate: 'true', interim_results: 'true', endpointing: '400' });
  const ws = new WebSocket('wss://api.deepgram.com/v1/listen?' + q, ['bearer', token]);
  sub.ws = ws;
  ws.onopen = () => {
    sub.tries = 0;
    const track = ls.stream.getAudioTracks()[0];
    if (!track || track.readyState === 'ended') return;
    const mime = pickMime();
    const rec = new MediaRecorder(new MediaStream([track]), mime ? { mimeType: mime, audioBitsPerSecond: 64000 } : {});
    sub.rec = rec;
    rec.ondataavailable = e => { if (e.data && e.data.size && ws.readyState === 1) ws.send(e.data); };
    rec.start(250);
    sub.ka = setInterval(() => { if (ws.readyState === 1) ws.send(JSON.stringify({ type: 'KeepAlive' })); }, 8000);
  };
  ws.onmessage = ev => {
    let d; try { d = JSON.parse(ev.data); } catch (e) { return; }
    if (d.type !== 'Results') return;
    const alt = d.channel && d.channel.alternatives && d.channel.alternatives[0];
    const text = (alt && alt.transcript || '').trim();
    if (!text) return;
    const lg = (alt.languages && alt.languages[0]) || (lang === 'multi' ? '' : lang);
    onTranscript(ls, text, !!d.is_final, lg);
  };
  ws.onclose = ev => {
    if (sub.ws !== ws) return;
    clearInterval(sub.ka);
    try { sub.rec && sub.rec.state !== 'inactive' && sub.rec.stop(); } catch (e) {}
    if (!sub.on || !S.local.has(ls.sid)) return;
    sub.tries++;
    if (sub.tries > 6) { toast('Los subtítulos se cortaron (' + (ev.reason || ev.code) + ').', 6000); stopSubs(ls); return; }
    setTimeout(() => subConnect(ls), Math.min(10000, 800 * sub.tries));
  };
}

function onTranscript(ls, text, final, lg) {
  const sub = ls.sub; if (!sub) return;
  const seg = sub.seg;
  const es = lg ? lg.startsWith('es') : cfg.subLang === 'es';
  if (!final) { emitSub(ls.sid, seg, text, !es); return; }
  sub.seg++;
  if (es) { emitSub(ls.sid, seg, text, false); return; }
  emitSub(ls.sid, seg, text, true);
  translate(text, lg).then(t => emitSub(ls.sid, seg, t || text, false)).catch(() => emitSub(ls.sid, seg, text, false));
}

// primero el traductor que trae Chrome (en la misma PC, gratis y sin límite); si no hay, el del sitio
const chromeTr = {};
function chromeTranslator(from) {
  if (!('Translator' in self) || !/^[a-z]{2}$/.test(from) || from === 'es') return null;
  if (!chromeTr[from]) chromeTr[from] = Translator.availability({ sourceLanguage: from, targetLanguage: 'es' })
    .then(av => av === 'unavailable' ? null : Translator.create({ sourceLanguage: from, targetLanguage: 'es' }))
    .catch(e => { console.warn('traductor de Chrome', e); delete chromeTr[from]; return null; });
  return chromeTr[from];
}
async function translate(text, from) {
  from = (from || '').slice(0, 2);
  // si el traductor de Chrome no contesta en unos segundos, se sigue con el del sitio
  const limit = (p, ms) => Promise.race([p, new Promise(ok => setTimeout(() => ok(null), ms))]);
  const tr = await limit(chromeTranslator(from), 4000);
  if (tr) { try { const out = await limit(tr.translate(text), 4000); if (out) return out; } catch (e) { console.warn('traductor de Chrome', e); } }
  const r = await fetch(API + 'traducir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, from: (from || '').slice(0, 2) }) });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || r.status);
  return d.text;
}

function emitSub(sid, seg, text, pend) {
  showSub('me|' + sid, seg, text, pend);
  broadcast({ t: 'sub', sid, seg, text, pend });
}

// renglones de subtítulos por cuadro: se ven los 2 últimos y se borran solos
const subLines = new Map();   // key -> Map(seg -> {text, pend, at})
function showSub(key, seg, text, pend) {
  let m = subLines.get(key); if (!m) subLines.set(key, m = new Map());
  m.set(seg, { text, pend, at: Date.now() });
  [...m.keys()].sort((a, b) => a - b).slice(0, -2).forEach(k => m.delete(k));
  paintSubs(key);
}
function paintSubs(key) {
  const tile = S.tiles.get(key); if (!tile) return;
  const box = tile.querySelector('.subs'); if (!box) return;
  const m = subLines.get(key);
  box.innerHTML = '';
  if (!cfg.subs || !m) return;
  [...m.entries()].sort((a, b) => a[0] - b[0]).forEach(([, l]) => {
    if (l.pend && cfg.subOnlyEs) return;   // texto en el idioma original mientras se traduce
    const s = document.createElement('span'); s.textContent = l.text; if (l.pend) s.className = 'pend'; box.appendChild(s);
  });
}
setInterval(() => {
  const now = Date.now();
  subLines.forEach((m, key) => {
    let ch = false;
    m.forEach((l, k) => { if (now - l.at > 7000) { m.delete(k); ch = true; } });
    if (ch) paintSubs(key);
  });
}, 1000);

/* =====================================================================
   MEDICIONES: ping de cada uno, pérdida de sonido y calidad de las pantallas
   ===================================================================== */
async function pairOf(pc) {
  const st = await pc.getStats();
  let pair = null;
  st.forEach(s => { if (s.type === 'transport' && s.selectedCandidatePairId) pair = st.get(s.selectedCandidatePairId); });
  if (!pair) st.forEach(s => { if (s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded') pair = s; });
  if (!pair) return { st };
  const lc = st.get(pair.localCandidateId), rc = st.get(pair.remoteCandidateId);
  return { st, rtt: pair.currentRoundTripTime != null ? pair.currentRoundTripTime * 1000 : null, relay: (lc && lc.candidateType === 'relay') || (rc && rc.candidateType === 'relay') };
}

// velocidad en Mbps a partir de los bytes contados la vez anterior
const rate = (o, bytes, ts) => { const r = o.b != null && ts > o.t ? (bytes - o.b) * 8 / (ts - o.t) / 1000 : null; o.b = bytes; o.t = ts; return r; };
const LIMIT = { bandwidth: 'limitado por internet', cpu: 'limitado por la PC' };

async function statsTick() {
  if (!S.me || S.left) return;
  for (const p of S.peers.values()) {
    try {
      const pc = p.conn && p.conn.peerConnection; if (!pc) continue;
      const r = await pairOf(pc);
      p.rtt = r.rtt; p.relay = r.relay;
      const mic = S.remote.get(p.id + '|mic');
      const mpc = mic && mic.call && mic.call.peerConnection;
      if (mpc) {
        (await mpc.getStats()).forEach(s => {
          if (s.type !== 'inbound-rtp' || s.kind !== 'audio') return;
          const lost = s.packetsLost - (mic.pl ?? s.packetsLost), recv = s.packetsReceived - (mic.pr ?? s.packetsReceived);
          mic.pl = s.packetsLost; mic.pr = s.packetsReceived;
          p.loss = lost + recv > 0 ? Math.max(0, lost) / (lost + recv) * 100 : 0;
          p.jitter = (s.jitter || 0) * 1000;
        });
      }
      // cómo le llega MI voz a este amigo (lo informa su navegador)
      const myMic = S.local.get('mic'), oc = myMic && myMic.calls.get(p.id), opc = oc && oc.peerConnection;
      if (opc) {
        (await opc.getStats()).forEach(s => {
          if (s.type !== 'remote-inbound-rtp' || s.kind !== 'audio') return;
          p.outLoss = (s.fractionLost || 0) * 100;
          p.outJitter = (s.jitter || 0) * 1000;
        });
      }
    } catch (e) {}
  }
  voiceGuard();
  // pantallas que recibo
  for (const r of S.remote.values()) {
    if (r.kind !== 'screen' || !r.call || !r.call.peerConnection) continue;
    try {
      (await r.call.peerConnection.getStats()).forEach(s => {
        if (s.type !== 'inbound-rtp' || s.kind !== 'video') return;
        r.qi = { w: s.frameWidth, h: s.frameHeight, fps: s.framesPerSecond, mbps: rate(r.qr || (r.qr = {}), s.bytesReceived, s.timestamp) };
      });
    } catch (e) {}
  }
  // pantallas que mando (se mide con el primer amigo)
  for (const ls of S.local.values()) {
    if (ls.kind !== 'screen') continue;
    const call = ls.calls.values().next().value;
    if (!call || !call.peerConnection) { ls.qi = null; continue; }
    try {
      (await call.peerConnection.getStats()).forEach(s => {
        if (s.type !== 'outbound-rtp' || s.kind !== 'video') return;
        ls.qi = { w: s.frameWidth, h: s.frameHeight, fps: s.framesPerSecond, mbps: rate(ls.qr || (ls.qr = {}), s.bytesSent, s.timestamp), lim: LIMIT[s.qualityLimitationReason] || '' };
      });
    } catch (e) {}
  }
  paintStats();
}
setInterval(statsTick, 2000);

function paintStats() {
  document.querySelectorAll('[data-ping]').forEach(el => {
    const p = S.peers.get(el.dataset.ping);
    if (!p || p.rtt == null) { el.textContent = ''; el.title = ''; return; }
    const ms = Math.round(p.rtt), loss = p.loss || 0;
    const bad = ms > 250 || loss > 5, mid = ms > 120 || loss > 1;
    el.textContent = ms + ' ms' + (loss >= 1 ? ` · ${loss.toFixed(0)}% perdido` : '');
    el.className = 'ping ' + (bad ? 'bad' : mid ? 'mid' : 'good');
    el.title = `Ping: ${ms} ms\nSonido perdido: ${loss.toFixed(1)}%\nVariación (jitter): ${Math.round(p.jitter || 0)} ms\nConexión: ${p.relay ? 'por el servidor de respaldo (más lenta)' : 'directa'}`;
  });
  document.querySelectorAll('[data-q]').forEach(el => {
    const key = el.dataset.q;
    const o = key.startsWith('me|') ? (S.local.get(key.slice(3)) || {}).qi : (S.remote.get(key) || {}).qi;
    if (!o || !o.w) { el.textContent = ''; return; }
    const caps = Object.values(S.vcap), low = key.startsWith('me|') && caps.length ? Math.min(...caps) : 1;
    el.textContent = `${o.w}×${o.h} · ${Math.round(o.fps || 0)} fps` + (o.mbps != null ? ` · ${o.mbps.toFixed(1)} Mbps` : '') + (o.lim ? ` · ${o.lim}` : '') +
      (low < 0.95 ? ` · 🎙️ voz primero: calidad al ${Math.round(low * 100)}%` : '');
  });
}

/* =====================================================================
   MÚSICA DE LA SALA: YouTube sincronizado, como un bot de música.
   Cada uno lo escucha directo de YouTube en su aparato (con su propio volumen);
   la lista y el «por dónde va» los lleva quien tiene la lista de la sala.
   Antes de arrancar cada canción se espera a que a todos les cargue (y les pasen los anuncios).
   ===================================================================== */
const pnow = () => performance.now();
const muClamp = (v, a, b) => Math.min(b, Math.max(a, v));
const okVid = v => typeof v === 'string' && /^[\w-]{11}$/.test(v);
const durSec = s => { if (typeof s === 'number') return s; const p = String(s || '').split(':').map(Number); return !p.length || p.some(isNaN) ? 0 : p.reduce((a, x) => a * 60 + x, 0); };
const fmtT = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const MU_EMPTY = () => ({ v: 0, sid: '', vid: '', title: '', ch: '', by: '', dur: 0, playing: false, pos: 0, at: 0, queue: [], hist: [], loop: 0, mark: 0, wait: 0, rdy: 0, tot: 0, pend: [], log: { n: 0, text: '' } });
const muItem = x => x && okVid(x.vid) ? { k: String(x.k || rand(6)).slice(0, 8), vid: x.vid, title: String(x.title || '').slice(0, 150), ch: String(x.ch || '').slice(0, 60), dur: muClamp(durSec(x.dur) || 0, 0, 36000), by: String(x.by || '').slice(0, 24) } : null;
S.mu = MU_EMPTY();
if (cfg.mvol == null) cfg.mvol = 50;
if (cfg.mOn == null) cfg.mOn = true;

/* ---------------- lo que hace quien tiene la lista ---------------- */
function muRegistry(members) {
  const R = MU_EMPTY();
  const prep = { got: new Set(), until: 0 };
  const sendSt = () => { const m = { t: 'mu', st: R }; members.forEach(x => { try { x.conn.open && x.conn.send(m); } catch (e) {} }); };
  const cur = () => R.playing && !R.wait ? R.pos + Math.max(0, pnow() - R.at) / 1000 : R.pos;
  const log = text => { R.log = { n: R.log.n + 1, text }; };
  const adopt = st => {
    if (!st || (!okVid(st.vid) && !(st.queue || []).length)) return;
    const it = muItem(st);
    Object.assign(R, {
      sid: String(st.sid || rand(6)).slice(0, 8), vid: it ? it.vid : '', title: it ? it.title : '', ch: it ? it.ch : '', by: it ? it.by : '', dur: it ? it.dur : 0,
      playing: !!st.playing && !!it, pos: muClamp(+st.pos || 0, 0, 36000), at: pnow(), wait: 0, pend: [],
      queue: (st.queue || []).map(muItem).filter(Boolean).slice(0, 300), hist: (st.hist || []).map(muItem).filter(Boolean).slice(-30),
      loop: [0, 1, 2].includes(st.loop) ? st.loop : 0, mark: (st.mark | 0) + 1,
    });
    R.v++;
  };
  if (S.mu.vid || S.mu.queue.length) adopt(muCarry());
  const listeners = () => [...members].filter(([, m]) => m.mus);
  // espera a que todos tengan la canción cargada y lista (pasados los anuncios); si alguien tarda demasiado, arranca igual
  const prepare = ms => { R.playing = true; R.wait = 1; R.at = pnow() + 600000; R.rdy = 0; R.tot = listeners().length; R.pend = []; prep.got = new Set(); prep.until = pnow() + ms; };
  const go = () => { R.wait = 0; R.pend = []; R.at = pnow() + 800; R.v++; sendSt(); };
  const check = () => {
    if (!R.wait) return;
    const ls = listeners();
    const pend = ls.filter(([id]) => !prep.got.has(id)).map(([, m]) => m.name);
    if (!pend.length || pnow() > prep.until) return go();
    const rdy = ls.length - pend.length;
    if (rdy !== R.rdy || ls.length !== R.tot || pend.join('|') !== R.pend.join('|')) { R.rdy = rdy; R.tot = ls.length; R.pend = pend; R.v++; sendSt(); }
  };
  const curItem = () => R.vid ? { k: rand(6), vid: R.vid, title: R.title, ch: R.ch, dur: R.dur, by: R.by } : null;
  const toHist = () => { const c = curItem(); if (c) { R.hist.push(c); if (R.hist.length > 30) R.hist.shift(); } return c; };
  const setSong = it => { Object.assign(R, { sid: rand(6), vid: it.vid, title: it.title, ch: it.ch, dur: it.dur, by: it.by, pos: 0 }); prepare(60000); };
  const startNext = () => {
    const c = toHist();
    if (c && R.loop === 1) R.queue.push({ ...c, k: rand(6) });   // repetir la lista: vuelve al final
    const it = R.queue.shift();
    if (it) setSong(it);
    else Object.assign(R, { sid: '', vid: '', title: '', ch: '', by: '', dur: 0, pos: 0, playing: false, wait: 0, pend: [], at: pnow() });
    R.mark++;
  };
  const items = (d, who) => (Array.isArray(d.items) ? d.items : [d]).slice(0, 200).map(x => muItem({ ...x, k: '', by: who })).filter(Boolean);
  const cmd = (d, m, from) => {
    const who = m.name;
    switch (d.op) {
      case 'ready': if (R.wait && d.sid === R.sid && d.mark === R.mark) { prep.got.add(from); check(); } return;
      case 'mon': m.mus = !!d.on; check(); return;
      case 'add': {
        const its = items(d, who); if (!its.length) return;
        R.queue.push(...its.slice(0, Math.max(0, 300 - R.queue.length)));
        log(its.length > 1 ? `${who} agregó ${its.length} canciones a la cola` : `${who} agregó «${its[0].title}» a la cola`);
        if (!R.vid) startNext();
        break;
      }
      case 'now': {
        const its = items(d, who); if (!its.length) return;
        toHist();
        R.queue.unshift(...its.slice(1)); R.queue = R.queue.slice(0, 300);
        setSong(its[0]); R.mark++;
        log(`${who} puso «${its[0].title}»` + (its.length > 1 ? ` (y ${its.length - 1} más de la lista)` : ''));
        break;
      }
      case 'next': if (!R.vid && !R.queue.length) return; startNext(); log(`${who} pasó a la siguiente`); break;
      case 'ended':
        if (!R.vid || d.sid !== R.sid || R.wait) return;
        if (R.loop === 2) { R.sid = rand(6); R.pos = 0; prepare(60000); R.mark++; }   // repetir esta canción
        else startNext();
        break;
      case 'err': {
        if (!R.vid || d.sid !== R.sid) return;
        log(`No se pudo reproducir «${R.title}»${d.code === 101 || d.code === 150 ? ' (su dueño no deja verla fuera de YouTube)' : ''}; pasamos a la siguiente`);
        const lp = R.loop; if (lp) R.loop = 0;
        startNext(); R.loop = lp;
        break;
      }
      case 'prev': {
        const restart = () => { R.pos = 0; if (R.playing) prepare(15000); else R.at = pnow(); R.mark++; };
        if (R.vid && cur() > 5) { restart(); break; }   // como en cualquier reproductor: primero vuelve al principio
        const it = R.hist.pop();
        if (!it) { if (!R.vid) return; restart(); break; }
        const c = curItem(); if (c) R.queue.unshift(c);
        setSong(it); R.mark++;
        log(`${who} volvió a «${it.title}»`);
        break;
      }
      case 'play': if (!R.vid || R.playing) return; R.pos = cur(); prepare(30000); R.mark++; break;   // también espera: al que recién entró le puede salir un anuncio
      case 'pause': if (!R.playing) return; R.pos = cur(); R.playing = false; R.wait = 0; R.pend = []; R.at = pnow(); R.mark++; break;
      case 'seek': case 'rel': {
        if (!R.vid) return;
        const p = d.op === 'rel' ? cur() + (+d.d || 0) : +d.pos || 0;
        R.pos = muClamp(p, 0, R.dur > 2 ? R.dur - 2 : 36000);
        if (R.playing) prepare(15000); else R.at = pnow();
        R.mark++; break;
      }
      case 'loop': R.loop = [0, 1, 2].includes(d.mode) ? d.mode : 0; log(`${who} ${['sacó la repetición', 'puso repetir la lista', 'puso repetir esta canción'][R.loop]}`); break;
      case 'shuffle':
        for (let i = R.queue.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [R.queue[i], R.queue[j]] = [R.queue[j], R.queue[i]]; }
        log(`${who} mezcló la cola`); break;
      case 'rm': R.queue = R.queue.filter(x => x.k !== d.k); break;
      case 'up': { const i = R.queue.findIndex(x => x.k === d.k); if (i > 0) R.queue.unshift(R.queue.splice(i, 1)[0]); break; }
      case 'clear': if (!R.queue.length) return; R.queue = []; log(`${who} vació la cola`); break;
      case 'stop': if (!R.vid) return; toHist(); R.queue = []; Object.assign(R, { sid: '', vid: '', title: '', ch: '', by: '', dur: 0, pos: 0, playing: false, wait: 0, pend: [], at: pnow() }); R.mark++; log(`${who} apagó la música`); break;
      case 'force': if (!R.wait) return; log(`${who} arrancó sin esperar a ${R.pend.join(', ')}`); R.wait = 0; R.pend = []; R.at = pnow() + 800; break;
      default: return;
    }
    R.v++; sendSt();
  };
  return {
    hello: (c, st) => { if (!R.vid && !R.queue.length && st) adopt(st); try { c.send({ t: 'mu', st: R }); } catch (e) {} check(); },
    cmd, check,
  };
}

/* ---------------- reloj compartido con quien tiene la lista ---------------- */
const CK = { s: [], off: 0 };
const regNow = () => pnow() + CK.off;
function muClockStart() {
  CK.s = [];
  for (let i = 0; i < 8; i++) setTimeout(() => { try { S.regConn && S.regConn.open && S.regConn.send({ t: 'ping', c: pnow() }); } catch (e) {} }, 80 + i * 200);
}
function onPong(d) {
  const rtt = pnow() - d.c;
  if (!(rtt >= 0 && rtt < 5000)) return;
  CK.s.push({ rtt, off: d.s - (d.c + rtt / 2) });
  if (CK.s.length > 15) CK.s.shift();
  CK.off = CK.s.reduce((a, x) => x.rtt < a.rtt ? x : a).off;   // la medición más rápida es la más exacta
}
// en qué segundo de la canción tiene que estar la sala ahora
const muExpected = (st = S.mu) => st.playing && !st.wait ? st.pos + (regNow() - st.at) / 1000 : st.pos;
const muWants = () => !TV && cfg.mOn !== false;
const muCarry = () => S.mu.vid || S.mu.queue.length ? { ...S.mu, pos: muExpected() } : null;
function mcmd(op, extra = {}, quiet) {
  if (S.regConn && S.regConn.open) { try { S.regConn.send({ t: 'mcmd', op, ...extra }); } catch (e) {} }
  else if (!quiet) toast('Conectando con la sala… probá de nuevo en un momento.');
}

/* ---------------- el reproductor de cada uno ---------------- */
const MU = { yt: null, ready: false, sid: '', warm: false, warmAt: 0, readyFor: '', lastSeek: 0, drifts: [], lag: 0.2, lagCheck: false, startFor: '', startT: 0, endFor: '', dragging: false, logKey: '', first: true, ad: false, adTold: '', tapFor: '', want: 0, sn: 0 };
window.__musica = { S, MU, CK };   // para revisar desde la consola

function loadYT() {
  return new Promise(ok => {
    if (window.YT && YT.Player) return ok();
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev && prev(); ok(); };
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) { const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s); }
  });
}
async function muPlayerStart() {
  if (MU.yt || TV) return;
  MU.yt = 'cargando';
  await loadYT();
  MU.yt = new YT.Player('mPlayer', {
    width: '100%', height: '100%',
    playerVars: { controls: 0, disablekb: 1, rel: 0, playsinline: 1, iv_load_policy: 3, fs: 0, modestbranding: 1, autoplay: 1, origin: location.origin },
    events: {
      onReady: () => { MU.ready = true; muVol(); muTick(); },
      onStateChange: e => { if (e.data === 0) muEnded(); if (e.data === 1) $('#mTap').classList.add('hidden'); },
      onError: e => { const st = S.mu; if (st.vid && MU.sid === st.sid) mcmd('err', { sid: st.sid, code: e.data }, true); },
    },
  });
  setInterval(muTick, 250);
}
function muVol() {
  if (!MU.ready || MU.warm) return;
  const v = S.deaf || !muWants() ? 0 : cfg.mvol;
  try { MU.yt.setVolume(v); if (v > 0 && MU.yt.isMuted()) MU.yt.unMute(); } catch (e) {}
}
function muEnded() {
  const st = S.mu;
  if (!st.vid || MU.sid !== st.sid || !st.playing || st.wait) return;
  const k = st.sid + '|' + st.mark;
  if (MU.endFor === k) return;
  MU.endFor = k;
  mcmd('ended', { sid: st.sid }, true);
}
// ¿lo que se ve es un anuncio y no la canción?
function muInAd() {
  try {
    const d = MU.yt.getVideoData && MU.yt.getVideoData();
    if (d && d.video_id && d.video_id !== S.mu.vid) return true;
    const du = MU.yt.getDuration();
    if (S.mu.dur > 20 && du > 0 && Math.abs(du - S.mu.dur) > 5) return true;
  } catch (e) {}
  return false;
}
// quieto en un lugar (en pausa o esperando la hora de arrancar)
function muHold(ps, cur, hold) {
  if (MU.warm) { MU.warm = false; muVol(); }
  try {
    if (ps === 1 || ps === 3) MU.yt.pauseVideo();
    if (Math.abs(cur - hold) > 0.3 && pnow() - MU.lastSeek > 700) { MU.yt.seekTo(hold, true); MU.lastSeek = pnow(); }
  } catch (e) {}
}
function muTapAsk() {
  if (MU.tapFor === MU.sid) return;
  MU.tapFor = MU.sid;
  $('#mTap').classList.remove('hidden');
  musicOpen(true);
  toast('🎵 El navegador no dejó arrancar la música solo: tocá ▶ sobre el video.', 6000);
}

function muTick() {
  if (!MU.ready) return;
  const y = MU.yt, st = S.mu;
  let ps = -1, cur = 0, dur = 0;
  try { ps = y.getPlayerState(); cur = y.getCurrentTime() || 0; dur = y.getDuration() || 0; } catch (e) { return; }
  muPaintTime(st.vid && MU.sid === st.sid && !MU.warm ? cur : muExpected(), st.dur || dur);
  if (!st.vid || !muWants()) {
    if (MU.sid) { try { y.stopVideo(); } catch (e) {} MU.sid = ''; MU.warm = false; muVol(); }
    muPaintWait(); return;
  }
  const key = st.sid + '|' + st.mark;
  if (MU.sid !== st.sid) {
    // canción nueva: se carga en silencio (con los anuncios, si le tocan) hasta que la sala arranque
    MU.sid = st.sid; MU.readyFor = ''; MU.drifts = []; MU.endFor = ''; MU.lastSeek = pnow(); MU.want = pnow();
    MU.warm = true; MU.warmAt = pnow();
    try { y.setVolume(0); y.loadVideoById({ videoId: st.vid, startSeconds: Math.max(0, st.wait || !st.playing ? st.pos : muExpected()) }); } catch (e) {}
    muPaintWait(); return;
  }
  if (st.wait) {
    const hold = st.pos;
    if (MU.readyFor === key) { muHold(ps, cur, hold); muPaintWait(); return; }
    if (!MU.warm) { MU.warm = true; MU.warmAt = pnow(); try { y.setVolume(0); y.seekTo(hold, true); y.playVideo(); } catch (e) {} MU.lastSeek = pnow(); muPaintWait(); return; }
    const ad = muInAd();
    let frac = 0; try { frac = y.getVideoLoadedFraction() || 0; } catch (e) {}
    const content = ps === 1 && !ad && cur >= hold + 0.6;
    const buf = frac >= 0.99 || (dur > 0 && frac * dur - hold >= 5);
    if (content && buf) {
      MU.readyFor = key; MU.warm = false; MU.ad = false;
      try { y.pauseVideo(); y.seekTo(hold, true); } catch (e) {}
      MU.lastSeek = pnow(); muVol();
      mcmd('ready', { sid: st.sid, mark: st.mark }, true);
    } else if (!ad) {
      if (ps === 1 && (cur < hold - 1 || cur > hold + 8) && pnow() - MU.lastSeek > 1500) { try { y.seekTo(hold, true); } catch (e) {} MU.lastSeek = pnow(); }
      if ((ps === -1 || ps === 5 || ps === 2) && pnow() - MU.warmAt > 1500) { try { y.playVideo(); } catch (e) {} if (pnow() - MU.warmAt > 8000) muTapAsk(); }
    }
    MU.ad = ad || (pnow() - MU.warmAt > 4000 && !content);
    muPaintWait(); return;
  }
  MU.ad = false;
  if (!st.playing) { muHold(ps, cur, st.pos); muPaintWait(); return; }
  const target = muExpected();
  const behind = st.pos - target;   // > 0: todavía no llegó la hora de arrancar
  if (behind > 0.03) {
    muHold(ps, cur, st.pos);
    if (MU.startFor !== key) {
      MU.startFor = key; clearTimeout(MU.startT); MU.want = pnow() + behind * 1000;
      MU.startT = setTimeout(() => { try { MU.yt.playVideo(); } catch (e) {} }, behind * 1000);
    }
    muPaintWait(); return;
  }
  muPaintWait();
  if (MU.warm) { MU.warm = false; muVol(); }   // la sala arrancó sin esperarme
  if (ps === 0) return;
  if (muInAd()) { MU.drifts = []; return; }    // un anuncio en el medio: después se alcanza
  if (ps !== 1) {
    if (ps !== 3) { try { y.playVideo(); } catch (e) {} if (pnow() - MU.want > 5000) muTapAsk(); }
    MU.drifts = []; return;
  }
  MU.want = pnow();
  if (CK.s.length < 3) return;   // todavía no se midió bien el reloj
  MU.drifts.push(cur - target); if (MU.drifts.length > 5) MU.drifts.shift();
  if (MU.drifts.length < 3) return;
  const med = [...MU.drifts].sort((a, b) => a - b)[MU.drifts.length >> 1];
  if (MU.lagCheck) { MU.lagCheck = false; MU.lag = muClamp(MU.lag - med * 0.8, 0, 1.5); }   // aprende cuánto tarda en saltar
  if (Math.abs(med) > 0.35 && pnow() - MU.lastSeek > 2500) {
    try { y.seekTo(target + MU.lag, true); } catch (e) {}
    MU.lastSeek = pnow(); MU.drifts = []; MU.lagCheck = true;
  }
}

function onMu(st) {
  if (!st || typeof st !== 'object') return;
  st.queue = st.queue || []; st.hist = st.hist || []; st.pend = st.pend || []; st.log = st.log || { n: 0, text: '' };
  S.mu = st;
  const lk = st.log.n + '|' + st.log.text;
  if (lk !== MU.logKey) { if (!MU.first && st.log.text) sysMsg('🎵 ' + st.log.text); MU.logKey = lk; }
  MU.first = false;
  if (st.vid && muWants() && !MU.yt) muPlayerStart();
  muRender();
  muTick();
}

/* ---------------- pantalla de la música ---------------- */
const thumbOf = id => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
function musicOpen(show) {
  $('#music').classList.toggle('mclosed', !show);
  $('#btnMusic').classList.toggle('on', show);
  if (show && !MU.yt && muWants()) muPlayerStart();
  renderTiles();
}
function muRender() {
  const st = S.mu;
  $('#mNow b').textContent = st.vid ? (st.title || 'Video de YouTube') : 'Nada sonando';
  $('#mNow small').textContent = st.vid ? [st.ch, st.by ? 'puesta por ' + st.by : ''].filter(Boolean).join(' · ') : 'Buscá una canción o pegá un link de YouTube Music';
  $('#mEmpty').classList.toggle('hidden', !!st.vid);
  $('#mPlay').textContent = st.playing ? '⏸' : '▶';
  $('#mPlay').title = st.playing ? 'Pausa (para todos)' : 'Reproducir (para todos)';
  const lp = $('#mLoop');
  lp.textContent = st.loop === 2 ? '🔂' : '🔁';
  lp.classList.toggle('on', !!st.loop);
  lp.title = ['Repetir: no', 'Repetir: toda la lista', 'Repetir: esta canción'][st.loop || 0] + ' (tocá para cambiar)';
  const b = $('#btnMusic');
  b.classList.toggle('act', !!(st.vid && st.playing));
  b.dataset.tip = st.vid ? '🎵 ' + (st.title || 'Música') : 'Música de la sala';
  const q = st.queue, box = $('#mQueue');
  $('#mQn').textContent = q.length ? `(${q.length})` : '';
  $('#mQtools').classList.toggle('hidden', q.length < 2);
  box.innerHTML = q.length ? q.map((x, i) => `
    <div class="mrow"><img loading="lazy" src="${thumbOf(x.vid)}" alt="">
      <div class="t"><b>${i + 1}. ${esc(x.title || x.vid)}</b><small>${esc([x.ch, x.dur ? fmtT(x.dur) : '', x.by ? 'de ' + x.by : ''].filter(Boolean).join(' · '))}</small></div>
      <div class="acts">${i ? `<button class="mini" data-up="${esc(x.k)}" title="Que suene después de esta">⬆</button>` : ''}<button class="mini" data-rm="${esc(x.k)}" title="Sacar de la cola">✕</button></div></div>`).join('')
    : '<div class="empty" style="padding:8px">La cola está vacía. Agregá canciones con «+».</div>';
  box.querySelectorAll('[data-up]').forEach(x => x.onclick = () => mcmd('up', { k: x.dataset.up }));
  box.querySelectorAll('[data-rm]').forEach(x => x.onclick = () => mcmd('rm', { k: x.dataset.rm }));
  muPaintWait();
}
function muPaintTime(cur, dur) {
  if (MU.dragging) return;
  const s = $('#mSeek'); if (!s) return;
  s.max = Math.max(1, Math.floor(dur || 0)); s.value = Math.floor(cur || 0); s.disabled = !S.mu.vid;
  $('#mCur').textContent = fmtT(S.mu.vid ? cur : 0); $('#mDur').textContent = fmtT(S.mu.vid ? dur : 0);
}
function muPaintWait() {
  const st = S.mu, w = $('#mWait'); if (!w) return;
  if (!st.vid || !st.wait) { w.classList.add('hidden'); return; }
  const mine = muWants() && MU.readyFor !== st.sid + '|' + st.mark;
  const others = st.pend.filter(n => n !== S.name);
  let h = '';
  if (mine && MU.ad) {
    h = '📺 <b>Te salió un anuncio</b> (o todavía está cargando). Los demás te esperan; si aparece «Saltar», tocá en el video.';
    if (MU.adTold !== st.sid + '|' + st.mark && $('#music').classList.contains('mclosed')) { MU.adTold = st.sid + '|' + st.mark; toast('🎵 Te salió un anuncio: los demás te esperan. Abrí 🎵 Música si querés saltarlo.', 6000); }
  } else if (others.length) h = `⏳ Esperando a <b>${esc(others.join(', '))}</b> (anuncio o cargando) para arrancar todos juntos…`;
  else h = '⏳ Preparando la canción para todos…';
  w.innerHTML = h + (others.length ? ' <button class="mini" id="mForce">Arrancar sin esperar</button>' : '');
  w.classList.remove('hidden');
  const f = $('#mForce'); if (f) f.onclick = () => mcmd('force');
}

// link de YouTube / YouTube Music: video y/o lista
function muLink(s) {
  try {
    const u = new URL(s.trim());
    if (!/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/.test(u.hostname)) return null;
    const v = u.searchParams.get('v') || (u.hostname === 'youtu.be' ? u.pathname.slice(1, 12) : (u.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{11})/) || [])[1] || '');
    const list = u.searchParams.get('list') || '';
    return { v: okVid(v) ? v : '', list: /^[\w-]{10,80}$/.test(list) ? list : '' };
  } catch (e) { return null; }
}
async function muSearch(q) {
  const box = $('#mResults'), n = ++MU.sn;
  box.innerHTML = '<div class="empty" style="padding:8px">Buscando…</div>';
  const link = muLink(q);
  let list = [], isList = false, err = '';
  try {
    if (link && link.list) {
      const d = await fetch(API + 'yt?list=' + link.list + (link.v ? '&id=' + link.v : '')).then(r => r.json()).catch(() => ({}));
      list = d.list || []; isList = list.length > 1;
      if (!list.length) err = /^(LM|LL|WL)$/.test(link.list) ? 'Esa es tu lista personal y es privada.' : 'No se pudo leer la lista.';
    }
    if (!list.length && link && link.v) {
      const d = await fetch(API + 'yt?id=' + link.v).then(r => r.json()).catch(() => ({}));
      list = [{ id: link.v, title: d.title || 'Video de YouTube', ch: d.ch || '', dur: '' }];
    } else if (!link && q.trim()) {
      const r = await fetch(API + 'yt?q=' + encodeURIComponent(q.trim())); const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'error');
      list = d.list || [];
    }
  } catch (e) { list = []; }
  if (n !== MU.sn) return;
  if (!list.length) {
    box.innerHTML = `<div class="empty" style="padding:8px">${err ? esc(err) + ' En YouTube Music poné la lista como «No listada» o «Pública» y copiá el link. ' : ''}${link ? '' : 'No se encontró nada. Probá con otras palabras o pegá el link.'}</div>`;
    return;
  }
  const its = list.map(v => ({ vid: v.id, title: v.title, ch: v.ch, dur: v.dur }));
  box.innerHTML = (isList ? `<div class="mlist"><b>Lista con ${its.length} canciones</b><div><button class="mini go" id="mAllNow">▶ Reproducir la lista</button><button class="mini" id="mAllAdd">+ Todas a la cola</button></div></div>` : '') +
    its.map((v, i) => `
    <div class="mrow"><img loading="lazy" src="${thumbOf(v.vid)}" alt="">
      <div class="t"><b>${esc(v.title)}</b><small>${esc([v.ch, v.dur].filter(Boolean).join(' · '))}</small></div>
      <div class="acts"><button class="mini go" data-now="${i}" title="Que suene ya (para todos)">▶</button><button class="mini" data-add="${i}" title="Agregar a la cola">+</button></div></div>`).join('') +
    '<button class="mini" id="mResClose" style="align-self:center">Cerrar resultados</button>';
  box.querySelectorAll('[data-now]').forEach(b => b.onclick = () => mcmd('now', its[+b.dataset.now]));
  box.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { mcmd('add', its[+b.dataset.add]); b.textContent = '✓'; b.disabled = true; });
  if (isList) {
    $('#mAllNow').onclick = () => { mcmd('now', { items: its }); box.innerHTML = ''; $('#mQ').value = ''; };
    $('#mAllAdd').onclick = () => { mcmd('add', { items: its }); box.innerHTML = ''; $('#mQ').value = ''; };
  }
  $('#mResClose').onclick = () => { box.innerHTML = ''; };
}

function muUI() {
  $('#btnMusic').onclick = () => musicOpen($('#music').classList.contains('mclosed'));
  $('#mClose').onclick = () => musicOpen(false);
  $('#mPlay').onclick = () => S.mu.vid ? mcmd(S.mu.playing ? 'pause' : 'play') : $('#mQ').focus();
  $('#mPrev').onclick = () => mcmd('prev');
  $('#mNext').onclick = () => mcmd('next');
  $('#mBack').onclick = () => mcmd('rel', { d: -10 });
  $('#mFwd').onclick = () => mcmd('rel', { d: 10 });
  $('#mLoop').onclick = () => mcmd('loop', { mode: ((S.mu.loop || 0) + 1) % 3 });
  $('#mShuffle').onclick = () => mcmd('shuffle');
  $('#mClear').onclick = () => mcmd('clear');
  $('#mStop').onclick = () => { if (confirm('¿Apagar la música y vaciar la cola para todos?')) mcmd('stop'); };
  $('#mSeek').oninput = () => { MU.dragging = true; $('#mCur').textContent = fmtT(+$('#mSeek').value); };
  $('#mSeek').onchange = () => { MU.dragging = false; mcmd('seek', { pos: +$('#mSeek').value }); };
  const vol = $('#mVol');
  vol.value = cfg.mvol; $('#mVolTxt').textContent = cfg.mvol + ' %';
  vol.oninput = () => { cfg.mvol = +vol.value; $('#mVolTxt').textContent = cfg.mvol + ' %'; saveCfg(); muVol(); };
  vol.ondblclick = () => { vol.value = 50; vol.oninput(); };
  $('#mOn').checked = cfg.mOn !== false;
  $('#mOn').onchange = () => {
    cfg.mOn = $('#mOn').checked; saveCfg();
    mcmd('mon', { on: cfg.mOn }, true);
    if (cfg.mOn && S.mu.vid && !MU.yt) muPlayerStart();
    muVol(); muTick(); muPaintWait();
  };
  $('#mTap').onclick = () => { $('#mTap').classList.add('hidden'); MU.want = pnow(); try { MU.yt.unMute(); MU.yt.playVideo(); } catch (e) {} };
  $('#mForm').onsubmit = e => { e.preventDefault(); const q = $('#mQ').value.trim(); if (q) muSearch(q); };
  muRender();
}

/* =====================================================================
   DIBUJO
   ===================================================================== */
function render() { renderMembers(); renderTiles(); renderBar(); }

function renderBar() {
  const mic = $('#btnMic');
  mic.innerHTML = S.muted ? ICON.micOff : ICON.mic;
  mic.classList.toggle('off', S.muted);
  mic.dataset.tip = S.muted ? 'Activar micrófono (M)' : 'Silenciar (M)';
  const deaf = $('#btnDeaf');
  deaf.innerHTML = S.deaf ? ICON.headOff : ICON.head;
  deaf.classList.toggle('off', S.deaf);
  deaf.dataset.tip = S.deaf ? 'Volver a escuchar' : 'Ensordecer';
  const n = [...S.local.values()].filter(l => l.kind === 'screen').length;
  $('#btnShare').classList.toggle('act', n > 0);
  $('#btnShare').dataset.tip = n ? `Compartiendo ${n} — tocá para compartir otra a la vez` : 'Compartir pantalla';
  const c = $('#shareCount'); c.textContent = n ? n + '+' : ''; c.classList.toggle('hidden', !n);
}

function avatar(name, talkId, extra = '') {
  return `<div class="av ${extra}" data-talk="${esc(talkId)}" style="background:${colorOf(name)}">${esc((name || '?').trim().charAt(0).toUpperCase() || '?')}</div>`;
}

function renderMembers() {
  const box = $('#members');
  const list = [{ id: 'me', name: S.name + ' (vos)', muted: S.muted, deaf: S.deaf, live: [...S.local.values()].some(l => l.kind === 'screen'), me: true }];
  S.peers.forEach(p => list.push({ id: p.id, name: p.name, muted: p.muted, deaf: p.deaf, live: [...S.remote.values()].some(r => r.peer === p.id && r.kind === 'screen') }));
  // los de la lista que todavía no se conectaron
  S.roster.forEach(m => { if (S.me && m.id !== S.me.id && !S.peers.has(m.id) && !String(m.id).includes('-ver-')) list.push({ id: m.id, name: m.name, wait: true }); });
  box.innerHTML = list.map(m => `
    <div class="mem" data-id="${esc(m.id)}" ${m.wait ? 'style="opacity:.5" title="Conectando…"' : ''}>
      ${avatar(m.name, m.wait ? '' : m.id, talking.get(m.id) ? 'talk' : '')}
      <span class="nm">${esc(m.name)}${m.wait ? ' …' : ''}${!m.me && !m.wait ? `<span class="ping" data-ping="${esc(m.id)}"></span>` : ''}</span>
      ${m.live ? '<span class="live">EN VIVO</span>' : ''}
      <span class="ic">${m.muted ? ICON.micOff : ''}${m.deaf ? ICON.headOff : ''}</span>
    </div>
    ${!m.me && !m.wait ? `<div class="memvol" data-vol="${esc(m.name)}">${ICON.vol}</div>` : ''}
  `).join('');
  box.querySelectorAll('.memvol[data-vol]').forEach(d => {
    const name = d.dataset.vol;
    d.appendChild(volInput(cfg.vols[name] ?? 100, 'Volumen de ' + name, v => {
      cfg.vols[name] = v; saveCfg();
      S.remote.forEach(r => { if (r.kind === 'mic') applyVolume(r); });
    }));
  });
  $('#netState').title = S.reg ? 'Tenés la lista de la sala' : '';
  paintStats();
  paintPeople();
}

// lista de personas que se ve sobre una pantalla en pantalla completa (brillo verde = está hablando)
const PEOPLE_TIP = {
  all: 'Personas: se ven todos (tocá para ver solo quien habla)',
  talk: 'Personas: solo quien habla (tocá para ocultar)',
  off: 'Personas: ocultas (tocá para ver a todos)',
};
function paintPeople() {
  const list = TV ? [] : [{ id: 'me', name: S.name, muted: S.muted }];
  S.peers.forEach(p => { if (!isTvName(p.name)) list.push({ id: p.id, name: p.name, muted: p.muted }); });
  const html = list.map(m => `<div class="pchip${talking.get(m.id) ? ' talk' : ''}" data-talk="${esc(m.id)}">${avatar(m.name, '')}<span>${esc(m.name)}</span>${m.muted ? ICON.micOff : ''}</div>`).join('');
  const mode = TV ? 'talk' : cfg.fsPeople || 'all';
  document.querySelectorAll('.people').forEach(el => {
    el.className = 'people' + (mode === 'off' ? ' off' : mode === 'talk' ? ' onlytalk' : '');
    el.innerHTML = html;
  });
}

function userTile(id, name, muted) {
  const t = document.createElement('div');
  t.className = 'tile' + (talking.get(id) ? ' talk' : '');
  t.dataset.talk = id;
  t.innerHTML = `<div class="user">${avatar(name, '')}</div><div class="tag">${muted ? ICON.micOff : ''}<span>${esc(name)}</span>${id !== 'me' ? `<small class="ping" data-ping="${esc(id)}"></small>` : ''}</div>`;
  return t;
}

function screenTile(key, stream, title, mine, ls, r) {
  const t = document.createElement('div');
  t.className = 'tile';
  const v = document.createElement('video');
  v.autoplay = true; v.playsInline = true; v.srcObject = stream;
  v.muted = mine || S.deaf;
  if (r) { r.el = v; applyVolume(r); applySink(v); }
  t.appendChild(v);
  t.insertAdjacentHTML('beforeend', `<div class="badge">EN VIVO</div><div class="people"></div><div class="subs" style="--subsize:${cfg.subSize}"></div><div class="tag"><span>${esc(title)}</span><small class="qinfo" data-q="${esc(key)}"></small></div><div class="tools"></div>`);
  const tools = t.querySelector('.tools');
  const btn = (html, tip, fn, on) => { const b = document.createElement('button'); b.innerHTML = html; b.title = tip; if (on) b.classList.add('on'); b.onclick = e => { e.stopPropagation(); fn(); }; tools.appendChild(b); return b; };
  if (r && r.hasAudio) {
    const w = document.createElement('div'); w.className = 'vol';
    w.innerHTML = ICON.vol;
    w.appendChild(volInput(r.vol, 'Volumen de la pantalla', v => { r.vol = v; applyVolume(r); }));
    w.onclick = e => e.stopPropagation();
    tools.appendChild(w);
  }
  if (mine && ls.stream.getAudioTracks().length) {
    btn(ICON.cc, ls.sub ? 'Apagar subtítulos' : 'Subtitular esta pantalla', () => ls.sub ? stopSubs(ls) : startSubs(ls), !!ls.sub);
  }
  if (r) btn(ICON.eyeOff, 'Ocultar esta pantalla (deja de llegarte y libera internet)', () => hideScreen(key, true));
  btn(ICON.focus, S.focus === key ? 'Achicar' : 'Ver en grande', () => { S.focus = S.focus === key ? '' : key; renderTiles(); }, S.focus === key);
  // en pantalla completa: mostrar a todos, solo a quien habla, o a nadie
  const pb = btn(ICON.people, PEOPLE_TIP[cfg.fsPeople] || PEOPLE_TIP.all, () => {
    cfg.fsPeople = { all: 'talk', talk: 'off', off: 'all' }[cfg.fsPeople] || 'talk'; saveCfg();
    document.querySelectorAll('.tools .pbtn').forEach(b => b.title = PEOPLE_TIP[cfg.fsPeople]);
    paintPeople();
    toast({ all: '👥 Se ven todos los de la sala', talk: '🎙️ Se ve solo quien está hablando', off: 'Lista de personas oculta' }[cfg.fsPeople], 2000);
  });
  pb.classList.add('pbtn');
  btn(ICON.full, 'Pantalla completa', () => { document.fullscreenElement ? document.exitFullscreen() : t.requestFullscreen && t.requestFullscreen().catch(() => {}); });
  if (mine) btn(ICON.stop, 'Dejar de compartir', () => stopShare(ls.sid));
  if (mine && ls.sub) t.insertAdjacentHTML('beforeend', '<div class="badge cc">CC subtitulando</div>');
  t.ondblclick = () => { document.fullscreenElement ? document.exitFullscreen() : t.requestFullscreen && t.requestFullscreen().catch(() => {}); };
  v.play().catch(() => {
    const b = document.createElement('button'); b.className = 'btn playbtn'; b.textContent = '▶ Ver';
    b.onclick = e => { e.stopPropagation(); v.play(); b.remove(); }; t.appendChild(b);
  });
  return t;
}

function renderTiles() {
  // no rehacer un cuadro que está en pantalla completa
  if (document.fullscreenElement && [...S.tiles.values()].includes(document.fullscreenElement)) { S.tiles.forEach((t, k) => paintSubs(k)); return; }
  const big = $('#big'), strip = $('#strip');
  const keep = new Map(S.tiles);
  S.tiles.clear();
  const screens = [];
  S.local.forEach(ls => { if (ls.kind === 'screen') screens.push({ key: 'me|' + ls.sid, title: `${ls.label} — vos`, mine: true, ls, stream: ls.stream }); });
  const hidden = [];
  S.remote.forEach(r => {
    if (r.kind !== 'screen') return;
    const p = S.peers.get(r.peer), s = { key: r.key, title: `${r.label} — ${p ? p.name : '?'}`, r, stream: r.stream };
    (S.hidden.has(r.key) ? hidden : screens).push(s);
  });
  if (S.focus && !screens.some(s => s.key === S.focus)) S.focus = '';
  const users = TV ? [] : [{ id: 'me', name: S.name, muted: S.muted }];
  S.peers.forEach(p => { if (!isTvName(p.name)) users.push({ id: p.id, name: p.name, muted: p.muted }); });

  const mk = s => {
    // si el cuadro no cambió se reutiliza tal cual (así el video no parpadea)
    const sig = JSON.stringify([s.title, S.focus === s.key, !!(s.ls && s.ls.sub), s.stream.id, cfg.subSize]);
    let t = keep.get(s.key);
    if (!t || t._sig !== sig) { t = screenTile(s.key, s.stream, s.title, !!s.mine, s.ls, s.r); t._sig = sig; }
    keep.delete(s.key);
    S.tiles.set(s.key, t); return t;
  };
  big.innerHTML = ''; strip.innerHTML = '';
  let main;
  if (S.focus) main = [screens.find(s => s.key === S.focus)];
  else if (screens.length) main = screens;
  else main = null;
  if (main) {
    main.forEach(s => big.appendChild(mk(s)));
    screens.filter(s => !main.includes(s)).forEach(s => strip.appendChild(mk(s)));
    users.forEach(u => strip.appendChild(userTile(u.id, u.name, u.muted)));
  } else if (TV) {
    big.innerHTML = `<div id="tvWait"><b>📺 Sala de Voz</b>${S.peers.size ? 'Esperando que alguien comparta pantalla…' : 'Conectando con la sala…'}</div>`;
  } else {
    users.forEach(u => big.appendChild(userTile(u.id, u.name, u.muted)));
  }
  // pantallas ocultas: un cuadrito con el botón para volver a verlas
  hidden.forEach(s => {
    const t = document.createElement('div');
    t.className = 'tile hiddenscr';
    t.innerHTML = `<div class="user"><button class="btn ghost">${ICON.eye} Mostrar</button></div><div class="tag"><span>${esc(s.title)} (oculta)</span></div>`;
    t.querySelector('button').onclick = () => hideScreen(s.key, false);
    strip.prepend(t);
  });
  // los cuadros que ya no están sueltan su video
  keep.forEach(t => { const v = t.querySelector('video'); if (v) v.srcObject = null; });
  const n = big.children.length;
  const wide = big.clientWidth > big.clientHeight * 1.2;
  const cols = n <= 1 ? 1 : wide ? Math.ceil(Math.sqrt(n * 1.5)) : Math.ceil(Math.sqrt(n / 1.5));
  big.style.gridTemplateColumns = `repeat(${Math.min(cols, n)}, minmax(0,1fr))`;
  big.style.gridAutoRows = `minmax(0,1fr)`;
  // los cuadros de pantalla se pueden tocar para agrandar
  S.tiles.forEach((t, k) => { t.onclick = () => { if (S.focus !== k) { S.focus = k; renderTiles(); } }; paintSubs(k); });
  paintPeople();
}
window.addEventListener('resize', () => { clearTimeout(window._rt); window._rt = setTimeout(renderTiles, 150); });
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) renderTiles(); });

/* ---------------- chat ---------------- */
function addMsg(who, text, mine) {
  const box = $('#msgs');
  const d = document.createElement('div'); d.className = 'msg';
  const time = new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
  d.innerHTML = `<div class="who" style="color:${mine ? 'var(--text)' : colorOf(who).replace('45%', '70%')}">${esc(who)}<small>${time}</small></div><div class="tx"></div>`;
  d.querySelector('.tx').textContent = text;
  box.appendChild(d); box.scrollTop = box.scrollHeight;
  if ($('#chat').classList.contains('hidden') && !mine) { S.unread++; const u = $('#unread'); u.textContent = S.unread; u.classList.remove('hidden'); }
}
function sysMsg(text) {
  const box = $('#msgs');
  const d = document.createElement('div'); d.className = 'msg sys'; d.textContent = text;
  box.appendChild(d); box.scrollTop = box.scrollHeight;
}

/* ---------------- ajustes ---------------- */
let dlgOpen = false;
async function fillMics() {
  const sel = $('#setMic');
  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    const ins = all.filter(d => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications');
    const now = A.micLabel ? ` — ahora: ${A.micLabel}` : '';
    sel.innerHTML = `<option value="">Automático (cambia solo al conectar un auricular)${esc(now)}</option>` +
      ins.map((d, i) => `<option value="${esc(d.deviceId)}">${HEADSET.test(d.label) ? '🎧 ' : ''}${esc(d.label || 'Micrófono ' + (i + 1))}</option>`).join('');
    sel.value = cfg.mic;
    // salida: solo si el navegador deja elegirla y hay más de una
    const outs = all.filter(d => d.kind === 'audiooutput' && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications');
    const show = canSink && outs.length > 0;
    $('#outBox').classList.toggle('hidden', !show);
    if (show) {
      $('#setOut').innerHTML = '<option value="">Automático (el del sistema)</option>' +
        outs.map((d, i) => `<option value="${esc(d.deviceId)}">${HEADSET.test(d.label) ? '🎧 ' : ''}${esc(d.label || 'Salida ' + (i + 1))}</option>`).join('');
      $('#setOut').value = outs.some(d => d.deviceId === cfg.out) ? cfg.out : '';
    }
  } catch (e) {}
}
function openSettings() {
  fillMics();
  $('#setName').value = S.name;
  document.querySelectorAll('input[name=ns]').forEach(r => r.checked = r.value === cfg.ns);
  document.querySelectorAll('input[name=bt]').forEach(r => r.checked = r.value === (cfg.btMode || 'both'));
  $('#setGate').value = cfg.gate;
  $('#setLoop').checked = A.loop;
  $('#setQuality').value = cfg.quality;
  $('#setRes').value = QUAL[cfg.res] ? cfg.res : 'q1080';
  $('#setVoiceFirst').checked = cfg.voiceFirst !== false;
  $('#setAutoSub').checked = cfg.autoSub;
  $('#setSubLang').value = cfg.subLang;
  $('#setSubs').checked = cfg.subs;
  $('#setSubOnlyEs').checked = !!cfg.subOnlyEs;
  $('#setSubSize').value = cfg.subSize;
  $('#dlgSet').showModal(); dlgOpen = true;
}
$('#dlgSet').addEventListener('close', () => {
  dlgOpen = false;
  if (A.loop) { A.loop = false; try { A.gate.disconnect(A.ctx.destination); } catch (e) {} }
  const nm = $('#setName').value.trim().slice(0, 24);
  if (nm && nm !== S.name) { S.name = nm; cfg.name = nm; saveCfg(); broadcast({ t: 'hi', name: nm, muted: S.muted, deaf: S.deaf }); if (S.regConn && S.regConn.open) S.regConn.send({ t: 'hello', name: nm }); render(); }
});
$('#btnSetOk').onclick = () => $('#dlgSet').close();
$('#setMic').onchange = async e => {
  cfg.mic = e.target.value; saveCfg();
  try { await micOpen(cfg.mic || await autoMicId()); fillMics(); } catch (x) { toast('No se pudo usar ese micrófono.'); }
};
document.querySelectorAll('input[name=bt]').forEach(r => r.onchange = async () => {
  cfg.btMode = r.value; saveCfg();
  if (!cfg.mic) { try { await micOpen(await autoMicId()); fillMics(); } catch (e) {} }
});
$('#setOut').onchange = e => { cfg.out = e.target.value; saveCfg(); applySinkAll(); };
document.querySelectorAll('input[name=ns]').forEach(r => r.onchange = async () => {
  const prev = cfg.ns; cfg.ns = r.value; saveCfg();
  try { if ((prev === 'nav') !== (cfg.ns === 'nav')) await micOpen(); else await micWire(); } catch (e) { toast('No se pudo cambiar: ' + e.message); }
});
$('#setGate').oninput = e => { cfg.gate = +e.target.value; saveCfg(); };
$('#setLoop').onchange = e => {
  A.loop = e.target.checked;
  try { A.loop ? A.gate.connect(A.ctx.destination) : A.gate.disconnect(A.ctx.destination); } catch (x) {}
};
$('#setQuality').onchange = e => { cfg.quality = e.target.value; saveCfg(); };
$('#setVoiceFirst').onchange = e => { cfg.voiceFirst = e.target.checked; saveCfg(); voiceGuard(); };
$('#setRes').onchange = e => {
  cfg.res = e.target.value; saveCfg();
  if ([...S.local.values()].some(l => l.kind === 'screen')) toast('La calidad nueva se usa en la próxima pantalla que compartas.');
};
$('#setAutoSub').onchange = e => { cfg.autoSub = e.target.checked; saveCfg(); };
$('#setSubLang').onchange = e => {
  cfg.subLang = e.target.value; saveCfg();
  // reinicia los subtítulos que estén andando con el idioma nuevo
  S.local.forEach(ls => { if (ls.sub && ls.sub.on) { subClose(ls.sub); } });
};
$('#setSubs').onchange = e => { cfg.subs = e.target.checked; saveCfg(); S.tiles.forEach((t, k) => paintSubs(k)); };
$('#setSubOnlyEs').onchange = e => { cfg.subOnlyEs = e.target.checked; saveCfg(); S.tiles.forEach((t, k) => paintSubs(k)); };
$('#setSubSize').onchange = e => { cfg.subSize = e.target.value; saveCfg(); document.querySelectorAll('.subs').forEach(s => s.style.setProperty('--subsize', cfg.subSize)); };

/* ---------------- botones ---------------- */
$('#btnMic').onclick = () => { if (S.deaf) setDeaf(false); else setMuted(!S.muted); };
$('#btnDeaf').onclick = () => setDeaf(!S.deaf);
$('#btnShare').onclick = shareMenu;

/* ---------------- 📺 mandar a la TV (Chromecast) ----------------
   La vista TV es otra página que entra a la sala solo a mirar: muestra lo compartido con su sonido.
   Se abre en una pestaña y esa pestaña se transmite con el menú ⋮ → Transmitir… de Chrome
   (Chrome no ofrece el Chromecast para mandar una página directo desde la página). */
const tvOut = { win: null };
const tvUrl = () => new URL(`${location.pathname}?sala=${encodeURIComponent(S.room)}&tv=1&de=${encodeURIComponent(S.name)}`, location.origin).href;
const tvOn = () => !!(tvOut.win && !tvOut.win.closed);
function tvStop() {
  try { tvOn() && tvOut.win.close(); } catch (e) {}
  tvOut.win = null;
  clearInterval(tvOut.iv);
  $('#btnTv').classList.remove('act');
  tvLocalAudio(false);
}
// mientras la tele muestra lo que comparto, su sonido no suena también en la PC (se escucharía doble);
// a la sala le sigue llegando igual
async function tvLocalAudio(on) {
  let ok = true;
  for (const ls of S.local.values()) {
    if (ls.kind !== 'screen') continue;
    for (const t of ls.stream.getAudioTracks()) {
      try { await t.applyConstraints({ ...t.getConstraints(), suppressLocalAudioPlayback: on }); } catch (e) {}
      const s = t.getSettings();
      if (s.suppressLocalAudioPlayback !== undefined && s.suppressLocalAudioPlayback !== on) ok = false;
    }
  }
  if (on && !ok) toast('Lo que ya estabas compartiendo sigue sonando en la PC: para no escucharlo doble, dejá de compartir y compartilo de nuevo.', 9000);
}
function tvTab() {
  tvOut.win = window.open(tvUrl(), 'salas-tv');
  if (!tvOut.win) { toast('Chrome bloqueó la ventana nueva: permití las ventanas emergentes para esta página.', 7000); return; }
  $('#btnTv').classList.add('act');
  tvLocalAudio(true);
  clearInterval(tvOut.iv);
  tvOut.iv = setInterval(() => { if (!tvOn()) tvStop(); }, 2000);   // si cerraron la pestaña de la TV, vuelve el sonido a la PC
}
$('#btnTv').onclick = e => {
  e.stopPropagation();
  const old = $('#tvMenu'); if (old) { old.remove(); return; }
  const m = document.createElement('div'); m.id = 'tvMenu';
  const item = (title, sub, fn) => { const b = document.createElement('button'); b.innerHTML = `${title}<small>${sub}</small>`; b.onclick = () => { m.remove(); fn(); }; m.appendChild(b); };
  if (tvOn()) {
    item('🗗 Ir a la vista TV', 'La pestaña que se transmite a la tele.', () => tvOut.win.focus());
    item('⏹ Dejar de mandar a la TV', 'Cierra la vista TV.', tvStop);
  } else item('🗗 Abrir vista TV', 'Se abre una pestaña: ahí tocá el menú ⋮ de Chrome → Transmitir… → tu Chromecast.', tvTab);
  document.body.appendChild(m);
  setTimeout(() => document.addEventListener('click', function close(ev) { if (!m.contains(ev.target)) { m.remove(); document.removeEventListener('click', close); } }), 0);
};
$('#btnSet').onclick = openSettings;
$('#btnSide').onclick = () => $('#side').classList.toggle('open');
const toggleChat = show => {
  $('#chat').classList.toggle('hidden', !show);
  if (show) { S.unread = 0; $('#unread').classList.add('hidden'); setTimeout(() => $('#chatIn').focus(), 50); }
  renderTiles();
};
$('#btnChat').onclick = () => toggleChat($('#chat').classList.contains('hidden'));
$('#btnChatClose').onclick = () => toggleChat(false);
$('#chatForm').onsubmit = e => {
  e.preventDefault();
  const text = $('#chatIn').value.trim(); if (!text) return;
  $('#chatIn').value = '';
  addMsg(S.name, text, true);
  broadcast({ t: 'chat', text });
};
$('#btnInvite').onclick = async () => {
  const link = location.origin + location.pathname + '?sala=' + S.room;
  try { await navigator.clipboard.writeText(link); toast('Invitación copiada: ' + link); }
  catch (e) { prompt('Copiá este link:', link); }
};
$('#btnLeave').onclick = () => {
  S.left = true;
  S.local.forEach(ls => { if (ls.kind === 'screen') stopShare(ls.sid); });
  tvStop();
  try { S.me && S.me.destroy(); } catch (e) {}
  try { S.reg && (clearInterval(S.reg._iv), clearInterval(S.reg._iv3), S.reg.destroy()); } catch (e) {}
  location.href = location.pathname + '?sala=' + S.room;
};
document.addEventListener('keydown', e => {
  if (e.target.matches('input,textarea,select') || $('#room').classList.contains('hidden')) return;
  if (e.key === 'm' || e.key === 'M') $('#btnMic').click();
});
window.addEventListener('pagehide', () => { try { S.me && S.me.destroy(); S.reg && S.reg.destroy(); } catch (e) {} });

/* =====================================================================
   APP: instalar, avisar versión nueva y seguir hablando con el celular minimizado
   ===================================================================== */
const MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
const IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (!standalone()) $('#installBox').classList.remove('hidden'); });
window.addEventListener('appinstalled', () => { installEvt = null; $('#installBox').classList.add('hidden'); toast('¡Listo! Salas de Voz quedó instalada con su ícono.'); });
if (MOBILE && !standalone()) $('#installBox').classList.remove('hidden');
$('#btnInstall').onclick = async () => {
  if (installEvt) {
    installEvt.prompt();
    await installEvt.userChoice.catch(() => {});
    installEvt = null; return;
  }
  if (IOS) toast('En iPhone: abrí esta página en Safari, tocá Compartir ⬆️ y elegí «Agregar a pantalla de inicio».', 9000);
  else toast('Abrí esta página en Chrome, tocá el menú ⋮ y elegí «Instalar app» o «Agregar a pantalla principal».', 9000);
};
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

// si se publica una versión nueva mientras la página está abierta, se avisa (no se recarga sola para no cortar la llamada)
(function () {
  let first = null;
  const check = () => fetch('app.js', { method: 'HEAD', cache: 'no-store' }).then(r => {
    const tag = r.headers.get('etag') || r.headers.get('last-modified'); if (!tag) return;
    if (first === null) first = tag; else if (tag !== first) $('#update').classList.remove('hidden');
  }).catch(() => {});
  check(); setInterval(check, 3 * 60e3);
})();
$('#update').onclick = () => {
  if (S.me && !S.left) $('#btnLeave').click();
  else location.reload();
};

// En el celular, con la app minimizada el sistema puede frenar el procesamiento de sonido de la página:
// mientras está minimizada se manda el micrófono directo (con el filtro del propio celular) y al volver
// se pone de nuevo el quitado de ruido inteligente.
let bgRaw = false;
function micSenders() {
  const ls = S.local.get('mic'); if (!ls) return [];
  return [...ls.calls.values()].flatMap(c => c.peerConnection ? c.peerConnection.getSenders().filter(s => s.track && s.track.kind === 'audio') : []);
}
function bgVoice(hidden) {
  if (!MOBILE || !A.raw || !A.dest || !S.me || S.left) return;
  const raw = A.raw.getAudioTracks()[0], proc = A.dest.stream.getAudioTracks()[0];
  if (!raw || !proc || bgRaw === hidden) return;
  bgRaw = hidden;
  raw.enabled = hidden ? !S.muted : true;
  micSenders().forEach(s => s.replaceTrack(hidden ? raw : proc).catch(() => {}));
  if (!hidden && A.ctx.state === 'suspended') A.ctx.resume().catch(() => {});
}
document.addEventListener('visibilitychange', () => bgVoice(document.hidden));

// Volver a escuchar: al salir un rato (otra app, una llamada, se apagó el auricular) el sistema puede
// pausar el sonido de la página y no lo vuelve a arrancar solo. Se revisa seguido y al volver a la página.
async function revive() {
  if (!S.me || S.left || TV) return;
  if (A.ctx && A.ctx.state !== 'running' && A.ctx.state !== 'closed') A.ctx.resume().catch(() => {});
  // si el parlante o auricular elegido ya no está, se usa el normal hasta que vuelva
  let out = cfg.out || '';
  if (out && canSink) {
    try { const outs = await navigator.mediaDevices.enumerateDevices(); if (!outs.some(d => d.kind === 'audiooutput' && d.deviceId === out)) out = ''; } catch (e) {}
  }
  let stuck = false;
  const tries = [];
  S.remote.forEach(r => {
    const el = r.el; if (!el) return;
    if (canSink && el.sinkId !== out) el.setSinkId(out).catch(() => {});
    if (el.paused) tries.push(el.play().catch(() => { stuck = true; }));
  });
  if (A.ctx && A.ctx.setSinkId && canSink && (A.ctx.sinkId || '') !== out) A.ctx.setSinkId(out).catch(() => {});
  await Promise.all(tries);
  const b = $('#reviveBtn');
  if (stuck && !b) {
    const x = document.createElement('button'); x.id = 'reviveBtn'; x.className = 'btn';
    x.textContent = '🔊 Tocá acá para volver a escuchar a los demás';
    x.style.cssText = 'position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:9999;padding:12px 18px;font-size:15px;box-shadow:0 4px 20px #0008';
    x.onclick = () => { x.remove(); revive(); };
    document.body.appendChild(x);
  } else if (!stuck && b) b.remove();
}
setInterval(revive, 3000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(revive, 300); });
window.addEventListener('focus', () => setTimeout(revive, 300));
document.addEventListener('pointerdown', () => { if (S.me && !S.left && !TV) { S.remote.forEach(r => r.el && r.el.paused && r.el.play().catch(() => {})); A.ctx && A.ctx.state !== 'running' && A.ctx.resume().catch(() => {}); } }, true);
navigator.mediaDevices && navigator.mediaDevices.addEventListener && navigator.mediaDevices.addEventListener('devicechange', () => setTimeout(revive, 500));

// controles en la notificación del celular / teclas multimedia
function mediaSession() {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title: 'Salas de Voz', artist: $('#roomName').textContent, artwork: [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png' }] });
    navigator.mediaSession.playbackState = 'playing';
  } catch (e) {}
  const set = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch (e) {} };
  set('togglemicrophone', () => $('#btnMic').click());
  set('hangup', () => $('#btnLeave').click());
  set('pause', () => {});   // que «pausa» no corte el sonido de los amigos
  set('play', () => {});
}
function mediaMic() { try { navigator.mediaSession && navigator.mediaSession.setMicrophoneActive && navigator.mediaSession.setMicrophoneActive(!S.muted); } catch (e) {} }

// para revisar desde la consola
window.SALA = { S, A, cfg, voiceGuard };

// botón 🏠 de todos los juegos (../inicio.js): si estás en una sala, primero se sale bien
window.INICIO = {
  enJuego: () => !!S.me && !S.left,
  pregunta: '¿Salir de la sala de voz y volver a todos los juegos?',
  salir() {
    S.left = true;
    S.local.forEach(ls => { if (ls.kind === 'screen') stopShare(ls.sid); });
    tvStop();
    try { S.me && S.me.destroy(); } catch (e) {}
    try { S.reg && (clearInterval(S.reg._iv), clearInterval(S.reg._iv3), S.reg.destroy()); } catch (e) {}
  },
};

// descargar el .exe para Windows (no se muestra dentro de la app ya instalada)
if (/Windows/.test(navigator.userAgent) && !MOBILE && !standalone() && new URLSearchParams(location.search).get('app') !== 'win') {
  $('#winDl').classList.remove('hidden'); $('#winDlNote').classList.remove('hidden');
}
