'use strict';
/* Sobrevivencia Nacional: Odisea Paraguaya — runner 2D de scroll lateral para celular.
   Todo se dibuja en el canvas con figuras simples (sin imágenes), así carga al toque. */

const cv = document.getElementById('cv');
let ctx = cv.getContext('2d');
const H = 360, GY = 292;            // alto lógico de la pantalla y altura del piso
let W = 640, KS = 1;                // ancho lógico (depende de la pantalla) y escala real
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
function rng(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;

function resize() {
  const vw = innerWidth, vh = innerHeight, portrait = vh > vw;
  W = Math.round(clamp(H * vw / vh, 520, 760));
  KS = Math.min(vw / W, vh / H);
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(W * KS * dpr); cv.height = Math.round(H * KS * dpr);
  cv.style.width = Math.round(W * KS) + 'px'; cv.style.height = Math.round(H * KS) + 'px';
  KS *= dpr;
  document.body.classList.toggle('portrait', portrait);
  $('#giro').style.top = (Math.round(H * KS / dpr) + 8) + 'px';
}
addEventListener('resize', resize); resize();

/* ====================== GUARDADO ====================== */
function load() {
  const d = { char: null, unlocked: 1, enc: {}, clockAt: {}, sound: true };
  try { return Object.assign(d, JSON.parse(localStorage.getItem('odisea-v1') || '{}')); } catch (e) { return d; }
}
let S = load();
function save() { try { localStorage.setItem('odisea-v1', JSON.stringify(S)); } catch (e) {} }

/* ====================== SONIDO ====================== */
let AC = null;
function ac() {
  if (!S.sound) return null;
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(f, d, type = 'square', vol = .07, f2 = 0, delay = 0) {
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + d);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + .02);
}
const SFX = {
  jump() { tone(380, .14, 'square', .05, 720); },
  coin() { tone(990, .07, 'square', .05); tone(1480, .12, 'square', .05, 0, .06); },
  hit() { tone(220, .35, 'sawtooth', .09, 60); },
  bump() { tone(160, .15, 'triangle', .1, 90); },
  eat() { tone(520, .08, 'triangle', .08); tone(660, .08, 'triangle', .08, 0, .08); tone(880, .14, 'triangle', .08, 0, .16); },
  pay() { tone(1200, .05, 'square', .04); tone(1600, .05, 'square', .04, 0, .05); tone(2000, .1, 'square', .04, 0, .1); },
  alarm() { for (let i = 0; i < 4; i++) { tone(880, .18, 'square', .05, 0, i * .4); tone(660, .18, 'square', .05, 0, i * .4 + .2); } },
  moto() { for (let i = 0; i < 6; i++) tone(70 + (i % 2) * 25, .22, 'sawtooth', .07, 55, i * .2); },
  sertanejo() { [392, 494, 587, 494, 392, 330, 392, 494].forEach((f, i) => tone(f, .16, 'triangle', .06, 0, i * .17)); },
  rain() { for (let i = 0; i < 8; i++) tone(200 + Math.random() * 300, .1, 'triangle', .02, 0, i * .12); },
  power() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .12, 'square', .05, 0, i * .07)); },
  win() { [523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, .2, 'square', .06, 0, i * .14)); },
  whistle() { tone(2400, .3, 'sine', .06, 2600); tone(2400, .25, 'sine', .06, 2200, .35); },
  laugh() { [600, 700, 600, 760].forEach((f, i) => tone(f, .09, 'sine', .05, 0, i * .11)); },
  throw() { tone(600, .12, 'triangle', .06, 300); },
};
function sfx(n) { try { SFX[n] && SFX[n](); } catch (e) {} }

/* ====================== PERSONAJES ====================== */
const CHARS = {
  trabajador: { name: 'El Trabajador', apodo: 'Godínez Paraguayo', lives: 3, coins: 2000, spd: 1, energy: 100, heat: .6, drink: 2, jump: 1, push: true,
    hab: 'Tolerancia al Estrés: con el calor se cansa mucho más lento.', ven: 'El tereré y la bebida le rinden el doble. Pasa empujando a vendedores y multitudes.', des: 'Arranca con poca plata (las cuotas…).' },
  estudiante: { name: 'Estudiante Universitario', apodo: 'El Guerrero de la UNA', lives: 2, coins: 2000, spd: 1, energy: 100, heat: 1, drink: 1, jump: 1, mochila: 2, zombi: true, grace: 3,
    hab: 'Mochila de Supervivencia: guarda 2 comidas en vez de 1.', ven: 'Inmune a los Universitarios Zombis. Corre 3 segundos más con la energía en cero (ansiedad).', des: 'Solo 2 chipas (vidas): viene sin dormir.' },
  senora: { name: 'La Señora', apodo: 'Mamá Guasu', lives: 3, coins: 2000, spd: 1, energy: 100, heat: 1, drink: 1, jump: .9, chancla: true, intimida: true,
    hab: 'Tiro de Chancla 👡: noquea motochorros, vendedores y cuidacoches.', ven: 'Intimidación: los limpiavidrios ni se le acercan.', des: 'Salta menos: va cargada de bolsas.' },
  karai: { name: 'Señor Adulto', apodo: 'Don Karai', lives: 5, coins: 8000, spd: .86, energy: 100, heat: 1, drink: 1, jump: 1, half: true,
    hab: 'Respeto a las Canas: empieza cada ciudad con ₲8.000.', ven: 'Le cobran la mitad en todo. Tiene 5 chipas (vidas).', des: 'Camina y corre más lento.' },
  nino: { name: 'El Niño', apodo: 'Mitã\'i', lives: 3, coins: 1000, spd: 1.15, energy: 60, heat: 1, drink: 1, jump: 1.04, small: true, dodge: true,
    hab: 'Sigilo: cabe debajo de autos y en cajas donde nadie más entra.', ven: 'Esquiva solo el primer golpe de cada ciudad. Es el más rápido.', des: 'La barra de energía más corta del juego.' },
};
const CHAR_ORDER = ['trabajador', 'estudiante', 'senora', 'karai', 'nino'];
const LOOKS = {
  trabajador: { skin: '#c98d5e', shirt: '#9cc7ea', pants: '#2d3550', hair: '#2a1a10', tie: '#c0392b' },
  estudiante: { skin: '#d9a06f', shirt: '#6d6f78', pants: '#3b4a6b', hair: '#1b1410', back: '#2e7d32', glasses: 1 },
  senora: { skin: '#b97a4f', shirt: '#e86fa0', pants: '#e86fa0', dress: 1, hair: '#3a2418', bun: 1, bags: 1 },
  karai: { skin: '#c08a60', shirt: '#f1efe6', pants: '#7b6a4f', hair: '#dedede', hat: 'piri', mustache: 1 },
  nino: { skin: '#d39b6b', shirt: 'albirroja', pants: '#1d3f8f', hair: '#1a120c', scale: .76 },
  limpia: { skin: '#a8714a', shirt: '#f08a24', pants: '#3a3a3a', hair: '#111', cap: '#c62828' },
  hincha: { skin: '#b57a52', shirt: 'luque', pants: '#222', hair: '#111' },
  zombi: { skin: '#b9b49a', shirt: '#8e8e8e', pants: '#4a4a5a', hair: '#222', bags2: 1, back: '#7b1f1f' },
  carre: { skin: '#9c6844', shirt: '#e0e0e0', pants: '#5a4632', hair: '#111', cap: '#2e7d32' },
  vend: { skin: '#c58b5d', shirt: '#ffd54f', pants: '#333', hair: '#222' },
  pasero: { skin: '#a06a42', shirt: '#3e7cb1', pants: '#444', hair: '#111' },
  turista: { skin: '#f0c8a0', shirt: '#4dd0e1', pants: '#f5f5f5', hair: '#c9a14a', cap: '#ff7043', sun: 1 },
  artesano: { skin: '#a6704a', shirt: '#8d6e63', pants: '#4e342e', hair: '#222', hat: 'piri' },
  zorro: { skin: '#b47b50', shirt: '#c6e832', pants: '#24314f', hair: '#111', cap: '#24314f' },
  chorro: { skin: '#8d5a3a', shirt: '#2b2b2b', pants: '#1c1c1c', hair: '#111', helmet: '#444' },
  chorro2: { skin: '#8d5a3a', shirt: '#7a1f1f', pants: '#1c1c1c', hair: '#111', helmet: '#c62828' },
  peregrino: { skin: '#b98256', shirt: '#fafafa', pants: '#1565c0', hair: '#2a1a10', cap: '#fdd835', back: '#8d6e63' },
  escolar: { skin: '#d39b6b', shirt: '#fafafa', pants: '#1d3f8f', hair: '#1a120c', scale: .8, back: '#c62828' },
  fiestero: { skin: '#c98d5e', shirt: '#ff4081', pants: '#00bcd4', hair: '#111', sun: 1 },
  chipera: { skin: '#b07a50', shirt: '#fafafa', pants: '#fafafa', dress: 1, hair: '#222', bun: 1 },
  carretero: { skin: '#9c6844', shirt: '#e0d6c0', pants: '#5a4632', hair: '#111', hat: 'piri' },
  barrendera: { skin: '#b07a50', shirt: '#26a69a', pants: '#26a69a', dress: 1, hair: '#222', bun: 1 },
};
for (const k in LOOKS) LOOKS[k].id = k;

/* ====================== NIVELES ====================== */
const LEVELS = [
  { id: 'asu', name: 'Asunción', sub: 'El Caos Capitalino', len: 4500, sky: ['#7fc6f2', '#dff3ff'], mid: 'ciudad',
    land: ['edificio', 'shopping', 'panteon', 'edificio', 'palacio', 'edificio', 'shopping'],
    feat: { limpia: 3, raudal: 2.2, bache: 1, plat: .7, small: .4 }, hides: ['parada', 'basurero'],
    boss: { k: 'ola', n: 'El Raudal de la Avenida' },
    tip: 'Cuando empieza a llover tenés 3 segundos: subite a la vereda alta o escondete en una parada. Para esquivar al limpiavidrios, saltalo por encima o escondete hasta que se vaya. Si te alcanza, le pagás ₲2.000 o te atrasa.',
    audio: 'Hola mi hijo, soy tu abuela. ¿Ya saliste? Hice sopa paraguaya y chipa guasu para la Nochebuena. Está nublado por Asunción, no te vayas a mojar que después te engripás. Te espero, eh.' },
  { id: 'luq', name: 'Luque', sub: 'La República Independiente', len: 4800, sky: ['#5aa9e6', '#e8f1ff'], mid: 'casas', blue: 1,
    land: ['estadio', 'casa', 'pasarela', 'estadio', 'casa'],
    feat: { moto: 3, hinchas: 2, bache: 1, limpia: 1, small: .5 }, hides: ['despensa', 'basurero'], power: 'kure',
    boss: { k: 'motojefe', n: 'El Motochorro Jefe' },
    tip: 'Si escuchás el BRUM BRUM, metete en la despensa o detrás del basurero (botón ⤵). Donde hay hinchas, caminá despacio: si corrés, te ven.',
    audio: '¿Por dónde andás, mi hijo? Me dijeron que hay partido en Luque. Andá despacito y no le mirés a nadie. Y cuidado con los motochorros, guardá bien tu celular.' },
  { id: 'slo', name: 'San Lorenzo', sub: 'La Ciudad Universitaria… y del Bache', len: 5000, sky: ['#9cc9e8', '#f3f0e0'], mid: 'ciudad',
    land: ['catedral', 'una', 'mercado', 'catedral', 'una', 'mercado'],
    feat: { bache: 3, superbache: 1.8, carre: 2, vend: 2, zombi: 2 },
    boss: { k: 'bache', n: 'El Bache Madre' },
    tip: 'Los súper baches se saltan corriendo. Los universitarios zombis caminan lento y te tapan: saltalos. Ojo con los carretilleros.',
    audio: 'Mi hijo, no te vayas a caer en los baches de San Lorenzo. Tu tío se cayó en uno en el 2019 y todavía no lo encontramos. Mentira… o no.' },
  { id: 'cap', name: 'Capiatá', sub: 'La Ruta Mística', len: 5000, sky: ['#f2a65a', '#ffe2b8'], night: 1, mid: 'monte',
    land: ['monte', 'iglesia', 'monte', 'monte', 'casa'],
    feat: { vaca: 4, ramas: 2, bache: 1, small: .3 }, hides: ['basurero'],
    boss: { k: 'pombero', n: 'El Pombero' },
    tip: 'Las vacas no se mueven del asfalto: saltalas. Cuando oscurece, desde los árboles te tiran ramitas.',
    audio: 'Ya se está haciendo de noche. En Capiatá no le hagas caso a nadie que te silba desde el monte. Si escuchás un silbido, es el Pombero. Llevale un caramelo por si acaso.' },
  { id: 'are', name: 'Areguá', sub: 'El Oasis de la Frutilla', len: 5000, sky: ['#86cdf0', '#eaf7ff'], mid: 'colonial',
    land: ['lago', 'casona', 'cerro', 'lago', 'casona'],
    feat: { cantaros: 3, bache: 1, limpia: 1, plat: .6 }, power: 'frutilla', encargo: 'frutillas',
    boss: { k: 'artesanos', n: 'Los Artesanos Furiosos' },
    tip: 'Si pasás corriendo por los cántaros, los rompés y los artesanos te corren con la escoba. Pasá caminando o saltalos. La Súper Frutilla te hace invencible 10 segundos.',
    audio: 'Ah, y traeme frutillas de Areguá, de las grandes, para el postre. No te las vayas a comer todas en el camino, ¡te conozco!' },
  { id: 'nem', name: 'Ñemby', sub: 'La Cantera y el Embotellamiento', len: 5200, sky: ['#f6c66a', '#fff1c9'], heat: 2, mid: 'casas',
    land: ['cantera', 'casa', 'cantera', 'casa'],
    feat: { camion: 2, tere: 2.2, bache: 2, superbache: 1, limpia: 1 },
    boss: { k: 'camion', n: 'El Camión Tumba' },
    tip: 'Hace un calor bárbaro: la energía se gasta el doble y caminando no se recupera. Buscá los puestos de tereré o te desmayás.',
    audio: '¿Todavía no llegaste? Dicen que en Acceso Sur está todo trancado y hace un calor bárbaro. Tomá mucho tereré, che memby.' },
  { id: 'cde', name: 'Ciudad del Este', sub: 'El Laberinto de las Compras', len: 5400, sky: ['#7a6fd6', '#f5c1e8'], mid: 'neon',
    land: ['puente', 'galeria', 'galeria', 'puente', 'galeria'],
    feat: { pasero: 3, mototaxi: 3, iphone: 2, small: .5, bache: .6 }, power: 'electronico', encargo: 'tele',
    boss: { k: 'cajas', n: 'El Pasero Gigante' },
    tip: 'Los paseros cargan cajas enormes: saltalos o te aplastan. Los mototaxis no frenan. Si el del "iPhone barato" te agarra, perdés plata.',
    acto: 'FIN DEL ACTO 1. Te subiste al colectivo en Ñemby, te dormiste… y despertaste en Ciudad del Este.',
    audio: '¡¿Cómo que estás en Ciudad del Este?! Bueno, ya que estás ahí, comprame un tele nuevo, que el mío ya no agarra Telefuturo. Y que no sea de los truchos, eh.' },
  { id: 'enc', name: 'Encarnación', sub: 'La Perla del Sur y del Costo Alto', len: 5400, sky: ['#4fc3f7', '#fffde7'], sol: 1, heat: 1.5, mid: 'costa',
    land: ['costanera', 'precios', 'playa', 'costanera', 'precios'],
    feat: { semaforo: 2, turista: 3, sombrilla: 3, tere: .6 }, encargo: 'termo',
    boss: { k: 'zorro', n: 'El Zorro Supremo' },
    tip: 'Acá las reglas se cumplen: si cruzás con el semáforo en rojo, el zorro te saca toda la plata. El sol te gasta la energía: andá de sombrilla en sombrilla.',
    audio: 'Mi comadre de Encarnación tiene mi termo, el forrado de cuero. Pasá a buscarlo. Y cuidado que ahí sí te multan, cruzá solamente con verde.' },
  { id: 'pjc', name: 'Pedro Juan Caballero', sub: 'La Frontera Seca', len: 5600, sky: ['#e58a5a', '#ffd9a8'], mid: 'frontera',
    land: ['frontera', 'frontera', 'frontera'],
    feat: { frontera: 2.4, camioneta: 2, balacera: 2, bache: 1 }, hides: ['rueda', 'blindado'],
    boss: { k: 'camioneta', n: 'Las 23:59' },
    tip: 'Al cruzar de Paraguay a Brasil los controles se dan vuelta un rato. Si suena la alarma, tenés 2 segundos para esconderte. Las camionetas no se saltan: escondete.',
    audio: 'Ya falta poquito, mi hijo. Ya está la mesa servida. La casa está en la frontera, en la vereda paraguaya. ¡No te vayas a pasar al Brasil!', casa: 'CASA DE ÑA CHOLA' },
  /* ---------- ACTO 3: rumbo al Año Nuevo (31 de diciembre) ---------- */
  { id: 'con', name: 'Concepción', sub: 'La Perla del Norte', len: 5400, sky: ['#f3b562', '#fff0c8'], heat: 1.5, mid: 'casas',
    land: ['rio', 'puerto', 'casa', 'rio', 'iglesia'],
    feat: { carreta: 2.5, mototaxi: 2.5, bache: 1.5, tere: 1, limpia: .6 }, hides: ['parada', 'basurero'],
    boss: { k: 'carreta', n: 'La Carreta Desbocada' },
    acto: 'FIN DEL ACTO 2. Pasó la Navidad y Ña Chola anunció que el Año Nuevo se festeja en lo de la tía Rosa, en Asunción. Te subiste a un barco para volver… te dormiste… y despertaste en Concepción.',
    tip: 'Las carretas con caballo no frenan: saltalas. Los mototaxis cruzan sin avisar. Hace calor: buscá tereré.',
    audio: '¡Mi hijo! ¿Cómo que estás en Concepción? ¡Ay, Dios mío! Bueno, el 31 a la noche te quiero en lo de tu tía Rosa, en Asunción. Y no te vuelvas a dormir en cualquier lado, eh.' },
  { id: 'fil', name: 'Filadelfia', sub: 'El Chaco Infinito', len: 5400, sky: ['#f7c873', '#fff6d8'], heat: 2.2, mid: 'campo', dirt: 1,
    land: ['molino', 'palo', 'molino', 'palo'],
    feat: { nandu: 2.5, viento: 1.5, leche: 1.8, bache: 1.2, superbache: .6 },
    boss: { k: 'remolino', n: 'El Remolino del Chaco' },
    tip: 'El calor del Chaco es el peor del juego: tomá leche fría y tereré. Los ñandúes corren más rápido que vos: saltalos. Con el remolino no se ve nada y el viento te empuja para atrás.',
    audio: '¿Cómo que agarraste el colectivo para el Chaco? ¡Era para el otro lado, criatura! Ya que estás, tomá mucha agua, que ahí el calor no perdona. Y no corras detrás de los ñandúes.' },
  { id: 'ovi', name: 'Coronel Oviedo', sub: 'La Capital del Cruce', len: 5400, sky: ['#8ccbee', '#eef8ff'], mid: 'ciudad',
    land: ['surtidor', 'casa', 'surtidor', 'iglesia'],
    feat: { colectivo: 2.5, chipera: 1.5, limpia: 1.5, bache: 1.5, superbache: .8, carre: 1 }, hides: ['parada'],
    boss: { k: 'colectivo', n: 'El Colectivo de Larga Distancia' },
    tip: 'Los colectivos de larga distancia no frenan: cuando suena la bocina, escondete en la parada. Las chiperas te venden chipa (+1 vida).',
    audio: 'Bien, mi hijo, ya estás volviendo. En Oviedo comete una chipa en el cruce, pero fijate bien el cartel del colectivo, que si no terminás en Brasil otra vez.' },
  { id: 'vil', name: 'Villarrica', sub: 'La Ciudad Culta del Guairá', len: 5400, sky: ['#9fd3f0', '#f1f8ff'], mid: 'colonial',
    land: ['ybytyruzu', 'iglesia', 'casona', 'ybytyruzu'],
    feat: { perro: 3, bici: 2, vend: 1, bache: 1.2, small: .4 }, encargo: 'guitarra',
    boss: { k: 'perro', n: 'El Perro Jefe del Barrio' },
    tip: 'Los perros del barrio te corren: saltalos y se quedan atrás, o escondete. Los escolares en bici no frenan.',
    audio: 'Pasá por Villarrica a buscar la guitarra de tu tío Ramón. Sin guitarra no hay Año Nuevo, ya sabés cómo es él. Y cuidado con los perros del barrio, que esos muerden de verdad.' },
  { id: 'caa', name: 'Caacupé', sub: 'La Capital Espiritual', len: 5600, sky: ['#a7d8f5', '#fffaf0'], mid: 'casas',
    land: ['basilica', 'casa', 'mercado', 'basilica'],
    feat: { peregrino: 3, promesero: 2, chipera: 2, vend: 1.2, bache: .8 }, encargo: 'vela',
    boss: { k: 'multitud', n: 'La Multitud Peregrina' },
    tip: 'Los peregrinos caminan despacio y te tapan el paso: saltalos. A los promeseros que van de rodillas saltalos con cuidado. Acá la chipa es la mejor del país.',
    audio: 'Ya que pasás por Caacupé, traeme una vela bendecida de la Basílica, para empezar bien el año. Hay mucha gente de la promesa: andá despacito y con respeto.' },
  { id: 'sbe', name: 'San Bernardino', sub: 'La Fiesta del Lago', len: 5600, sky: ['#5ec4f0', '#fff3e0'], sol: 1, heat: 1.3, mid: 'costa',
    land: ['lago', 'escenario', 'casona', 'lago'],
    feat: { fiesta: 2.5, cuatri: 2.5, sombrilla: 2, turista: 1.2, tere: .6 },
    boss: { k: 'trencito', n: 'El Trencito de la Fiesta' },
    tip: 'Si pasás caminando por la fiesta, te agarran para bailar: pasá corriendo. Los cuatriciclos no frenan. El sol pega: andá de sombra en sombra.',
    audio: '¿San Ber? ¿Y qué estás haciendo en San Ber, de fiesta? ¡Ni se te ocurra quedarte a bailar! Pasá rapidito que te estamos esperando.' },
  { id: 'are2', g: 'are', name: 'Areguá (otra vez)', sub: 'Las Frutillas del Clericó', len: 5400, sky: ['#86cdf0', '#eaf7ff'], mid: 'colonial',
    land: ['lago', 'casona', 'cerro', 'lago', 'casona'],
    feat: { cantaros: 3, perro: 1.2, limpia: 1, bache: 1.2, plat: .6 }, power: 'frutilla', encargo: 'clerico',
    boss: { k: 'artesanos', n: 'Los Artesanos (todavía enojados)' },
    tip: 'Los artesanos todavía se acuerdan de vos: pasá caminando por los cántaros. Ahora también hay perros sueltos.',
    audio: '¡Ay, me olvidé! Para el clericó de Año Nuevo necesito más frutillas. Ya sé que estuviste en Areguá, mi hijo, pero las de Navidad te las comiste vos. Volvé y traeme otra caja.' },
  { id: 'luq2', g: 'luq', name: 'Luque (otra vez)', sub: 'La Valija Perdida del Aeropuerto', len: 5600, sky: ['#5aa9e6', '#e8f1ff'], mid: 'casas', blue: 1,
    land: ['aeropuerto', 'estadio', 'casa', 'pasarela', 'aeropuerto'],
    feat: { moto: 3, hinchas: 1.5, mototaxi: 1, bache: 1.2, limpia: 1 }, hides: ['despensa', 'basurero'], power: 'kure', encargo: 'valija',
    boss: { k: 'motojefe', n: 'El Motochorro Jefe (la revancha)' },
    tip: 'Los motochorros volvieron: con el BRUM BRUM escondete. Donde están los hinchas, caminá despacio.',
    audio: 'Tu primo llegó de España y se le perdió la valija en el aeropuerto de Luque. Andá a buscarla, que adentro están los regalos. Y cuidado con los motochorros, que ya te conocen.' },
  { id: 'ita', name: 'Itauguá', sub: 'La Ciudad del Ñandutí', len: 5600, sky: ['#b39ddb', '#fff0f6'], mid: 'casas',
    land: ['nandutis', 'iglesia', 'casa', 'nandutis'],
    feat: { tela: 3, moto: 1.2, limpia: 1, bache: 1.2, carre: .8 }, hides: ['despensa', 'basurero'], encargo: 'mantel',
    boss: { k: 'arana', n: 'La Ñandu Guasu' },
    tip: 'Los ñandutíes colgados no se saltan: mantené ⤵ para agacharte y pasá por abajo. Si te enredás, te atrasa.',
    audio: 'Me olvidé el mantel de ñandutí para la mesa. Mi comadre de Itauguá te lo da. Y cuidado con los ñandutíes colgados, agachate para pasar que si los rompés te matan.' },
  { id: 'asu2', g: 'asu', name: 'Asunción · Año Nuevo', sub: 'Las Doce en lo de la Tía Rosa', len: 6000, sky: ['#1a2350', '#3a3170'], night: 2, fuegos: 1, mid: 'ciudad',
    land: ['edificio', 'palacio', 'edificio', 'panteon', 'shopping'],
    feat: { buscapies: 3, petardos: 1.6, limpia: 1, raudal: .7, bache: 1 }, hides: ['parada', 'basurero'],
    boss: { k: 'cuete', n: 'El Cuete Gigante' }, casa: 'CASA DE LA TÍA ROSA',
    tip: 'Los buscapiés corren por el piso: saltalos. Cuando empieza la lluvia de petardos, escondete. ¡Tenés que llegar antes de las 00:00!',
    audio: '¡Ya casi son las doce! Estamos todos en lo de tu tía Rosa. Cuidado con los cuetes, que la gente tira de todo. ¡Corré, mi hijo, que sin vos no brindamos!' },
  /* ---------- ACTO 4: los Reyes Magos (5 de enero) ---------- */
  { id: 'par', name: 'Paraguarí', sub: 'Entre el Cerro y el Tren', len: 5600, sky: ['#8ec9ea', '#fdf1d6'], mid: 'casas',
    land: ['santotomas', 'estacion', 'casa', 'santotomas', 'iglesia'],
    feat: { piedra: 3, riel: 2.5, bache: 1.2, limpia: .7, chipera: .8 }, encargo: 'pasto',
    boss: { k: 'tren', n: 'El Tren Sin Frenos' },
    acto: 'FIN DEL ACTO 3. Pasó el Año Nuevo y ahora la abuela quiere ir a la fiesta de San Baltazar en Kamba Kua, la noche de Reyes. Te subiste al tren viejo para adelantar camino… te dormiste… y despertaste en Paraguarí.',
    tip: 'Las piedras bajan del cerro picando: saltalas cuando están abajo o pasá cuando rebotan alto. En el cruce del tren, si suenan las luces rojas, esperá afuera de las vías.',
    audio: '¡Mi hijo! Mañana es Reyes y nadie juntó pasto para los camellos. Traeme un buen fardo de Paraguarí, que ahí crece lindo al lado del cerro. Y mirá bien antes de cruzar la vía.' },
  { id: 'pil', name: 'Pilar', sub: 'Esteros, Camalotes y Carpinchos', len: 5600, sky: ['#7cc4c9', '#f3fbe6'], mid: 'campo',
    land: ['estero', 'cabildo', 'casa', 'estero', 'iglesia'],
    feat: { estero: 3, carpincho: 2.2, mosquitos: 2.2, bache: .7, tere: .5 }, encargo: 'surubi',
    boss: { k: 'yacare', n: 'El Yacaré Guasu' },
    tip: 'El estero se cruza saltando de camalote en camalote: si te quedás parado, se hunden. La nube de mosquitos te chupa la energía: pasá agachado (mantené ⤵).',
    audio: 'Ya que andás paseando, tu tía quiere hacer caldo de surubí. El mejor es el de Pilar. No te quedes parado arriba de los camalotes, que tu tío hizo eso y volvió nadando.' },
  { id: 'aty', name: 'Atyrá', sub: 'La Ciudad Más Limpia', len: 5600, sky: ['#9be0f7', '#ffffff'], mid: 'colonial',
    land: ['limpio', 'casona', 'iglesia', 'limpio', 'cerro'],
    feat: { mojado: 2.6, cascara: 2, barrendera: 2.2, vend: .8, plat: .6, bache: .6 }, encargo: 'zapatos',
    boss: { k: 'barrenderas', n: 'La Comisión de Limpieza' },
    tip: 'El piso recién trapeado resbala: frená antes de llegar. Las cáscaras de banana solo te tumban si pasás corriendo. Y no le pises la vereda a la barrendera: saltala.',
    audio: 'Para que vengan los Reyes hay que dejar los zapatos en la puerta, y los tuyos dan vergüenza. Comprate unos de cuero en Atyrá. ¡Y no me ensucies nada, que ahí limpian hasta los árboles!' },
  { id: 'cde2', g: 'cde', name: 'Ciudad del Este (otra vez)', sub: 'El Reclamo del Tele Trucho', len: 5800, sky: ['#5b50b8', '#f0a8d0'], mid: 'neon',
    land: ['puente', 'galeria', 'galeria', 'puente', 'galeria'],
    feat: { cajon: 3, pasero: 2.2, mototaxi: 2, iphone: 1.5, bache: .8 }, power: 'electronico', encargo: 'tele2',
    boss: { k: 'cajas', n: 'El Pasero Gigante (no acepta devoluciones)' },
    tip: 'Ahora también se caen cajas de los balcones: si ves la sombra en el piso, frená o pasá corriendo, pero no te quedes abajo.',
    audio: '¡El tele que me trajiste era una caja con un ladrillo adentro! Dos semanas le estuve buscando el canal a ese ladrillo. Volvé al Este, reclamá y traeme uno que prenda. ¡Y con factura!' },
  { id: 'fdm', name: 'Fernando de la Mora', sub: 'Noche de Reyes en Kamba Kua', len: 6000, sky: ['#1d1a4a', '#5a2f6b'], night: 2, mid: 'casas',
    land: ['kamba', 'casa', 'kamba', 'iglesia', 'casa'],
    feat: { tambor: 3, fiesta: 1.5, buscapies: 1.5, moto: .9, bache: 1 }, hides: ['despensa', 'basurero'],
    boss: { k: 'camellos', n: 'Los Camellos de los Reyes' }, casa: 'FIESTA DE SAN BALTAZAR', adorno: '👑',
    tip: 'Los camellos son muy altos: subite al tambor y te lanza por encima. En la ronda de baile pasá corriendo. Al final los camellos huelen el pasto que llevás… ¡y te corren!',
    audio: '¡Ya se escuchan los tambores en Kamba Kua! Estamos todos acá con las capas rojas. Llegá antes de las doce, que a esa hora pasan los Reyes y vos sos el que trae el pasto.' },
  /* ---------- ACTO 5: la crecida del río (llevar ayuda y rescatar mascotas) ---------- */
  { id: 'con2', g: 'con', name: 'Concepción (crecida)', sub: 'El río entró a la ciudad', len: 8200, sky: ['#7d8c99', '#cfd6d8'], mid: 'casas', inund: 1, lluvia: .35,
    land: ['techos', 'iglesia', 'albergue', 'techos', 'puerto'],
    feat: { agua: 2, tronco: 2.4, bolsas: 1.6, tablones: 1.6, olla: .6 }, encargo: 'agua',
    boss: { k: 'raigones', n: 'La Correntada de Troncos' },
    acto: 'ACTO 5: LA CRECIDA. El río Paraguay subió como nunca y entró a muchas ciudades. Miles de familias tuvieron que dejar su casa. Esta vez no hay fiesta que valga: la abuela junta donaciones y vos sos quien las lleva, siguiendo el río hasta Pilar.',
    tip: 'Adentro del agua se camina lento: subite a las bolsas de arena cuando puedas y saltá los troncos que trae el río. En los techos hay mascotas esperando: ¡rescatalas! 🐾',
    audio: 'Mi hijo, vos que corriste por todo el país por mi sopa y mi tele, ahora te necesito para algo importante. En Concepción falta agua para tomar. Conseguí unos bidones y llevalos. Y si ves algún animalito arriba de un techo, traelo también.' },
  { id: 'ros', name: 'Rosario', sub: 'Canoas en la calle principal', len: 8200, sky: ['#8a9ba3', '#d9dfd8'], mid: 'campo', inund: 1, lluvia: .2,
    land: ['puerto', 'techos', 'iglesia', 'techos', 'albergue'],
    feat: { canoa: 3, agua: 1.5, tronco: 1.4, tablones: 1.4, carpincho: .8, olla: .6 }, encargo: 'frazadas',
    boss: { k: 'camalotal', n: 'El Camalotal' },
    tip: 'Donde el agua está honda pasa un vecino con su canoa: esperá que llegue a la orilla, subite y quedate quieto hasta el otro lado.',
    audio: 'En Rosario los vecinos se están cruzando en canoa unos a otros. Eso es lo lindo que tenemos. De noche refresca en el albergue, así que juntá frazadas. Y dale las gracias al que rema, ¿eh?' },
  { id: 'asu3', g: 'asu', name: 'Asunción (crecida)', sub: 'Los Bañados y la Costanera', len: 8600, sky: ['#66757f', '#b9c2c6'], mid: 'ciudad', inund: 1, lluvia: .7,
    land: ['costanera', 'techos', 'palacio', 'albergue', 'techos'],
    feat: { cable: 2.6, corriente: 1.8, raudal: 1, bolsas: 1.4, tronco: 1.2, tablones: 1, olla: .6 }, encargo: 'remedios',
    boss: { k: 'crecida', n: 'El Agua que Sube' },
    tip: 'Los cables caídos dan corriente al agua: cuando chispean, esperá afuera. Y donde la correntada empuja, corré o saltá para avanzar.',
    audio: 'En Asunción el agua llegó a los Bañados y hay muchísima gente en los albergues. La enfermera me pasó una lista de remedios. Andá con cuidado: si ves un cable en el agua, ni te acerques, mi hijo.' },
  { id: 'alb', name: 'Alberdi', sub: 'Todos a la lancha', len: 8800, sky: ['#4d5a68', '#9aa7ae'], mid: 'casas', inund: 1, lluvia: 1,
    land: ['canonero', 'techos', 'muro', 'techos', 'canonero'],
    feat: { canoa: 2, corriente: 1.8, tablones: 1.8, cable: 1.4, tronco: 1.2, mosquitos: 1, olla: .6 }, encargo: 'viveres',
    boss: { k: 'tormenta', n: 'La Tormenta' },
    tip: 'Los tablones flojos se hunden rápido: no te pares arriba. Si llegás a una canoa justo cuando se va, tranquilo, siempre vuelve.',
    audio: 'En Alberdi están sacando a las familias en barco antes de que suba más el agua. Llevá víveres: arroz, fideos, aceite, leche. Y si alguien necesita una mano para subir, vos se la das. Acá nadie se queda atrás.' },
  { id: 'pil2', g: 'pil', name: 'Pilar (crecida)', sub: 'La última muralla', len: 9400, sky: ['#5f7382', '#f0c9a0'], mid: 'campo', inund: 1, lluvia: .15,
    land: ['muro', 'cabildo', 'techos', 'muro', 'albergue'],
    feat: { bolsas: 2, canoa: 1.4, cable: 1.4, corriente: 1.4, tronco: 1.6, tablones: 1.4, mosquitos: .8, olla: .6 }, encargo: 'juguetes',
    boss: { k: 'crecida', n: 'La Crecida' }, casa: 'ALBERGUE', adorno: '❤️',
    tip: 'Es el último tramo y tiene un poco de todo. Los vecinos levantaron muros con bolsas de arena: usalos para caminar en seco.',
    audio: 'Falta Pilar, mi hijo. Todo el pueblo está cargando bolsas de arena, grandes y chicos. En el albergue hay muchos mitã\'i, así que llevales unos juguetes. Yo ya estoy acá, revolviendo la olla. Te espero.' },
  /* ---------- ACTO 6: el año sigue (de enero a San Juan) ---------- */
  { id: 'asu4', g: 'asu', name: 'Asunción · La caída de ueno', sub: 'La plata de la abuela', len: 7000, sky: ['#86b7dc', '#f3ead8'], mid: 'ciudad', parejo: 1, dia: '18 ene', hora: 9 * 60,
    land: ['edificio', 'panteon', 'palacio', 'edificio'], frente: ['banco', 'bcp', 'banco'],
    feat: { mani: 3, corte: 2.2, marcha: 2, bache: 1, vend: .8, superbache: .5, chipera: .5, olla: .4 }, hides: ['parada', 'basurero'], encargo: 'carpeta',
    boss: { k: 'marcha', n: 'La Gran Marcha', m: '📣 ¡Te llevó la marea de gente!' },
    acto: 'ACTO 6: EL AÑO SIGUE. La abuela tenía sus ahorros en ueno bank, y el banco cayó. Ella y miles de ahorristas siguen reclamando su plata en la calle. Te toca llevarle los papeles… y ya que estás, cruzar el país todo el año.',
    tip: 'A los grupos de gente saltalos tomando carrera. Si no te da el salto, quedate cerca: al ratito te abren paso. En los cortes esperá el cartel verde. Y donde la marcha viene de frente, te empuja: corré y saltá.',
    audio: 'Mi hijo, ¿te acordás de la platita que junté toda mi vida vendiendo chipa? Estaba en ese banco. Estoy acá con los demás ahorristas, reclamando lo que es nuestro. Traeme la carpeta con mis papeles. Y andá con respeto, que toda esta gente está igual que yo.' },
  { id: 'slo2', g: 'slo', name: 'San Lorenzo · El apagón', sub: 'Se fue la luz después de la tormenta', len: 7000, sky: ['#1a2036', '#2b3048'], night: 2, apagon: 1, lluvia: .22, mid: 'casas', parejo: 1, dia: '2 feb', hora: 20 * 60,
    land: ['catedral', 'casa', 'una', 'mercado', 'casa'],
    feat: { bache: 3, cable: 1.6, perro: 1.6, superbache: .8, moto: .9, carre: .8, tere: .5 }, hides: ['despensa', 'basurero'], encargo: 'radio',
    boss: { k: 'tormenta', n: 'La Tormenta que Vuelve' },
    tip: 'Solo ves lo que alumbra tu celular. Los puntitos naranjas marcan los bordes de los baches. Al final está todavía más oscuro: aprovechá los relámpagos para mirar lejos y juntá las linternas 🔦.',
    audio: '¡Qué tormentón, mi hijo! Se cortó la luz en todo San Lorenzo y la ANDE dice que ya vuelve… desde ayer dice. Traeme la radio a pilas de lo de tu tía. Andá despacito, alumbrando el piso, y si ves un cable caído no te acerques, aunque no haya luz.' },
  { id: 'enc2', g: 'enc', name: 'Encarnación · Carnaval', sub: 'La noche de las comparsas', len: 7000, sky: ['#231545', '#6a2a78'], night: 2, fuegos: 1, papel: 1, guirnalda: ['#ff3d8b', '#ffd23f', '#22c7e8', '#8dff5a', '#b07aff'], mid: 'costa', parejo: 1, dia: '13 feb', hora: 21 * 60,
    land: ['costanera', 'playa'], frente: ['sambo'],
    feat: { comparsa: 3, fiesta: 1.8, mojado: 1.5, turista: 1.3, cuatri: 1, plat: .7, bache: .6 }, hides: ['parada'], encargo: 'plumas',
    boss: { k: 'carroza', n: 'La Carroza de la Reina' },
    tip: 'Las comparsas vienen bailando de a tres: saltalas de una vez. La espuma del piso resbala. En las rondas de baile, pasá corriendo o te quedás hasta el amanecer.',
    audio: 'Para olvidarme un poco del banco me voy al carnaval con las chicas del barrio. ¿Qué te reís? En mis tiempos yo fui reina. Traeme mi tocado de plumas, que quedó en Encarnación. ¡Y no me lo mojes con la nieve loca!' },
  { id: 'cap2', g: 'fdm', name: 'Capiatá · Vuelta a clases', sub: 'Las 6:45 y todavía sin uniforme', len: 7000, sky: ['#f7b98a', '#fff0d6'], mid: 'casas', parejo: 1, dia: '22 feb', hora: 6 * 60 + 15,
    land: ['casa', 'iglesia', 'surtidor'], frente: ['escuela'],
    feat: { bici: 2.6, mochi: 2.2, semaforo: 1.3, colectivo: 1.6, zombi: 1.2, vend: 1, perro: .8, bache: 1, small: .3 }, hides: ['parada', 'despensa'], encargo: 'utiles',
    boss: { k: 'colectivo', n: 'El Colectivo que No Espera' },
    tip: 'Los escolares en bici van tarde y no frenan. Las mochilas tiradas en la vereda te hacen tropezar: saltalas. Cruzá con verde y, cuando suena la bocina, metete en la parada.',
    audio: 'Tu ahijadito empieza hoy el primer grado y se olvidó los útiles en casa. ¡Llevale antes de que toque el timbre! Y comprale una chipa para el recreo. Vos también faltabas mucho, por eso no sabés ni qué colectivo agarrar.' },
  { id: 'sig', name: 'San Ignacio · Tañarandy', sub: 'Viernes Santo a la luz de las velas', len: 7000, sky: ['#1a1838', '#5a3550'], night: 2, candiles: 1, dirt: 1, mid: 'monte', parejo: 1, dia: '26 mar', hora: 18 * 60 + 30,
    land: ['iglesia', 'monte', 'casona', 'monte'],
    feat: { peregrino: 2.6, promesero: 1.8, vaca: 1.4, carreta: 1.2, ramas: 1, chipera: .9, bache: 1.3, superbache: .4 }, hides: ['basurero'], encargo: 'queso',
    boss: { k: 'multitud', n: 'La Procesión' },
    tip: 'Todo el camino está alumbrado con velas en cáscara de apepu. La gente camina despacio: saltala con respeto. Ojo con las vacas y las carretas, que de noche casi no se ven.',
    audio: 'En Semana Santa no se corre, mi hijo… pero vos corré, porque me falta el queso Paraguay para la chipa. En Tañarandy prenden miles de candiles en el camino. Es lo más lindo que vas a ver. Rezá un poquito por mi platita, también.' },
  { id: 'sjb', name: 'San Juan Bautista', sub: 'San Juan dice que sí', len: 7400, sky: ['#15183c', '#4a2348'], night: 2, fogatas: 1, guirnalda: ['#d52b1e', '#ffffff', '#1e62d0', '#ffd23f'], dirt: 1, mid: 'casas', parejo: 1, dia: '24 jun', hora: 19 * 60,
    land: ['casa', 'iglesia'], frente: ['sanjuan'],
    feat: { pelota: 2.6, brasas: 2, buscapies: 1.8, cantaros: 1.2, fiesta: 1, petardos: .8, chipera: .5, bache: 1 }, hides: ['despensa', 'basurero'], encargo: 'almidon',
    boss: { k: 'toro', n: 'El Toro Candil' }, casa: 'PATIO DE ÑA CHOLA', adorno: '🌽',
    tip: 'La pelota tata viene picando: pasá por abajo cuando está alta o saltala cuando está abajo. Las brasas se cruzan corriendo, nunca caminando. ¡Y al final te corre el Toro Candil!',
    audio: '¡Llegó San Juan! Este año el patio de la fiesta es el de casa. Hay pelota tata, brasas y toro candil, todo lo que tu mamá te prohibía. Traeme el almidón para el mbeju, que vienen todos los vecinos… y los de la marcha también, que ya somos familia.' },
  /* ---------- ACTO 7: la última vuelta (los dos finales son largos y van por etapas) ---------- */
  { id: 'caz', name: 'Caazapá · Ola de frío', sub: 'Helada, cocido y poncho', len: 7000, sky: ['#9db8cf', '#eef4f8'], frio: 1, dirt: 1, mid: 'colonial', parejo: 1, dia: '12 jul', hora: 6 * 60 + 30,
    land: ['iglesia', 'casona', 'monte', 'casa'],
    feat: { mojado: 2.6, vaca: 1.4, perro: 1.2, carreta: 1.1, bache: 1.6, ramas: 1, chipera: .8, bici: 1, plat: .6 }, hides: ['despensa', 'basurero'], encargo: 'poncho',
    boss: { k: 'remolino', n: 'El Viento Sur' },
    acto: 'ACTO 7: LA ÚLTIMA VUELTA. Ña Chola te pidió una cosita más… y otra… y otra. Falta un tramo del año para volver a la próxima Nochebuena. Los dos últimos niveles son largos: van por etapas, y en cada etapa se guarda tu partida.',
    tip: 'Con la helada el piso resbala: soltá antes de llegar al bache y saltá con tiempo. El viento sur te va a correr al final.',
    audio: 'Mi hijo, hace un frío que se congeló hasta el gato. Andá a Caazapá y traeme el poncho de sesenta listas que me teje mi comadre. Ponete medias, ponete gorro y tomá cocido caliente. ¡Y no pises la helada, que te vas a caer de cola!' },
  { id: 'yag', name: 'Yaguarón · La noche de los mitos', sub: 'No contestes si te silban', len: 7200, sky: ['#141634', '#3c2a5e'], night: 2, candiles: 1, dirt: 1, mid: 'monte', parejo: 1, dia: '14 ago', hora: 22 * 60,
    land: ['iglesia', 'monte', 'casona', 'monte'],
    feat: { pora: 2.8, jasy: 1.8, perro: 1.3, ramas: 1.1, bache: 1.8, superbache: .6, mosquitos: .7, tere: .4 }, hides: ['basurero'], encargo: 'amuleto',
    boss: { k: 'luison', n: 'El Luisón' },
    tip: 'Las luces malas suben y bajan: pasá por abajo cuando están arriba. Si te toca el Jasy Jatere quedás mareado y los controles se dan vuelta un ratito: saltalo.',
    audio: 'Che memby, tu tío jura que vio al Luisón en Yaguarón. Yo no creo… pero por las dudas traeme el amuleto que dejé en lo de mi prima. Si escuchás un silbido, no contestes. Y si ves un perro negro grande, no es un perro. ¡Corré!' },
  { id: 'mce', name: 'Mariscal Estigarribia', sub: 'El Transchaco Rally', len: 7400, sky: ['#f0b866', '#fdeccb'], dirt: 1, polvo: 1, mid: 'campo', parejo: 1, dia: '5 set', hora: 9 * 60,
    land: ['cerro', 'monte', 'surtidor'], frente: ['rally'],
    feat: { rally: 2.2, cuatri: 1.8, viento: 1.2, nandu: 1.8, superbache: 1, bache: 1.6, camion: .7, leche: .6, vaca: .8 }, hides: ['basurero', 'despensa'], encargo: 'trofeo',
    boss: { k: 'rally', n: 'El Auto número 8', m: '🏁 ¡Te pasó el auto del rally!' },
    tip: 'Cuando suena el motor, viene un auto del rally: escondete con ⤵. Los cuatriciclos se saltan. Ojo con los ñandúes, que no respetan la pista.',
    audio: '¡Tu primo corre el rally, mi hijo! Bueno, es copiloto. Bueno, lleva el mate. Se olvidó el trofeo del año pasado y lo quiere mostrar. Traémelo, y cuidate de esos autos, que pasan y ni saludan.' },
  { id: 'ruta', g: 'cde', name: 'Ruta PY02 · Cruzar el país', sub: 'Del Este a la capital, de un tirón', len: 25500, sky: ['#7fb6e4', '#fdf0d8'], mid: 'neon', parejo: 1, apriete: .82, cola: 2150, dia: '7 dic', hora: 7 * 60,
    land: ['shopping', 'edificio', 'precios'], feat: { bache: 1 }, hides: ['parada', 'despensa', 'basurero'], encargo: 'manto',
    tramos: [
      { n: 'Ciudad del Este', de: 0, sky: ['#7fb6e4', '#fdf0d8'], feat: { carre: 1.8, vend: 1.2, cajon: 1.2, cascara: 1, moto: 1, semaforo: .8, pasero: .8, bache: 1 } },
      { n: 'Caaguazú, camino de tierra', de: .25, hora: 11 * 60, g: 'pjc', dirt: 1, mid: 'campo', land: ['monte', 'casa', 'surtidor'], sky: ['#f0c070', '#fdeecb'], feat: { vaca: 1.4, carreta: 1.1, ramas: 1, bache: 1.5, superbache: 1, cuatri: 1.1, piedra: 1, camion: .5 } },
      { n: 'Caacupé, con los peregrinos', de: .5, hora: 15 * 60, g: 'caa', mid: 'casas', land: ['basilica', 'casa', 'iglesia'], sky: ['#8f9fb5', '#dfe3e8'], lluvia: .35, feat: { peregrino: 1.6, promesero: 1.1, bici: 1.3, raudal: 1, tronco: .9, chipera: .8, bache: 1.2, cable: .7 } },
      { n: 'San Lorenzo, hora pico', de: .75, hora: 19 * 60, g: 'slo', mid: 'casas', land: ['una', 'casa', 'catedral'], frente: ['peaje'], night: 2, sky: ['#3a3560', '#b06a6a'], feat: { colectivo: 1.3, moto: 1.1, perro: 1.2, bache: 1.5, superbache: .8, limpia: 1, semaforo: .8, mototaxi: 1, mochi: .8 } },
    ],
    boss: { k: 'colectivo', n: 'El Doble Piso a Asunción' },
    tip: 'Este nivel es largo: son 4 etapas y en cada una cambian el paisaje y los peligros. Las yuyeras 🧉 guardan tu partida. Guardá energía y comida para el final.',
    audio: 'Mi hijo, mañana es el día de la Virgen y yo bordé un manto… pero lo dejé en Ciudad del Este. Son trescientos y pico de kilómetros, nada más. Cruzá el país, pasá por Caacupé, rezá un poquito y vení. ¡Y no me digas que es lejos, que yo iba caminando!' },
  { id: 'fin', g: 'asu', name: 'Asunción · La última corrida', sub: 'Otra vez Nochebuena, y todo junto', len: 29500, sky: ['#86b7dc', '#f3ead8'], mid: 'ciudad', parejo: 1, apriete: .74, cola: 2500, dia: '24 dic', hora: 15 * 60,
    land: ['edificio', 'panteon', 'palacio'], feat: { bache: 1 }, hides: ['parada', 'despensa', 'basurero'], encargo: 'regalo',
    tramos: [
      { n: 'El centro', de: 0, frente: ['bcp', 'banco'], feat: { mani: 1.6, corte: 1.1, marcha: 1, limpia: 1, semaforo: .8, bache: 1.3, carre: 1 } },
      { n: 'El Mercado 4', de: .2, hora: 17 * 60, mid: 'casas', land: ['mercado', 'galeria', 'casa'], sky: ['#f2b56e', '#ffe9c4'], feat: { carre: 1.4, vend: 1.1, iphone: .8, cascara: 1, barrendera: .9, cajon: 1.1, moto: 1, perro: 1, bache: 1.1, mochi: .8 } },
      { n: 'La tormenta', de: .4, hora: 18 * 60 + 30, lluvia: .8, sky: ['#4d5a6e', '#9aa4ae'], land: ['edificio', 'cabildo', 'costanera'], feat: { raudal: 1.1, cable: 1.2, tronco: 1.1, agua: .6, superbache: 1, bache: 1.2, bici: .9 } },
      { n: 'El apagón', de: .6, hora: 20 * 60, g: 'slo', mid: 'casas', land: ['casa', 'catedral', 'una'], night: 2, apagon: 1, lluvia: .15, sky: ['#1a2036', '#2b3048'], feat: { bache: 2, perro: 1.2, cable: 1, pora: 1.3, moto: .8, superbache: .6 } },
      { n: 'El barrio de la abuela', de: .8, hora: 22 * 60, mid: 'casas', land: ['casa', 'iglesia'], frente: ['pesebre'], night: 2, fuegos: 1, papel: 1, guirnalda: ['#d52b1e', '#ffffff', '#1f8a3c', '#ffd23f'], sky: ['#231545', '#5a2a68'], feat: { buscapies: 1.3, petardos: 1, comparsa: 1.2, pelota: 1.2, brasas: 1, fiesta: .8, cantaros: .9, bache: 1 } },
    ],
    boss: { k: 'todos', n: 'Todo el Paraguay' , m: '🎄 ¡Te alcanzaron todos juntos!' }, casa: 'CASA DE LA ABUELA', adorno: '🎄',
    tip: 'La más larga de todas: 5 etapas, una por cada cosa que ya aprendiste. Se guarda en cada yuyera 🧉. Al final te persiguen todos juntos: llegá con la energía llena.',
    audio: '¿Te acordás de la Nochebuena pasada, mi hijo? Este año no me pidas excusas. Está el pesebre con flor de coco, está la sopa paraguaya, están todos… faltás vos. Cruzá el centro, el mercado, la tormenta y lo que sea. Te espero con la luz prendida.' },
];
const ACT3 = 9;   // desde este nivel empieza el Acto 3 (31 de diciembre)
const ACT4 = 19;  // y desde este el Acto 4 (5 de enero)
const ACT5 = 24;  // y desde este el Acto 5 (la crecida del río)
const ACT6 = 29;  // y desde este el Acto 6 (el año sigue: cada nivel tiene su fecha y su hora)
const ACT7 = 35;  // y desde este el Acto 7 (la última vuelta)
// cada historia: niveles [de, a), fecha, hora de arranque y minutos que suma cada nivel
const HISTORIAS = [
  { de: 0, a: ACT3, dia: '24 dic', hora: 18 * 60, paso: 30 },
  { de: ACT3, a: ACT4, dia: '31 dic', hora: 17 * 60, paso: 35, boton: 'Acto 3, rumbo al Año Nuevo' },
  { de: ACT4, a: ACT5, dia: '5 ene', hora: 20 * 60 + 30, paso: 30, boton: 'Acto 4, la noche de Reyes' },
  { de: ACT5, a: ACT6, dia: '10 ene', hora: 8 * 60, paso: 120, boton: 'Acto 5, la crecida del río' },
  { de: ACT6, a: ACT7, dia: '18 ene', hora: 9 * 60, paso: 0, boton: 'Acto 6, el año sigue' },
  { de: ACT7, a: LEVELS.length, dia: '12 jul', hora: 6 * 60, paso: 0, boton: 'Acto 7, la última vuelta' },
];
const historia = i => HISTORIAS.find(h => i >= h.de && i < h.a);
const ENCARGO = { frutillas: { e: '🍓', n: 'las frutillas de Areguá' }, tele: { e: '📺', n: 'el tele del Este' }, termo: { e: '🧉', n: 'el termo de la comadre' },
  guitarra: { e: '🎸', n: 'la guitarra del tío Ramón' }, vela: { e: '🕯️', n: 'la vela bendecida' }, clerico: { e: '🍓', n: 'las frutillas del clericó' },
  valija: { e: '🧳', n: 'la valija del primo' }, mantel: { e: '🧶', n: 'el mantel de ñandutí' },
  pasto: { e: '🌾', n: 'el pasto para los camellos' }, surubi: { e: '🐟', n: 'el surubí de Pilar' }, zapatos: { e: '👞', n: 'los zapatos de cuero' }, tele2: { e: '📺', n: 'el tele que prende' },
  agua: { e: '💧', n: 'los bidones de agua' }, frazadas: { e: '🧣', n: 'las frazadas' }, remedios: { e: '💊', n: 'los remedios' }, viveres: { e: '🧺', n: 'los víveres' }, juguetes: { e: '🧸', n: 'los juguetes' },
  carpeta: { e: '📁', n: 'la carpeta de la abuela' }, radio: { e: '📻', n: 'la radio a pilas' }, plumas: { e: '🪶', n: 'el tocado de plumas' }, utiles: { e: '✏️', n: 'los útiles del ahijado' }, queso: { e: '🧀', n: 'el queso para la chipa' }, almidon: { e: '🥣', n: 'el almidón para el mbeju' },
  poncho: { e: '🧥', n: 'el poncho de sesenta listas' }, amuleto: { e: '🧿', n: 'el amuleto de la prima' }, trofeo: { e: '🏆', n: 'el trofeo del primo' }, manto: { e: '💙', n: 'el manto de la Virgen' }, regalo: { e: '🎁', n: 'el regalo de la abuela' } };
// mascotas que esperan en los techos (Acto 5): 4 por nivel
const MASCOTAS = [['🐶', 'un perrito'], ['🐱', 'una gatita'], ['🐔', 'una gallina'], ['🐢', 'una tortuga'], ['🐐', 'una cabrita'], ['🦜', 'un loro'], ['🐰', 'un conejo'], ['🐷', 'un chanchito']];

const HIDES = {
  parada: { w: 84, h: 74 }, basurero: { w: 40, h: 46 }, despensa: { w: 92, h: 82 }, rueda: { w: 60, h: 60 },
  blindado: { w: 72, h: 62 }, auto: { w: 112, h: 40, small: 1 }, caja: { w: 42, h: 34, small: 1 },
};

/* ---------- generador de cada ciudad ---------- */
function genLevel(idx) {
  const C = LEVELS[idx], R = rng(1000 + idx * 77);
  const L = { idx, C, len: C.len, gaps: [], plats: [], hides: [], items: [], ents: [], trig: [], zones: [], cps: [], trees: [] };
  const item = (t, x, y = GY - 22, o = {}) => L.items.push(Object.assign({ t, x, y, got: false }, o));
  const ent = (t, x, o = {}) => L.ents.push(Object.assign({ t, x, y: GY, vx: 0, on: false, done: false, dead: false, ph: R() * 6 }, ENT[t].base, o));
  const hide = (x, k) => { const d = HIDES[k]; L.hides.push({ x, w: d.w, h: d.h, k, small: !!d.small }); return d.w; };
  const coinRow = (x, y, n, dx = 28) => { for (let i = 0; i < n; i++) item('coin', x + i * dx, y); };
  const coinArc = (x, w, n, hh = 70) => { for (let i = 0; i < n; i++) { const f = n === 1 ? .5 : i / (n - 1); item('coin', x + f * w, GY - 30 - Math.sin(f * Math.PI) * hh); } };
  const hideKinds = C.hides || ['basurero'];
  const F = {
    bache(x) { const w = 58 + R() * 34; L.gaps.push({ x1: x, x2: x + w, water: C.id === 'slo' && R() < .45 }); coinArc(x - 8, w + 16, 3); return w; },
    superbache(x) { const w = C.parejo ? 98 + R() * 10 : 108 + R() * 20; L.gaps.push({ x1: x, x2: x + w, water: R() < .5, big: 1 }); coinArc(x, w, 4, 85); return w; },
    plat(x) { L.plats.push({ x, w: 150, y: GY - 42, solid: 1 }); coinRow(x + 35, GY - 66, 3); return 150; },
    small(x) { const k = R() < .5 ? 'auto' : 'caja'; return hide(x, k); },
    limpia(x) { ent('limpia', x + 40); return 80; },
    raudal(x) { L.trig.push({ x, t: 'raudal' }); L.plats.push({ x: x + 110, w: 190, y: GY - 42, solid: 1 }); coinRow(x + 140, GY - 66, 4); if (R() < .5) { hide(x + 330, 'parada'); return 420; } return 300; },
    moto(x) { L.trig.push({ x, t: 'moto' }); return 150 + hide(x + 150, R() < .6 ? 'despensa' : 'basurero'); },
    hinchas(x) { const w = 380 + R() * 120; L.zones.push({ t: 'hinchas', x1: x, x2: x + w }); coinRow(x + 60, GY - 22, 4, 60); return w; },
    carre(x) { ent('carre', x + 100); return 140; },
    vend(x) { ent('vend', x + 40); return 80; },
    zombi(x) { ent('zombi', x + 40); if (R() < .5) ent('zombi', x + 110); return 150; },
    vaca(x) { ent('vaca', x + 40); return 110; },
    ramas(x) { L.trees.push({ x: x + 40 }); ent('arbol', x + 40); return 120; },
    cantaros(x) { ent('cantaros', x + 30); return 80; },
    camion(x) { L.trig.push({ x, t: 'camion' }); coinRow(x, GY - 22, 3); return 120; },
    tere(x) { item('tere', x + 30); return 70; },
    pasero(x) { ent('pasero', x + 120); return 160; },
    mototaxi(x) { L.trig.push({ x, t: 'mototaxi' }); return 60; },
    iphone(x) { ent('iphone', x + 40); return 80; },
    turista(x) { ent('turista', x + 200); return 120; },
    semaforo(x) { L.zones.push({ t: 'cruce', x1: x + 30, x2: x + 230, off: R() * 6 }); return 260; },
    sombrilla(x) { L.zones.push({ t: 'sombra', x1: x, x2: x + 96 }); return 96; },
    frontera(x) { L.trig.push({ x, t: 'frontera' }); return 60; },
    camioneta(x) { L.trig.push({ x, t: 'camioneta' }); return 150 + hide(x + 150, R() < .5 ? 'rueda' : 'blindado'); },
    balacera(x) { L.trig.push({ x, t: 'balacera' }); return 120 + hide(x + 120, hideKinds[(R() * hideKinds.length) | 0]); },
    carreta(x) { ent('carreta', x + 160); return 200; },
    nandu(x) { ent('nandu', x + 250); return 120; },
    viento(x) { L.trig.push({ x, t: 'viento' }); coinRow(x, GY - 22, 3); return 100; },
    leche(x) { item('leche', x + 30); return 70; },
    colectivo(x) { L.trig.push({ x, t: 'colectivo' }); return 150 + hide(x + 150, 'parada'); },
    chipera(x) { item('chipa', x + 40, GY - 22, { price: 3000 }); return 90; },
    perro(x) { ent('perro', x + 60); return 110; },
    bici(x) { ent('bici', x + 200); return 120; },
    peregrino(x) { ent('peregrino', x + 40); if (R() < .6) ent('peregrino', x + 95); return 140; },
    promesero(x) { ent('promesero', x + 40); return 90; },
    fiesta(x) { const w = 300 + R() * 100; L.zones.push({ t: 'fiesta', x1: x, x2: x + w }); coinRow(x + 50, GY - 22, 4, 60); return w; },
    cuatri(x) { L.trig.push({ x, t: 'cuatri' }); return 60; },
    tela(x) { ent('tela', x + 40); return 90; },
    buscapies(x) { ent('buscapies', x + 220); return 100; },
    petardos(x) { L.trig.push({ x, t: 'petardos' }); return 120 + hide(x + 120, hideKinds[(R() * hideKinds.length) | 0]); },
    piedra(x) { ent('piedra', x + 220); return 130; },
    riel(x) { L.zones.push({ t: 'riel', x1: x + 60, x2: x + 150, off: R() * 6 }); return 210; },
    estero(x) {   // laguna ancha: se cruza saltando de camalote en camalote
      const n = R() < .5 ? 2 : 3, w = n * 66 + (n + 1) * 64;
      L.gaps.push({ x1: x, x2: x + w, water: 1, estero: 1 });
      for (let i = 0; i < n; i++) { const px = x + 64 + i * 130; L.plats.push({ x: px, w: 66, y: GY - 4, y0: GY - 4, sink: 1 }); item('coin', px + 33, GY - 34); }
      return w;
    },
    carpincho(x) { ent('carpincho', x + 60); if (R() < .4) ent('carpincho', x + 170); return 200; },
    mosquitos(x) { ent('mosquitos', x + 60); return 120; },
    mojado(x) { L.zones.push({ t: 'mojado', x1: x, x2: x + 230 }); L.gaps.push({ x1: x + 290, x2: x + 350 }); coinArc(x + 282, 76, 3); return 350; },
    cascara(x) { ent('cascara', x + 40); if (R() < .5) ent('cascara', x + 130); return 160; },
    barrendera(x) { ent('barrendera', x + 80, { x0: x + 80 }); return 160; },
    cajon(x) { ent('cajon', x + 80, { y: GY - 170 }); if (R() < .5) ent('cajon', x + 210, { y: GY - 170 }); return 240; },
    tambor(x) { ent('tambor', x + 50); ent('camello', x + 102); coinArc(x + 55, 105, 4, 130); return 215; },
    agua(x) { const w = 260 + R() * 120; L.zones.push({ t: 'agua', x1: x, x2: x + w }); coinRow(x + 60, GY - 60, 4, 50); return w; },
    tronco(x) { L.zones.push({ t: 'agua', x1: x, x2: x + 340 }); ent('tronco', x + 320, { fin: x + 24 }); if (R() < .4) ent('tronco', x + 560, { fin: x + 24, x0: 1 }); return 340; },
    bolsas(x) { const w = 200 + R() * 80; L.zones.push({ t: 'agua', x1: x, x2: x + w + 120 }); L.plats.push({ x: x + 60, w, y: GY - 34, solid: 1, bolsas: 1 }); coinRow(x + 90, GY - 58, 4, 40); return w + 120; },
    tablones(x) {   // calle honda: se cruza por tablones; los flojos se hunden rápido
      const n = 3 + (R() * 2 | 0), w = n * 60 + (n + 1) * 52;
      L.gaps.push({ x1: x, x2: x + w, water: 1, rio: 1 });
      for (let i = 0; i < n; i++) { const px = x + 52 + i * 112; L.plats.push({ x: px, w: 60, y: GY - 4, y0: GY - 4, sink: R() < .4 ? 45 : 22, tabla: 1 }); if (i % 2) item('coin', px + 30, GY - 34); }
      return w;
    },
    canoa(x) { const w = 330 + R() * 90; L.gaps.push({ x1: x, x2: x + w, water: 1, rio: 1 }); L.plats.push({ x: x + 4, w: 84, y: GY - 2, canoa: 1, mx0: x + 2, mx1: x + w - 86, off: R() * 6 }); coinRow(x + w / 2 - 42, GY - 64, 4); return w; },
    cable(x) { L.zones.push({ t: 'agua', x1: x, x2: x + 260 }); L.zones.push({ t: 'cable', x1: x + 85, x2: x + 175, off: R() * 4 }); return 260; },
    corriente(x) { const w = 280 + R() * 100; L.zones.push({ t: 'agua', x1: x, x2: x + w, fuerte: 1 }); coinRow(x + 80, GY - 60, 4, 46); return w; },
    olla(x) { item('olla', x + 40); return 90; },
    mani(x) { const n = R() < .6 ? 3 : 2, s0 = R() * 5 | 0; for (let i = 0; i < n; i++) ent('mani', x + 80 + i * 30, { x0: x + 80 + i * 30, gr: x, s: (s0 + i * 2) % 5, c: s0 + i, lider: i !== 1 }); return 110 + n * 30; },
    corte(x) { L.zones.push({ t: 'corte', x1: x + 40, x2: x + 180, off: R() * 6 }); return 230; },
    marcha(x) { const w = 270 + R() * 90; L.zones.push({ t: 'marcha', x1: x, x2: x + w }); coinRow(x + 70, GY - 62, 4, 48); return w; },
    comparsa(x) { for (let i = 0; i < 3; i++) ent('comparsa', x + 220 + i * 33, { s: i + (x | 0) % 4 }); return 170; },
    mochi(x) { ent('mochi', x + 40); if (R() < .45) ent('mochi', x + 190); return 230; },
    pelota(x) { ent('pelota', x + 230); return 130; },
    brasas(x) { L.zones.push({ t: 'brasas', x1: x + 90, x2: x + 200 }); return 260; },
    rally(x) { L.trig.push({ x, t: 'rally' }); return 150 + hide(x + 150, R() < .5 ? 'despensa' : 'basurero'); },
    pora(x) { ent('pora', x + 70); if (R() < .4) ent('pora', x + 230); return 250; },
    jasy(x) { ent('jasy', x + 60); return 120; },
  };
  let keys = Object.keys(C.feat), tot = keys.reduce((s, k) => s + C.feat[k], 0);
  const pick = () => { let r = R() * tot; for (const k of keys) { r -= C.feat[k]; if (r <= 0) return k; } return keys[0]; };
  const TR = C.tramos, end = C.len - (C.cola || 1250), cpX = C.len * .5, lim = TR ? TR.map(t => 520 + (end - 520) * t.de) : []; L.tr = [0]; let ti = -1, medio = 0;   // ti: etapa actual
  const special = [];
  if (C.power) special.push({ at: C.len * .3, t: C.power });
  if (TR) { for (const q of [.45]) special.push({ at: C.len * q, t: 'frutilla' }); TR.forEach((t, k) => { if (t.apagon) for (const q of [.1, .55]) special.push({ at: lim[k] + ((lim[k + 1] || end) - lim[k]) * q, t: 'pila' }); }); }
  if (C.power === 'frutilla') special.push({ at: C.len * .62, t: 'frutilla' });
  if (C.encargo) special.push({ at: C.len * .72, t: 'encargo' });
  if (C.apagon) for (const q of [.27, .56, .66, .77]) special.push({ at: C.len * q, t: 'pila' });
  if (C.inund) for (const q of [.12, .28, .43, .6]) special.push({ at: C.len * q, t: 'techo' });
  let x = 520, cpDone = false, last = '', puestos = 0;
  let usados = {};
  while (x < end) {
    if (TR && ti + 1 < TR.length && x >= lim[ti + 1]) {   // empieza otra etapa: zona tranquila, yuyera y una chipa
      ti++; keys = Object.keys(TR[ti].feat); tot = keys.reduce((s, k) => s + TR[ti].feat[k], 0); usados = {}; puestos = 0; last = ''; medio = lim[ti] + ((lim[ti + 1] || end) - lim[ti]) * .52;
      if (ti) { L.tr.push(x + 120); L.cps.push({ x: x + 120, used: false }); item('chipa', x + 190); item('emp', x + 420); x += 460; }
      continue;
    }
    if (TR && medio && x > medio) { medio = 0; L.cps.push({ x: x + 20, used: false }); x += 220; continue; }
    if (!TR && !cpDone && x > cpX) { L.cps.push({ x: x + 20, used: false }); x += 220; cpDone = true; continue; }
    const sp = special.find(s => !s.done && x > s.at);
    if (sp) {
      sp.done = true;
      if (sp.t === 'encargo') { L.plats.push({ x: x + 40, w: 110, y: GY - 72 }); item('encargo', x + 95, GY - 96, { k: C.encargo }); x += 260; }
      else if (sp.t === 'techo') { L.zones.push({ t: 'agua', x1: x, x2: x + 250 }); L.plats.push({ x: x + 70, w: 110, y: GY - 66, techo: 1 }); item('mascota', x + 125, GY - 86, { m: (idx * 4 + special.indexOf(sp)) % MASCOTAS.length }); x += 300; }
      else { item(sp.t, x + 40, GY - 40); x += 160; }
      continue;
    }
    let f = TR ? keys[0] : pick(); if (!TR && f === last && R() < .5) f = pick();
    if (C.inund || C.parejo) {   // reparto parejo: que cada obstáculo del nivel aparezca según su peso
      let mj = -9; puestos++;
      for (const k of keys) { const v = (TR ? TR[ti].feat : C.feat)[k] / tot * puestos - (usados[k] || 0) + R() * .5 - (k === last ? .6 : 0); if (v > mj) { mj = v; f = k; } }
      usados[f] = (usados[f] || 0) + 1;
    }
    last = f;
    x += F[f](x);
    // espacio libre entre obstáculos (sin baches), con algún consumible
    const gap = 150 * (C.apriete || 1) + R() * 150 * Math.max(C.parejo ? .3 : 0, 1 - idx * .04) + (C.apagon || (TR && TR[ti].apagon) ? 40 : 0);
    const mx = x + gap * .5, r = R();
    if (r < .1) item(R() < .5 ? 'pulp' : 'cerveza', mx);
    else if (r < .16) item('chipa', mx);
    else if (r < .25) item('emp', mx, GY - 22, { price: 5000 });
    else if (r < .3) item(R() < .5 ? 'emp' : 'asado', mx);
    else if (r < .6) coinRow(mx - 28, GY - 22, 3);
    if (C.heat && R() < .3) item('tere', x + gap * .8);
    x += gap;
  }
  // tramo del jefe: corre detrás tuyo hasta la meta
  L.bossX = end + 60;
  if (C.heat) item('tere', end + 260);
  L.gaps.push({ x1: end + 520, x2: end + 590 });
  L.gaps.push({ x1: end + 860, x2: end + 930 });
  for (let q = end + 1220, k = 0; q < C.len - 420; q += 330, k++) { L.gaps.push({ x1: q, x2: q + 62 + (k % 2) * 8 }); coinArc(q - 10, 86, 3); if (k % 2 === 0) item('emp', q + 170); }   // final largo: más baches y comida
  coinArc(end + 510, 90, 3); coinArc(end + 850, 90, 3);
  if (C.inund) for (const g of L.gaps) g.water = g.rio = 1;
  L.goal = C.len - 130;
  return L;
}

/* ---------- comportamiento de cada enemigo/obstáculo ---------- */
const ENT = {
  limpia: { base: { w: 20, h: 46 } }, carre: { base: { w: 54, h: 46 } }, vend: { base: { w: 24, h: 48 } }, iphone: { base: { w: 24, h: 48 } },
  zombi: { base: { w: 20, h: 46 } }, vaca: { base: { w: 66, h: 40 } }, arbol: { base: { w: 10, h: 10 } }, cantaros: { base: { w: 40, h: 46 } },
  artesano: { base: { w: 20, h: 46 } }, pasero: { base: { w: 34, h: 74 } }, turista: { base: { w: 22, h: 46 } }, rama: { base: { w: 18, h: 10 } },
  moto: { base: { w: 60, h: 150 } }, camioneta: { base: { w: 110, h: 150 } }, mototaxi: { base: { w: 54, h: 30 } },
  colectivo: { base: { w: 160, h: 150 } }, cuatri: { base: { w: 50, h: 30 } }, carreta: { base: { w: 96, h: 56 } }, nandu: { base: { w: 36, h: 52 } },
  perro: { base: { w: 34, h: 24 } }, bici: { base: { w: 34, h: 46 } }, peregrino: { base: { w: 20, h: 46 } }, promesero: { base: { w: 26, h: 26 } },
  tela: { base: { w: 44, h: 200 } }, buscapies: { base: { w: 14, h: 12 } },
  piedra: { base: { w: 30, h: 30 } }, carpincho: { base: { w: 46, h: 28 } }, mosquitos: { base: { w: 64, h: 60 } }, cascara: { base: { w: 18, h: 8 } },
  barrendera: { base: { w: 24, h: 46 } }, cajon: { base: { w: 30, h: 26 } }, tambor: { base: { w: 34, h: 24 } }, camello: { base: { w: 46, h: 84 } }, tronco: { base: { w: 58, h: 20 } },
  mani: { base: { w: 20, h: 46 } }, comparsa: { base: { w: 22, h: 46 } }, mochi: { base: { w: 22, h: 20 } }, pelota: { base: { w: 28, h: 28 } },
  rally: { base: { w: 110, h: 150 } }, pora: { base: { w: 24, h: 24 } }, jasy: { base: { w: 20, h: 40 } },
};

/* ====================== ESTADO DE JUEGO ====================== */
let G = null;
const K = { left: 0, right: 0, run: 0, down: 0, jump: 0 };
const PR = { jump: 0, down: 0, dash: 0, eat: 0, throw: 0 };

function startLevel(i, fromCp) {
  const C = CHARS[S.char], L = genLevel(i), prev = G;
  const keepCp = fromCp && prev && prev.i === i && prev.cp; iniTramo(L, keepCp ? prev.cp : 0); pedirEscenas(L);
  const startX = keepCp ? prev.cp : 80;
  const hi = historia(i), clock0 = LEVELS[i].hora != null ? LEVELS[i].hora : i !== hi.de && S.clockAt[i] != null ? S.clockAt[i] : hi.hora + (i - hi.de) * hi.paso;
  G = { i, L, C, lk: LOOKS[S.char], state: 'play', t: 0, clock: keepCp ? prev.clock : clock0,
    p: { x: startX, y: GY, vx: 0, vy: 0, w: C.small ? 16 : 20, h: C.small ? 36 : 48, face: 1, lives: C.lives, en: C.energy, coins: C.coins,
      invul: 1.2, shield: 0, frut: 0, slow: 0, stun: 0, kbT: 0, kbV: 0, dashT: 0, dash: 0, food: [], ph: 0, ground: true, coy: 0, jbuf: 0,
      hidden: null, crouch: false, grace: C.grace || 0, faint: 0, dodged: false, boost: 0, hcd: 0, tcd: 0, prevY: GY, prevX: startX, running: false, payCd: 0 },
    cp: keepCp ? prev.cp : 0, encargo: keepCp ? prev.encargo : false, ev: [], shots: [], parts: [], msg: null, banner: null,
    boss: { on: false, x: 0 }, invert: 0, fog: 0, shake: 0, camX: 0, rain: 0, water: 0, wind: 0,
    resc: keepCp ? prev.L.items.filter(t => t.t === 'mascota' && t.got && t.x < startX).length : 0 };
  if (keepCp) {
    L.trig.forEach(t => { if (t.x < startX) t.done = true; });
    L.cps.forEach(c => { if (c.x <= startX) c.used = true; });
    L.items.forEach(it => { if (it.x < startX && it.t !== 'encargo') it.got = true; });
    if (G.encargo) L.items.forEach(it => { if (it.t === 'encargo') it.got = true; });
  }
  G.camX = clamp(startX - W * .33, 0, L.len - W);
  showScreen(null); setCtl(true);
  say(LEVELS[i].name + ' — ' + LEVELS[i].sub, 3);
}

function say(t, d = 2.4) { G.msg = { t, d, t0: G.t }; }
function bannerOn(t, d = 2.5, col = '#d52b1e') { G.banner = { t, d, t0: G.t, col }; }
function float(x, y, t, col = '#fff') { G.parts.push({ x, y, vx: 0, vy: -40, life: 1.2, t, col }); }
function burst(x, y, col, n = 10) { for (let i = 0; i < n; i++) G.parts.push({ x, y, vx: (Math.random() - .5) * 260, vy: -Math.random() * 260, life: .6 + Math.random() * .4, col, g: 1 }); }

function hurt(msg, o = {}) {
  const P = G.p, C = G.C;
  if (!o.fall && (P.invul > 0 || P.frut > 0 || P.shield > 0)) return false;
  if (!o.fall && C.dodge && !P.dodged) { P.dodged = true; P.invul = 1.2; say('¡El Mitã\'i lo esquivó! 😎'); float(P.x, P.y - 60, '¡ESQUIVÓ!', '#7fffd4'); return false; }
  P.lives--; P.invul = 1.8; G.shake = .35; sfx('hit'); say(msg, 2.6);
  float(P.x, P.y - 60, '-1 🥯', '#ff6b6b');
  if (P.lives <= 0) { G.state = 'dead'; setCtl(false); setTimeout(showDead, 700); }
  return true;
}
function bump(msg, en, dir = -1) {
  const P = G.p;
  if (P.invul > 0 || P.frut > 0 || P.shield > 0) return false;
  P.en = Math.max(0, P.en - en); P.kbT = .25; P.kbV = 230 * dir; P.vy = -220; P.ground = false; P.invul = .7;
  sfx('bump'); say(msg); float(P.x, P.y - 60, '-' + en + '⚡', '#ffd54f');
  return true;
}
function overlap(e, pad = 0) {
  const P = G.p, ph = P.crouch ? P.h * .62 : P.h;
  return Math.abs(e.x - P.x) < (e.w + P.w) / 2 - pad && P.y - ph < e.y && P.y > e.y - e.h;
}
const price = n => G.C.half ? n / 2 : n;

/* ====================== ACTUALIZAR ====================== */
function update(dt) {
  const P = G.p, C = G.C, L = G.L, LC = L.C;
  G.t += dt; G.clock += dt / 4; paso7(L, dt);
  for (const k of ['invul', 'shield', 'frut', 'slow', 'stun', 'kbT', 'dashT', 'boost', 'hcd', 'tcd', 'payCd', 'coy', 'jbuf', 'pila']) if (P[k] > 0) P[k] -= dt;
  if (G.invert > 0) G.invert -= dt;
  if (G.fog > 0) G.fog -= dt;
  if (G.wind > 0) { G.wind -= dt; if (!P.hidden && G.state === 'play') P.x -= 80 * dt; }   // remolino del Chaco: te empuja para atrás
  if (G.shake > 0) G.shake -= dt;

  // entradas
  let dir = (K.right ? 1 : 0) - (K.left ? 1 : 0);
  if (G.invert > 0) dir = -dir;
  if (PR.jump) P.jbuf = .14;
  if (PR.down) {
    if (P.hidden) { P.hidden = null; }
    else {
      const h = P.ground && L.hides.find(h => P.x > h.x - 10 && P.x < h.x + h.w + 10);
      if (h) {
        if (h.small && !C.small) say('Ahí solamente cabe el Mitã\'i 🧒');
        else { P.hidden = h; P.x = h.x + h.w / 2; P.vx = 0; sfx('bump'); float(P.x, GY - h.h - 10, '🤫', '#fff'); }
      }
    }
  }
  if (P.hidden && (dir || P.jbuf > 0)) { P.hidden = null; P.jbuf = 0; }
  if (PR.dash && P.dash > 0 && !P.hidden) { P.dash--; P.dashT = .38; P.invul = Math.max(P.invul, .45); P.vy = Math.min(P.vy, -120); sfx('power'); burst(P.x, P.y - 20, '#bde0fe', 8); }
  if (PR.eat && P.food.length && !P.hidden) { const f = P.food.pop(); P.en = C.energy; sfx('eat'); say(f === 'emp' ? '🥟 ¡Empanada con pancito! Energía llena' : '🍖 ¡Asadito! Energía llena'); }
  if (PR.throw && C.chancla && P.tcd <= 0 && !P.hidden) { P.tcd = .9; G.shots.push({ x: P.x + P.face * 10, y: P.y - 34, vx: P.face * 520 + P.vx * .3, vy: -170, r: 0 }); sfx('throw'); }
  for (const k in PR) PR[k] = 0;

  // velocidad y energía
  const heat = LC.heat || 1;
  const tired = P.en <= 0 && !(C.grace && P.grace > 0);
  P.crouch = K.down && P.ground && !P.hidden;
  const wantRun = K.run && dir !== 0 && !tired && !P.crouch;
  let sp = C.spd * (wantRun ? 250 : 140);
  if (P.en <= 0 && !wantRun) sp *= .75;
  if (P.boost > 0) sp *= 1.3;
  if (P.frut > 0) sp = C.spd * 410;
  if (P.slow > 0) sp *= .5;
  if (P.crouch) sp *= .45;
  const agua = P.y >= GY - 2 && L.zones.find(z => z.t === 'agua' && P.x > z.x1 + 10 && P.x < z.x2 - 10);   // agua por la rodilla
  if (agua && P.frut <= 0) {
    sp *= .66;
    if (agua.fuerte && !P.hidden && G.state === 'play') P.x -= 38 * dt;
    if (Math.abs(P.vx) > 60 && Math.random() < dt * 14) G.parts.push({ x: P.x, y: GY - 10, vx: (Math.random() - .5) * 90, vy: -70 - Math.random() * 60, life: .35, col: '#c9b48c', g: 1 });
  }
  if (P.frut <= 0 && !P.hidden && P.y >= GY - 2 && L.zones.some(z => z.t === 'marcha' && P.x > z.x1 + 10 && P.x < z.x2 - 10)) { sp *= C.push ? .9 : .74; if (G.state === 'play') P.x -= (C.push ? 20 : 40) * dt; }   // la gente viene de frente
  if (P.stun > 0 || P.hidden || G.state !== 'play') sp = 0;
  const target = dir * sp;
  const patina = P.ground && L.zones.some(z => z.t === 'mojado' && P.x > z.x1 && P.x < z.x2);   // piso recién trapeado (Atyrá)
  const ac = patina ? 230 : 1600;
  P.vx += clamp(target - P.vx, -ac * dt, ac * dt);
  if (P.dashT > 0) P.vx = 540 * P.face;
  if (P.kbT > 0) P.vx = P.kbV;
  if (dir) P.face = dir;
  P.running = (wantRun || P.frut > 0) && Math.abs(P.vx) > C.spd * 170;
  const moving = Math.abs(P.vx) > 20;
  let shade = false;
  for (const z of L.zones) if (z.t === 'sombra' && P.x > z.x1 && P.x < z.x2) shade = true;
  if (P.frut > 0) P.en = Math.min(C.energy, P.en + 20 * dt);
  else if (P.running) P.en -= 22 * (heat > 1 ? heat * C.heat : 1) * dt;
  else if (LC.sol) P.en += shade ? 32 * dt : -6 * C.heat * dt;
  else if (!LC.heat) P.en += (moving ? 8 : 16) * dt;
  else if (!moving) P.en += 3 * dt;
  if (LC.sol && P.running && shade) P.en += 20 * dt;
  if (P.en <= 0) { P.en = 0; if (P.running && C.grace) P.grace -= dt; }
  if (P.en > 25 && C.grace) P.grace = C.grace;
  P.en = Math.min(C.energy, P.en);
  if (heat > 1 && P.en <= 0 && !P.hidden) { P.faint += dt; if (P.faint > 3.5) { P.faint = 0; if (hurt('😵 ¡Te desmayaste del calor! Tomá tereré', { fall: true })) P.en = C.energy * .6; } } else P.faint = 0;

  // salto y gravedad
  if (P.ground) P.coy = .1;
  if (P.jbuf > 0 && P.coy > 0 && !P.hidden && P.stun <= 0) { P.vy = -620 * C.jump; P.jbuf = 0; P.coy = 0; P.ground = false; sfx('jump'); }
  if (!K.jump && !P.rebote && P.vy < -250) P.vy += 1800 * dt;   // salto corto si soltás
  P.vy += (P.dashT > 0 ? 400 : 1800) * dt;
  P.prevY = P.y; P.prevX = P.x;
  P.x += P.vx * dt; P.y += P.vy * dt;
  if (P.x < 20) P.x = 20;
  if (P.x > L.len - 20) P.x = L.len - 20;
  if (moving && P.ground) P.ph += dt * Math.abs(P.vx) / 14;

  // camalotes: se hunden mientras los pisás y vuelven a subir solos
  for (const pl of L.plats) if (pl.canoa) {   // la canoa va y viene, y te lleva
    const ax = pl.x; pl.x = pl.mx0 + (pl.mx1 - pl.mx0) * clamp(.5 - .62 * Math.cos(G.t * 1.05 + pl.off), 0, 1);
    if (P.ground && P.sobre === pl) { P.x += pl.x - ax; P.prevX = P.x; }
  }
  for (const pl of L.plats) if (pl.sink) {
    const enc = P.ground && P.sobre === pl;
    if (pl.hundido > 0) pl.hundido -= dt;
    else pl.y = enc ? pl.y + (pl.tabla ? pl.sink : 30) * dt : Math.max(pl.y0, pl.y - 40 * dt);
    if (pl.y > GY + 26 && !(pl.hundido > 0)) pl.hundido = 1.5;   // se fue al fondo: tarda en volver
    if (enc) P.y = P.prevY = pl.y;
  }
  // corte de calle: cuando la gente cierra no se pasa ni saltando
  for (const z of L.zones) if (z.t === 'corte' && P.frut <= 0 && faseCorte(z) === 2) { const bx = (z.x1 + z.x2) / 2 - 40; if (P.x > bx && P.prevX <= bx + 1) { P.x = bx; P.vx = 0; if (P.payCd <= 0) { P.payCd = 2.4; say('✋ Están cortando la calle. Esperá un ratito que ya abren'); } } }
  // piso, baches y veredas altas
  P.ground = false; P.sobre = null;
  const gap = P.frut > 0 ? null : L.gaps.find(g => P.x > g.x1 + 6 && P.x < g.x2 - 6);
  if (P.vy >= 0) {
    for (const pl of L.plats) if (P.x > pl.x - 6 && P.x < pl.x + pl.w + 6 && P.prevY <= pl.y + 2 && P.y >= pl.y && !(pl.hundido > 0)) { P.y = pl.y; P.vy = 0; P.ground = true; P.sobre = pl; P.rebote = false; }
    if (!P.ground && !gap && P.y >= GY && P.prevY <= GY + 6) { P.y = GY; P.vy = 0; P.ground = true; P.rebote = false; }
  }
  for (const pl of L.plats) if (pl.solid && P.y > pl.y + 4 && P.y - P.h < GY && P.x + P.w / 2 > pl.x && P.x - P.w / 2 < pl.x + pl.w) {
    P.x = P.prevX <= pl.x + pl.w / 2 ? pl.x - P.w / 2 : pl.x + pl.w + P.w / 2; P.vx = 0;
  }
  if (P.y > GY + 6) {   // adentro de un bache: no se puede atravesar la pared
    const g = L.gaps.find(g => P.prevX >= g.x1 - 2 && P.prevX <= g.x2 + 2);
    if (g) P.x = clamp(P.x, g.x1 + 4, g.x2 - 4);
  }
  if (P.y > H + 40) {
    const g = L.gaps.find(g => P.x >= g.x1 - 10 && P.x <= g.x2 + 10);
    hurt(g && g.rio ? '🌊 ¡Al agua! Saltá, usá los tablones o esperá la canoa' : g && g.estero ? '🐊 ¡Al estero! Saltá de camalote en camalote sin quedarte parado' : g && g.water ? '💦 ¡Era un bache con agua y no tenía fondo!' : '🕳️ ¡Te caíste en un bache!', { fall: true });
    P.x = g ? g.x1 - 40 : P.x - 80; P.y = GY; P.vy = 0; P.vx = 0; P.invul = 1.8;
    if (G.boss.on) G.boss.x = Math.min(G.boss.x, P.x - 300);
  }

  // checkpoint de tereré (yuyera)
  for (const c of L.cps) if (!c.used && P.x > c.x) {
    c.used = true; G.cp = c.x; P.en = C.energy; sfx('eat');
    if (LC.id === 'pjc' && Math.random() < .5) {
      P.boost = 9; if (P.lives > 1) { P.lives--; float(P.x, P.y - 60, '-1 🥯 ¡quema!', '#ff6b6b'); }
      say('🧉 ¡Era chimarrão! Corrés más rápido… pero te quemaste. Partida guardada', 3.2);
    } else say('🧉 Tereré en la yuyera: energía llena y partida guardada', 3);
  }

  // ítems
  for (const it of L.items) {
    if (it.got || Math.abs(it.x - P.x) > 22 || P.y - P.h > it.y + 10 || P.y < it.y - 14) continue;
    if (P.hidden) continue;
    pickItem(it);
  }

  // disparadores de eventos
  for (const tr of L.trig) if (!tr.done && P.x > tr.x) { tr.done = true; startEvent(tr.t); }
  for (let k = G.ev.length - 1; k >= 0; k--) { const e = G.ev[k]; e.t += dt; if (stepEvent(e, dt)) G.ev.splice(k, 1); }
  G.rain = G.ev.some(e => e.k === 'raudal') ? Math.min(1, G.rain + dt) : Math.max(LC.lluvia || 0, G.rain - dt);

  // zonas
  for (const z of L.zones) {
    if (P.x < z.x1 || P.x > z.x2) continue;
    if (z.t === 'fiesta' && !P.hidden) {   // caminando te agarran para bailar; corriendo pasás pero cansa
      if (P.running) P.en -= 10 * dt;
      else if (!z.grabbed && Math.abs(P.vx) > 20) { z.grabbed = true; P.stun = 1.4; P.vx = 0; sfx('sertanejo'); say('💃 ¡Vení a bailar! Te agarraron los fiesteros. Pasá corriendo', 2.6); float(P.x, P.y - 70, '♪ ♫ ♪', '#ffeb3b'); }
    }
    if (z.t === 'riel' && faseTren(z) === 2 && P.frut <= 0 && P.y > GY - 100 && hurt('🚂 ¡Te agarró el tren! Con la luz roja se espera')) { P.x = z.x1 - 30; P.vx = 0; }
    if (z.t === 'cable' && faseCable(z) === 2 && P.frut <= 0 && P.y > GY - 26 && hurt('⚡ ¡El cable dio corriente al agua! Cuando chispea se espera afuera')) { P.x = z.x1 - 30; P.vx = 0; }
    if (z.t === 'brasas' && !P.running && P.ground && P.y >= GY - 2 && P.frut <= 0 && hurt('🔥 ¡Te quemaste! Las brasas se pasan corriendo')) burst(P.x, GY - 6, '#ff9a3a', 12);
    if (z.t === 'hinchas' && P.running && !P.hidden && P.hcd <= 0) { P.hcd = 2.5; if (hurt('📣 ¡Los hinchas te vieron correr! Caminá despacio')) burst(P.x, P.y - 40, '#f2c14e', 12); }
    if (z.t === 'cruce' && !semaforoVerde(z) && P.payCd <= 0 && P.y >= GY - 2) {
      P.payCd = 2; sfx('whistle');
      if (P.coins > 0) { say('🚔 ¡Multa por cruzar en rojo! El zorro te sacó ₲' + fmt(P.coins), 3); float(P.x, P.y - 60, '-₲' + fmt(P.coins), '#ff6b6b'); P.coins = 0; }
      else say('🚔 ¡En rojo no se cruza! Y encima no tenés ni para la multa', 3);
      P.x = z.x1 - 26; P.vx = 0; P.stun = .6;
    }
  }

  // enemigos
  for (const e of L.ents) if (!e.dead) stepEnt(e, dt);
  L.ents = L.ents.filter(e => !e.dead || e.keep);

  // chancla de la señora
  for (const s of G.shots) {
    s.vy += 900 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.r += dt * 18;
    for (const e of L.ents) if (!e.dead && !e.ko && ['limpia', 'carre', 'vend', 'iphone', 'zombi', 'artesano', 'pasero', 'turista', 'moto', 'mototaxi', 'perro', 'bici', 'nandu', 'cuatri', 'buscapies'].includes(e.t)
      && Math.abs(e.x - s.x) < e.w / 2 + 10 && s.y > e.y - Math.min(e.h, 80) && s.y < e.y) {
      e.ko = 1.5; e.done = true; e.hitDone = true; s.dead = true; burst(s.x, s.y, '#fff', 8); float(e.x, e.y - 70, '¡PAF! 👡', '#fff'); sfx('bump');
      if (e.t === 'moto' || e.t === 'mototaxi' || e.t === 'cuatri') { e.vx *= .2; }
    }
    if (s.y > GY + 10) s.dead = true;
  }
  G.shots = G.shots.filter(s => !s.dead);

  // jefe que te persigue
  const B = G.boss;
  if (!B.on && P.x > L.bossX) { B.on = true; B.x = P.x - 440; bannerOn('⚠️ ' + LC.boss.n + ' te persigue. ¡CORRÉ!', 3); sfx('alarm'); }
  if (B.on && P.x < L.goal) {
    B.x += C.spd * 140 * 1.14 * dt;
    if (B.x > P.x - P.w / 2) {
      if (hurt(LC.boss.m || '💥 ¡Te alcanzó ' + LC.boss.n + '!')) B.x = P.x - 440;
      else B.x = P.x - 60;
    }
  }

  // partículas
  for (const p of G.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.g) p.vy += 700 * dt; }
  G.parts = G.parts.filter(p => p.life > 0);

  // cámara
  const tx = clamp(P.x - W * .33, 0, L.len - W);
  G.camX += (tx - G.camX) * Math.min(1, dt * 8);

  if (P.x >= L.goal && G.state === 'play') winLevel();
}

// cruce del tren: 0 libre, 1 luces rojas, 2 pasa el tren
function faseTren(z) { const f = (G.t + z.off) % 6.8; return f < 3.8 ? 0 : f < 5.2 ? 1 : 2; }
// cable caído: 0 sin corriente, 1 avisa, 2 da corriente
function faseCable(z) { const f = (G.t + z.off) % 4.6; return f < 2.4 ? 0 : f < 3.1 ? 1 : 2; }
// corte de calle: 0 abierto, 1 avisa, 2 cerrado
function faseCorte(z) { const f = (G.t + z.off) % 7; return f < 3.4 ? 0 : f < 4.2 ? 1 : 2; }
function semaforoVerde(z) { return ((G.t + z.off) % 7) < 4; }

function pickItem(it) {
  const P = G.p, C = G.C;
  const cap = C.mochila || 1;
  if (it.price) {   // puestos: empanada o chipa que se compran
    const pz = price(it.price), nom = it.t === 'chipa' ? 'La chipa' : 'La empanada';
    if (it.t === 'chipa' && P.lives >= C.lives + 2) { if (P.payCd <= 0) { say('😋 Ya tenés chipas de sobra'); P.payCd = 2; } return; }
    if (P.coins < pz) { if (P.payCd <= 0) { say('💸 ' + nom + ' sale ₲' + fmt(pz) + ' y no te alcanza'); P.payCd = 2; } return; }
    P.coins -= pz; sfx('pay'); float(it.x, it.y - 10, '-₲' + fmt(pz), '#ffcc80');
  }
  switch (it.t) {
    case 'coin': P.coins += 1000; sfx('coin'); float(it.x, it.y - 10, '+₲1.000', '#ffe082'); break;
    case 'chipa': if (P.lives >= C.lives + 2) { P.coins += 2000; float(it.x, it.y - 10, '+₲2.000'); } else { P.lives++; say(it.price ? '🥯 "¡Chipa, chipa calentitooo!" +1 vida' : '🥯 ¡Chipa calentita! +1 vida'); } sfx('eat'); break;
    case 'emp': case 'asado':
      if (P.en < C.energy * .6 || P.food.length >= cap) { P.en = C.energy; sfx('eat'); say(it.t === 'emp' ? '🥟 Empanada con pancito: energía llena' : '🍖 Asadito: energía llena'); }
      else { P.food.push(it.t); sfx('coin'); say((it.t === 'emp' ? '🥟' : '🍖') + ' A la mochila. Tocá COMER cuando estés cansado'); }
      break;
    case 'pulp': case 'cerveza':
      P.dash = Math.min(3, P.dash + 1); P.en = Math.min(C.energy, P.en + 15 * C.drink); sfx('coin');
      say((it.t === 'pulp' ? '🥤 Pulp' : '🍺 Cerveza') + ' bien fría: tocá DASH para un impulso' + (C.drink > 1 ? ' (te rinde el doble)' : '')); break;
    case 'tere': P.en = Math.min(C.energy, P.en + 40 * C.drink); P.faint = 0; sfx('eat'); say('🧉 ¡Tereré! +energía' + (C.drink > 1 ? ' (x2)' : '')); break;
    case 'leche': P.en = Math.min(C.energy, P.en + 45 * C.drink); P.faint = 0; sfx('eat'); say('🥛 ¡Leche bien fría del Chaco! +energía' + (C.drink > 1 ? ' (x2)' : '')); break;
    case 'kure': P.shield = 9; sfx('power'); bannerOn('🐷 KURE DE PELUCHE: escudo por 9 segundos', 2, '#1f4fbf'); break;
    case 'electronico': P.shield = 10; sfx('power'); bannerOn('🔋 ELECTRÓNICO DE CONTRABANDO: escudo cibernético 10 s', 2, '#7a3fd0'); break;
    case 'frutilla': P.frut = 10; P.en = C.energy; sfx('power'); bannerOn('🍓 ¡MODO AZÚCAR! Invencible 10 segundos', 2, '#e53935'); break;
    case 'pila': P.pila = 16; sfx('power'); say('🔦 ¡Linterna! Alumbra más lejos por 16 segundos', 2.4); break;
    case 'olla': P.en = C.energy; sfx('eat'); say('🍲 Olla popular: un plato caliente para seguir. Energía llena'); break;
    case 'mascota': G.resc++; P.coins += 2000; sfx('win'); say('🐾 ¡Rescataste ' + MASCOTAS[it.m][1] + '! ' + MASCOTAS[it.m][0]); float(it.x, it.y - 14, '¡GRACIAS! ❤️', '#ff8a80'); break;
    case 'encargo': G.encargo = true; sfx('win'); bannerOn('🎁 ¡Conseguiste ' + ENCARGO[it.k].n + '!', 2.6, '#2a9d3f'); break;
  }
  it.got = true;
}

/* ---------- eventos: motochorros, raudal, balacera… ---------- */
function startEvent(k) {
  const e = { k, t: 0 };
  if (k === 'moto') { sfx('moto'); bannerOn('🔊 BRUM BRUM… ¡Motochorros! Escondete (⤵)', 2.6); }
  if (k === 'camioneta') { sfx('sertanejo'); bannerOn('🎶 ¡Camioneta con sertanejo a todo lo que da! Escondete', 2.4, '#e65100'); }
  if (k === 'raudal') { sfx('rain'); bannerOn('🌧️ ¡Se viene el raudal! Subite a la vereda alta (3…)', 3, '#0277bd'); }
  if (k === 'balacera') { sfx('alarm'); bannerOn('🚨 ¡PELIGRO! Escondete YA', 2, '#b71c1c'); }
  if (k === 'colectivo') { sfx('whistle'); sfx('moto'); bannerOn('📯 ¡PIIII! Colectivo de larga distancia: escondete en la parada', 2.3, '#e65100'); }
  if (k === 'petardos') { sfx('alarm'); bannerOn('🎆 ¡Lluvia de petardos! Escondete YA', 2, '#6a1b9a'); }
  if (k === 'viento') { sfx('rain'); G.fog = 4.2; G.wind = 4.2; bannerOn('🌪️ ¡Remolino de tierra! El viento te empuja', 2.2, '#8d6e63'); }
  if (k === 'rally') { sfx('moto'); sfx('whistle'); bannerOn('🏁 ¡Viene un auto del rally! Escondete (⤵)', 2.3, '#b3261e'); }
  if (k === 'mototaxi' || k === 'cuatri') { sfx('moto'); }
  if (k === 'camion') { sfx('moto'); }
  if (k === 'frontera') {
    G.invert = 4.5; sfx('whistle');
    G.side = !G.side;
    bannerOn(G.side ? '🇧🇷 ¡Bem-vindo ao Brasil! Controles al revés' : '🇵🇾 ¡De vuelta en Paraguay! Controles al revés', 2.2, G.side ? '#2e7d32' : '#d52b1e');
  }
  G.ev.push(e);
}
function stepEvent(e, dt) {
  const P = G.p, L = G.L;
  switch (e.k) {
    case 'moto': case 'camioneta': case 'colectivo': case 'rally': {
      const wait = e.k === 'moto' ? 2.6 : 2.3;
      if (e.t >= wait && !e.spawned) {
        e.spawned = true;
        L.ents.push({ t: e.k, x: G.camX + W + 100, y: GY, vx: e.k === 'moto' ? -620 : e.k === 'colectivo' ? -650 : -700, w: ENT[e.k].base.w, h: 150, on: true, ph: 0 });
      }
      return e.t > wait + 2.5;
    }
    case 'mototaxi': case 'cuatri':
      if (e.t >= 1.1 && !e.spawned) { e.spawned = true; L.ents.push({ t: e.k, x: G.camX + W + 60, y: GY, vx: -560, w: ENT[e.k].base.w, h: 30, on: true, ph: 0 }); }
      return e.t > 3.5;
    case 'viento': return e.t > 4.5;
    case 'raudal': {
      if (e.t > 1 && e.t < 3 && Math.floor(e.t) !== e.last) { e.last = Math.floor(e.t); bannerOn('🌧️ ¡Se viene el raudal! Subite a la vereda alta (' + (3 - e.last) + '…)', 1, '#0277bd'); }
      G.water = e.t < 3 ? 0 : e.t < 3.5 ? (e.t - 3) * 2 : e.t < 7 ? 1 : Math.max(0, 1 - (e.t - 7) * 1.5);
      if (e.t > 3.2 && e.t < 7 && !e.hit && P.y >= GY - 2 && !(P.hidden && P.hidden.k === 'parada')) {
        if (hurt('🌊 ¡El raudal te arrastró!')) { e.hit = true; P.kbT = .5; P.kbV = -260; }
      }
      if (e.t >= 7.7) { G.water = 0; return true; }
      return false;
    }
    case 'balacera': case 'petardos':
      if (e.t > 2 && e.t < 3.6) {
        const pet = e.k === 'petardos';
        if (Math.random() < dt * 12) G.parts.push({ x: G.camX + Math.random() * W, y: 120 + Math.random() * 160, vx: 0, vy: 0, life: .25, t: pet ? (Math.random() < .5 ? '🎆' : '🎇') : '💥', col: '#fff' });
        if (!e.hit && !P.hidden && hurt(pet ? '🎆 ¡Te cayó un petardo encima! Había que esconderse' : '💥 ¡Te agarró la balacera! Había que esconderse')) e.hit = true;
      }
      if (e.t >= 3.6 && !e.said) { e.said = true; say('😮‍💨 Ya pasó el caos…'); }
      return e.t > 4;
    case 'camion':
      if (e.t > 1.2 && !e.dust) { e.dust = true; G.fog = 4; say('🚛 ¡Camión tumba! No se ve nada por el polvo'); }
      return e.t > 5.5;
    case 'frontera': return true;
  }
  return true;
}

function stepEnt(e, dt) {
  const P = G.p, C = G.C, d = e.x - P.x;
  e.ph += dt * 6;
  if (e.ko > 0) { e.ko -= dt; e.x += e.vx * dt; if (e.ko <= 0) e.dead = true; return; }
  if (!e.on && d < W * .8) e.on = true;
  if (!e.on) return;
  const touch = !P.hidden && overlap(e, 4);
  if (P.frut > 0 && touch && !['arbol', 'rama', 'tambor'].includes(e.t)) { e.dead = true; burst(e.x, e.y - 30, '#ff5252', 14); float(e.x, e.y - 60, '¡PUM! 🍓', '#ff8a80'); sfx('bump'); return; }
  switch (e.t) {
    case 'limpia':
      if (e.done) { e.vx = -150; e.face = -1; }
      else if (C.intimida) { e.vx = d < 260 ? 120 : 0; e.face = 1; if (d < 260 && !e.said) { e.said = 1; float(e.x, e.y - 60, '¡Perdón doña! 😰', '#fff'); } }
      else if (P.hidden && d < 380) {   // si te escondés, al rato se aburre y se va
        e.vx = 0; e.lost = (e.lost || 0) + dt;
        if (e.lost > .8) { e.done = true; float(e.x, e.y - 60, 'Bueh… se fue 🤷', '#fff'); }
      }
      else if (d < -14) { e.done = true; float(e.x, e.y - 60, '¡Se me escapó! 😤', '#fff'); }   // ya lo pasaste (saltando): no te persigue
      else if (d < 380) { e.vx = -115; e.face = -1; } else e.vx = 0;
      e.x += e.vx * dt;
      if (touch && !e.done) {
        e.done = true; const pz = price(2000);
        if (C.intimida) float(e.x, e.y - 60, '¡Perdón doña! 😰', '#fff');
        else if (P.coins >= pz) { P.coins -= pz; sfx('pay'); say('🧽 Le pagaste ₲' + fmt(pz) + ' al limpiavidrios y te dejó pasar'); float(P.x, P.y - 60, '-₲' + fmt(pz), '#ffcc80'); }
        else { P.slow = 2.2; sfx('bump'); say('🧽 ¡Te limpió el parabrisas… de la cara! Sin plata, te atrasó'); }
      }
      if (e.x < G.camX - 200 && e.done) e.dead = true;
      break;
    case 'carre':
      if (d < 520) e.vx = -230; e.x += e.vx * dt;
      if (touch && !e.hitDone) { e.hitDone = true; bump('🛒 ¡Carretillero a toda velocidad!', 25); }
      if (e.x < G.camX - 200) e.dead = true;
      break;
    case 'vend': case 'iphone':
      if (touch && !e.done) {
        e.done = true;
        if (C.push) { say('💪 Pasaste empujando al vendedor'); break; }
        P.stun = 1.4; P.vx = 0; sfx('bump');
        if (e.t === 'iphone') { const q = Math.min(P.coins, 5000); P.coins -= q; say('📱 Te vendieron un "iPhone barato"… era un ladrillo 🧱 (-₲' + fmt(q) + ')', 3); }
        else say('🧦 "¡Medias, medias, 3 por 10.000!" Te atajó el vendedor', 2.6);
      }
      break;
    case 'zombi':
      e.vx = 34; e.x += e.vx * dt;
      if (touch && !C.zombi && !C.push && P.y > e.y - e.h + 10) {
        P.x = P.x < e.x ? e.x - (e.w + P.w) / 2 + 4 : e.x + (e.w + P.w) / 2 - 4;
        if (!e.said) { e.said = 1; float(e.x, e.y - 64, 'zzz… parcial…', '#ddd'); }
      }
      break;
    case 'vaca':
      if (touch && !e.hitDone) { if (bump('🐄 ¡Muuu! Chocaste una vaca en plena ruta', 22)) { e.hitDone = true; setTimeout(() => e.hitDone = false, 1500); } }
      break;
    case 'arbol':
      if (G.L.C.night && G.t > 0 && nightAmt() > .3 && !e.done && d < 170 && d > -20) {
        e.done = true; G.L.ents.push({ t: 'rama', x: P.x + P.vx * .45, y: 90, vy: 0, vx: 0, w: 18, h: 10, on: true, ph: 0 });
        if (Math.random() < .5) { sfx('laugh'); float(e.x, 130, 'jiji… 👀', '#cfd8dc'); }
      }
      break;
    case 'rama':
      e.vy += 700 * dt; e.y += e.vy * dt;
      if (touch && !e.hitDone) { e.hitDone = true; bump('🌿 ¡Te tiraron una ramita desde el monte!', 25, P.face > 0 ? -1 : 1); P.stun = .4; }
      if (e.y > GY) e.dead = true;
      break;
    case 'cantaros':
      if (touch && !e.broken && P.running && P.y > e.y - e.h + 8) {
        e.broken = true; burst(e.x, e.y - 20, '#b5651d', 18); sfx('hit'); say('🏺 ¡Rompiste los cántaros! Los artesanos te corren con la escoba', 3);
        G.L.ents.push({ t: 'artesano', x: e.x - 60, y: GY, vx: 0, w: 20, h: 46, on: true, ph: 0, life: 6 });
      }
      break;
    case 'artesano':
      e.life -= dt;
      if (e.life > 0 && !e.done) { e.vx = (P.x > e.x ? 1 : -1) * 200; e.face = Math.sign(e.vx); } else { e.vx = -160; e.face = -1; }
      e.x += e.vx * dt;
      if (touch && !e.done && hurt('🧹 ¡Escobazo del artesano!')) e.done = true;
      if (e.life < -4) e.dead = true;
      break;
    case 'pasero':
      if (d < 620) e.vx = -95; e.x += e.vx * dt;
      if (touch && !e.hitDone && hurt('📦 ¡Te aplastó un pasero con un tele de 65"!')) e.hitDone = true;
      if (e.x < G.camX - 200) e.dead = true;
      break;
    case 'turista':
      if (d < 700) e.vx = -270; e.x += e.vx * dt;
      if (touch && !e.hitDone) { e.hitDone = true; bump('🛼 ¡Turista en rollers mirando el celular!', 20); }
      if (e.x < G.camX - 200) e.dead = true;
      break;
    case 'moto': case 'camioneta': case 'colectivo': case 'rally':
      e.x += e.vx * dt;
      if (!e.hitDone && Math.abs(e.x - P.x) < e.w / 2 + 6) {
        e.hitDone = true;
        if (P.hidden) { float(P.x, P.y - 70, '¡Uff! No te vieron 😮‍💨', '#c8e6c9'); }
        else if (e.t === 'moto') { if (hurt('🔪 ¡Motochorros! Te robaron la mitad de la plata')) { const q = Math.floor(P.coins / 2000) * 1000; P.coins -= q; } }
        else if (e.t === 'colectivo') hurt('🚌 ¡Te llevó por delante el colectivo de larga distancia!');
        else if (e.t === 'rally') hurt('🏁 ¡Te llevó puesto un auto del rally!');
        else hurt('🛻 ¡Te pasó por encima la camioneta!');
      }
      if (e.x < G.camX - 300) e.dead = true;
      break;
    case 'mototaxi': case 'cuatri':
      e.x += e.vx * dt;
      if (touch && !e.hitDone && hurt(e.t === 'cuatri' ? '🏎️ ¡Cuatriciclo de turistas sin frenos!' : '🏍️ ¡Mototaxi sin frenos!')) e.hitDone = true;
      if (e.x < G.camX - 200) e.dead = true;
      break;
    case 'carreta':
      if (d < 600) e.vx = -70; e.x += e.vx * dt;
      if (touch && !e.hitDone) { e.hitDone = true; bump('🐴 ¡Carreta! El caballo no frena por nadie', 30); }
      if (e.x < G.camX - 200) e.dead = true;
      break;
    case 'nandu':
      if (d < 700) e.vx = -330; e.x += e.vx * dt;
      if (touch && !e.hitDone) { e.hitDone = true; bump('🦤 ¡Un ñandú a toda velocidad!', 20); }
      if (e.x < G.camX - 200) e.dead = true;
      break;
    case 'perro':
      if (e.done) e.vx = 0;   // se sienta a ladrar de lejos
      else if (P.hidden && d < 300) { e.vx = 0; e.lost = (e.lost || 0) + dt; if (e.lost > 1) { e.done = true; float(e.x, e.y - 40, 'guau… 🐕', '#fff'); } }
      else if (d < -16) { e.done = true; float(e.x, e.y - 40, '¡GUAU GUAU! (se quedó)', '#fff'); }   // lo pasaste saltando
      else if (d < 260) { if (!e.barked) { e.barked = 1; tone(300, .1, 'square', .06); tone(260, .12, 'square', .06, 0, .15); } e.vx = -185; e.face = -1; }
      else e.vx = 0;
      e.x += e.vx * dt;
      if (touch && !e.done) { e.done = true; if (bump('🐕 ¡Un perro te mordió el pantalón!', 20)) P.slow = 1.5; }
      break;
    case 'bici':
      if (d < 700) e.vx = -240; e.x += e.vx * dt;
      if (touch && !e.hitDone) { e.hitDone = true; bump('🚲 ¡Escolares en bici que no frenan!', 18); }
      if (e.x < G.camX - 200) e.dead = true;
      break;
    case 'peregrino':
      e.vx = 30; e.x += e.vx * dt;
      if (touch && !C.push && P.y > e.y - e.h + 10) {
        P.x = P.x < e.x ? e.x - (e.w + P.w) / 2 + 4 : e.x + (e.w + P.w) / 2 - 4;
        if (!e.said) { e.said = 1; float(e.x, e.y - 64, 'Ave María Purísima 🙏', '#fff'); }
      }
      break;
    case 'pora':   // luz mala: sube y baja en su lugar
      e.y = GY - 4 - (.5 - .5 * Math.cos(e.ph * .33)) * 128;
      if (touch && !e.hitDone) { e.hitDone = true; burst(e.x, e.y - 12, '#9fe8ff', 14); bump('👻 ¡Una póra! Te pegó el susto de tu vida', 20); }
      break;
    case 'jasy':
      if (touch && !e.done) { e.done = true; if (P.shield <= 0 && P.frut <= 0) { G.invert = 2.6; sfx('whistle'); say('🎵 ¡El Jasy Jatere te embrujó! Controles al revés un ratito', 2.6); float(e.x, e.y - 60, '♪ fiu fiuuu ♪', '#ffe98a'); } }
      break;
    case 'mani':   // ahorristas: se saltan o, si esperás, te abren paso
      e.x = e.x0 + Math.sin(e.ph * .2) * 5;
      if (e.paso) break;
      if (touch && P.y > e.y - e.h + 10) {
        const abre = q => { for (const o of G.L.ents) if (o.t === 'mani' && o.gr === e.gr) o.paso = true; float(e.x, e.y - 78, q, '#fff'); };
        if (C.push) { abre('Permiso, permiso 🙏'); break; }
        P.x = P.x < e.x ? e.x - (e.w + P.w) / 2 + 4 : e.x + (e.w + P.w) / 2 - 4;
        P.en = Math.max(0, P.en - 9 * dt); e.esp = (e.esp || 0) + dt;
        if (!e.said) { e.said = 1; say('📣 "¡Queremos nuestra plata!" Saltá con carrera o esperá que te abran'); }
        if (e.esp > 1.3) abre('Pasá, mi hijo, pasá 🤝');
      }
      break;
    case 'comparsa':
      if (d < 640) e.vx = -58; e.x += e.vx * dt;
      if (touch && !e.hitDone) { for (const o of G.L.ents) if (o.t === 'comparsa' && Math.abs(o.x - e.x) < 90) o.hitDone = true; if (bump('💃 ¡La comparsa te metió en el baile!', 20)) P.stun = .5; }
      if (e.x < G.camX - 200) e.dead = true;
      break;
    case 'mochi':
      if (touch && !e.hitDone) { e.hitDone = true; bump('🎒 ¡Tropezaste con una mochila!', 15); }
      break;
    case 'promesero':
      e.vx = 10; e.x += e.vx * dt;
      if (touch && !e.hitDone) { e.hitDone = true; P.stun = .5; say('🙏 ¡Perdón, promesero! Saltalo con cuidado'); }
      break;
    case 'tela': {   // ñandutí colgado: solo se pasa agachado por abajo
      const ph = P.crouch ? P.h * .62 : P.h, half = 22 + P.w / 2;
      if (!e.broken && !P.hidden && Math.abs(P.x - e.x) < half && P.y - ph < GY - 32 && P.y > GY - 200) {
        if (P.frut > 0) { e.broken = true; burst(e.x, GY - 60, '#fff', 14); break; }
        P.x = e.x - half - 2; P.vx = 0;
        if (!(e.cd > 0)) { e.cd = 1.5; P.stun = .8; sfx('bump'); say('🕸️ Te enredaste en el ñandutí: mantené ⤵ para agacharte y pasar'); }
      }
      if (e.cd > 0) e.cd -= dt;
      break;
    }
    case 'piedra': case 'pelota':
      if (d < 680) e.vx = -165;
      e.x += e.vx * dt; e.y = GY - Math.abs(Math.sin(e.ph * .36)) * 84;
      if (touch && !e.hitDone && hurt(e.t === 'pelota' ? '🔥 ¡Te quemó la pelota tata!' : '🪨 ¡Te cayó una piedra del cerro!')) e.hitDone = true;
      if (e.x < G.camX - 200) e.dead = true;
      break;
    case 'carpincho':
      e.vx = Math.sin(e.ph * .15) * 22; e.x += e.vx * dt; e.face = e.vx < 0 ? -1 : 1;
      if (touch && !(e.cd > 0) && bump('🦫 ¡Tropezaste con un carpincho! Ni se movió', 18, P.x < e.x ? -1 : 1)) e.cd = 1.5;
      if (e.cd > 0) e.cd -= dt;
      break;
    case 'mosquitos': {   // la nube flota a la altura de la cabeza: agachado no te tocan
      const ph = P.crouch ? P.h * .62 : P.h;
      if (!P.hidden && P.frut <= 0 && P.shield <= 0 && Math.abs(d) < 40 && P.y - ph < GY - 38 && P.y > GY - 98) {
        P.en = Math.max(0, P.en - 45 * dt);
        if (!e.said) { e.said = 1; sfx('bump'); say('🦟 ¡Mosquitos! Te chupan la energía: agachate (⤵)'); }
      }
      break;
    }
    case 'cascara':
      if (touch && !e.hitDone && P.running && P.ground) { e.hitDone = true; P.stun = .9; P.invul = Math.max(P.invul, .3); P.en = Math.max(0, P.en - 10); sfx('bump'); say('🍌 ¡Te resbalaste con una cáscara! Por ahí se pasa caminando'); burst(P.x, P.y - 8, '#ffeb3b', 6); }
      break;
    case 'barrendera':
      e.x = e.x0 + Math.sin(e.ph * .14) * 46; e.face = Math.cos(e.ph * .14) < 0 ? -1 : 1;
      if (touch && !(e.cd > 0) && bump('🧹 "¡Recién barrí, che!" Te corrió a escobazos', 18, P.x < e.x ? -1 : 1)) e.cd = 1.5;
      if (e.cd > 0) e.cd -= dt;
      break;
    case 'cajon':
      if (!e.cae && d < 85 && d > -20) { e.cae = true; e.vy = 0; float(e.x, GY - 180, '¡CUIDADO!', '#ffeb3b'); }
      if (e.cae) { e.vy += 900 * dt; e.y += e.vy * dt; }
      if (touch && !e.hitDone && hurt('📦 ¡Te cayó una caja del balcón!')) e.hitDone = true;
      if (e.y >= GY) { e.dead = true; burst(e.x, GY - 8, '#c8a26b', 12); sfx('bump'); }
      break;
    case 'tambor':
      if (touch && !(e.cd > 0)) { e.cd = 1; P.vy = -900; P.ground = false; P.rebote = true; P.coy = 0; tone(110, .3, 'sine', .16, 60); tone(80, .35, 'triangle', .12, 45, .05); float(e.x, GY - 40, '¡TUM! 🥁', '#ffcc80'); }
      if (e.cd > 0) e.cd -= dt;
      break;
    case 'camello':
      if (touch && !(e.cd > 0) && bump('🐪 ¡Chocaste un camello! Usá el tambor para pasar por arriba', 15, P.x < e.x ? -1 : 1)) e.cd = 1;
      if (e.cd > 0) e.cd -= dt;
      break;
    case 'tronco':
      e.vx = -95; e.x += e.vx * dt; e.y = GY + 2 + Math.sin(e.ph * .6) * 2;
      if (touch && !e.hitDone && bump('🪵 ¡Te golpeó un tronco! Saltalo', 18)) e.hitDone = true;
      if (e.x < e.fin) e.dead = true;
      break;
    case 'buscapies':
      if (d < 380 && !e.lit) { e.lit = true; e.life = 3; sfx('throw'); }
      if (e.lit) {
        e.life -= dt; e.vx = -210; e.x += e.vx * dt; e.y = GY - Math.abs(Math.sin(e.ph * 2)) * 6;
        if (Math.random() < dt * 30) G.parts.push({ x: e.x + 6, y: e.y - 4, vx: 40 + Math.random() * 60, vy: -Math.random() * 80, life: .3, col: Math.random() < .5 ? '#ffeb3b' : '#ff9100', g: 1 });
        if (e.life <= 0) { e.dead = true; float(e.x, e.y - 20, 'pfff…', '#ccc'); }
      }
      if (touch && !e.hitDone) { e.hitDone = true; e.dead = true; burst(e.x, e.y, '#ffeb3b', 12); bump('🎇 ¡Te alcanzó un buscapiés!', 20); }
      break;
  }
}

function nightAmt() {
  const L = G ? G.L : null; if (!L || !L.C.night) return 0;
  if (L.C.night === 2) return .6;   // Año Nuevo: de noche todo el nivel
  return clamp((G.p.x / L.len - .35) * 2.5, 0, .85);
}

/* ====================== DIBUJO ====================== */
function emo(e, x, y, s = 20) { ctx.font = s + 'px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e, x, y); }
function txt(t, x, y, s = 12, col = '#fff', al = 'center', bold = true, stroke = '') {
  ctx.font = (bold ? '800 ' : '') + s + 'px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'; ctx.textAlign = al; ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineWidth = 3; ctx.strokeStyle = stroke; ctx.strokeText(t, x, y); }
  ctx.fillStyle = col; ctx.fillText(t, x, y);
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

function drawPerson(x, y, lk, o = {}) {
  const s = (lk.scale || 1) * (o.scale || 1), f = o.face || 1;
  ctx.save(); ctx.translate(x, y); ctx.scale(f * s, s);
  if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  if (!o.air && !o.sinSombra) sombra(0, 1, 26);
  if (figura(lk, o)) { ctx.restore(); return; }   // las hojas ya traen la herramienta en la mano
  const sw = o.moving ? Math.sin(o.ph || 0) : 0, cr = o.crouch ? 10 : 0;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const hip = -18 + cr;
  // mochila atrás
  if (lk.back) { ctx.fillStyle = lk.back; rr(-13, -38 + cr, 8, 16, 3); ctx.fill(); }
  // piernas
  ctx.strokeStyle = lk.dress ? lk.skin : lk.pants; ctx.lineWidth = 5;
  ctx.beginPath();
  if (o.air) { ctx.moveTo(0, hip); ctx.lineTo(-6, -4); ctx.moveTo(0, hip); ctx.lineTo(7, -9); }
  else if (o.crouch) { ctx.moveTo(0, hip); ctx.lineTo(7, -5); ctx.lineTo(4, 0); ctx.moveTo(0, hip); ctx.lineTo(-5, -5); ctx.lineTo(-7, 0); }
  else { ctx.moveTo(0, hip); ctx.lineTo(sw * 9, 0); ctx.moveTo(0, hip); ctx.lineTo(-sw * 9, 0); }
  ctx.stroke();
  ctx.fillStyle = '#222';
  if (!o.air && !o.crouch) { ctx.fillRect(sw * 9 - 2, -2, 6, 3); ctx.fillRect(-sw * 9 - 2, -2, 6, 3); }
  // torso
  const ty = -37 + cr;
  if (lk.dress) {
    ctx.fillStyle = lk.shirt; ctx.beginPath(); ctx.moveTo(-6, ty); ctx.lineTo(6, ty); ctx.lineTo(10, -12 + cr * .5); ctx.lineTo(-10, -12 + cr * .5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-5 + i * 3.5, ty + 8 + (i % 2) * 7, 1.6, 0, 7); ctx.fill(); }
  } else if (lk.shirt === 'albirroja' || lk.shirt === 'luque') {
    const a = lk.shirt === 'luque' ? ['#1f4fbf', '#f2c14e'] : ['#d52b1e', '#fff'];
    for (let i = 0; i < 4; i++) { ctx.fillStyle = a[i % 2]; ctx.fillRect(-6 + i * 3, ty, 3, 20); }
  } else { ctx.fillStyle = lk.shirt; rr(-6, ty, 12, 20, 3); ctx.fill(); }
  if (lk.tie) { ctx.fillStyle = lk.tie; ctx.beginPath(); ctx.moveTo(0, ty + 1); ctx.lineTo(2, ty + 11); ctx.lineTo(0, ty + 14); ctx.lineTo(-2, ty + 11); ctx.fill(); }
  // brazos
  ctx.strokeStyle = lk.skin; ctx.lineWidth = 4; ctx.beginPath();
  const sh = ty + 4;
  if (o.arms === 'fwd') { ctx.moveTo(0, sh); ctx.lineTo(13, sh + 4); ctx.moveTo(0, sh); ctx.lineTo(12, sh + 8); }
  else if (o.arms === 'up') { ctx.moveTo(0, sh); ctx.lineTo(8, sh - 12); ctx.moveTo(0, sh); ctx.lineTo(-6, sh - 12); }
  else if (o.arms === 'carry') { ctx.moveTo(0, sh); ctx.lineTo(9, sh - 10); ctx.moveTo(0, sh); ctx.lineTo(-7, sh - 10); }
  else { ctx.moveTo(0, sh); ctx.lineTo(-sw * 8, sh + 14); ctx.moveTo(0, sh); ctx.lineTo(sw * 8, sh + 14); }
  ctx.stroke();
  if (lk.bags && o.arms !== 'fwd') { ctx.fillStyle = '#fafafa'; rr(sw * 8 - 4, sh + 12, 9, 10, 2); ctx.fill(); ctx.strokeStyle = '#bbb'; ctx.lineWidth = 1; ctx.stroke(); }
  // cabeza
  const hy = ty - 7;
  ctx.fillStyle = lk.skin; ctx.beginPath(); ctx.arc(1, hy, 7, 0, 7); ctx.fill();
  if (lk.helmet) { ctx.fillStyle = lk.helmet; ctx.beginPath(); ctx.arc(1, hy - 1, 8, Math.PI, 0); ctx.lineTo(9, hy + 3); ctx.lineTo(-7, hy + 3); ctx.fill(); ctx.fillStyle = 'rgba(30,30,40,.85)'; ctx.fillRect(2, hy - 3, 7, 4); }
  else {
    ctx.fillStyle = lk.hair; ctx.beginPath(); ctx.arc(1, hy - 1, 7.2, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
    ctx.fillRect(-6, hy - 3, 4, 5);
    if (lk.bun) { ctx.beginPath(); ctx.arc(-6, hy - 6, 4, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#1b1b1b'; ctx.beginPath(); ctx.arc(5, hy - 1, 1.2, 0, 7); ctx.fill();
    if (lk.glasses) { ctx.strokeStyle = '#111'; ctx.lineWidth = 1.2; ctx.strokeRect(3, hy - 3, 5, 4); }
    if (lk.sun) { ctx.fillStyle = '#111'; ctx.fillRect(2, hy - 3, 7, 3); }
    if (lk.bags2) { ctx.fillStyle = 'rgba(80,40,90,.6)'; ctx.fillRect(3, hy + 1, 4, 2); }
    if (lk.mustache) { ctx.fillStyle = '#cfcfcf'; ctx.fillRect(3, hy + 2, 6, 2); }
    if (lk.cap) { ctx.fillStyle = lk.cap; ctx.beginPath(); ctx.arc(1, hy - 2, 7.4, Math.PI, 0); ctx.fill(); ctx.fillRect(5, hy - 3, 7, 2.5); }
    if (lk.hat === 'piri') { ctx.fillStyle = '#e8d08a'; ctx.beginPath(); ctx.ellipse(1, hy - 5, 13, 3, 0, 0, 7); ctx.fill(); ctx.fillRect(-5, hy - 12, 12, 7); ctx.fillStyle = '#5d4037'; ctx.fillRect(-5, hy - 7, 12, 2); }
  }
  if (o.carry) o.carry();
  ctx.restore();
}

/* ---------- paisaje ---------- */
function drawLand(k, x, b, r) {
  ctx.save(); ctx.translate(x, b);
  const label = (t, y, c = 'rgba(0,0,0,.45)') => txt(t, 60, y, 8, c);
  switch (k) {
    case 'edificio': { const h = 120 + r * 90, w = 62 + r * 26; ctx.fillStyle = r < .5 ? '#8a9bb0' : '#9fa8b6'; ctx.fillRect(0, -h, w, h); ctx.fillStyle = 'rgba(220,240,255,.7)'; for (let yy = -h + 8; yy < -12; yy += 14) for (let xx = 6; xx < w - 8; xx += 12) ctx.fillRect(xx, yy, 6, 8); break; }
    case 'shopping': ctx.fillStyle = '#d7dde6'; ctx.fillRect(0, -78, 160, 78); ctx.fillStyle = '#7fb3d9'; ctx.fillRect(8, -62, 144, 30); ctx.fillStyle = '#c62828'; rr(40, -94, 80, 18, 4); ctx.fill(); txt('SHOPPING', 80, -85, 10); break;
    case 'panteon':
      ctx.fillStyle = '#efe6d2'; ctx.fillRect(0, -56, 120, 56); ctx.fillStyle = '#d9cfb8'; for (let i = 0; i < 6; i++) ctx.fillRect(8 + i * 19, -50, 6, 44);
      ctx.fillStyle = '#e4d9c0'; ctx.fillRect(30, -70, 60, 14); ctx.beginPath(); ctx.arc(60, -70, 28, Math.PI, 0); ctx.fill(); ctx.fillRect(56, -110, 8, 14);
      txt('PANTEÓN DE LOS HÉROES', 60, 8, 8, 'rgba(0,0,0,.5)'); break;
    case 'palacio':
      ctx.fillStyle = '#f1ece0'; ctx.fillRect(0, -48, 180, 48); ctx.fillRect(76, -96, 28, 50); ctx.fillRect(82, -112, 16, 16);
      ctx.fillStyle = '#cbbfa7'; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(12 + i * 20, -22, 6, Math.PI, 0); ctx.fill(); }
      ctx.fillStyle = '#d52b1e'; ctx.fillRect(90, -132, 12, 4); ctx.fillStyle = '#fff'; ctx.fillRect(90, -128, 12, 4); ctx.fillStyle = '#0038a8'; ctx.fillRect(90, -124, 12, 4); ctx.fillStyle = '#555'; ctx.fillRect(89, -132, 1.5, 22);
      txt('PALACIO DE LÓPEZ', 90, 8, 8, 'rgba(0,0,0,.5)'); break;
    case 'estadio':
      ctx.fillStyle = '#1f4fbf'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(20, -60); ctx.lineTo(200, -60); ctx.lineTo(220, 0); ctx.fill();
      ctx.fillStyle = '#f2c14e'; ctx.fillRect(16, -46, 188, 8); ctx.fillStyle = '#555'; ctx.fillRect(10, -110, 4, 60); ctx.fillRect(206, -110, 4, 60);
      ctx.fillStyle = '#fff59d'; ctx.fillRect(2, -116, 20, 8); ctx.fillRect(198, -116, 20, 8);
      txt('FELICIANO CÁCERES', 110, -24, 10, '#fff'); break;
    case 'pasarela':
      ctx.fillStyle = '#90a4ae'; ctx.fillRect(0, -64, 240, 10); ctx.fillRect(16, -54, 8, 54); ctx.fillRect(216, -54, 8, 54);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; for (let i = 0; i < 4; i++) { const cx = 50 + i * 46; ctx.beginPath(); ctx.arc(cx, -78, 16, 0, 7); for (let a = 0; a < 8; a++) { ctx.moveTo(cx, -78); ctx.lineTo(cx + Math.cos(a * .785) * 16, -78 + Math.sin(a * .785) * 16); } ctx.stroke(); }
      txt('PASARELA ÑANDUTÍ', 120, -105, 9, 'rgba(0,0,0,.5)'); break;
    case 'catedral':
      ctx.fillStyle = '#cfc7bd'; ctx.fillRect(0, -70, 100, 70); ctx.fillRect(4, -120, 22, 50); ctx.fillRect(74, -120, 22, 50);
      ctx.beginPath(); ctx.moveTo(4, -120); ctx.lineTo(15, -160); ctx.lineTo(26, -120); ctx.moveTo(74, -120); ctx.lineTo(85, -160); ctx.lineTo(96, -120); ctx.moveTo(30, -70); ctx.lineTo(50, -100); ctx.lineTo(70, -70); ctx.fill();
      ctx.fillStyle = '#7e57c2'; ctx.beginPath(); ctx.arc(50, -48, 10, 0, 7); ctx.fill(); txt('CATEDRAL', 50, 8, 8, 'rgba(0,0,0,.5)'); break;
    case 'una': ctx.fillStyle = '#e7e1d1'; ctx.fillRect(0, -64, 150, 64); ctx.fillStyle = '#b0bec5'; for (let i = 0; i < 6; i++) ctx.fillRect(10 + i * 23, -50, 14, 18); ctx.fillStyle = '#0d47a1'; rr(45, -84, 60, 20, 4); ctx.fill(); txt('UNA', 75, -74, 13); break;
    case 'mercado': ['#e53935', '#fdd835', '#43a047', '#1e88e5', '#fb8c00'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(i * 36, -30); ctx.lineTo(i * 36 + 18, -44); ctx.lineTo(i * 36 + 36, -30); ctx.fill(); ctx.fillStyle = '#795548'; ctx.fillRect(i * 36 + 4, -30, 28, 30); }); txt('MERCADO', 90, -54, 10, 'rgba(0,0,0,.55)'); break;
    case 'monte': ctx.fillStyle = '#2e5d32'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(i * 34 + 20, -40 - (i % 3) * 18, 32, 0, 7); ctx.fill(); } break;
    case 'iglesia': ctx.fillStyle = '#f5f5f5'; ctx.fillRect(0, -50, 80, 50); ctx.fillRect(30, -96, 20, 46); ctx.beginPath(); ctx.moveTo(30, -96); ctx.lineTo(40, -114); ctx.lineTo(50, -96); ctx.fill(); ctx.fillStyle = '#b71c1c'; ctx.beginPath(); ctx.moveTo(-4, -50); ctx.lineTo(40, -74); ctx.lineTo(84, -50); ctx.fill(); break;
    case 'casa': ctx.fillStyle = ['#ffcc80', '#a5d6a7', '#90caf9', '#f48fb1'][(r * 4) | 0]; ctx.fillRect(0, -44, 80, 44); ctx.fillStyle = '#8d4a2f'; ctx.beginPath(); ctx.moveTo(-6, -44); ctx.lineTo(40, -70); ctx.lineTo(86, -44); ctx.fill(); break;
    case 'lago': ctx.fillStyle = '#4fa3d9'; ctx.fillRect(-40, -30, 340, 30); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(120, -34); ctx.lineTo(132, -58); ctx.lineTo(132, -34); ctx.fill(); txt('LAGO YPACARAÍ', 150, -16, 9, 'rgba(255,255,255,.85)'); break;
    case 'casona': ctx.fillStyle = '#fafafa'; ctx.fillRect(0, -52, 130, 52); ctx.fillStyle = '#c0572e'; ctx.fillRect(-6, -60, 142, 10); ctx.fillStyle = '#d7ccc8'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(14 + i * 25, -22, 9, Math.PI, 0); ctx.lineTo(23 + i * 25, 0); ctx.lineTo(5 + i * 25, 0); ctx.fill(); } break;
    case 'cerro': ctx.fillStyle = '#4e8b3a'; ctx.beginPath(); ctx.ellipse(110, 0, 130, 90, 0, Math.PI, 0); ctx.fill(); txt('CERRO KÕI', 110, -50, 9, 'rgba(255,255,255,.7)'); break;
    case 'cantera': ctx.fillStyle = '#6a8f4a'; ctx.beginPath(); ctx.ellipse(120, 0, 150, 110, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#9e9e9e'; ctx.beginPath(); ctx.moveTo(90, 0); ctx.lineTo(110, -80); ctx.lineTo(170, -70); ctx.lineTo(180, 0); ctx.fill(); txt('CERRO ÑEMBY', 120, -96, 9, 'rgba(255,255,255,.8)'); break;
    case 'puente':
      ctx.fillStyle = '#eceff1'; ctx.fillRect(0, -70, 320, 8); ctx.strokeStyle = '#eceff1'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(40, 0); ctx.quadraticCurveTo(160, -150, 280, 0); ctx.stroke();
      ctx.lineWidth = 1.5; for (let i = 1; i < 10; i++) { ctx.beginPath(); ctx.moveTo(40 + i * 24, -66); ctx.lineTo(40 + i * 24, -66 - Math.sin(i / 10 * Math.PI) * 6); ctx.stroke(); }
      txt('PUENTE DE LA AMISTAD', 160, -86, 9, 'rgba(255,255,255,.85)'); break;
    case 'galeria': {
      const h = 140 + r * 60; ctx.fillStyle = '#3b2f5c'; ctx.fillRect(0, -h, 90, h); ctx.fillStyle = 'rgba(255,255,255,.15)'; for (let yy = -h + 10; yy < -20; yy += 16) ctx.fillRect(8, yy, 74, 8);
      const n = ['GALERÍA', 'IMPORTADOS', 'ELETRÔNICOS', 'CASA DE CAMBIO', 'PERFUMES'][(r * 5) | 0], c = ['#ff4081', '#00e5ff', '#ffea00', '#76ff03', '#ff9100'][(r * 7 % 5) | 0];
      ctx.shadowColor = c; ctx.shadowBlur = 10; txt(n, 45, -h + 18, 9, c); ctx.shadowBlur = 0; break;
    }
    case 'costanera': ctx.fillStyle = '#29b6f6'; ctx.fillRect(-20, -26, 300, 26); for (let i = 0; i < 3; i++) palm(40 + i * 90, 0, .9); txt('COSTANERA', 130, -10, 9, '#fff'); break;
    case 'playa': ctx.fillStyle = '#ffe0a3'; ctx.fillRect(0, -16, 200, 16); ['#e53935', '#1e88e5', '#fdd835'].forEach((c, i) => { ctx.fillStyle = '#795548'; ctx.fillRect(30 + i * 60, -40, 2, 26); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(31 + i * 60, -40, 16, Math.PI, 0); ctx.fill(); }); break;
    case 'precios': ctx.fillStyle = '#555'; ctx.fillRect(40, -60, 4, 60); ctx.fillRect(120, -60, 4, 60); ctx.fillStyle = '#fff'; rr(10, -110, 150, 52, 6); ctx.fill(); ctx.strokeStyle = '#d52b1e'; ctx.lineWidth = 3; ctx.stroke();
      txt(r < .5 ? 'COCIDO ₲45.000' : 'EMPANADA ₲25.000', 85, -92, 11, '#d52b1e'); txt(r < .5 ? 'precio de temporada 😱' : '¡oferta! 🤑', 85, -73, 9, '#333'); break;
    case 'rio': ctx.fillStyle = '#6a8fa8'; ctx.fillRect(-30, -24, 320, 24); ctx.fillStyle = '#8d6e63'; ctx.beginPath(); ctx.moveTo(90, -26); ctx.lineTo(170, -26); ctx.lineTo(160, -14); ctx.lineTo(100, -14); ctx.fill(); ctx.fillStyle = '#eceff1'; ctx.fillRect(112, -40, 40, 14); ctx.fillStyle = '#d52b1e'; ctx.fillRect(140, -50, 6, 10); txt('RÍO PARAGUAY', 130, -6, 9, 'rgba(255,255,255,.85)'); break;
    case 'puerto': ctx.fillStyle = '#8d6e63'; ctx.fillRect(0, -40, 140, 8); for (let i = 0; i < 5; i++) ctx.fillRect(6 + i * 32, -32, 5, 32); ctx.fillStyle = '#ffcc80'; ctx.fillRect(20, -90, 90, 50); ctx.fillStyle = '#5d4037'; ctx.fillRect(14, -96, 102, 8); txt('PUERTO', 65, -66, 11, '#5d4037'); break;
    case 'molino': ctx.strokeStyle = '#78909c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(40, 0); ctx.lineTo(56, -110); ctx.lineTo(72, 0); ctx.moveTo(46, -40); ctx.lineTo(66, -40); ctx.stroke();
      ctx.save(); ctx.translate(56, -112); ctx.rotate((G ? G.t : 0) * 2); ctx.fillStyle = '#b0bec5'; for (let a = 0; a < 8; a++) { ctx.rotate(.785); ctx.fillRect(0, -2, 24, 4); } ctx.restore();
      ctx.fillStyle = '#90a4ae'; ctx.fillRect(84, -26, 50, 26); txt('TAJAMAR', 109, -13, 7, '#fff'); break;
    case 'palo': ctx.fillStyle = '#8d9b6a'; ctx.beginPath(); ctx.ellipse(60, -40, 16, 40, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#558b2f'; ctx.beginPath(); ctx.arc(60, -92, 34, 0, 7); ctx.fill(); ctx.fillStyle = '#f48fb1'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(36 + i * 8, -100 + (i % 3) * 10, 4, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#7cb342'; for (let i = 0; i < 4; i++) { ctx.fillRect(120 + i * 30, -22, 5, 22); ctx.fillRect(114 + i * 30, -14, 6, 4); } txt('PALO BORRACHO', 60, 8, 8, 'rgba(0,0,0,.45)'); break;
    case 'surtidor': ctx.fillStyle = '#eceff1'; ctx.fillRect(0, -64, 150, 8); ctx.fillStyle = '#90a4ae'; ctx.fillRect(10, -56, 6, 56); ctx.fillRect(134, -56, 6, 56); ctx.fillStyle = '#d52b1e'; ctx.fillRect(50, -30, 16, 30); ctx.fillRect(86, -30, 16, 30); ctx.fillStyle = '#0038a8'; rr(30, -92, 90, 22, 4); ctx.fill(); txt('CRUCE · RUTA 2-7', 75, -81, 8); break;
    case 'ybytyruzu': ctx.fillStyle = '#3f7d3a'; ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(40, -110); ctx.lineTo(90, -80); ctx.lineTo(150, -130); ctx.lineTo(260, 0); ctx.fill(); txt('CERRO YBYTYRUZÚ', 110, -60, 9, 'rgba(255,255,255,.8)'); break;
    case 'basilica':
      ctx.fillStyle = '#f5f0e6'; ctx.fillRect(0, -70, 140, 70); ctx.fillRect(10, -120, 26, 50); ctx.fillRect(104, -120, 26, 50);
      ctx.fillStyle = '#4fc3f7'; ctx.beginPath(); ctx.arc(70, -70, 34, Math.PI, 0); ctx.fill(); ctx.beginPath(); ctx.arc(23, -120, 13, Math.PI, 0); ctx.arc(117, -120, 13, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(68, -122, 4, 18); ctx.fillRect(63, -116, 14, 4); ctx.fillStyle = '#8d6e63'; ctx.beginPath(); ctx.arc(70, -16, 14, Math.PI, 0); ctx.lineTo(84, 0); ctx.lineTo(56, 0); ctx.fill();
      txt('BASÍLICA DE CAACUPÉ', 70, 8, 8, 'rgba(0,0,0,.5)'); break;
    case 'escenario': ctx.fillStyle = '#263238'; ctx.fillRect(0, -40, 170, 40); ctx.fillStyle = '#37474f'; ctx.fillRect(0, -110, 8, 70); ctx.fillRect(162, -110, 8, 70); ctx.fillRect(0, -114, 170, 8);
      ['#ff4081', '#00e5ff', '#ffea00', '#76ff03'].forEach((c, i) => { ctx.fillStyle = c; ctx.globalAlpha = .5 + .5 * Math.sin((G ? G.t : 0) * 6 + i); ctx.beginPath(); ctx.moveTo(30 + i * 36, -106); ctx.lineTo(16 + i * 36, -40); ctx.lineTo(44 + i * 36, -40); ctx.fill(); }); ctx.globalAlpha = 1;
      txt('SANBER FEST', 85, -26, 11, '#ffea00'); break;
    case 'aeropuerto': ctx.fillStyle = '#cfd8dc'; ctx.fillRect(0, -50, 200, 50); ctx.fillStyle = '#4fc3f7'; ctx.fillRect(8, -40, 184, 20); ctx.fillStyle = '#90a4ae'; ctx.fillRect(150, -100, 14, 50); ctx.fillRect(140, -110, 34, 12);
      txt('AEROPUERTO SILVIO PETTIROSSI', 100, -58, 8, 'rgba(0,0,0,.55)'); emo('✈️', 60 + ((G ? G.t : 0) * 30 % 200), -120, 22); break;
    case 'santotomas': ctx.fillStyle = '#4f7f45'; ctx.beginPath(); ctx.moveTo(-60, 0); ctx.quadraticCurveTo(60, -190, 130, -120); ctx.quadraticCurveTo(190, -90, 260, 0); ctx.fill(); ctx.fillStyle = '#9e9e9e'; ctx.beginPath(); ctx.moveTo(60, -124); ctx.lineTo(96, -70); ctx.lineTo(126, -118); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(82, -158, 3, 22); ctx.fillRect(76, -152, 15, 3); txt('CERRO SANTO TOMÁS', 100, -40, 9, 'rgba(255,255,255,.85)'); break;
    case 'estacion': ctx.fillStyle = '#c9784a'; ctx.fillRect(0, -60, 170, 60); ctx.fillStyle = '#6d3b22'; ctx.beginPath(); ctx.moveTo(-12, -60); ctx.lineTo(20, -84); ctx.lineTo(150, -84); ctx.lineTo(182, -60); ctx.fill(); ctx.fillStyle = '#fff3e0'; for (let i = 0; i < 5; i++) ctx.fillRect(12 + i * 32, -44, 18, 44); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(85, -72, 9, 0, 7); ctx.fill(); txt('ESTACIÓN', 85, -52, 9); break;
    case 'estero': ctx.fillStyle = '#5b9aa0'; ctx.fillRect(-40, -26, 340, 26); ctx.fillStyle = '#558b2f'; for (let i = 0; i < 14; i++) ctx.fillRect(-30 + i * 23, -44 - (i % 3) * 8, 3, 40); ctx.fillStyle = '#fafafa'; ctx.beginPath(); ctx.ellipse(130, -50, 12, 7, 0, 0, 7); ctx.fill(); ctx.fillRect(138, -76, 3, 26); ctx.fillRect(126, -44, 2, 26); ctx.fillStyle = '#d32f2f'; ctx.fillRect(138, -68, 3, 7); txt('ESTEROS DEL ÑEEMBUCÚ', 130, -8, 9, 'rgba(255,255,255,.9)'); break;
    case 'cabildo': ctx.fillStyle = '#fff'; ctx.fillRect(0, -84, 150, 84); ctx.fillStyle = '#b5532e'; ctx.beginPath(); ctx.moveTo(-10, -84); ctx.lineTo(18, -106); ctx.lineTo(132, -106); ctx.lineTo(160, -84); ctx.fill(); ctx.fillStyle = '#8d6e63'; ctx.fillRect(-4, -46, 158, 5); for (let i = 0; i < 6; i++) { ctx.fillRect(i * 29, -84, 4, 84); ctx.fillRect(9 + i * 24, -32, 11, 32); } txt('CABILDO DE PILAR', 75, 8, 8, 'rgba(0,0,0,.5)'); break;
    case 'limpio': ctx.fillStyle = '#6d4c41'; ctx.fillRect(20, -60, 5, 60); ctx.fillRect(145, -60, 5, 60); ctx.fillStyle = '#2e7d32'; rr(0, -112, 170, 54, 8); ctx.fill(); txt('BIENVENIDO A ATYRÁ', 85, -96, 11); txt('no tire ni una miradita sucia', 85, -76, 8, '#c8e6c9'); emo('✨', 160, -118, 16); break;
    case 'kamba': ['#d32f2f', '#fdd835', '#d32f2f', '#fdd835', '#d32f2f', '#fdd835', '#d32f2f'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(i * 28, -104); ctx.lineTo(i * 28 + 24, -104); ctx.lineTo(i * 28 + 12, -84); ctx.fill(); });
      ctx.fillStyle = '#6d4c41'; ctx.fillRect(0, -106, 196, 3); ctx.fillRect(0, -106, 4, 106); ctx.fillRect(192, -106, 4, 106); ctx.fillStyle = '#8e2424'; ctx.fillRect(20, -30, 156, 30); for (let i = 0; i < 3; i++) { ctx.fillStyle = '#a1662f'; ctx.fillRect(38 + i * 44, -62, 26, 32); ctx.fillStyle = '#f5deb3'; ctx.beginPath(); ctx.ellipse(51 + i * 44, -62, 13, 4, 0, 0, 7); ctx.fill(); } txt('KAMBA KUA', 98, -14, 12, '#fdd835'); break;
    case 'techos': for (let i = 0; i < 3; i++) { const q = i * 74, h = [44, 58, 38][i]; ctx.fillStyle = ['#d8c3a5', '#b7cbbf', '#d9b8b0'][i]; ctx.fillRect(q + 6, -h, 52, h); ctx.fillStyle = ['#a1502e', '#7d8790', '#8f4a2e'][i]; ctx.beginPath(); ctx.moveTo(q, -h); ctx.lineTo(q + 32, -h - 22); ctx.lineTo(q + 64, -h); ctx.fill(); } break;
    case 'albergue': ctx.fillStyle = '#f4efe2'; ctx.fillRect(0, -78, 180, 78); ctx.fillStyle = '#d52b1e'; ctx.fillRect(-4, -84, 188, 5); ctx.fillStyle = '#fff'; ctx.fillRect(-4, -79, 188, 5); ctx.fillStyle = '#0038a8'; ctx.fillRect(-4, -74, 188, 5); ctx.fillStyle = '#ffe9a8'; for (let i = 0; i < 5; i++) ctx.fillRect(10 + i * 34, -46, 22, 18); txt('ALBERGUE', 90, -58, 11, '#1b2a5a'); emo('❤️', 90, -98, 16); break;
    case 'canonero': ctx.fillStyle = '#8f9ba3'; ctx.beginPath(); ctx.moveTo(-10, -40); ctx.lineTo(236, -46); ctx.lineTo(210, -8); ctx.lineTo(14, -8); ctx.fill(); ctx.fillStyle = '#b8c2c8'; ctx.fillRect(60, -74, 96, 34); ctx.fillRect(82, -98, 48, 26); ctx.fillStyle = '#4e5a62'; ctx.fillRect(136, -112, 14, 40); ctx.fillRect(70, -130, 3, 58); ctx.fillStyle = '#d52b1e'; ctx.fillRect(73, -130, 24, 5); ctx.fillStyle = '#fff'; ctx.fillRect(73, -125, 24, 5); ctx.fillStyle = '#0038a8'; ctx.fillRect(73, -120, 24, 5); ctx.fillStyle = '#263238'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(40 + i * 28, -28, 4, 0, 7); ctx.fill(); } break;
    case 'muro': for (let f = 0; f < 6; f++) for (let i = 0; i < 11 - f; i++) { ctx.fillStyle = (i + f) % 2 ? '#cdb98d' : '#bfa977'; rr(i * 21 + f * 10, -12 - f * 11, 20, 11, 4); ctx.fill(); } txt('DEFENSA COSTERA', 116, -86, 9, 'rgba(255,255,255,.9)', 'center', true, 'rgba(0,0,0,.5)'); break;
    case 'nandutis': for (let i = 0; i < 4; i++) { const cx = 30 + i * 52, cy = -60 - (i % 2) * 24, c = ['#ff4081', '#ffeb3b', '#00e5ff', '#76ff03'][i]; ctx.strokeStyle = c; ctx.lineWidth = 1.4; ctx.beginPath(); for (let rr2 = 6; rr2 <= 22; rr2 += 8) ctx.arc(cx, cy, rr2, 0, 7); for (let a = 0; a < 12; a++) { ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a * .52) * 22, cy + Math.sin(a * .52) * 22); } ctx.stroke(); ctx.fillStyle = '#795548'; ctx.fillRect(cx - 1, cy + 22, 2, -cy - 22); }
      txt('CAPITAL DEL ÑANDUTÍ', 105, 8, 8, 'rgba(0,0,0,.5)'); break;
    case 'frontera': {
      const sg = [['FARMÁCIA', '#2e7d32'], ['DESPENSA', '#d52b1e'], ['LOJA', '#1565c0'], ['MBA\'ÉICHAPA', '#6a1b9a'], ['BEM-VINDO', '#f9a825'], ['CAMBIO', '#00838f']];
      for (let i = 0; i < 3; i++) { const s = sg[((r * 6) + i * 2) % 6 | 0]; ctx.fillStyle = ['#ffe0b2', '#dcedc8', '#f8bbd0'][i]; ctx.fillRect(i * 80, -66, 76, 66); ctx.fillStyle = s[1]; ctx.fillRect(i * 80 + 4, -60, 68, 14); txt(s[0], i * 80 + 38, -53, 8); }
      break;
    }
  }
  ctx.restore();
}
function palm(x, b, s = 1) {
  ctx.save(); ctx.translate(x, b); ctx.scale(s, s);
  ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(6, -40, 2, -78); ctx.stroke();
  ctx.strokeStyle = '#2e7d32'; ctx.lineWidth = 4; for (let a = 0; a < 6; a++) { ctx.beginPath(); ctx.moveTo(2, -78); ctx.quadraticCurveTo(2 + Math.cos(a) * 20, -96, 2 + Math.cos(a * 1.05 + .3) * 34, -70 + Math.sin(a) * 8); ctx.stroke(); }
  ctx.restore();
}

function vidrio(x, y, w, h) {   // ventana con marco, reflejo del cielo y sombra
  ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(x - 1.5, y - 1.5, w + 3, h + 3);
  const g = ctx.createLinearGradient(x, y, x + w * .6, y + h); g.addColorStop(0, '#a9d4ee'); g.addColorStop(.45, '#5f8fb3'); g.addColorStop(.5, '#3f6788'); g.addColorStop(1, '#2c4a66'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(x, y, w, 1.5); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x + w / 2 - .5, y, 1, h); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x - 2, y + h + 1.5, w + 4, 1.8);
}
function fachada(h, r, c) {
  const col = ['#c79a78', '#e0c79c', '#a9b4bd', '#cf9f8a', '#b7c4a4'][(r * 5) | 0]; ctx.fillStyle = col; ctx.fillRect(10, -h, 110, h);
  ctx.fillStyle = 'rgba(0,0,0,.1)'; for (const q of [10, 46, 82]) ctx.fillRect(q, -h, 3, h);
  ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(6, -h - 4, 118, 5); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(10, -h + 1, 110, 3);
  ctx.fillStyle = '#6f7b84'; if (r < .5) { ctx.fillRect(84, -h - 18, 20, 14); ctx.fillRect(87, -h - 5, 3, 4); ctx.fillRect(98, -h - 5, 3, 4); } else { ctx.fillRect(28, -h - 22, 1.5, 20); ctx.fillRect(22, -h - 18, 14, 1.5); ctx.fillRect(25, -h - 13, 8, 1.5); }
  let k = 0; for (let yy = -h + 10; yy < -40; yy += 18) for (let xx = 20; xx < 110; xx += 20) { k++; vidrio(xx, yy, 10, 10);
    if (hash(c * 9 + k) < .2) { ctx.fillStyle = '#e8ecef'; ctx.fillRect(xx - 1, yy + 12, 11, 5); ctx.fillStyle = '#9aa5ad'; ctx.fillRect(xx + 1, yy + 14, 5, 1.5); }
    else if (hash(c * 5 + k) < .18) { ctx.fillStyle = '#4b7f3f'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(xx + i * 3.4, yy + 11, 2.6, 0, 7); ctx.fill(); } } }
  // planta baja: local con toldo y vidriera
  ctx.fillStyle = 'rgba(40,25,20,.35)'; ctx.fillRect(10, -30, 110, 30); vidrio(18, -22, 32, 18); vidrio(80, -22, 32, 18); ctx.fillStyle = '#5d3a28'; ctx.fillRect(56, -24, 18, 24); ctx.fillStyle = '#8a5a3e'; ctx.fillRect(58, -22, 6, 9); ctx.fillRect(66, -22, 6, 9); ctx.fillStyle = '#ffd54f'; ctx.fillRect(70, -11, 2, 2);
  const t = ['#c62828', '#1565c0', '#2e7d32', '#ef6c00'][(hash(c + 3) * 4) | 0]; for (let i = 0; i < 11; i++) { ctx.fillStyle = i % 2 ? '#fff' : t; ctx.beginPath(); ctx.moveTo(11 + i * 10, -34); ctx.lineTo(21 + i * 10, -34); ctx.lineTo(21 + i * 10, -26); ctx.arc(16 + i * 10, -26, 5, 0, Math.PI); ctx.fill(); }
}
function casita(col, c) {
  ctx.fillStyle = col; ctx.fillRect(14, -46, 104, 46); ctx.fillStyle = 'rgba(90,60,40,.45)'; ctx.fillRect(14, -8, 104, 8);
  ctx.fillStyle = '#a84f2c'; ctx.beginPath(); ctx.moveTo(6, -44); ctx.lineTo(30, -70); ctx.lineTo(102, -70); ctx.lineTo(126, -44); ctx.fill();
  for (let f = 0; f < 4; f++) { ctx.strokeStyle = f % 2 ? 'rgba(70,20,8,.45)' : 'rgba(255,190,150,.3)'; ctx.lineWidth = 1.6; ctx.beginPath(); const y = -48 - f * 6; for (let q = 14 + f * 5; q < 118 - f * 5; q += 8) { ctx.moveTo(q, y); ctx.arc(q + 4, y, 4, Math.PI, 0); } ctx.stroke(); }
  ctx.fillStyle = 'rgba(30,10,10,.32)'; ctx.fillRect(14, -44, 104, 5);
  ctx.fillStyle = '#5d3a28'; ctx.fillRect(30, -29, 17, 29); ctx.fillStyle = '#8a5a3e'; ctx.fillRect(32, -27, 5.5, 11); ctx.fillRect(39.5, -27, 5.5, 11); ctx.fillStyle = '#ffd54f'; ctx.fillRect(43, -13, 2, 2);
  vidrio(74, -34, 24, 16); ctx.fillStyle = '#6d4c41'; ctx.fillRect(72, -15, 28, 4); for (let i = 0; i < 7; i++) { ctx.fillStyle = i % 2 ? '#4b8f3f' : ['#ff6f91', '#ffd54f', '#ff8a50'][(c + i) % 3 < 0 ? 0 : (c + i) % 3]; ctx.beginPath(); ctx.arc(74 + i * 4, -17, 3, 0, 7); ctx.fill(); }
  if (hash(c + 5) < .5) { ctx.fillStyle = '#3f7d3a'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(108 + (i % 3) * 7, -8 - i * 5, 9, 0, 7); ctx.fill(); } ctx.fillStyle = '#e91e63'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(103 + hash(i) * 20, -6 - hash(i + 4) * 26, 2, 0, 7); ctx.fill(); } }
}
function arbolito(x, y, k, c) {   // copa hecha de muchas hojas con luz arriba a la derecha
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.fillStyle = '#5a3d2b'; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(-2, -26, -4, -50); ctx.lineTo(4, -50); ctx.quadraticCurveTo(3, -26, 7, 0); ctx.fill(); ctx.strokeStyle = '#5a3d2b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(-18, -54); ctx.moveTo(0, -38); ctx.lineTo(18, -58); ctx.stroke();
  const tono = ['#1f4420', '#2f6530', '#458a3c', '#6bab4a', '#9ccc5e'];
  for (let t = 0; t < 5; t++) for (let i = 0; i < 26 - t * 3; i++) { const a = hash(c * 13 + i + t * 40) * 6.283, d = Math.sqrt(hash(c * 7 + i * 3 + t)) * (34 - t * 4); ctx.fillStyle = tono[t]; ctx.beginPath(); ctx.ellipse(Math.cos(a) * d * 1.15 + t * 2.4, -72 + Math.sin(a) * d * .8 - t * 3.4, 9 - t * 1.3, 7 - t, a, 0, 7); ctx.fill(); }
  ctx.restore();
}
function colonial(c) {
  ctx.fillStyle = '#fbf3e4'; ctx.fillRect(10, -54, 120, 54); ctx.fillStyle = 'rgba(120,70,40,.4)'; ctx.fillRect(10, -7, 120, 7); ctx.fillStyle = '#b5532e'; ctx.beginPath(); ctx.moveTo(2, -52); ctx.lineTo(16, -70); ctx.lineTo(124, -70); ctx.lineTo(138, -52); ctx.fill();
  for (let f = 0; f < 3; f++) { ctx.strokeStyle = f % 2 ? 'rgba(70,20,8,.45)' : 'rgba(255,195,155,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let q = 8 + f * 5; q < 130 - f * 5; q += 8) { ctx.moveTo(q, -55 - f * 6); ctx.arc(q + 4, -55 - f * 6, 4, Math.PI, 0); } ctx.stroke(); }
  ctx.fillStyle = 'rgba(40,16,10,.3)'; ctx.fillRect(10, -52, 120, 6);
  for (let i = 0; i < 4; i++) { const q = 28 + i * 28; ctx.fillStyle = '#4a3226'; ctx.beginPath(); ctx.arc(q, -24, 9, Math.PI, 0); ctx.lineTo(q + 9, 0); ctx.lineTo(q - 9, 0); ctx.fill(); ctx.strokeStyle = '#e6cfa8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q, -24, 10, Math.PI, 0); ctx.stroke(); ctx.fillStyle = i % 2 ? '#7a4d33' : '#6b8f7a'; ctx.fillRect(q - 7, -22, 6.5, 22); ctx.fillRect(q + .5, -22, 6.5, 22); ctx.fillStyle = '#fffaf0'; ctx.fillRect(q + 12, -46, 4, 46); }
}
function localNeon(h, r, c) {
  const col = ['#ff4081', '#00e5ff', '#ffea00', '#76ff03'][(r * 4) | 0]; let g = ctx.createLinearGradient(0, -h, 0, 0); g.addColorStop(0, '#5a4a86'); g.addColorStop(1, '#2f2550'); ctx.fillStyle = g; ctx.fillRect(10, -h, 125, h); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(7, -h - 4, 131, 5);
  for (let y = -h + 28, k = 0; y < -40; y += 15) for (let x = 18; x < 126; x += 18) { k++; const on = hash(c * 11 + k) < .5; ctx.fillStyle = on ? '#ffdf9a' : '#39406e'; ctx.fillRect(x, y, 12, 9); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(x + 5.5, y, 1, 9); }
  ctx.fillStyle = '#17122b'; rr(16, -h + 6, 112, 17, 4); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.stroke(); ctx.shadowColor = col; ctx.shadowBlur = 14; txt(['CELULARES', 'TODO $5', 'PERFUMES', 'NOTEBOOKS'][(r * 4) | 0], 72, -h + 15, 9.5, col); ctx.shadowBlur = 0;
  g = ctx.createLinearGradient(0, -34, 0, 0); g.addColorStop(0, '#fff1c4'); g.addColorStop(1, '#d99a55'); ctx.fillStyle = g; ctx.fillRect(16, -32, 78, 30); ctx.fillStyle = '#241c40'; for (const x of [40, 66]) ctx.fillRect(x, -32, 2, 30); ctx.fillRect(98, -32, 30, 32); ctx.fillStyle = '#6d5f9c'; for (let i = 0; i < 6; i++) ctx.fillRect(99, -30 + i * 5, 28, 2);
  for (let i = 0; i < 6; i++) { ctx.fillStyle = ['#c8a26b', '#1f2a44', '#d7b98e'][i % 3]; ctx.fillRect(19 + i * 12.5, -13 - (i % 2) * 6, 10, 11 + (i % 2) * 6); }
}
function drawMid(L, cam, nq) {
  const pr = .6, cw = 150, off = cam * pr, c0 = Math.floor(off / cw) - 1, c1 = c0 + Math.ceil(W / cw) + 2;
  for (let c = c0; c <= c1; c++) {
    const x = c * cw - off, r = hash(c + L.idx * 991), b = GY - 6;
    ctx.save(); ctx.translate(x, b);
    sombra(66, 5, 96, .4);
    if (pone(nombreMid(L, c), 0, 2, { noche: nq })) { ctx.restore(); continue; }
    conLuz('m' + L.idx + ':' + c + ':' + nq, -14, -172, 178, 174, () => { switch (L.C.mid) {
      case 'ciudad': fachada(60 + r * 70, r, c); break;
      case 'casas': casita(L.C.blue && r < .5 ? (r < .25 ? '#1f4fbf' : '#f2c14e') : ['#ffcc80', '#a5d6a7', '#90caf9', '#f48fb1', '#fff59d'][(r * 5) | 0], c); break;
      case 'monte': arbolito(70, 0, 1 + r * .35, c); if (r > .5) arbolito(28, 0, .6, c + 9); break;
      case 'colonial': colonial(c); break;
      case 'neon': localNeon(70 + r * 50, r, c); break;
      case 'campo': ctx.fillStyle = '#8d6e63'; ctx.fillRect(0, -17, 164, 1.6); ctx.fillRect(0, -10, 164, 1.6); for (let i = 0; i < 6; i++) { ctx.fillRect(i * 28, -23, 4, 23); ctx.fillStyle = 'rgba(255,230,190,.4)'; ctx.fillRect(i * 28 + 3, -23, 1, 23); ctx.fillStyle = '#8d6e63'; }
        arbolito(62, 0, .5 + r * .3, c); for (let i = 0; i < 16; i++) { ctx.strokeStyle = i % 2 ? '#6b8f3a' : '#8fae4a'; ctx.lineWidth = 1.6; const q = hash(c * 3 + i) * 150; ctx.beginPath(); ctx.moveTo(q, 0); ctx.lineTo(q + 2, -6 - hash(i) * 6); ctx.stroke(); }
        if (r > .6) { ctx.fillStyle = '#558b2f'; rr(115, -44, 8, 44, 4); ctx.fill(); rr(106, -32, 10, 5, 2); ctx.fill(); rr(106, -40, 5, 12, 2); ctx.fill(); rr(122, -26, 10, 5, 2); ctx.fill(); rr(128, -36, 5, 14, 2); ctx.fill(); } break;
      case 'costa': palm(70, 0, .8 + r * .3); ctx.fillStyle = '#8d6e63'; ctx.fillRect(100, -12, 34, 4); ctx.fillRect(104, -12, 3, 12); ctx.fillRect(128, -12, 3, 12); break;
      case 'frontera': { ctx.fillStyle = ['#ffe0b2', '#dcedc8', '#f8bbd0', '#b3e5fc'][(r * 4) | 0]; ctx.fillRect(10, -58, 120, 58); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(7, -62, 126, 5); const s = ['LOJA', 'DESPENSA', 'FARMÁCIA', 'ROUPAS', 'TERERÉ', 'AÇAÍ'][(r * 6) | 0]; ctx.fillStyle = r < .5 ? '#2e7d32' : '#d52b1e'; rr(18, -54, 104, 15, 3); ctx.fill(); txt(s, 70, -46, 9); vidrio(18, -30, 30, 22); vidrio(88, -30, 32, 22); ctx.fillStyle = '#5d3a28'; ctx.fillRect(57, -30, 22, 30); ctx.fillStyle = '#8a5a3e'; ctx.fillRect(59, -28, 8, 12); ctx.fillRect(69, -28, 8, 12);
        for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 2 ? '#fff' : r < .5 ? '#2e7d32' : '#d52b1e'; ctx.beginPath(); ctx.moveTo(10 + i * 10, -38); ctx.lineTo(20 + i * 10, -38); ctx.lineTo(20 + i * 10, -33); ctx.arc(15 + i * 10, -33, 5, 0, Math.PI); ctx.fill(); } break; }
    } }, { max: 2.2, noche: nq, bruma: .1, cBruma: L.C.sky[1], grano: 1, luego: () => {   // ventanas prendidas
      if (nq < .3) return; const v = { ciudad: [[20, -56], [60, -56], [80, -38], [40, -38]], casas: [[74, -34]], colonial: [[24, -26], [80, -26]], frontera: [[22, -30], [90, -30]] }[L.C.mid] || [];
      v.forEach(([q, y], i) => { if (hash(c * 7 + i) < .3) return; ctx.fillStyle = '#ffd98a'; ctx.fillRect(q, y, 12, 11); brillo(q + 6, y + 6, 20, '255,190,90', .7); });
    } });
    ctx.restore();
  }
}

function skyCol(L) {
  const n = nightAmt();
  return n > 0 ? [mix(L.C.sky[0], '#0b1030', n), mix(L.C.sky[1], '#2a2350', n)] : L.C.sky;
}
function mix(a, b, t) {
  const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), A = p(a), B = p(b);
  return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')';
}

function drawWorld(L, cam, P) {
  const sk = skyCol(L), g = ctx.createLinearGradient(0, 0, 0, GY);
  g.addColorStop(0, sk[0]); g.addColorStop(1, sk[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, W, GY);
  if (L.C.fuegos) {   // fuegos artificiales de Año Nuevo en el cielo
    const t = G ? G.t : 0;
    for (let k = 0; k < 5; k++) {
      const per = 2.2 + k * .37, f = ((t + k * .9) % per) / per, bx = 60 + hash(k + Math.floor((t + k * .9) / per)) * (W - 120), by = 50 + k * 18;
      if (f > .75) continue;
      const rad = f * 70, col = ['#ff4081', '#ffeb3b', '#00e5ff', '#76ff03', '#ff9100'][k];
      ctx.globalAlpha = 1 - f / .75; ctx.fillStyle = col;
      for (let a = 0; a < 14; a++) { ctx.beginPath(); ctx.arc(bx + Math.cos(a * .45) * rad, by + Math.sin(a * .45) * rad + f * f * 30, 2.2, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
  }
  // sol o luna
  if (L.C.apagon) { /* nublado: ni luna */ } else if (nightAmt() > .4) { ctx.fillStyle = '#fffde7'; ctx.beginPath(); ctx.arc(W - 90, 60, 16, 0, 7); ctx.fill(); }
  else if (!L.C.lluvia) { ctx.fillStyle = L.C.sol || L.C.heat ? '#fff59d' : 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(W - 90, 58, L.C.sol ? 26 : 20, 0, 7); ctx.fill(); }
  cieloLuz(L, cam, nightAmt());
  // lejos
  const nq = Math.round(nightAmt() * 5) / 5;
  lejos3(L, cam, nq, sk[1]);
  const pf = .3, sp = 270, off = cam * pf, k0 = Math.max(0, Math.floor((off - 300) / sp));
  for (let k = k0; k < k0 + Math.ceil(W / sp) + 3; k++) {
    const x = 40 + k * sp - off; const cl = L.C.land[k % L.C.land.length], r = hash(k + L.idx * 31);
    if (x > W + 70 || x < -400) continue;
    if (pone(nombreLand(cl, k, L.idx), x, GY - 9, { noche: nq, bruma: nq > .3 ? .12 : .2, cBruma: L.C.sky[1] })) continue;
    ctx.save(); ctx.translate(x, GY - 10);
    conLuz(/molino|escenario|aeropuerto/.test(cl) ? null : 'l' + L.idx + ':' + k + ':' + nq, -65, -215, 400, 229, () => drawLand(cl, 0, 0, r), { max: 1.6, noche: nq, bruma: nq > .3 ? .12 : .3, cBruma: L.C.sky[1], grano: 1 });
    ctx.restore();
  }
  brumaSuelo(sk[1]);
  ctx.save(); ctx.translate(-cam, 0); const p3 = piso3(L, cam, nq); ctx.restore();
  drawMid(L, cam, nq);
  if (L.C.inund) {   // el río tapa la parte de abajo de las casas
    const t = G ? G.t : 0; if (escena('g_calma')) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, GY); ctx.clip(); ctx.translate(-cam * .6, 0); ctx.globalAlpha = .93; agua3('g_calma', cam * .6, cam * .6 + W, GY - 32 + Math.sin(t * 1.4) * 1.2, -14, { noche: nq * .5 }); ctx.restore(); const a = ctx.createLinearGradient(0, GY - 34, 0, GY); a.addColorStop(0, 'rgba(255,248,232,.34)'); a.addColorStop(.4, 'rgba(255,248,232,.08)'); a.addColorStop(1, 'rgba(40,28,40,.3)'); ctx.fillStyle = a; ctx.fillRect(0, GY - 32, W, 32); } else {
    ctx.fillStyle = 'rgba(124,104,72,.86)'; ctx.beginPath(); ctx.moveTo(0, GY); for (let x = 0; x <= W; x += 16) ctx.lineTo(x, GY - 30 + Math.sin(x * .04 + t * 1.6) * 2); ctx.lineTo(W, GY); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.22)'; for (let i = 0; i < 12; i++) ctx.fillRect(((i * 83 - cam * .6 - t * 26) % (W + 40) + W + 40) % (W + 40) - 30, GY - 24 + (i % 4) * 6, 26, 1.6); }
  }
  // piso
  ctx.save(); ctx.translate(-cam, 0);
  const id = L.C.g || L.C.id;   // los niveles repetidos usan el piso de su ciudad
  const side = L.C.inund ? '#a8936b' : L.C.dirt ? '#c9a77a' : id === 'cap' || id === 'vil' || id === 'pil' || id === 'aty' ? '#6b8f3a' : id === 'enc' || id === 'sbe' ? '#e9dcc0' : id === 'pjc' || id === 'con' ? '#c58a5a' : id === 'cde' ? '#9e9aa8' : '#c9c3b8';
  if (p3) { if (L.C.inund) { ctx.fillStyle = 'rgba(255,255,255,.2)'; for (let x = Math.floor(cam / 70) * 70 - 70; x < cam + W + 70; x += 70) { ctx.fillRect(x - (G.t * 22) % 70, GY + 28, 34, 1.6); ctx.fillRect(x + 30 - (G.t * 34) % 70, GY + 48, 26, 1.6); } } } else {
  ctx.fillStyle = side; ctx.fillRect(cam, GY, W, 14);
  ctx.fillStyle = L.C.inund ? '#6f5d40' : L.C.dirt ? '#a07650' : id === 'cap' ? '#3f4447' : '#55565e'; ctx.fillRect(cam, GY + 14, W, H - GY - 14);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; for (let x = Math.floor(cam / 40) * 40; x < cam + W; x += 40) ctx.fillRect(x, GY, 2, 14);
  if (L.C.inund) { ctx.fillStyle = 'rgba(255,255,255,.14)'; for (let x = Math.floor(cam / 70) * 70 - 70; x < cam + W + 70; x += 70) { ctx.fillRect(x - (G.t * 22) % 70, GY + 28, 34, 2); ctx.fillRect(x + 30 - (G.t * 34) % 70, GY + 48, 26, 2); } }
  else { ctx.fillStyle = id === 'enc' || id === 'pjc' ? '#fff' : '#f2c14e'; for (let x = Math.floor(cam / 90) * 90; x < cam + W; x += 90) ctx.fillRect(x, GY + 40, 46, 4); }
  if (id === 'pjc') { ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(cam, GY + 50, W, 18); }
  pisoLuz(cam, nightAmt()); } frente6(L, cam); if (!L.C.candiles) faroles(cam, nightAmt()); adornos6(L, cam);
  // zonas
  for (const z of L.zones) {
    if (z.x2 < cam - 50 || z.x1 > cam + W + 50) continue;
    if (zona6(z)) continue;
    const z3 = zona3(z, L, nq); if (z3 === true) continue;
    if (z.t === 'mojado') {
      const w = z.x2 - z.x1; ctx.fillStyle = 'rgba(129,212,250,.75)'; ctx.fillRect(z.x1, GY, w, 14);
      ctx.fillStyle = '#fff'; for (let x = z.x1 + 12; x < z.x2 - 20; x += 44) ctx.fillRect(x + Math.sin(G.t * 3 + x) * 4, GY + 4, 18, 2);
      ctx.fillStyle = '#fdd835'; ctx.beginPath(); ctx.moveTo(z.x1 - 26, GY); ctx.lineTo(z.x1 - 12, GY - 38); ctx.lineTo(z.x1 + 2, GY); ctx.fill(); txt('!', z.x1 - 12, GY - 14, 15, '#000'); txt('PISO MOJADO', z.x1 - 12, GY - 48, 8, '#fff', 'center', true, '#000');
    }
    if (z.t === 'riel') {
      const cx = (z.x1 + z.x2) / 2, fa = faseTren(z), bl = Math.floor(G.t * 5) % 2;
      ctx.fillStyle = '#7a6a5a'; ctx.fillRect(z.x1, GY, z.x2 - z.x1, H - GY);
      ctx.fillStyle = '#5d4037'; for (let y = GY + 3; y < H; y += 11) ctx.fillRect(z.x1 + 8, y, z.x2 - z.x1 - 16, 5);
      ctx.fillStyle = '#cfd8dc'; ctx.fillRect(cx - 28, GY, 5, H - GY); ctx.fillRect(cx + 23, GY, 5, H - GY);
      ctx.fillStyle = '#eee'; ctx.fillRect(z.x1 - 20, GY - 92, 4, 92); ctx.save(); ctx.translate(z.x1 - 18, GY - 96); for (const a of [.7, -.7]) { ctx.save(); ctx.rotate(a); ctx.fillRect(-22, -4, 44, 8); ctx.restore(); } ctx.restore(); txt('TREN', z.x1 - 18, GY - 96, 8, '#000');
      ctx.fillStyle = fa && bl ? '#ff1744' : '#4a1010'; ctx.beginPath(); ctx.arc(z.x1 - 26, GY - 70, 6, 0, 7); ctx.fill(); ctx.fillStyle = fa && !bl ? '#ff1744' : '#4a1010'; ctx.beginPath(); ctx.arc(z.x1 - 10, GY - 70, 6, 0, 7); ctx.fill();
      if (fa) {   // la locomotora viene de frente: primero chiquita, después encima
        const f = (G.t + z.off) % 6.8, k = fa === 1 ? .25 + (f - 3.8) / 1.4 * .4 : 1;
        ctx.save(); ctx.translate(cx, GY + (fa === 2 ? 26 : 0)); ctx.scale(k, k);
        if (!pone('v_trenfrente', 0, 0)) {
        ctx.fillStyle = '#263238'; rr(-44, -100, 88, 92, 12); ctx.fill(); ctx.fillStyle = '#37474f'; ctx.beginPath(); ctx.arc(0, -56, 32, 0, 7); ctx.fill(); ctx.fillStyle = '#263238'; ctx.fillRect(-10, -126, 20, 28);
        ctx.fillStyle = '#fff59d'; ctx.beginPath(); ctx.arc(0, -72, 11, 0, 7); ctx.fill(); ctx.fillStyle = '#b71c1c'; ctx.beginPath(); ctx.moveTo(-44, -20); ctx.lineTo(44, -20); ctx.lineTo(28, 0); ctx.lineTo(-28, 0); ctx.fill();
        }
        ctx.fillStyle = 'rgba(220,220,220,.7)'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(Math.sin(G.t * 3 + i) * 10, -138 - i * 16, 10 + i * 4, 0, 7); ctx.fill(); }
        ctx.restore(); txt(fa === 2 ? '¡CHUUU CHUUU!' : '¡ESPERÁ!', cx, GY - 150, 11, '#fff', 'center', true, '#b71c1c');
      }
    }
    if (z.t === 'cable') {
      const fa = faseCable(z), cx = (z.x1 + z.x2) / 2;
      ctx.fillStyle = '#6d5a48'; ctx.fillRect(z.x1 - 22, GY - 150, 7, 150); ctx.fillRect(z.x1 - 40, GY - 142, 43, 5);
      ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(z.x1 - 2, GY - 140); ctx.quadraticCurveTo(cx + 10, GY - 120, cx, GY - 8); ctx.stroke();
      txt(fa === 2 ? '⚡ ¡NO PASES!' : fa === 1 ? '⚡ ¡CUIDADO!' : 'pasá ahora', cx, GY - 158, 10, '#fff', 'center', true, fa ? '#b71c1c' : '#1b5e20');
    }
    if (z.t === 'cruce') {
      ctx.fillStyle = '#3d3e44'; ctx.fillRect(z.x1, GY, z.x2 - z.x1, 14);
      ctx.fillStyle = '#fff'; for (let x = z.x1 + 6; x < z.x2 - 8; x += 18) ctx.fillRect(x, GY + 2, 10, 10);
      const v = semaforoVerde(z);
      ctx.fillStyle = '#333'; ctx.fillRect(z.x1 - 14, GY - 100, 4, 100); rr(z.x1 - 22, GY - 128, 20, 34, 4); ctx.fill();
      ctx.fillStyle = v ? '#3e3e3e' : '#ff1744'; ctx.beginPath(); ctx.arc(z.x1 - 12, GY - 119, 6, 0, 7); ctx.fill();
      ctx.fillStyle = v ? '#00e676' : '#3e3e3e'; ctx.beginPath(); ctx.arc(z.x1 - 12, GY - 103, 6, 0, 7); ctx.fill();
      drawPerson(z.x2 + 24, GY, LOOKS.zorro, { face: -1, arms: v ? null : 'up' });
      if (!v) txt('¡PIII!', z.x2 + 24, GY - 70, 10, '#fff', 'center', true, '#000');
    }
    if (z.t === 'sombra') {
      const cx = (z.x1 + z.x2) / 2; ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(cx, GY + 4, 48, 7, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#795548'; ctx.fillRect(cx - 2, GY - 92, 4, 92);
      ctx.fillStyle = hash(z.x1) < .5 ? '#e53935' : '#1e88e5'; ctx.beginPath(); ctx.arc(cx, GY - 90, 50, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#fff'; for (let a = 0; a < 3; a++) { ctx.beginPath(); ctx.moveTo(cx, GY - 90); ctx.arc(cx, GY - 90, 50, Math.PI + a * 1.05 + .35, Math.PI + a * 1.05 + .7); ctx.fill(); }
    }
    if (z.t === 'fiesta') {
      const cx = (z.x1 + z.x2) / 2;
      if (!z3) for (const sx of [z.x1 + 10, z.x2 - 40]) { ctx.fillStyle = '#212121'; rr(sx, GY - 70, 30, 70, 4); ctx.fill(); ctx.fillStyle = '#424242'; const b = 1 + Math.abs(Math.sin(G.t * 12)) * 2; ctx.beginPath(); ctx.arc(sx + 15, GY - 48, 9 + b, 0, 7); ctx.arc(sx + 15, GY - 18, 7 + b, 0, 7); ctx.fill(); }
      for (let x = z.x1 + 60; x < z.x2 - 50; x += 40) drawPerson(x, GY - 2 - Math.abs(Math.sin(G.t * 8 + x)) * 6, LOOKS.fiestero, { face: hash(x) < .5 ? 1 : -1, arms: 'up', scale: .9, alpha: .9 });
      txt('♪ ♫ ♪', cx, GY - 90 - Math.sin(G.t * 6) * 5, 16, '#ffeb3b', 'center', true, '#000');
      ctx.fillStyle = 'rgba(255,64,129,.9)'; rr(cx - 75, GY - 130, 150, 22, 5); ctx.fill(); txt(L.C.id === 'fdm' ? '🥁 RONDA: pasá corriendo' : '💃 FIESTA: pasá corriendo', cx, GY - 119, 9);
    }
    if (z.t === 'hinchas') {
      for (let x = z.x1; x < z.x2; x += 34) drawPerson(x + 10, GY - 2, LOOKS.hincha, { face: hash(x) < .5 ? 1 : -1, arms: Math.sin(G.t * 4 + x) > .3 ? 'up' : null, scale: .9, alpha: .9 });
      ctx.fillStyle = 'rgba(31,79,191,.85)'; rr(z.x1, GY - 120, 130, 22, 5); ctx.fill(); txt('🤫 ZONA DE HINCHAS: caminá', z.x1 + 65, GY - 109, 9);
    }
  }
  // baches
  for (const gp of L.gaps) {
    if (gp.x2 < cam - 20 || gp.x1 > cam + W + 20) continue;
    ctx.fillStyle = '#1a1310'; ctx.beginPath(); ctx.moveTo(gp.x1 - 4, GY); ctx.lineTo(gp.x1 + 3, H); ctx.lineTo(gp.x2 - 3, H); ctx.lineTo(gp.x2 + 4, GY); ctx.fill();
    if (!escena('g_hoyo')) { ctx.fillStyle = '#2b211b'; ctx.fillRect(gp.x1, GY, gp.x2 - gp.x1, 8); }
    else {
      ctx.save(); ctx.beginPath(); ctx.moveTo(gp.x1 - 3, GY); ctx.lineTo(gp.x1 + 3, H); ctx.lineTo(gp.x2 - 3, H); ctx.lineTo(gp.x2 + 3, GY); ctx.clip();
      for (let x = Math.floor(gp.x1 / 256) * 256 - 256; x < gp.x2 + 4; x += 256) pone('g_hoyo', x, GY, { w: 256.4 }); fondo3(gp);
      const o = ctx.createLinearGradient(0, GY, 0, H); o.addColorStop(0, 'rgba(12,6,10,.62)'); o.addColorStop(.12, 'rgba(12,6,10,.3)'); o.addColorStop(1, 'rgba(12,6,10,.86)'); ctx.fillStyle = o; ctx.fillRect(gp.x1 - 4, GY, gp.x2 - gp.x1 + 8, H - GY); ctx.restore();
    }
    if (gp.water) { ctx.fillStyle = gp.estero ? '#4d8f8a' : gp.rio ? '#7c6848' : 'rgba(110,90,60,.95)'; ctx.fillRect(gp.x1 + 2, GY + 12, gp.x2 - gp.x1 - 4, H); const ag = gp.estero ? 'g_estero' : escena('g_calma') ? 'g_calma' : gp.rio ? 'g_rio' : 'g_charco'; if (escena(ag)) { ctx.save(); ctx.beginPath(); ctx.rect(gp.x1 + 1, GY + 11 + Math.sin(G.t * 2) * .8, gp.x2 - gp.x1 - 2, H); ctx.clip(); const co = (G.t * 16) % 256; for (let x = Math.floor(gp.x1 / 256) * 256 - co; x < gp.x2; x += 256) pone(ag, x, GY + 14, { w: 256.4 }); const o = ctx.createLinearGradient(0, GY + 10, 0, H); o.addColorStop(0, 'rgba(255,240,210,.3)'); o.addColorStop(.12, 'rgba(255,240,210,0)'); o.addColorStop(1, 'rgba(14,14,34,.5)'); ctx.fillStyle = o; ctx.fillRect(gp.x1, GY, gp.x2 - gp.x1, H - GY); ctx.restore(); } ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(gp.x1 + 8 + Math.sin(G ? G.t * 2 : 0) * 4, GY + 16, 18, 2); }
    { const gg = ctx.createLinearGradient(gp.x1, 0, gp.x2, 0); gg.addColorStop(0, 'rgba(255,214,150,.22)'); gg.addColorStop(.18, 'rgba(0,0,0,0)'); gg.addColorStop(.8, 'rgba(0,0,0,.1)'); gg.addColorStop(1, 'rgba(0,0,0,.5)'); ctx.fillStyle = gg; ctx.fillRect(gp.x1, GY, gp.x2 - gp.x1, H - GY); ctx.fillStyle = 'rgba(255,240,210,.6)'; ctx.fillRect(gp.x1 - 5, GY, 5, 2.5); ctx.fillRect(gp.x2, GY, 5, 2.5); }
    if (!bordes3(gp, nq) && gp.big) { ctx.fillStyle = '#ffeb3b'; ctx.fillRect(gp.x1 - 18, GY - 24, 3, 24); ctx.beginPath(); ctx.moveTo(gp.x1 - 30, GY - 24); ctx.lineTo(gp.x1 - 16, GY - 46); ctx.lineTo(gp.x1 - 2, GY - 24); ctx.fill(); txt('!', gp.x1 - 16, GY - 31, 12, '#000'); }
  }
  // veredas altas y plataformas
  for (const pl of L.plats) {
    if (pl.x + pl.w < cam - 20 || pl.x > cam + W + 20) continue;
    if (plat3(pl)) continue; if (pl.canoa) dibPlat(pl); else { const X = pl.x, al = pl.tabla || pl.sink ? 30 : GY - pl.y + 4; if (al > 6) conLuz('p' + (pl.tabla ? 't' + (pl.sink > 30) : pl.techo ? 'c' : pl.bolsas ? 'b' : pl.sink ? 's' : pl.solid ? 'v' : 'm') + pl.w + 'x' + Math.round(al) + ':' + nq, X - 10, pl.y - 14, pl.w + 20, al + 14, () => dibPlat(pl), { noche: nq * .4 }); }
  }
  // yuyera (checkpoint)
  for (const c of L.cps) if (c.x > cam - 120 && c.x < cam + W + 120) drawYuyera(c.x, c.used);
  // meta
  drawGoal(L);
  // escondites (los que no te tapan)
  for (const h of L.hides) if (h !== P.hidden && h.x + h.w > cam - 20 && h.x < cam + W + 20) drawHide(h, P);
  ctx.restore();
}

function plat3(pl) {   // plataformas en 3D
  const n = pl.canoa ? 'canoa' : pl.tabla ? 'p_tabla' + (pl.sink > 30 ? 1 : 0) : pl.techo ? 'p_techo' : pl.bolsas ? 'p_bolsas' : pl.sink ? 'p_camalote' : pl.solid ? 'p_vereda' + (pl.w > 170 ? 190 : 150) : 'p_madera'; if (!escena(n)) return false;
  if (pl.canoa) { const q = pl.x, w = pl.w; drawPerson(q + w - 14, pl.y, LOOKS.karai, { face: 1, arms: 'fwd', scale: .9 }); ctx.strokeStyle = '#8d5a34'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(q + w - 4, pl.y - 34); ctx.lineTo(q + w + 8 + Math.sin(G.t * 3) * 7, pl.y + 18); ctx.stroke(); pone(n, q, pl.y + 14); return true; }
  if (!pl.tabla && !pl.sink) sombra(pl.x + pl.w / 2, GY + 2, pl.w * .8, .34);
  if (pl.bolsas) pone(n, pl.x, GY, { w: ESCENAS[n][2] * pl.w / 284 }); else pone(n, pl.x, pl.tabla ? pl.y + 21 : pl.sink ? pl.y + 9 : GY);
  if (pl.tabla && pl.sink > 30) txt('flojo', pl.x + pl.w / 2, pl.y - 7, 7, '#fff', 'center', true, '#000'); return true;
}
function dibPlat(pl) {
    if (pl.tabla) { ctx.fillStyle = pl.sink > 30 ? '#8a5a3c' : '#a98a5f'; ctx.fillRect(pl.x, pl.y, pl.w, 7); ctx.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 1; i < 4; i++) ctx.fillRect(pl.x + i * 15, pl.y, 1.5, 7); ctx.fillStyle = '#37628a'; ctx.fillRect(pl.x + 8, pl.y + 7, 12, 14); ctx.fillRect(pl.x + pl.w - 20, pl.y + 7, 12, 14); if (pl.sink > 30) txt('flojo', pl.x + pl.w / 2, pl.y - 7, 7, '#fff', 'center', true, '#000'); return; }
    if (pl.canoa) { const q = pl.x, w = pl.w; drawPerson(q + w - 14, pl.y, LOOKS.karai || LOOKS.carretero, { face: 1, arms: 'fwd', scale: .9 }); ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(q + w - 4, pl.y - 34); ctx.lineTo(q + w + 8 + Math.sin(G.t * 3) * 7, pl.y + 18); ctx.stroke(); ctx.fillStyle = '#6d4028'; ctx.beginPath(); ctx.moveTo(q - 8, pl.y - 6); ctx.lineTo(q + w + 8, pl.y - 6); ctx.quadraticCurveTo(q + w - 4, pl.y + 16, q + w - 18, pl.y + 16); ctx.lineTo(q + 18, pl.y + 16); ctx.quadraticCurveTo(q + 4, pl.y + 16, q - 8, pl.y - 6); ctx.fill(); ctx.fillStyle = '#8d5a3a'; ctx.fillRect(q - 6, pl.y - 6, w + 12, 4); return; }
    if (pl.techo) { ctx.fillStyle = '#d8c3a5'; ctx.fillRect(pl.x + 10, pl.y + 14, pl.w - 20, GY - pl.y - 14); ctx.fillStyle = '#7fa3b5'; ctx.fillRect(pl.x + 24, pl.y + 24, 20, 16); ctx.fillRect(pl.x + pl.w - 44, pl.y + 24, 20, 16); ctx.fillStyle = '#a1502e'; ctx.beginPath(); ctx.moveTo(pl.x - 6, pl.y + 16); ctx.lineTo(pl.x + 6, pl.y); ctx.lineTo(pl.x + pl.w - 6, pl.y); ctx.lineTo(pl.x + pl.w + 6, pl.y + 16); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.15)'; for (let i = 1; i < 7; i++) ctx.fillRect(pl.x + i * 15, pl.y, 2, 16); return; }
    if (pl.bolsas) { for (let fi = 0; fi < 3; fi++) for (let q = pl.x + (fi % 2 ? -8 : 0); q < pl.x + pl.w - 4; q += 24) { const a = Math.max(q, pl.x), b = Math.min(q + 23, pl.x + pl.w); ctx.fillStyle = (Math.round((q - pl.x) / 24) + fi) % 2 ? '#d3bf92' : '#c2ab78'; rr(a, pl.y + fi * 11.5, b - a, 11, 4); ctx.fill(); } return; }
    if (pl.sink) {
      ctx.fillStyle = '#2e7d32'; ctx.beginPath(); ctx.ellipse(pl.x + pl.w / 2, pl.y + 6, pl.w / 2 + 3, 8, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#66bb6a'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(pl.x + 7 + i * 13, pl.y + 3, 8, 4, 0, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#ba68c8'; ctx.beginPath(); ctx.arc(pl.x + 10, pl.y - 2, 4, 0, 7); ctx.arc(pl.x + pl.w - 9, pl.y - 1, 3, 0, 7); ctx.fill();
    } else if (pl.solid) { ctx.fillStyle = '#bdb5a8'; ctx.fillRect(pl.x, pl.y, pl.w, GY - pl.y + 2); ctx.fillStyle = '#d8d1c4'; ctx.fillRect(pl.x, pl.y, pl.w, 6); ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let x = pl.x + 20; x < pl.x + pl.w; x += 24) ctx.fillRect(x, pl.y + 6, 2, GY - pl.y - 6); }
    else { ctx.fillStyle = '#8d6e63'; ctx.fillRect(pl.x, pl.y, pl.w, 10); ctx.fillRect(pl.x + 8, pl.y + 10, 5, GY - pl.y - 10); ctx.fillRect(pl.x + pl.w - 13, pl.y + 10, 5, GY - pl.y - 10); ctx.fillStyle = '#a1887f'; ctx.fillRect(pl.x, pl.y, pl.w, 3); }
}
function drawYuyera(x, used) {
  sombra(x, GY + 2, 90); const y3 = pone('yuyera', x, GY); if (!y3) conLuz('yu', x - 50, GY - 90, 100, 92, () => yuyeraBase(x));
  if (!y3) emo('🧉', x + 26, GY - 52, 18);
  if (!used) txt('PUNTO DE CONTROL', x, GY - 98, 8, '#fff', 'center', true, '#000');
}
function yuyeraBase(x) {
  ctx.fillStyle = '#6d4c41'; ctx.fillRect(x - 40, GY - 40, 80, 40); ctx.fillStyle = '#4caf50'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(x - 34 + i * 11, GY - 42, 7, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#2e7d32'; rr(x - 44, GY - 82, 88, 20, 4); ctx.fill(); txt('🧉 YUYERA', x, GY - 72, 10);
  ctx.fillStyle = '#5d4037'; ctx.fillRect(x - 40, GY - 62, 4, 22); ctx.fillRect(x + 36, GY - 62, 4, 22);
}
function drawGoal(L) {
  const x = L.goal + 40; if (x < G.camX - 260 || x > G.camX + W + 120) return;
  sombra(x + 40, GY + 2, 120);
  if (pone(L.C.casa ? 'meta_casa' : L.C.inund ? 'meta_lancha' : 'meta_parada', x, GY)) {
    if (L.C.casa) { txt(L.C.casa, x + 58, GY - 102, 10, '#fff', 'center', true, '#5d1a0e'); emo(L.C.adorno || (L.C.fuegos ? '🥂' : '🎄'), x - 38, GY - 18, 30); emo('⭐', x + 68, GY - 160, 16); }
    else { txt(L.C.inund ? '🚤 LANCHA' : '🚌 PARADA', x + 6, GY - 129, 11); txt('próxima ciudad →', x + 6, GY - 114, 8.5); } return;
  }
  conLuz('meta' + L.idx, x - 60, GY - 175, 220, 178, () => goalBase(L), { noche: L.C.night ? .25 : 0 });
}
function goalBase(L) {
  const x = L.goal + 40;
  if (L.C.casa) {
    ctx.fillStyle = '#fff3e0'; ctx.fillRect(x - 20, GY - 90, 150, 90); ctx.fillStyle = '#b23a1f'; ctx.beginPath(); ctx.moveTo(x - 32, GY - 90); ctx.lineTo(x + 55, GY - 140); ctx.lineTo(x + 142, GY - 90); ctx.fill();
    ctx.fillStyle = '#6d4c41'; ctx.fillRect(x + 40, GY - 52, 30, 52); ctx.fillStyle = '#ffe082'; ctx.fillRect(x, GY - 70, 26, 20); ctx.fillRect(x + 90, GY - 70, 26, 20);
    txt(L.C.casa, x + 55, GY - 104, 10, '#fff', 'center', true, '#5d1a0e'); emo(L.C.adorno || (L.C.fuegos ? '🥂' : '🎄'), x - 34, GY - 22, 30); emo('⭐', x + 55, GY - 146, 16);
  } else {
    ctx.fillStyle = '#455a64'; ctx.fillRect(x, GY - 110, 6, 110); ctx.fillStyle = '#0038a8'; rr(x - 50, GY - 140, 110, 34, 6); ctx.fill();
    txt(L.C.inund ? '🚤 LANCHA' : '🚌 PARADA', x + 5, GY - 130, 10); txt('próxima ciudad →', x + 5, GY - 116, 8);
    ctx.fillStyle = '#eceff1'; ctx.fillRect(x + 10, GY - 64, 70, 6); ctx.fillStyle = '#90a4ae'; ctx.fillRect(x + 76, GY - 64, 4, 64);
  }
}
function drawHide(h, P) {
  const x = h.x, y = GY, near = !P.hidden && P.ground && P.x > h.x - 10 && P.x < h.x + h.w + 10 && (!h.small || G.C.small);
  sombra(x + h.w / 2, y + 2, h.w);
  if (!pone('h_' + h.k, x, y)) conLuz('e' + h.k + h.w + 'x' + h.h, x - 8, y - h.h - 26, h.w + 16, h.h + 28, () => hideBase(h, x, y));
  if (near) txt('⤵ ESCONDERSE', x + h.w / 2, y - h.h - 16, 9, '#fff', 'center', true, '#000');
  else if (h.small && !G.C.small && P.x > h.x - 40 && P.x < h.x + h.w + 40) txt('🧒 solo el niño', x + h.w / 2, y - h.h - 12, 8, '#fff', 'center', true, '#000');
}
function hideBase(h, x, y) {
  switch (h.k) {
    case 'parada':
      ctx.fillStyle = '#78909c'; ctx.fillRect(x + 4, y - 74, 5, 74); ctx.fillRect(x + h.w - 9, y - 74, 5, 74);
      ctx.fillStyle = '#8d6e63'; ctx.fillRect(x - 4, y - 78, h.w + 8, 7); ctx.fillStyle = 'rgba(180,220,255,.55)'; ctx.fillRect(x + 9, y - 70, h.w - 18, 46);
      ctx.fillStyle = '#5d4037'; ctx.fillRect(x + 12, y - 22, h.w - 24, 5); txt('🚌', x + h.w / 2, y - 62, 12); break;
    case 'basurero': ctx.fillStyle = '#2e7d32'; rr(x, y - h.h, h.w, h.h, 4); ctx.fill(); ctx.fillStyle = '#1b5e20'; ctx.fillRect(x - 3, y - h.h - 4, h.w + 6, 6); txt('♻', x + h.w / 2, y - 22, 14, '#c8e6c9'); break;
    case 'despensa':
      ctx.fillStyle = '#ffe0b2'; ctx.fillRect(x, y - h.h, h.w, h.h); ctx.fillStyle = '#d52b1e'; ctx.fillRect(x - 4, y - h.h - 4, h.w + 8, 16); txt('DESPENSA', x + h.w / 2, y - h.h + 4, 9);
      ctx.fillStyle = '#3e2723'; ctx.fillRect(x + 30, y - 52, 32, 52); ctx.fillStyle = '#90caf9'; ctx.fillRect(x + 6, y - 50, 18, 16); ctx.fillRect(x + 68, y - 50, 18, 16); break;
    case 'rueda': ctx.strokeStyle = '#212121'; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(x + 30, y - 30, 23, 0, 7); ctx.stroke(); ctx.fillStyle = '#9e9e9e'; ctx.beginPath(); ctx.arc(x + 30, y - 30, 10, 0, 7); ctx.fill(); break;
    case 'blindado': ctx.fillStyle = '#90a4ae'; ctx.fillRect(x, y - h.h, h.w, h.h); ctx.fillStyle = '#607d8b'; for (let i = 0; i < 4; i++) ctx.fillRect(x + 4 + i * 17, y - h.h + 4, 3, 3); ctx.fillStyle = '#2e7d32'; ctx.fillRect(x, y - h.h - 14, h.w, 14); txt('TERERÉ BLINDADO', x + h.w / 2, y - h.h - 7, 7); emo('🧉', x + h.w / 2, y - 28, 18); break;
    case 'auto': ctx.fillStyle = '#c62828'; rr(x, y - 34, h.w, 24, 6); ctx.fill(); rr(x + 22, y - 52, 60, 22, 8); ctx.fill(); ctx.fillStyle = '#bbdefb'; ctx.fillRect(x + 28, y - 48, 22, 14); ctx.fillRect(x + 54, y - 48, 22, 14); ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(x + 22, y - 9, 9, 0, 7); ctx.arc(x + h.w - 22, y - 9, 9, 0, 7); ctx.fill(); break;
    case 'caja': ctx.fillStyle = '#c8a26b'; ctx.fillRect(x, y - h.h, h.w, h.h); ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 1.5; ctx.strokeRect(x, y - h.h, h.w, h.h); ctx.beginPath(); ctx.moveTo(x, y - h.h + 8); ctx.lineTo(x + h.w, y - h.h + 8); ctx.stroke(); txt('FRÁGIL', x + h.w / 2, y - 14, 7, '#5d4037'); break;
  }
}

function drawItem(it) {
  const bob = Math.sin(G.t * 4 + it.x) * 3, x = it.x, y = it.y + bob;
  switch (it.t) {
    case 'coin': { ctx.save(); ctx.translate(x, y); ctx.scale(Math.max(.16, Math.abs(Math.cos(G.t * 2.6 + it.x * .02))), 1); const l = pone('o_moneda', 0, 11); ctx.restore(); if (l) break; } ctx.fillStyle = '#c9a227'; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill(); ctx.fillStyle = '#f2d36b'; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill(); txt('1000', x, y + .5, 5.5, '#7a5b00'); break;
    case 'leche': ctx.fillStyle = '#1565c0'; rr(x - 22, it.y - 2, 44, 26, 4); ctx.fill(); txt('LECHE FRÍA', x, it.y + 16, 6.5); emo('🥛', x, y - 4, 20); break;
    case 'chipa': if (it.price) {   // la chipera con su canasto
      drawPerson(x + 22, GY, LOOKS.chipera, { face: -1, arms: 'fwd' });
      if (!pj('chipera')) { ctx.fillStyle = '#a1887f'; rr(x - 14, it.y + 4, 28, 12, 3); ctx.fill(); }
      ctx.fillStyle = '#6d4c41'; ctx.fillRect(x - 26, it.y + 18, 52, 12); txt('₲' + fmt(price(it.price)), x, it.y + 24, 8);
      txt('¡CHIPA, CHIPA!', x + 18, it.y - 46, 8, '#fff', 'center', true, '#000');
    }
      if (pone('o_chipa', x, y + 12)) break;
      ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.stroke(); ctx.strokeStyle = '#f1cf7a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x - 1, y - 1, 8, 3.6, 5.4); ctx.stroke(); break;
    case 'emp': emo('🥟', x, y, 22); if (it.price) { ctx.fillStyle = '#6d4c41'; ctx.fillRect(x - 26, it.y + 10, 52, 12); txt('₲' + fmt(price(it.price)), x, it.y + 16, 8); } break;
    case 'asado': emo('🍖', x, y, 22); break;
    case 'pulp': emo('🥤', x, y, 22); break;
    case 'cerveza': emo('🍺', x, y, 22); break;
    case 'tere': ctx.fillStyle = '#2e7d32'; rr(x - 18, it.y - 2, 36, 26, 4); ctx.fill(); txt('TERERÉ', x, it.y + 16, 7); emo('🧉', x, y - 4, 20); break;
    case 'olla': ctx.strokeStyle = '#4e342e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 20, GY); ctx.lineTo(x, it.y - 22); ctx.lineTo(x + 20, GY); ctx.stroke(); emo('🔥', x, GY - 6, 14); emo('🍲', x, it.y - 2, 24); txt('OLLA POPULAR', x, it.y - 32, 8, '#fff', 'center', true, '#000'); break;
    case 'mascota': emo(MASCOTAS[it.m][0], x, it.y + 6 + Math.abs(Math.sin(G.t * 5)) * -4, 26); txt('¡AYUDA!', x, it.y - 20, 8, '#fff', 'center', true, '#b71c1c'); break;
    case 'pila': glow(x, y, '#fff6c0'); emo('🔦', x, y, 24); txt('LINTERNA', x, y - 22, 7.5, '#fff', 'center', true, '#000'); break;
    case 'kure': glow(x, y, '#90caf9'); emo('🐷', x, y, 24); break;
    case 'electronico': glow(x, y, '#ea80fc'); emo('🔋', x, y, 24); break;
    case 'frutilla': glow(x, y, '#ff8a80'); emo('🍓', x, y, 28); break;
    case 'encargo': glow(x, y, '#ffe082'); emo(ENCARGO[it.k].e, x, y, 28); txt('🎁 ENCARGO', x, y - 26, 8, '#fff', 'center', true, '#000'); break;
  }
}
function glow(x, y, c) { const g = ctx.createRadialGradient(x, y, 2, x, y, 26); g.addColorStop(0, c); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 26, 0, 7); ctx.fill(); }

function drawMoto(x, y, riders, col = '#263238', face = -1, ph = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(face, 1);
  const m3 = pone('v_moto' + (col === '#b71c1c' ? 1 : col === '#ffb300' ? 2 : 0), 0, 0); if (!m3) {
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-20, -10, 10, 0, 7); ctx.arc(22, -10, 10, 0, 7); ctx.fill();
  ctx.fillStyle = '#9e9e9e'; ctx.beginPath(); ctx.arc(-20, -10, 4, 0, 7); ctx.arc(22, -10, 4, 0, 7); ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-24, -16); ctx.lineTo(10, -16); ctx.lineTo(22, -28); ctx.lineTo(26, -24); ctx.lineTo(18, -12); ctx.lineTo(-18, -12); ctx.fill();
  ctx.fillStyle = '#111'; ctx.fillRect(-14, -22, 22, 6); }
  riders.forEach((lk, i) => drawPerson((m3 ? -4 : -2) - i * 14, m3 && pj(lk.id) ? -9 : -16, lk, { air: true, arms: i === 0 ? 'fwd' : null, scale: .95 }));
  ctx.restore();
}

const LUZ_ENT = { vaca: [64, 60], arbol: [64, 178], carpincho: [36, 40], camioneta: [74, 108], colectivo: [92, 96], cuatri: [40, 92], carreta: [74, 110], nandu: [30, 66], perro: [26, 40], tronco: [40, 28], cantaros: [30, 74], tambor: [30, 50], camello: [54, 96], piedra: [22, 40] };
const ENT3 = { camioneta: 'v_camioneta', colectivo: 'v_bus', cuatri: 'v_cuatri', tronco: 'o_tronco', cantaros: 'o_cantaros', tambor: 'o_tambor', piedra: 'o_piedra', arbol: 'e_arbol' }, JEFE3 = { camion: 'v_camion_d', camioneta: 'v_camioneta_d', colectivo: 'v_bus_d', tren: 'v_tren', arana: 'j_arana0', pombero: 'j_pombero0' };
function drawEnt(e) {
  if (entAnimal(e) || ent6(e)) return;
  if (ENT3[e.t] && escena(ENT3[e.t]) && e.y <= GY + 30) { if (e.y > GY - 60) sombra(e.x, GY + 1, LUZ_ENT[e.t][0] * 1.5); return entBase(e); }
  const z = LUZ_ENT[e.t]; if (!z || !(e.y <= GY + 30)) { if (/^(moto|mototaxi|bici)$/.test(e.t)) sombra(e.x, GY + 1, 60); return entBase(e); }
  if (e.y > GY - 60) sombra(e.x, GY + 1, z[0] * 1.5);
  conLuz(null, e.x - z[0], e.y - z[1], z[0] * 2, z[1] + 6, () => entBase(e));
}
function entBase(e) {
  const f = e.face || -1, mv = Math.abs(e.vx) > 5, a = e.ko > 0 ? Math.max(0, e.ko / 1.5) : 1;
  if (ent3b(e)) return;
  ctx.save(); if (a < 1) ctx.globalAlpha = a;
  switch (e.t) {
    case 'limpia': drawPerson(e.x, e.y, LOOKS.limpia, { face: f, moving: mv, ph: e.ph * 2, arms: 'fwd', carry: () => { ctx.strokeStyle = '#555'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(12, -30); ctx.lineTo(20, -40); ctx.stroke(); ctx.fillStyle = '#212121'; ctx.fillRect(15, -46, 12, 4); } }); break;
    case 'carre':
      drawPerson(e.x + 22, e.y, LOOKS.carre, { face: -1, moving: true, ph: e.ph * 3, arms: 'fwd' });
      if (pone('o_carrito', e.x, e.y)) break;
      ctx.fillStyle = '#8d6e63'; ctx.fillRect(e.x - 30, e.y - 34, 42, 22); ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(e.x - 10, e.y - 7, 7, 0, 7); ctx.fill();
      ['#ff7043', '#ffca28', '#66bb6a'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(e.x - 22 + i * 12, e.y - 38, 6, 0, 7); ctx.fill(); }); break;
    case 'vend': case 'iphone':
      drawPerson(e.x, e.y, LOOKS.vend, { face: -1, arms: 'fwd', ph: e.ph });
      if (pj('vend')) ctx.translate(4, -22);
      ctx.fillStyle = '#fff'; rr(e.x - 34, e.y - 66, 54, 18, 3); ctx.fill(); ctx.strokeStyle = '#333'; ctx.lineWidth = 1; ctx.stroke();
      txt(e.t === 'iphone' ? 'iPhone $50' : '🧦 3x10.000', e.x - 7, e.y - 57, 8, '#d52b1e');
      if (e.t === 'iphone') emo('📱', e.x - (pj('vend') ? 24 : 14), e.y - (pj('vend') ? 18 : 30), 12); break;
    case 'zombi': drawPerson(e.x, e.y, LOOKS.zombi, { face: 1, moving: true, ph: e.ph * .8, arms: 'fwd' }); txt('😵', e.x + 4, e.y - 70, 10); break;
    case 'vaca': {
      const up = Math.sin(e.ph * .3) > .4;
      ctx.fillStyle = '#fafafa'; ctx.beginPath(); ctx.ellipse(e.x, e.y - 24, 32, 15, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.ellipse(e.x - 8, e.y - 28, 9, 6, .4, 0, 7); ctx.ellipse(e.x + 14, e.y - 20, 7, 5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#eee'; for (const lx of [-22, -12, 14, 24]) ctx.fillRect(e.x + lx, e.y - 12, 5, 12);
      ctx.fillStyle = '#fafafa'; ctx.save(); ctx.translate(e.x - 30, e.y - (up ? 34 : 18)); ctx.rotate(up ? -.3 : .5); ctx.beginPath(); ctx.ellipse(-8, 0, 11, 8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#f8bbd0'; ctx.beginPath(); ctx.ellipse(-16, 3, 5, 4, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-9, -3, 1.6, 0, 7); ctx.fill(); ctx.restore();
      if (!up) { ctx.fillStyle = '#7cb342'; ctx.fillRect(e.x - 50, e.y - 6, 8, 6); }
      break;
    }
    case 'arbol': {
      const n = nightAmt();
      if (!pone('e_arbol', e.x, e.y, { noche: Math.round(n * 5) / 5 * .7 })) {
      ctx.fillStyle = '#4e342e'; ctx.fillRect(e.x - 6, e.y - 110, 12, 110);
      ctx.fillStyle = n > .3 ? '#16301a' : '#2e5d32'; ctx.beginPath(); ctx.arc(e.x, e.y - 130, 42, 0, 7); ctx.arc(e.x - 30, e.y - 110, 26, 0, 7); ctx.arc(e.x + 30, e.y - 112, 28, 0, 7); ctx.fill(); }
      if (n > .3) { ctx.fillStyle = '#ffeb3b'; ctx.beginPath(); ctx.arc(e.x - 8, e.y - 124, 2.5, 0, 7); ctx.arc(e.x + 2, e.y - 124, 2.5, 0, 7); ctx.fill(); }
      break;
    }
    case 'rama': ctx.strokeStyle = '#6d4c41'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(e.x - 9, e.y - 4); ctx.lineTo(e.x + 9, e.y + 2); ctx.moveTo(e.x, e.y - 1); ctx.lineTo(e.x + 4, e.y - 8); ctx.stroke(); break;
    case 'cantaros': if (!e.broken) { if (!pone('o_cantaros', e.x, e.y)) [[0, 0, 13], [-12, -22, 10], [12, -22, 10], [0, -40, 9]].forEach(([dx, dy, r]) => { ctx.fillStyle = '#b5651d'; ctx.beginPath(); ctx.ellipse(e.x + dx, e.y - 12 + dy, r, r * .95, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#8d4a12'; ctx.fillRect(e.x + dx - 4, e.y - 12 + dy - r - 3, 8, 4); }); }
      else { ctx.fillStyle = '#8d4a12'; for (let i = 0; i < 6; i++) ctx.fillRect(e.x - 20 + i * 8, e.y - 4 - (i % 2) * 3, 6, 4); }
      txt('🏺 frágil', e.x, e.y - 66, 8, '#fff', 'center', true, '#000'); break;
    case 'artesano': drawPerson(e.x, e.y, LOOKS.artesano, { face: e.face || 1, moving: true, ph: e.ph * 2, arms: 'up', carry: () => { ctx.strokeStyle = '#a1887f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(8, -56); ctx.lineTo(16, -80); ctx.stroke(); ctx.fillStyle = '#ffd54f'; ctx.fillRect(10, -90, 14, 12); } }); break;
    case 'pasero':
      drawPerson(e.x, e.y, LOOKS.pasero, { face: -1, moving: mv, ph: e.ph * 2, arms: 'carry' });
      for (let i = 0; i < 3; i++) { if (pone('h_caja', e.x - 21, e.y - 66 - i * 17, { s: .92, sy: .56 })) continue; ctx.fillStyle = i % 2 ? '#d7b98e' : '#c8a26b'; ctx.fillRect(e.x - 18, e.y - 52 - i * 16 - 16, 34, 16); ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 1; ctx.strokeRect(e.x - 18, e.y - 68 - i * 16, 34, 16); txt(i === 1 ? 'TV 65"' : '📦', e.x - 1, e.y - 60 - i * 16, 7, '#5d4037'); }
      break;
    case 'turista': drawPerson(e.x, e.y - 6, LOOKS.turista, { face: -1, arms: 'fwd', carry: () => emo('📱', 14, -30, 9) }); ctx.fillStyle = '#ff4081'; ctx.fillRect(e.x - 10, e.y - 6, 20, 3); ctx.fillStyle = '#111'; [-7, 0, 7].forEach(d => { ctx.beginPath(); ctx.arc(e.x + d, e.y - 2, 2.5, 0, 7); ctx.fill(); }); break;
    case 'moto': drawMoto(e.x, e.y, [LOOKS.chorro, LOOKS.chorro2]); if (!e.ko) emo('🔪', e.x + 24, e.y - 50, 14); estela(e.x + 32, e.y - 9, 62, -14, 4, 15, '#cfcbcb', 6, 2, .75); break;
    case 'mototaxi': drawMoto(e.x, e.y, [LOOKS.carre, LOOKS.turista], '#ffb300'); txt('MOTOTAXI', e.x, e.y - 52, 8, '#fff', 'center', true, '#000'); break;
    case 'camioneta': drawTruck(e.x, e.y, '#212121', true); break;
    case 'colectivo': drawBus(e.x, e.y); break;
    case 'cuatri': drawQuad(e.x, e.y); break;
    case 'carreta': drawCarreta(e.x, e.y, e.ph); break;
    case 'nandu': drawNandu(e.x, e.y, e.ph, mv); break;
    case 'perro': drawPerro(e.x, e.y, e.ph, mv, e.face || -1); if (e.done) txt('guau', e.x, e.y - 34, 8, '#fff', 'center', true, '#000'); break;
    case 'bici': if (escena('v_bici')) { ctx.save(); ctx.translate(e.x, e.y); ctx.scale(-1, 1); pone('v_bici', 0, 0); ctx.restore(); drawPerson(e.x + 4, e.y - 11, LOOKS.escolar, { face: -1, air: true, arms: 'fwd' }); break; }
      drawPerson(e.x, e.y - 10, LOOKS.escolar, { face: -1, air: true, arms: 'fwd' });
      ctx.strokeStyle = '#1565c0'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(e.x - 14, e.y - 9, 9, 0, 7); ctx.arc(e.x + 14, e.y - 9, 9, 0, 7); ctx.moveTo(e.x - 14, e.y - 9); ctx.lineTo(e.x, e.y - 20); ctx.lineTo(e.x + 14, e.y - 9); ctx.stroke(); break;
    case 'peregrino': drawPerson(e.x, e.y, LOOKS.peregrino, { face: 1, moving: true, ph: e.ph * .8, arms: pj('peregrino') ? 'fwd' : null, carry: () => { ctx.fillStyle = '#fdd835'; ctx.fillRect(10, -70, 12, 8); ctx.fillStyle = '#fafafa'; ctx.fillRect(10, -62, 12, 4); ctx.fillStyle = '#795548'; ctx.fillRect(9, -70, 1.5, 44); } }); break;
    case 'promesero': drawPerson(e.x, e.y, LOOKS.peregrino, { face: 1, crouch: true, scale: .9, arms: 'up' }); if (!pj('peregrino')) emo('🙏', e.x + 4, e.y - 46, 11); break;
    case 'tela':
      if (!e.broken) {
        ctx.fillStyle = '#795548'; ctx.fillRect(e.x - 30, GY - 200, 4, 200); ctx.fillRect(e.x + 26, GY - 200, 4, 200);
        const cols = ['#ff4081', '#ffeb3b', '#00e5ff', '#76ff03', '#ffffff'];
        for (let k = 0; k < 3; k++) {
          const cy = GY - 180 + k * 54; ctx.strokeStyle = cols[(k + Math.floor(e.x / 97)) % 5]; ctx.lineWidth = 1.5; ctx.beginPath();
          for (let r = 7; r <= 25; r += 9) ctx.arc(e.x, cy, r, 0, 7);
          for (let a = 0; a < 12; a++) { ctx.moveTo(e.x, cy); ctx.lineTo(e.x + Math.cos(a * .52) * 25, cy + Math.sin(a * .52) * 25); }
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.moveTo(e.x - 26, GY - 32); ctx.lineTo(e.x + 26, GY - 32); ctx.stroke();
        txt('⤵ agachate', e.x + 52, GY - 44, 9, '#fff', 'center', true, '#000');
      }
      break;
    case 'piedra': ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(e.x, GY + 3, 14, 4, 0, 0, 7); ctx.fill(); ctx.translate(e.x, e.y - 15); ctx.rotate(-e.ph); if (pone('o_piedra', 0, 18)) { ctx.restore(); break; } ctx.fillStyle = '#8d8478'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? 17 : 14; ctx.lineTo(Math.cos(i * .785) * q, Math.sin(i * .785) * q); } ctx.fill(); ctx.fillStyle = '#6b6359'; ctx.beginPath(); ctx.arc(-4, -3, 4, 0, 7); ctx.arc(5, 5, 3, 0, 7); ctx.fill(); ctx.restore(); break;
    case 'carpincho': ctx.save(); ctx.translate(e.x, e.y); ctx.scale(e.face || 1, 1); ctx.fillStyle = '#6d4c33'; for (const q of [-16, -8, 8, 15]) ctx.fillRect(q, -8, 5, 8); ctx.fillStyle = '#8d6844'; ctx.beginPath(); ctx.ellipse(-2, -16, 23, 12, 0, 0, 7); ctx.fill(); rr(12, -30, 18, 15, 5); ctx.fill(); ctx.fillStyle = '#5d4037'; ctx.beginPath(); ctx.arc(14, -30, 3, 0, 7); ctx.fill(); ctx.fillRect(26, -24, 4, 6); ctx.fillStyle = '#111'; ctx.fillRect(20, -26, 4, 1.5); ctx.restore(); txt('zzz', e.x + 24, e.y - 40, 8, '#fff', 'center', true, '#000'); break;
    case 'mosquitos': ctx.fillStyle = 'rgba(40,40,40,.18)'; ctx.beginPath(); ctx.ellipse(e.x, GY - 64, 38, 26, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#212121'; for (let i = 0; i < 22; i++) { const mx = e.x + Math.sin(e.ph * (.6 + hash(i)) + i * 2) * 34, my = GY - 64 + Math.cos(e.ph * (.7 + hash(i + 50)) + i) * 22; ctx.fillRect(mx, my, 3, 2); ctx.fillRect(mx + 1, my - 2, 1, 2); } txt('⤵ agachate', e.x, GY - 102, 9, '#fff', 'center', true, '#000'); break;
    case 'cascara': ctx.strokeStyle = '#fdd835'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(e.x - 9, e.y - 1); ctx.quadraticCurveTo(e.x, e.y - 14, e.x + 9, e.y - 1); ctx.moveTo(e.x, e.y - 7); ctx.lineTo(e.x + 1, e.y - 1); ctx.stroke(); ctx.fillStyle = '#5d4037'; ctx.fillRect(e.x - 1, e.y - 11, 3, 4); break;
    case 'barrendera': drawPerson(e.x, e.y, LOOKS.barrendera, { face: e.face || 1, moving: true, ph: e.ph, arms: 'fwd', carry: () => { ctx.save(); ctx.translate(12, -28); ctx.rotate(Math.sin(e.ph * 1.5) * .35); ctx.strokeStyle = '#a1887f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(4, 20); ctx.stroke(); ctx.fillStyle = '#ffd54f'; ctx.fillRect(-3, 18, 15, 9); ctx.restore(); } }); break;
    case 'cajon':
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(e.x, GY + 4, 18, 5, 0, 0, 7); ctx.fill();
      if (!pone('o_grua', e.x, GY)) { ctx.fillStyle = '#5d5475'; ctx.fillRect(e.x - 12, GY - 170, 70, 7); ctx.fillRect(e.x + 50, GY - 170, 6, 170); ctx.fillStyle = '#c8a26b'; ctx.fillRect(e.x + 22, GY - 192, 24, 22); }
      ctx.fillStyle = '#d7b98e'; { const vib = e.cae ? 0 : Math.sin(e.ph * 3) * 1.5; if (pone('h_caja', e.x - 15 + vib, e.y, { s: .74 })) break; ctx.fillRect(e.x - 15 + vib, e.y - 26, 30, 26); ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 1.5; ctx.strokeRect(e.x - 15 + vib, e.y - 26, 30, 26); txt('TV', e.x + vib, e.y - 13, 9, '#5d4037'); } break;
    case 'tambor': { const ap = e.cd > .8 ? 5 : 0; if (pone('o_tambor', e.x, e.y, { s: 1, sy: ap ? .8 : 1 })) { txt('⤴', e.x, e.y - 44 + Math.sin(G.t * 6) * 3, 14, '#ffeb3b', 'center', true, '#000'); break; } ctx.fillStyle = '#b71c1c'; ctx.beginPath(); ctx.moveTo(e.x - 18, e.y - 24 + ap); ctx.lineTo(e.x + 18, e.y - 24 + ap); ctx.lineTo(e.x + 14, e.y); ctx.lineTo(e.x - 14, e.y); ctx.fill(); ctx.strokeStyle = '#fdd835'; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(e.x - 17 + i * 9, e.y - 22 + ap); ctx.lineTo(e.x - 11 + i * 8, e.y - 2); } ctx.stroke(); ctx.fillStyle = '#f5deb3'; ctx.beginPath(); ctx.ellipse(e.x, e.y - 24 + ap, 19, 5, 0, 0, 7); ctx.fill(); txt('⤴', e.x, e.y - 42 + Math.sin(G.t * 6) * 3, 14, '#ffeb3b', 'center', true, '#000'); break; }
    case 'camello': drawCamello(e.x, e.y, e.ph, false, -1); break;
    case 'tronco': ctx.save(); ctx.translate(e.x, e.y - 10); ctx.rotate(Math.sin(e.ph * .6) * .06); if (pone('o_tronco', 0, 10)) { ctx.restore(); break; } ctx.fillStyle = '#5d4030'; rr(-31, -10, 62, 19, 8); ctx.fill(); ctx.fillStyle = '#7a5742'; ctx.fillRect(-24, -6, 40, 3); ctx.fillStyle = '#c49a6c'; ctx.beginPath(); ctx.ellipse(-27, 0, 5, 9, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#5d4030'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(12, -8); ctx.lineTo(20, -18); ctx.stroke(); ctx.fillStyle = '#66bb6a'; ctx.beginPath(); ctx.arc(22, -19, 4, 0, 7); ctx.fill(); ctx.restore(); break;
    case 'buscapies': ctx.fillStyle = '#d32f2f'; ctx.fillRect(e.x - 6, e.y - 6, 12, 6); ctx.fillStyle = '#ffeb3b'; ctx.beginPath(); ctx.arc(e.x + 7, e.y - 4, e.lit ? 4 + Math.random() * 2 : 2, 0, 7); ctx.fill(); if (!e.lit) txt('🧨', e.x, e.y - 14, 10); break;
  }
  ctx.restore();
}
function drawCamello(x, y, ph, corre, f = 1) {
  const lg = corre ? Math.sin(ph * 2) * 8 : 0;
  ctx.save(); ctx.translate(x, y); ctx.scale(f, 1);
  ctx.strokeStyle = '#b98b4e'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); for (const [q, m] of [[-16, 1], [-9, -1], [9, 1], [16, -1]]) { ctx.moveTo(q, -36); ctx.lineTo(q + lg * m, 0); } ctx.stroke();
  ctx.fillStyle = '#cfa164'; ctx.beginPath(); ctx.ellipse(0, -42, 24, 13, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(-3, -54, 12, 0, 7); ctx.fill();
  ctx.fillStyle = '#b71c1c'; ctx.fillRect(-15, -52, 24, 12); ctx.fillStyle = '#fdd835'; ctx.fillRect(-15, -42, 24, 3);
  ctx.strokeStyle = '#cfa164'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(18, -44); ctx.quadraticCurveTo(32, -46, 28, -74); ctx.stroke();
  ctx.fillStyle = '#cfa164'; ctx.beginPath(); ctx.ellipse(33, -78, 11, 6, .15, 0, 7); ctx.fill(); ctx.fillStyle = '#111'; ctx.fillRect(32, -81, 3, 2);
  ctx.restore();
}
function drawBus(x, y, s = 1, der) {
  if (pone(der ? 'v_bus_d' : 'v_bus', x, y, { s })) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#eceff1'; rr(-80, -80, 160, 68, 8); ctx.fill(); ctx.fillStyle = '#d52b1e'; ctx.fillRect(-80, -40, 160, 8); ctx.fillStyle = '#0038a8'; ctx.fillRect(-80, -32, 160, 6);
  ctx.fillStyle = '#4fc3f7'; for (let i = 0; i < 6; i++) ctx.fillRect(-70 + i * 24, -72, 18, 22); ctx.fillStyle = '#263238'; ctx.fillRect(-80, -74, 8, 30);
  txt('LARGA DISTANCIA', 0, -20, 8, '#263238');
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-50, -12, 12, 0, 7); ctx.arc(50, -12, 12, 0, 7); ctx.fill();
  ctx.fillStyle = '#bdbdbd'; ctx.beginPath(); ctx.arc(-50, -12, 5, 0, 7); ctx.arc(50, -12, 5, 0, 7); ctx.fill();
  ctx.restore();
}
function drawQuad(x, y) {
  if (pone('v_cuatri', x, y)) return drawPerson(x + 6, y - (pj('turista') ? 14 : 22), LOOKS.turista, { face: -1, air: true, arms: 'fwd', scale: .9 });
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x - 18, y - 10, 10, 0, 7); ctx.arc(x + 18, y - 10, 10, 0, 7); ctx.fill();
  ctx.fillStyle = '#ff6f00'; rr(x - 24, y - 28, 48, 14, 4); ctx.fill();
  drawPerson(x + 2, y - 22, LOOKS.turista, { face: -1, air: true, arms: 'fwd', scale: .9 });
}
function drawCarreta(x, y, ph) {
  if (carreta3(x, y)) return;
  // caballo adelante (mirando a la izquierda) y la carreta atrás
  const lg = Math.sin(ph * 2) * 5;
  ctx.fillStyle = '#6d4c41'; ctx.beginPath(); ctx.ellipse(x - 32, y - 32, 20, 10, 0, 0, 7); ctx.fill();
  ctx.fillRect(x - 50, y - 50, 9, 22); ctx.beginPath(); ctx.ellipse(x - 54, y - 50, 9, 5, -.4, 0, 7); ctx.fill();
  ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 46, y - 24); ctx.lineTo(x - 46 + lg, y); ctx.moveTo(x - 20, y - 24); ctx.lineTo(x - 20 - lg, y); ctx.stroke();
  if (pone('v_carreta', x, y)) return drawPerson(x + 10, y - (pj('carretero') ? 36 : 42), LOOKS.carretero, { face: -1, air: true, scale: .8 });
  ctx.fillStyle = '#a1887f'; ctx.fillRect(x - 12, y - 46, 60, 22); ctx.strokeStyle = '#5d4037'; ctx.beginPath(); ctx.moveTo(x - 12, y - 30); ctx.lineTo(x - 30, y - 32); ctx.stroke();
  ctx.fillStyle = '#4e342e'; ctx.beginPath(); ctx.arc(x + 20, y - 14, 14, 0, 7); ctx.fill(); ctx.fillStyle = '#a1887f'; ctx.beginPath(); ctx.arc(x + 20, y - 14, 4, 0, 7); ctx.fill();
  drawPerson(x + 22, y - 44, LOOKS.carretero, { face: -1, air: true, scale: .8 });
}
function drawNandu(x, y, ph, mv) {
  const lg = mv ? Math.sin(ph * 3) * 8 : 0;
  ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y - 24); ctx.lineTo(x + lg, y); ctx.moveTo(x, y - 24); ctx.lineTo(x - lg, y); ctx.stroke();
  ctx.fillStyle = '#9e9e9e'; ctx.beginPath(); ctx.ellipse(x + 2, y - 30, 16, 11, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#9e9e9e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - 8, y - 34); ctx.quadraticCurveTo(x - 14, y - 44, x - 12, y - 52); ctx.stroke();
  ctx.fillStyle = '#9e9e9e'; ctx.beginPath(); ctx.arc(x - 12, y - 53, 4, 0, 7); ctx.fill(); ctx.fillStyle = '#ffb300'; ctx.fillRect(x - 20, y - 54, 6, 2); ctx.fillStyle = '#111'; ctx.fillRect(x - 14, y - 55, 2, 2);
}
function drawPerro(x, y, ph, mv, f) {
  ctx.save(); ctx.translate(x, y); ctx.scale(f, 1);
  const lg = mv ? Math.sin(ph * 4) * 5 : 0;
  ctx.strokeStyle = '#6d4c41'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-8, -10); ctx.lineTo(-8 + lg, 0); ctx.moveTo(8, -10); ctx.lineTo(8 - lg, 0); ctx.stroke();
  ctx.fillStyle = '#a1887f'; ctx.beginPath(); ctx.ellipse(0, -14, 14, 7, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(14, -20, 6, 0, 7); ctx.fill(); ctx.fillStyle = '#6d4c41'; ctx.beginPath(); ctx.ellipse(12, -25, 3, 5, -.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#111'; ctx.fillRect(18, -21, 2, 2); ctx.strokeStyle = '#a1887f'; ctx.beginPath(); ctx.moveTo(-13, -16); ctx.lineTo(-19, -22 + Math.sin(ph * 6) * 3); ctx.stroke();
  ctx.restore();
}
function drawTruck(x, y, col, pickup, s = 1, der) {
  if (pone(pickup ? (der ? 'v_camioneta_d' : 'v_camioneta') : 'v_camion_d', x, y, { s })) { if (pickup) txt('♪♫', x + (der ? -30 : 30), y - 96 * s + Math.sin(G.t * 10) * 4, 16, '#ffeb3b', 'center', true, '#000'); return; }
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = col; rr(-55, -48, 110, 34, 6); ctx.fill(); rr(-55, -76, 52, 30, 8); ctx.fill();
  ctx.fillStyle = '#90caf9'; ctx.fillRect(-48, -70, 40, 18);
  if (!pickup) { ctx.fillStyle = '#9e9e9e'; ctx.beginPath(); ctx.moveTo(0, -48); ctx.lineTo(8, -80); ctx.lineTo(55, -80); ctx.lineTo(55, -48); ctx.fill(); ctx.fillStyle = '#795548'; ctx.beginPath(); ctx.arc(20, -82, 10, 0, 7); ctx.arc(38, -84, 12, 0, 7); ctx.fill(); }
  else { ctx.fillStyle = '#ffeb3b'; ctx.fillRect(-60, -30, 6, 6); txt('♪♫', 30, -90 + Math.sin(G.t * 10) * 4, 16, '#ffeb3b', 'center', true, '#000'); }
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-34, -12, 13, 0, 7); ctx.arc(34, -12, 13, 0, 7); ctx.fill();
  ctx.fillStyle = '#bdbdbd'; ctx.beginPath(); ctx.arc(-34, -12, 5, 0, 7); ctx.arc(34, -12, 5, 0, 7); ctx.fill();
  ctx.restore();
}

const LUZ_JEFE = { camion: 1, carreta: 1, colectivo: 1, perro: 1, tren: 1, yacare: 1, camellos: 1, arana: 1, camioneta: 1, pombero: 1 };
function drawBoss(L) {
  const B = G.boss; if (!B.on) return;
  if (!LUZ_JEFE[L.C.boss.k] || L.C.boss.k === 'toro' || (ANIMAL_DE[L.C.boss.k] && animal3(ANIMAL_DE[L.C.boss.k])) || (JEFE3[L.C.boss.k] && escena(JEFE3[L.C.boss.k])) || B.x < G.camX - 20) return bossBase(L);
  sombra(B.x - 60, GY + 1, 130); conLuz(null, B.x - 235, GY - 180, 300, 190, () => bossBase(L));
}
function bossBase(L) {
  const B = G.boss; if (!B.on) return;
  const x = B.x, y = GY, k = L.C.boss.k, t = G.t;
  ctx.save();
  if (!jefe6(k, x, y, t) && !jefe3(k, x, y, t) && !jefeAnimal(k, x, y, t)) switch (k) {
    case 'ola': {
      const g = ctx.createLinearGradient(x - 300, 0, x, 0); g.addColorStop(0, 'rgba(70,110,140,.9)'); g.addColorStop(1, 'rgba(120,170,200,.95)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 600, H); ctx.lineTo(x - 600, GY - 90);
      for (let i = 0; i <= 12; i++) ctx.lineTo(x - 600 + i * 50, GY - 90 - Math.sin(t * 6 + i) * 12 - (i > 9 ? (i - 9) * 10 : 0));
      ctx.lineTo(x + 6, GY - 40); ctx.lineTo(x, H); ctx.fill();
      ctx.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(x - 30 + Math.sin(t * 8 + i) * 6, GY - 120 + i * 18, 8, 0, 7); ctx.fill(); }
      emo('🛋️', x - 120, GY - 110 + Math.sin(t * 3) * 10, 22); emo('🪣', x - 220, GY - 100, 18); break;
    }
    case 'motojefe': drawMoto(x - 40, y, [LOOKS.chorro, LOOKS.chorro2], '#b71c1c', 1); txt('JEFE', x - 40, y - 76, 10, '#ffeb3b', 'center', true, '#000'); emo('🔪', x - 6, y - 52, 16); break;
    case 'bache':
      ctx.fillStyle = '#120c08'; ctx.beginPath(); ctx.moveTo(x - 700, GY); for (let i = 0; i <= 10; i++) ctx.lineTo(x - 700 + i * 70, GY + (i % 2 ? 6 : -2)); ctx.lineTo(x, GY - 4); ctx.lineTo(x + 10, GY + 10); ctx.lineTo(x - 4, H); ctx.lineTo(x - 700, H); ctx.fill();
      for (let i = 0; i < 5; i++) { ctx.fillStyle = '#55565e'; ctx.fillRect(x - 30 - i * 30, GY - 20 - Math.abs(Math.sin(t * 5 + i)) * 40, 10, 8); }
      txt('EL BACHE MADRE', x - 120, GY + 30, 12, '#ffeb3b'); break;
    case 'pombero':
      ctx.fillStyle = '#1b1b1b'; ctx.beginPath(); ctx.ellipse(x - 20, y - 28, 22, 30, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#c9a75a'; ctx.beginPath(); ctx.ellipse(x - 20, y - 58, 28, 6, 0, 0, 7); ctx.fill(); ctx.fillRect(x - 32, y - 70, 24, 12);
      ctx.fillStyle = '#ffeb3b'; ctx.beginPath(); ctx.arc(x - 14, y - 42, 3, 0, 7); ctx.arc(x - 4, y - 42, 3, 0, 7); ctx.fill();
      ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - 4, y - 30); ctx.lineTo(x + 10, y - 40 + Math.sin(t * 8) * 6); ctx.stroke(); break;
    case 'artesanos': for (let i = 0; i < 3; i++) drawPerson(x - 10 - i * 36, y, LOOKS.artesano, { face: 1, moving: true, ph: t * 12 + i, arms: 'up', carry: () => { ctx.strokeStyle = '#a1887f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(8, -56); ctx.lineTo(16, -80); ctx.stroke(); ctx.fillStyle = '#ffd54f'; ctx.fillRect(10, -90, 14, 12); } }); break;
    case 'camion': drawTruck(x - 56, y, '#f57c00', false, 1.15); estela(x - 118, y - 14, -120, -58, 14, 46, '#c4a57a', 12, 1.2, .85); break;
    case 'cajas':
      for (let i = 0; i < 7; i++) { if (pone('h_caja', x - 60 + Math.sin(t * 4 + i) * 3, y - 14 - i * 26, { s: 1.33, sy: .81 })) continue; ctx.fillStyle = i % 2 ? '#d7b98e' : '#c8a26b'; ctx.fillRect(x - 60 + Math.sin(t * 4 + i) * 3, y - 40 - i * 26, 56, 26); txt(['TV', 'PS', '📦', 'TV', '🖥️', 'TV', '📦'][i], x - 32, y - 27 - i * 26, 9, '#5d4037'); }
      drawPerson(x - 32, y, LOOKS.pasero, { face: 1, moving: true, ph: t * 10, arms: 'carry' }); break;
    case 'zorro': drawPerson(x - 12, y, LOOKS.zorro, { face: 1, moving: true, ph: t * 14, arms: 'fwd', scale: 1.3 }); txt('¡PIIIII!', x, y - 80, 11, '#fff', 'center', true, '#000'); if (!pj('zorro')) emo('📝', x + 10, y - 40, 14); break;
    case 'camioneta': drawTruck(x - 60, y, '#263238', true, 1.15, 1); txt('23:59', x - 60, y - 120, 14, '#ff5252', 'center', true, '#000'); break;
    case 'carreta': ctx.translate(x - 50, 0); ctx.scale(-1.2, 1.2); ctx.translate(0, y / 1.2 - y); drawCarreta(0, y, t * 6); break;
    case 'remolino':
      for (let i = 0; i < 9; i++) { const yy = y - i * 22, w = 18 + i * 9; ctx.fillStyle = 'rgba(176,140,96,' + (.75 - i * .05) + ')'; ctx.beginPath(); ctx.ellipse(x - 70 + Math.sin(t * 7 + i) * 10, yy, w, 9, 0, 0, 7); ctx.fill(); }
      for (let i = 0; i < 6; i++) emo(['🌵', '🪨', '🍂'][i % 3], x - 70 + Math.cos(t * 5 + i) * 50, y - 60 - i * 22, 13); break;
    case 'colectivo': drawBus(x - 82, y, 1.1, 1); txt('📯 PIIII', x - 82, y - 104, 11, '#fff', 'center', true, '#000'); break;
    case 'perro': ctx.save(); ctx.translate(x - 30, y); ctx.scale(2.2, 2.2); drawPerro(0, 0, t * 6, true, 1); ctx.restore(); txt('¡GUAU GUAU!', x - 30, y - 70, 11, '#fff', 'center', true, '#000'); break;
    case 'multitud': for (let i = 0; i < 6; i++) drawPerson(x - 10 - i * 26, y, LOOKS.peregrino, { face: 1, moving: true, ph: t * 10 + i * 1.3, scale: 1 + (i % 2) * .08 }); txt('🙏 ¡Permiso, permiso!', x - 70, y - 70, 10, '#fff', 'center', true, '#000'); break;
    case 'trencito': for (let i = 0; i < 6; i++) drawPerson(x - 12 - i * 22, y - Math.abs(Math.sin(t * 9 + i)) * 6, LOOKS.fiestero, { face: 1, moving: true, ph: t * 12 + i, arms: 'fwd' }); txt('♪ ¡Que siga la fiesta! ♫', x - 70, y - 70, 10, '#ffeb3b', 'center', true, '#000'); break;
    case 'arana': {
      const bx = x - 50, by = y - 46 - Math.abs(Math.sin(t * 6)) * 6;
      ctx.strokeStyle = '#212121'; ctx.lineWidth = 4;
      for (let k = 0; k < 4; k++) { const sw = Math.sin(t * 10 + k) * 6; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - 34 - k * 6, by - 18 + k * 6 + sw); ctx.lineTo(bx - 44 - k * 6, y); ctx.moveTo(bx, by); ctx.lineTo(bx + 34 + k * 6, by - 18 + k * 6 - sw); ctx.lineTo(bx + 44 + k * 6, y); ctx.stroke(); }
      ctx.fillStyle = '#4a148c'; ctx.beginPath(); ctx.ellipse(bx - 12, by, 26, 20, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#6a1b9a'; ctx.beginPath(); ctx.arc(bx + 16, by + 2, 13, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff1744'; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(bx + 14 + (k % 2) * 6, by - 2 + (k >> 1) * 5, 2, 0, 7); ctx.fill(); }
      txt('ÑANDU GUASU', bx, by - 34, 10, '#fff', 'center', true, '#000'); break;
    }
    case 'tren':
      ctx.save(); ctx.translate(x - 70, y); if (!pone('v_tren', 0, 0)) { ctx.fillStyle = '#263238'; rr(-60, -86, 52, 74, 5); ctx.fill(); rr(-20, -62, 86, 50, 10); ctx.fill(); ctx.fillRect(34, -90, 14, 30); ctx.fillStyle = '#90caf9'; ctx.fillRect(-50, -76, 30, 24); ctx.fillStyle = '#b71c1c'; ctx.beginPath(); ctx.moveTo(60, -24); ctx.lineTo(76, 0); ctx.lineTo(56, 0); ctx.fill(); ctx.fillRect(-60, -20, 124, 6); ctx.fillStyle = '#fff59d'; ctx.beginPath(); ctx.arc(66, -46, 7, 0, 7); ctx.fill();
      for (const q of [-42, -8, 22, 48]) { ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(q, -11, 11, 0, 7); ctx.fill(); ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(q - Math.cos(t * 14) * 9, -11 - Math.sin(t * 14) * 9); ctx.lineTo(q + Math.cos(t * 14) * 9, -11 + Math.sin(t * 14) * 9); ctx.stroke(); } }
      estela(44, -112, -150, -66, 11, 36, '#dedada', 13, .8, .95); estela(30, -4, -80, -8, 6, 18, '#ffffff', 6, 1.8, .6); brillo(68, -46, 46, '255,240,180', .7);
      ctx.restore(); txt('¡CHUUU CHUUU!', x - 70, y - 160, 11, '#fff', 'center', true, '#000'); break;
    case 'yacare': {
      const b = Math.abs(Math.sin(t * 8)) * 16; ctx.fillStyle = '#33691e'; ctx.beginPath(); ctx.ellipse(x - 95, y - 20, 58, 17, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 145, y - 26); ctx.quadraticCurveTo(x - 200, y - 20 + Math.sin(t * 9) * 14, x - 225, y - 6); ctx.lineTo(x - 140, y - 8); ctx.fill();
      for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(x - 146 + i * 14, y - 32); ctx.lineTo(x - 139 + i * 14, y - 44); ctx.lineTo(x - 132 + i * 14, y - 32); ctx.fill(); }
      for (const q of [-130, -65]) ctx.fillRect(x + q + Math.sin(t * 12 + q) * 6, y - 12, 10, 12);
      ctx.fillStyle = '#558b2f'; ctx.fillRect(x - 52, y - 20, 52, 11); ctx.beginPath(); ctx.moveTo(x - 56, y - 38); ctx.lineTo(x, y - 30 - b); ctx.lineTo(x, y - 22 - b); ctx.lineTo(x - 52, y - 20); ctx.fill(); ctx.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x - 40 + i * 9, y - 20); ctx.lineTo(x - 36 + i * 9, y - 27); ctx.lineTo(x - 32 + i * 9, y - 20); ctx.fill(); }
      ctx.fillStyle = '#ffeb3b'; ctx.beginPath(); ctx.arc(x - 48, y - 40, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#111'; ctx.fillRect(x - 49, y - 44, 2, 8); break;
    }
    case 'barrenderas': for (let i = 0; i < 4; i++) drawPerson(x - 12 - i * 32, y, LOOKS.barrendera, { face: 1, moving: true, ph: t * 13 + i, arms: 'up', carry: () => { ctx.strokeStyle = '#a1887f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(8, -56); ctx.lineTo(16, -80); ctx.stroke(); ctx.fillStyle = '#ffd54f'; ctx.fillRect(10, -90, 14, 12); } }); txt('¡Limpiate los pies!', x - 60, y - 106, 10, '#fff', 'center', true, '#000'); break;
    case 'camellos': for (let i = 2; i >= 0; i--) { const q = x - 42 - i * 66, sa = Math.abs(Math.sin(t * 8 + i)) * 5; drawCamello(q, y - sa, t * 6 + i, true, 1); emo('👑', q - 3, y - 74 - sa, 18); } txt('¡Mmm… pasto!', x - 60, y - 112, 11, '#ffeb3b', 'center', true, '#000'); break;
    case 'raigones': case 'crecida': {
      const alto = k === 'crecida' ? 118 : 76;
      for (let c = 0; c < 3; c++) { ctx.fillStyle = ['#5f4e34', '#7c6848', '#9b855d'][c]; ctx.beginPath(); ctx.moveTo(x - 420, y + 14); for (let q = -420; q <= 0; q += 14) ctx.lineTo(x + q - c * 14, y - (alto - c * 20) * Math.min(1, (q + 470) / 260) + Math.sin(q * .05 + t * (7 + c)) * 6); ctx.quadraticCurveTo(x + 12 - c * 14, y - alto * .45, x - 6 - c * 14, y + 14); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.arc(x - 6 - i * 15, y - alto + 8 + Math.sin(t * 9 + i) * 7, 5 + (i % 3) * 2, 0, 7); ctx.fill(); }
      if (k === 'raigones') for (let i = 0; i < 4; i++) { ctx.save(); ctx.translate(x - 34 - i * 52, y - 34 - Math.sin(t * 5 + i * 2) * 16); ctx.rotate(Math.sin(t * 4 + i) * .5); ctx.fillStyle = '#4a3226'; rr(-30, -8, 60, 16, 7); ctx.fill(); ctx.fillStyle = '#c49a6c'; ctx.beginPath(); ctx.ellipse(28, 0, 4, 8, 0, 0, 7); ctx.fill(); ctx.restore(); }
      break;
    }
    case 'camalotal': for (let i = 0; i < 26; i++) { const q = x - 10 - (i % 13) * 19, yy = y - 8 - (i > 12 ? 30 : 0) - Math.abs(Math.sin(t * 5 + i)) * 12; ctx.fillStyle = i % 2 ? '#2e7d32' : '#558b2f'; ctx.beginPath(); ctx.ellipse(q, yy, 18, 13, Math.sin(t * 3 + i) * .3, 0, 7); ctx.fill(); if (i % 3 === 0) { ctx.fillStyle = '#ba68c8'; ctx.beginPath(); ctx.arc(q, yy - 13, 5, 0, 7); ctx.arc(q + 5, yy - 18, 4, 0, 7); ctx.fill(); } } ctx.fillStyle = 'rgba(124,104,72,.8)'; ctx.fillRect(x - 260, y - 6, 262, 20); break;
    case 'tormenta': {
      ctx.fillStyle = 'rgba(38,46,60,.94)'; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(x - 30 - i * 30, y - 168 + Math.sin(t * 2 + i) * 6 - (i % 2) * 16, 36 + (i % 3) * 7, 0, 7); ctx.fill(); }
      ctx.strokeStyle = 'rgba(190,210,235,.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = 0; i < 34; i++) { const q = x - 4 - (i * 37) % 270, yy = y - 130 + (i * 47 + t * 520) % 130; ctx.moveTo(q, yy); ctx.lineTo(q - 5, yy + 14); } ctx.stroke();
      if (Math.sin(t * 9) > .2) { ctx.strokeStyle = '#fff59d'; ctx.lineWidth = 4; ctx.beginPath(); let q = x - 26; ctx.moveTo(q, y - 140); for (let j = 1; j < 6; j++) { q += (hash(j + Math.floor(t * 9)) - .5) * 34; ctx.lineTo(q, y - 140 + j * 28); } ctx.stroke(); }
      break;
    }
    case 'cuete': {
      ctx.save(); ctx.translate(x - 50, y - 50); ctx.rotate(-.15 + Math.sin(t * 9) * .05);
      ctx.fillStyle = '#d32f2f'; rr(-50, -14, 90, 28, 6); ctx.fill(); ctx.fillStyle = '#fdd835'; ctx.fillRect(-20, -14, 10, 28); ctx.fillRect(10, -14, 10, 28);
      ctx.fillStyle = '#37474f'; ctx.beginPath(); ctx.moveTo(40, -14); ctx.lineTo(62, 0); ctx.lineTo(40, 14); ctx.fill(); ctx.restore();
      for (let i = 0; i < 8; i++) { ctx.fillStyle = ['#ffeb3b', '#ff9100', '#ff1744'][i % 3]; ctx.beginPath(); ctx.arc(x - 110 - i * 12 + Math.random() * 6, y - 50 + (Math.random() - .5) * 20, 6 - i * .5, 0, 7); ctx.fill(); }
      txt('00:00', x - 50, y - 90, 14, '#ffeb3b', 'center', true, '#000'); break;
    }
  }
  ctx.restore();
  if (B.x < G.camX + 8) { const d = Math.round((G.p.x - B.x) / 10); txt('◀ ' + L.C.boss.n + ' a ' + d + ' m', 8, 96, 11, '#ffeb3b', 'left', true, '#000'); }
}

function drawPlayer() {
  const P = G.p, lk = G.lk;
  if (P.invul > 0 && !P.hidden && Math.floor(G.t * 16) % 2) return;
  if (!P.ground && !G.L.gaps.some(q => P.x > q.x1 && P.x < q.x2)) sombra(P.x, GY + 1, 26 * clamp(1 - (GY - P.y) / 260, .4, 1), .3);
  ctx.save();
  if (P.frut > 0) { ctx.shadowColor = '#ff1744'; ctx.shadowBlur = 16; }
  if (P.shield > 0) { ctx.strokeStyle = G.L.C.id === 'cde' ? 'rgba(234,128,252,.8)' : 'rgba(144,202,249,.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(P.x, P.y - P.h / 2, 22, P.h / 2 + 10, 0, 0, 7); ctx.stroke(); }
  drawPerson(P.x, P.y, lk, { face: P.face, moving: Math.abs(P.vx) > 20 && P.ground, corre: Math.abs(P.vx) > 185, dist: P.x * P.face, ph: P.ph, vy: P.vy, air: !P.ground, crouch: P.crouch || !!P.hidden, alpha: P.hidden ? .55 : 1 });
  ctx.restore();
  if (P.en <= 0 && !P.hidden) txt('💦', P.x + 12, P.y - P.h - 6, 12);
  if (P.dashT > 0) { ctx.fillStyle = 'rgba(190,225,255,.5)'; for (let i = 1; i < 4; i++) ctx.fillRect(P.x - P.face * i * 14 - 6, P.y - 40 + i * 6, 12, 3); }
}

function drawOverlays(L) {
  // agua del raudal
  if (G.water > 0 && !raudal3()) {
    const top = GY - 20 * G.water;
    ctx.fillStyle = 'rgba(110,95,70,.78)'; ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 20) ctx.lineTo(x, top + Math.sin(G.t * 8 + x * .05) * 3);
    ctx.lineTo(W, H); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 8; i++) ctx.fillRect(((i * 97 - G.t * 260) % W + W) % W, top + 4, 22, 2);
  }
  if (G.rain > 0) lluvia3(G.rain);
  const n = nightAmt();
  if (L.C.apagon) oscuro6(L);
  else if (n > 0) {
    const P = G.p, px = P.x - G.camX, g = ctx.createRadialGradient(px, P.y - 30, 40, px, P.y - 30, 280);
    g.addColorStop(0, 'rgba(5,8,30,0)'); g.addColorStop(1, 'rgba(5,8,30,' + n + ')'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (!sinLuz() && !L.C.candiles) farolesLuz(Math.round(G.camX), n);
  luces6(L); clima7(L);
  if (L.C.heat || L.C.sol) { ctx.fillStyle = L.C.sol ? 'rgba(255,240,150,.12)' : 'rgba(255,140,40,.1)'; ctx.fillRect(0, 0, W, H); }
  if (G.fog > 0) polvo3(Math.min(1, G.fog / 2.6));
  if (G.wind > 0) viento3();
  if (G.ev.some(e => (e.k === 'balacera' || e.k === 'petardos') && e.t < 3.6)) { const a = .25 + Math.sin(G.t * 20) * .15; ctx.strokeStyle = 'rgba(255,0,0,' + a + ')'; ctx.lineWidth = 16; ctx.strokeRect(0, 0, W, H); }
  if (G.invert > 0) { ctx.strokeStyle = 'rgba(46,125,50,.5)'; ctx.lineWidth = 8; ctx.setLineDash([16, 10]); ctx.strokeRect(4, 4, W - 8, H - 8); ctx.setLineDash([]); txt('🔄 CONTROLES AL REVÉS ' + G.invert.toFixed(1), W / 2, H - 18, 11, '#fff', 'center', true, '#000'); }
}

function bar(x, y, w, h, v, col, bg = 'rgba(0,0,0,.45)') { ctx.fillStyle = bg; rr(x, y, w, h, h / 2); ctx.fill(); ctx.fillStyle = col; if (v > 0) { rr(x, y, Math.max(h, w * v), h, h / 2); ctx.fill(); } }
function drawHUD() {
  const P = G.p, C = G.C, L = G.L;
  ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(6, 6, 196, 56, 10); ctx.fill();
  // chipas = vidas
  for (let i = 0; i < Math.max(P.lives, C.lives); i++) {
    const x = 20 + i * 20, y = 20; ctx.lineWidth = 4.5; ctx.strokeStyle = i < P.lives ? '#e0a83c' : 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.stroke();
  }
  txt('⚡', 16, 42, 11);
  const ev = P.en / C.energy, fl = P.en <= 0 && Math.floor(G.t * 6) % 2;
  bar(26, 37, 116 * C.energy / 100, 10, ev, fl ? '#ff1744' : ev < .3 ? '#ff7043' : '#76ff03');
  if (L.C.heat || L.C.sol) txt('🔥', 150, 42, 11);
  txt('₲ ' + fmt(P.coins), 196, 20, 12, '#ffe082', 'right');
  // reloj
  const m = Math.floor(G.clock), hh = Math.floor(m / 60) % 24, mm = m % 60;
  ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(W / 2 - 60, 6, 120, 34, 10); ctx.fill();
  txt('🕗 ' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'), W / 2, 17, 12, m >= 24 * 60 ? '#ff5252' : '#fff');
  txt(L.C.name + ' · ' + (L.C.dia || historia(G.i).dia), W / 2, 31, L.C.name.length > 25 ? 6 : L.C.name.length > 17 ? 7 : 9, '#cfd8dc');
  bar(W / 2 - 50, 42, 100, 4, P.x / L.goal, '#f2c14e');
  if (L.C0) for (const q of L.tr) if (q) { ctx.fillStyle = P.x >= q ? '#fff' : 'rgba(255,255,255,.55)'; ctx.fillRect(W / 2 - 50.7 + 100 * q / L.goal, 40, 1.6, 8); }
  // estados a la derecha
  let y = 54; const st = (t) => { txt(t, W - 10, y, 10, '#fff', 'right', true, '#000'); y += 15; };
  if (P.food.length) st((P.food.map(f => f === 'emp' ? '🥟' : '🍖').join('')) + ' mochila');
  if (P.dash) st('💨 dash x' + P.dash);
  if (P.shield > 0) st('🛡️ escudo ' + P.shield.toFixed(0) + 's');
  if (P.frut > 0) st('🍓 modo azúcar ' + P.frut.toFixed(0) + 's');
  if (P.pila > 0) st('🔦 linterna ' + P.pila.toFixed(0) + 's');
  if (P.boost > 0) st('🧉 chimarrão ' + P.boost.toFixed(0) + 's');
  if (L.C.encargo) st((G.encargo ? '✅ ' : '⬜ ') + ENCARGO[L.C.encargo].e + ' encargo');
  if (L.C.inund) st('🐾 rescates ' + G.resc + '/4');
  if (P.hidden) txt('🤫 ESCONDIDO — tocá ⤵ o movete para salir', W / 2, H - 40, 11, '#fff', 'center', true, '#000');
  // mensajes
  if (G.msg && G.t - G.msg.t0 < G.msg.d) { const a = Math.min(1, (G.msg.d - (G.t - G.msg.t0)) * 3); ctx.globalAlpha = a; ctx.font = '800 12px system-ui'; const w = ctx.measureText(G.msg.t).width + 24; ctx.fillStyle = 'rgba(0,0,0,.6)'; rr(W / 2 - w / 2, 66, w, 24, 12); ctx.fill(); txt(G.msg.t, W / 2, 78, 12); ctx.globalAlpha = 1; }
  if (G.banner && G.t - G.banner.t0 < G.banner.d) { ctx.font = '900 15px system-ui'; const w = Math.min(W - 20, ctx.measureText(G.banner.t).width + 30); ctx.fillStyle = G.banner.col; rr(W / 2 - w / 2, 108, w, 34, 10); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); txt(G.banner.t, W / 2, 125, 15); }
}

function render() {
  ctx.setTransform(KS, 0, 0, KS, 0, 0);
  if (!G) { drawMenuBg(); return; }
  const L = G.L, P = G.p;
  let sx = 0, sy = 0; if (G.shake > 0) { sx = (Math.random() - .5) * 8; sy = (Math.random() - .5) * 8; }
  ctx.save(); ctx.translate(sx, sy);
  const cam = Math.round(G.camX);
  drawWorld(L, cam, P);
  ctx.save(); ctx.translate(-cam, 0);
  for (const it of L.items) if (!it.got && it.x > cam - 40 && it.x < cam + W + 40) drawItem(it);
  for (const e of L.ents) if (!e.dead && e.x > cam - 200 && e.x < cam + W + 200) drawEnt(e);
  drawPlayer();
  if (P.hidden) drawHide(P.hidden, P);
  for (const s of G.shots) { ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.r); if (!pone('o_chancla', 0, 6)) { ctx.fillStyle = '#ff4081'; rr(-8, -3, 16, 6, 3); ctx.fill(); } ctx.restore(); }
  for (const z of L.zones) if (z.t === 'agua' && z.x2 > cam - 20 && z.x1 < cam + W + 20 && !charcoZona(z)) {
    ctx.fillStyle = 'rgba(124,104,72,.8)'; ctx.beginPath(); ctx.moveTo(z.x1, GY + 1); ctx.lineTo(z.x1 + 12, GY - 12); for (let x = z.x1 + 12; x <= z.x2 - 12; x += 12) ctx.lineTo(x, GY - 12 + Math.sin(x * .07 + G.t * 3) * 1.8); ctx.lineTo(z.x2, GY + 1); ctx.lineTo(z.x2, GY + 14); ctx.lineTo(z.x1, GY + 14); ctx.fill();
    ctx.fillStyle = z.fuerte ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.3)'; const an = z.x2 - z.x1 - 60; for (let i = 0; i < 6; i++) { const q = z.x2 - 20 - ((i * an / 6 + G.t * (z.fuerte ? 150 : 24)) % an); ctx.fillRect(q - 20, GY - 7 + (i % 3) * 6, z.fuerte ? 26 : 16, 2); }
    if (z.fuerte) txt('« « CORRENTADA', (z.x1 + z.x2) / 2, GY - 100, 10, '#fff', 'center', true, '#5d4a2c');
  }
  for (const z of L.zones) if (z.t === 'cable' && faseCable(z)) {
    if (escena('o_poste')) { if (faseCable(z) === 2) for (let k = 0; k < 4; k++) chispa(z.x1 + 8 + hash(k + Math.floor(G.t * 9) * 5) * (z.x2 - z.x1 - 16), GY - 9, 22, 3); continue; }
    const fu = faseCable(z) === 2; ctx.strokeStyle = fu ? '#fff59d' : 'rgba(255,245,157,.5)'; ctx.lineWidth = fu ? 2.5 : 1.5; ctx.beginPath();
    for (let k = 0; k < (fu ? 5 : 2); k++) { let q = z.x1 + 4 + Math.random() * (z.x2 - z.x1 - 40), y = GY - 10; ctx.moveTo(q, y); for (let j = 0; j < 4; j++) { q += 9; y = GY - 6 - Math.random() * 18; ctx.lineTo(q, y); } } ctx.stroke();
  }
  drawBoss(L);
  for (const p of G.parts) { ctx.globalAlpha = clamp(p.life, 0, 1); if (p.t) txt(p.t, p.x, p.y, p.t.length < 3 ? 22 : 11, p.col, 'center', true, '#000'); else { ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, 1 + 2.2 * clamp(p.life * 1.6, 0, 1), 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(p.x, p.y - 1.6, 1.4, 1.4); } ctx.globalAlpha = 1; }
  ctx.restore();
  drawOverlays(L);
  luzFinal(L, nightAmt());
  ctx.restore();
  drawHUD();
  if (G.state === 'pause') { ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(0, 0, W, H); }
}

let menuT = 0;
function drawMenuBg() {
  menuT += 1 / 60;
  const L = menuL || (menuL = genLevel(0));
  const cam = (menuT * 60) % (L.len - W - 400);
  const fake = { x: -999, y: GY, hidden: null, ground: true };
  const keep = G; G = { t: menuT, C: CHARS.trabajador, p: fake, L, ev: [], boss: {} };
  drawWorld(L, cam, fake);
  ctx.save(); ctx.translate(-cam, 0);
  for (const e of L.ents) if (e.x > cam - 100 && e.x < cam + W + 100) drawEnt(e);
  ctx.restore();
  const lk = LOOKS[S.char || 'trabajador'];
  drawPerson(W * .33, GY, lk, { face: 1, moving: true, ph: menuT * 9 });
  luzFinal(L, 0);
  G = keep;
  ctx.fillStyle = 'rgba(10,5,25,.2)'; ctx.fillRect(0, 0, W, H);
}
let menuL = null;

/* ====================== BUCLE ====================== */
let last = performance.now();
function loop(now) {
  medirRitmo(now - last);
  const dt = Math.min(.033, (now - last) / 1000); last = now;
  if (G && G.state === 'play') update(dt);
  else for (const k in PR) PR[k] = 0;
  render();
  syncCtl();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/* ====================== CONTROLES ====================== */
const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ShiftLeft: 'run', ShiftRight: 'run', KeyK: 'run',
  ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', ArrowDown: 'down', KeyS: 'down', KeyJ: 'dash', KeyE: 'eat', KeyF: 'throw' };
function press(k, on) {
  if (k in K) { if (on && !K[k] && (k === 'jump' || k === 'down')) PR[k] = 1; K[k] = on ? 1 : 0; }
  else if (on) PR[k] = 1;
}
addEventListener('keydown', e => {
  if (e.code === 'Escape' || e.code === 'KeyP') { togglePause(); return; }
  const k = KEYMAP[e.code]; if (!k) return;
  e.preventDefault(); if (!e.repeat) press(k, true); else if (k in K) K[k] = 1;
});
addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k && k in K) K[k] = 0; });
document.querySelectorAll('#ctl .b').forEach(b => {
  const k = b.dataset.k, ids = new Set();
  const down = e => { e.preventDefault(); ac(); ids.add(e.pointerId); try { b.setPointerCapture(e.pointerId); } catch (_) {} b.classList.add('on'); press(k, true); };
  const up = e => { ids.delete(e.pointerId); if (!ids.size) { b.classList.remove('on'); if (k in K) K[k] = 0; } };
  b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
  b.addEventListener('contextmenu', e => e.preventDefault());
});
function setCtl(on) {
  $('#ctl').classList.toggle('on', on && isTouch); $('#pausa').classList.toggle('on', on);
  document.body.classList.toggle('jugando', on);
  if (!on) for (const k in K) K[k] = 0;
}
function syncCtl() {
  if (!G || !G.p || !G.C) return;
  const P = G.p;
  $('#bThrow').classList.toggle('hide', !G.C.chancla);
  $('#nEat').textContent = P.food.length; $('#bEat').classList.toggle('off', !P.food.length);
  $('#nDash').textContent = P.dash; $('#bDash').classList.toggle('off', !P.dash);
}
$('#pausa').onclick = togglePause;
function togglePause() {
  if (!G) return;
  if (G.state === 'play') { G.state = 'pause'; setCtl(false); $('#pausa').classList.add('on'); showPause(); }
  else if (G.state === 'pause') { G.state = 'play'; showScreen(null); setCtl(true); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden && G && G.state === 'play') togglePause(); });

/* ====================== PANTALLAS ====================== */
function showScreen(html) {
  const s = $('#scr');
  if (html == null) { s.classList.remove('on'); s.innerHTML = ''; return; }
  s.innerHTML = '<div class="box">' + html + '</div>'; s.classList.add('on'); s.scrollTop = 0;
}
function goFull() {
  if (!isTouch) return;
  try { const d = document.documentElement; (d.requestFullscreen || d.webkitRequestFullscreen).call(d).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } catch (e) {}
}

function showTitle() {
  G = null; setCtl(false); speechSynthesis && speechSynthesis.cancel();
  showScreen(`
    <div style="text-align:center">
      <div style="font-size:13px;font-weight:800;color:#d52b1e;letter-spacing:2px">SOBREVIVENCIA NACIONAL</div>
      <h1>Odisea <span>Paraguaya</span></h1>
      <p class="sub">Es 24 de diciembre. Estás en el centro de Asunción, te queda 12% de batería y la abuela te espera en Pedro Juan para la Nochebuena. Cruzá 40 niveles corriendo, saltando baches y escondiéndote de motochorros… y después volvé para el Año Nuevo, que la abuela siempre se olvida de algo.</p>
    </div>
    <button class="btn r" onclick="showChars()">▶ Jugar</button>
    <div class="flex"><button class="btn" onclick="showHelp()">📖 Cómo se juega</button><button class="btn gr" onclick="toggleSound()">${S.sound ? '🔊 Sonido: sí' : '🔇 Sonido: no'}</button></div>`);
}
function toggleSound() { S.sound = !S.sound; save(); showTitle(); }

function showHelp() {
  showScreen(`<h2>📖 Cómo se juega</h2>
    <ul class="ay">
      <li><b>Objetivo:</b> llegar a la parada del final de cada ciudad sin perder todas tus <b>chipas</b> (vidas). La última ciudad termina en la casa de la abuela.</li>
      <li><b>Moverse:</b> ◀ ▶ ${isTouch ? '' : '(<kbd>←</kbd> <kbd>→</kbd> o <kbd>A</kbd> <kbd>D</kbd>)'}. <b>Correr:</b> mantené 🏃 ${isTouch ? '' : '(<kbd>Shift</kbd>)'}: gasta energía ⚡.</li>
      <li><b>Saltar:</b> ⤴ ${isTouch ? '' : '(<kbd>Espacio</kbd> o <kbd>↑</kbd>)'}. Los súper baches solo se pasan saltando mientras corrés.</li>
      <li><b>Esconderse:</b> parate en una parada, despensa, basurero o rueda y tocá ⤵ ${isTouch ? '' : '(<kbd>↓</kbd>)'}. Sirve contra motochorros, camionetas, balaceras y el raudal (en la parada).</li>
      <li><b>Energía:</b> si llega a cero no podés correr. Recargá con 🧉 tereré, 🥟 empanada o 🍖 asadito. Lo que sobra va a la mochila: tocá COMER ${isTouch ? '' : '(<kbd>E</kbd>)'}.</li>
      <li><b>Bebidas frías</b> 🥤🍺: te dan un DASH ${isTouch ? '' : '(<kbd>J</kbd>)'}, un impulso rápido para escapar o saltar lejos.</li>
      <li><b>Monedas de ₲1.000:</b> para pagarle al limpiavidrios o comprar empanadas.</li>
      <li><b>Yuyera</b> 🧉 en la mitad de cada ciudad: es el punto de control. Si perdés todas las chipas, podés volver desde ahí.</li>
      <li><b>Jefe:</b> al final de cada ciudad algo te persigue. ¡Corré hasta la parada!</li>
      <li><b>Encargos de la abuela:</b> en Navidad 🍓 en Areguá, 📺 en Ciudad del Este y 🧉 en Encarnación. Para Año Nuevo 🎸 Villarrica, 🕯️ Caacupé, 🍓 Areguá otra vez, 🧳 Luque otra vez y 🧶 Itauguá. Para Reyes 🌾 Paraguarí, 🐟 Pilar, 👞 Atyrá y 📺 Ciudad del Este otra vez. En la crecida son donaciones: 💧 Concepción, 🧣 Rosario, 💊 Asunción, 🧺 Alberdi y 🧸 Pilar. En el Acto 6: 📁 Asunción, 📻 San Lorenzo, 🪶 Encarnación, ✏️ Capiatá, 🧀 San Ignacio y 🥣 San Juan. En el Acto 7: 🧥 Caazapá, 🧿 Yaguarón, 🏆 Mariscal Estigarribia, 💙 la Ruta PY02 y 🎁 la última corrida. De ellos depende cada final.</li>
      <li><b>Agacharse:</b> mantené ⤵ ${isTouch ? '' : '(<kbd>↓</kbd>)'} lejos de un escondite para pasar por debajo de los ñandutíes colgados y las nubes de mosquitos.</li>
      <li><b>La crecida (Acto 5):</b> en el agua caminás más lento. Rescatá a las 4 mascotas 🐾 de cada ciudad saltando a los techos.</li>
      <li><b>El año sigue (Acto 6):</b> los manifestantes te abren paso si esperás, los cortes se cruzan con el cartel verde, las brasas se pasan corriendo y en el apagón te guían los puntitos naranjas, las linternas 🔦 y los relámpagos.</li>
      <li><b>La última vuelta (Acto 7):</b> la helada resbala, las luces malas se pasan por abajo y los autos del rally se esquivan escondido ⤵. Los dos últimos niveles son largos: van por etapas y guardan tu partida varias veces.</li>
      ${isTouch ? '' : '<li>Señora: chancla con <kbd>F</kbd>. Pausa: <kbd>P</kbd> o <kbd>Esc</kbd>.</li>'}
    </ul>
    <button class="btn" onclick="showTitle()">← Volver</button>`);
}

function showChars() {
  ac();
  showScreen(`<h2>👤 Elegí tu personaje</h2><p class="sub">Cada uno tiene ventajas y desventajas para sobrevivir al día a día.</p>
    <div class="chars">${CHAR_ORDER.map(k => { const c = CHARS[k]; return `<div class="ch ${S.char === k ? 'sel' : ''}" data-k="${k}">
      <canvas width="70" height="100" data-p="${k}" style="width:56px;height:80px"></canvas>
      <div><b>${c.name}</b><i>${c.apodo}</i><div>⭐ ${c.hab}</div><div>👍 ${c.ven}</div><div>👎 ${c.des}</div>
      <div class="st">🥯 ${c.lives} vidas · ⚡ ${c.energy} · ₲${fmt(c.coins)}</div></div></div>`; }).join('')}</div>
    <button class="btn r" id="bOk" ${S.char ? '' : 'disabled'}>Seguir ▶</button>
    <button class="btn gr" onclick="showTitle()">← Volver</button>`);
  const caras = () => document.querySelectorAll('.ch canvas').forEach(c => {
    const keep = ctx; ctx = c.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height);   // drawPerson dibuja sobre ctx: un momento usamos el canvas chiquito
    ctx.setTransform(1.4, 0, 0, 1.4, 0, 0); drawPerson(25, 66, LOOKS[c.dataset.p], { face: 1 }); ctx = keep;
  });
  caras(); ARTE.alCargar = caras;
  document.querySelectorAll('.ch').forEach(d => d.onclick = () => { S.char = d.dataset.k; save(); document.querySelectorAll('.ch').forEach(o => o.classList.toggle('sel', o === d)); $('#bOk').disabled = false; });
  $('#bOk').onclick = () => { goFull(); showMap(); };
}

function showMap() {
  const lv = (i) => { const C = LEVELS[i], lock = i + 1 > S.unlocked, enc = C.encargo ? (S.enc[C.id] ? ' ✅' + ENCARGO[C.encargo].e : ' ⬜' + ENCARGO[C.encargo].e) : '';
    return `<button class="lv ${lock ? 'lock' : ''}" ${lock ? 'disabled' : `onclick="showAudio(${i})"`}><span class="num">${lock ? '🔒' : i + 1}</span><span class="t"><b>${C.name}${enc}</b><small>${C.sub}</small></span>${i + 1 < S.unlocked ? '✔️' : ''}</button>`; };
  showScreen(`<h2>🗺️ El camino a lo de Ña Chola</h2><p class="sub">Jugás con <b>${CHARS[S.char].name}</b>. <a href="#" onclick="showChars();return false">Cambiar</a></p>
    <div class="acto">ACTO 1 · EL GRAN ASUNCIÓN</div>${[0, 1, 2, 3, 4, 5].map(lv).join('')}
    <div class="acto">ACTO 2 · EL PARAGUAY PROFUNDO</div>${[6, 7, 8].map(lv).join('')}
    <div class="acto">ACTO 3 · RUMBO AL AÑO NUEVO</div>${LEVELS.map((_, i) => i).filter(i => i >= ACT3 && i < ACT4).map(lv).join('')}
    <div class="acto">ACTO 4 · LA NOCHE DE REYES</div>${LEVELS.map((_, i) => i).filter(i => i >= ACT4 && i < ACT5).map(lv).join('')}
    <div class="acto">ACTO 5 · LA CRECIDA DEL RÍO</div>${LEVELS.map((_, i) => i).filter(i => i >= ACT5 && i < ACT6).map(lv).join('')}
    <div class="acto">ACTO 6 · EL AÑO SIGUE</div>${LEVELS.map((_, i) => i).filter(i => i >= ACT6 && i < ACT7).map(lv).join('')}
    <div class="acto">ACTO 7 · LA ÚLTIMA VUELTA</div>${LEVELS.map((_, i) => i).filter(i => i >= ACT7).map(lv).join('')}
    <button class="btn gr" onclick="showTitle()">← Inicio</button>`);
}

function speak(t) {
  try {
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t);
    const v = speechSynthesis.getVoices().filter(v => /^es/i.test(v.lang)); u.voice = v.find(v => /PY|AR|419|MX|US/i.test(v.lang)) || v[0] || null;
    u.lang = (u.voice && u.voice.lang) || 'es-ES'; u.pitch = 1.25; u.rate = .95; speechSynthesis.speak(u);
  } catch (e) {}
}
function showAudio(i) {
  const C = LEVELS[i];
  showScreen(`${C.acto ? `<div class="tip" style="background:#1b2a5a;color:#fff;margin:0 0 12px">${C.inund ? '❤️' : C.dia ? '📅' : '🚌💤'} ${C.acto}</div>` : ''}
    <div class="wa"><div class="hd"><div class="av">👵</div><div><b>Ña Chola (abuela)</b><small>en línea</small></div></div>
    <div class="bub"><div class="aud"><button onclick="speak(LEVELS[${i}].audio)">▶</button><div class="wave"></div><small style="color:#8696a0">0:${String(8 + C.audio.length % 20).padStart(2, '0')}</small></div>
    <div class="tr">“${C.audio}”</div></div></div>
    <h2 style="margin-top:14px">Nivel ${i + 1}: ${C.name}</h2><p class="sub">${C.sub}</p>
    <div class="tip">💡 ${C.tip}</div>
    <button class="btn r" onclick="speechSynthesis.cancel();startLevel(${i})">¡Vamos! ▶</button>
    <button class="btn gr" onclick="speechSynthesis.cancel();showMap()">← Mapa</button>`);
}

function showPause() {
  showScreen(`<h2>⏸ Pausa</h2><p class="sub">${G.L.C.name} · ${CHARS[S.char].name}</p>
    <button class="btn r" onclick="togglePause()">▶ Seguir</button>
    <button class="btn" onclick="startLevel(${G.i})">↻ Empezar la ciudad de nuevo</button>
    <button class="btn gr" onclick="G=null;showMap()">🗺️ Mapa</button>`);
}
function showDead() {
  const hasCp = G.cp > 0;
  showScreen(`<div style="text-align:center;font-size:54px">🥯💔</div><h2 style="text-align:center">Te quedaste sin chipas</h2>
    <p class="sub" style="text-align:center">${G.msg ? G.msg.t : ''}</p>
    ${hasCp ? `<button class="btn g" onclick="startLevel(${G.i},true)">🧉 Volver desde la yuyera</button>` : ''}
    <button class="btn r" onclick="startLevel(${G.i})">↻ Empezar ${G.L.C.name} de nuevo</button>
    <button class="btn gr" onclick="G=null;showMap()">🗺️ Mapa</button>`);
}
function winLevel() {
  G.state = 'win'; setCtl(false); sfx('win');
  if (G.L.C.apagon) { G.luzV = performance.now(); ARTE.cache.clear(); bannerOn('💡 ¡VOLVIÓ LA LUZ!', 5, '#c98a00'); }
  const i = G.i, C = LEVELS[i];
  S.unlocked = Math.max(S.unlocked, i + 2);
  if (i + 1 < historia(i).a) S.clockAt[i + 1] = Math.floor(G.clock);   // cada historia arranca otro día, con su propia hora
  if (C.encargo && G.encargo) S.enc[C.id] = true;
  if (C.inund) S.resc = Object.assign({}, S.resc, { [C.id]: Math.max(G.resc, (S.resc || {})[C.id] || 0) });
  save();
  const m = Math.floor(G.clock), hh = String(Math.floor(m / 60) % 24).padStart(2, '0'), mm = String(m % 60).padStart(2, '0');
  if (i === historia(i).a - 1) { setTimeout(showEnding, 900); return; }
  setTimeout(() => showScreen(`<div style="text-align:center;font-size:50px">${C.inund ? '🚤❤️' : '🚌✨'}</div><h2 style="text-align:center">${C.inund ? '¡Gracias por ayudar en ' + C.name.replace(' (crecida)', '') : '¡Saliste vivo de ' + C.name}!</h2>
    <div class="res"><div>🕗<b>${hh}:${mm}</b>hora</div><div>🥯<b>${G.p.lives}</b>chipas</div><div>⏱️<b>${Math.round(G.t)} s</b>tardaste</div><div>₲<b>${fmt(G.p.coins)}</b>en el bolsillo</div></div>
    ${C.inund ? `<div class="tip">🐾 Rescataste ${G.resc} de 4 mascotas</div>` : ''}
    ${C.encargo ? `<div class="tip">${G.encargo ? '✅ Conseguiste ' + ENCARGO[C.encargo].n + ' ' + ENCARGO[C.encargo].e : '⬜ No conseguiste ' + ENCARGO[C.encargo].n + '. Podés volver a esta ciudad desde el mapa para buscarlo.'}</div>` : ''}
    <button class="btn r" onclick="showAudio(${i + 1})">Siguiente: ${LEVELS[i + 1].name} ▶</button>
    <button class="btn gr" onclick="G=null;showMap()">🗺️ Mapa</button>`), 900);
}
function showEnding() {
  const h = historia(G.i), sig = h.a < LEVELS.length ? h.a : 0, m = Math.floor(G.clock), late = m >= 24 * 60;
  const lv = LEVELS.filter((l, i) => l.encargo && i >= h.de && i < h.a);
  const falt = lv.filter(l => !S.enc[l.id]).map(l => l.encargo);
  const hh = String(Math.floor(m / 60) % 24).padStart(2, '0'), mm = String(m % 60).padStart(2, '0');
  let em, tit, body;
  if (h.de === ACT7) {
    if (falt.length) { em = '🎄😅'; tit = '¡Llegaste a la Nochebuena!'; body = 'Cruzaste todo el país, pero te faltó ' + falt.map(k => ENCARGO[k].n + ' ' + ENCARGO[k].e).join(', ') + '. Ña Chola te sirve igual el plato más grande: “Lo demás lo buscás mañana, che memby.” Podés volver a esas ciudades desde el mapa.'; }
    else { em = '🎄👵🏆'; tit = '¡Completaste la Odisea Paraguaya!'; body = 'Un año entero, cuarenta niveles y ningún encargo olvidado. Está el pesebre con flor de coco, la sopa paraguaya y toda la gente del camino: el limpiavidrios, los peregrinos, la comparsa y los ahorristas. Ña Chola te abraza fuerte: “Ahora sí, che memby. Llegaste a casa.”'; }
  } else if (h.de === ACT6) {
    if (falt.length) { em = '🌽😅'; tit = 'Llegaste al patio de Ña Chola'; body = 'La fiesta está linda, pero te faltó ' + falt.map(k => ENCARGO[k].n + ' ' + ENCARGO[k].e).join(', ') + '. “Bueno, por lo menos trajiste hambre”, dice la abuela. Volvé a esas ciudades desde el mapa para conseguirlo.'; }
    else { em = '🔥🌽👵'; tit = '¡San Juan dice que sí!'; body = 'Trajiste todo. Hay mbeju, chipa y polca, y el patio está lleno: los vecinos, los de la comparsa y los ahorristas de la marcha. Ña Chola todavía espera que le devuelvan toda su plata, pero levanta el vaso y dice: “Lo que uno junta de verdad está acá, che memby.”'; }
    body += '<br><br><small>El nivel de ueno es un cuento hecho con cariño por los ahorristas que siguen reclamando lo suyo. Y en la vida real, no juegues con brasas ni con fuego.</small>';
  } else if (h.de === ACT5) {
    const re = LEVELS.slice(ACT5, ACT6).reduce((q, l) => q + ((S.resc || {})[l.id] || 0), 0), tot = (ACT6 - ACT5) * 4;
    if (falt.length) { em = '🤝🍲'; tit = 'Llegaste al albergue'; body = 'Te reciben con un plato caliente. Todavía hace falta conseguir ' + falt.map(k => ENCARGO[k].n + ' ' + ENCARGO[k].e).join(', ') + '. Podés volver a esas ciudades desde el mapa: toda ayuda suma.'; }
    else { em = '❤️🤝👵'; tit = '¡Llegó toda la ayuda!'; body = 'El agua, las frazadas, los remedios, los víveres y los juguetes ya están en el albergue. Ña Chola deja el cucharón y te abraza largo: “Ahora sí llegaste a tiempo, che memby.”'; }
    body += `<br><br>🐾 Mascotas rescatadas: <b>${re} de ${tot}</b>${re === tot ? '. ¡Todas a salvo!' : ''}<br><br><small>Este acto es un homenaje a las familias afectadas por la crecida y a quienes las ayudan. En la vida real no cruces calles inundadas, alejate de los cables caídos y seguí las indicaciones de Emergencia Nacional y los bomberos.</small>`;
  } else if (h.de === ACT4) {
    if (late) { em = '🐪💨'; tit = 'Llegaste a las ' + hh + ':' + mm + '…'; body = 'Los Reyes ya pasaron. Te dejaron un solo zapato, y ni siquiera es tuyo. Ña Chola suspira: “Hasta los camellos llegaron antes que vos, che memby.”'; }
    else if (falt.length) { em = '👑😑'; tit = 'Llegaste… pero te faltó algo'; body = 'Te faltó ' + falt.map(k => ENCARGO[k].n + ' ' + ENCARGO[k].e).join(', ') + '. Los Reyes te dejaron un par de medias (3 por 10.000). Volvé a esas ciudades desde el mapa para conseguirlo.'; }
    else { em = '👑🥁🐪'; tit = '¡Llegaste a las ' + hh + ':' + mm + '!'; body = 'Con el pasto, el surubí, los zapatos y un tele que prende de verdad. Suenan los tambores de Kamba Kua, los camellos comen contentos y en tus zapatos nuevos aparece un regalo: una almohada de viaje. Ña Chola se ríe: “Para que por lo menos duermas cómodo en el colectivo.” ¡Feliz día de Reyes! ✨'; }
  } else if (h.de === 0) {
    if (late) { em = '🌙🥖'; tit = 'Llegaste a las ' + hh + ':' + mm + '…'; body = 'Ya se comieron toda la sopa paraguaya. Ña Chola te guardó la chipa dura de ayer. “La próxima salí más temprano, che memby.”'; }
    else if (falt.length) { em = '☕😑'; tit = 'Llegaste… pero te faltó algo'; body = 'Te faltó traer ' + falt.map(k => ENCARGO[k].n + ' ' + ENCARGO[k].e).join(' y ') + '. Ña Chola te mira, suspira y te sirve solamente cocido. Volvé a esas ciudades desde el mapa para conseguirlo.'; }
    else { em = '🎄👵🤗'; tit = '¡Llegaste a las ' + hh + ':' + mm + '!'; body = 'Con las frutillas, el tele y el termo. Toda la familia te recibe con un abrazo y sopa paraguaya. Ña Chola te dice: “¿Y por qué tardaste tanto, che memby?” ¡Feliz Navidad! 🎆'; }
  } else {
    if (late) { em = '🥂😬'; tit = 'Llegaste a las ' + hh + ':' + mm + '…'; body = 'Ya brindaron sin vos. El tío Ramón está cantando polcas y la abuela te sirve sidra tibia. “Feliz año igual, che memby… el año que viene salí antes.”'; }
    else if (falt.length) { em = '🍾😑'; tit = 'Llegaste… pero te olvidaste algo'; body = 'Te faltó ' + falt.map(k => ENCARGO[k].n + ' ' + ENCARGO[k].e).join(', ') + '. Brindan igual, pero la tía Rosa te mira feo toda la noche. Volvé a esas ciudades desde el mapa para conseguirlo.'; }
    else { em = '🎆🥂👵'; tit = '¡Llegaste a las ' + hh + ':' + mm + '!'; body = 'Con la guitarra, la vela, el clericó, la valija y el mantel de ñandutí. Suenan las doce, el tío Ramón toca una polca y Ña Chola te abraza: “Este año, ¿vas a llegar temprano a algún lado?” ¡Feliz Año Nuevo! 🎇'; }
  }
  showScreen(`<div style="text-align:center;font-size:56px">${em}</div><h2 style="text-align:center">${tit}</h2><p style="text-align:center">${body}</p>
    <p class="sub" style="text-align:center">Personaje: ${CHARS[S.char].name} · Chipas al final: ${G.p.lives}</p>
    ${sig ? `<button class="btn r" onclick="showAudio(${sig})">Seguir: ${historia(sig).boton} ▶</button>` : ''}
    <button class="btn ${sig ? 'gr' : 'r'}" onclick="G=null;showMap()">🗺️ Volver al mapa</button>
    <button class="btn gr" onclick="showTitle()">Inicio</button>`);
}

showTitle();
