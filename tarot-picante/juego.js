/* =====================================================================
   Tarot Picante: tarot de broma para mayores de 18.
   Baraja española (oros, copas, espadas y bastos, del 1 al 12).
   El número da los días o la cantidad, el palo el tono, y el color de la
   ropa interior y la edad agregan un comentario. Todo en broma.
   ===================================================================== */
(function(){
'use strict';
const $ = s => document.querySelector(s);
// La tirada sale de una "semilla": con el mismo nombre, la misma ropa interior y la misma edad,
// el mismo día (hora de Paraguay) las cartas dicen lo mismo. Al día siguiente cambian.
let rnd = Math.random;
const azar = a => a[Math.floor(rnd() * a.length)];
const azarVisual = a => a[Math.floor(Math.random() * a.length)];
const diaPY = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const normal = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
function semilla(t){ let h = 2166136261; for(let i = 0; i < t.length; i++){ h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function generador(a){ return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- la baraja ---------- */
const PALOS = {
  oros:    {n:'Oros',    tono:'plata y regalos'},
  copas:   {n:'Copas',   tono:'amor y pasión'},
  espadas: {n:'Espadas', tono:'sequía y cortes'},
  bastos:  {n:'Bastos',  tono:'energía y fuego'},
};
function nombreCarta(num, palo){
  const p = PALOS[palo].n;
  if(num === 1) return 'el As de ' + p;
  if(num === 10) return 'la Sota de ' + p;
  if(num === 11) return 'el Caballo de ' + p;
  if(num === 12) return 'el Rey de ' + p;
  return 'el ' + num + ' de ' + p;
}
const corto = (num, palo) => nombreCarta(num, palo).replace(/^(el|la) /, '');

/* ---------- palabras que cambian con el número (1 día / 2 días) ---------- */
const PL = {
  días:['día','días'], noches:['noche','noches'], veces:['vez','veces'], copas:['copa','copas'], colchones:['colchón','colchones'],
  semanas:['semana','semanas'], capítulos:['capítulo','capítulos'], conversaciones:['conversación','conversaciones'], meses:['mes','meses'],
  citas:['cita','citas'], platos:['plato','platos'], regalos:['regalo','regalos'], personas:['persona','personas'], mensajes:['mensaje','mensajes'],
  sueldos:['sueldo','sueldos'], cenas:['cena','cenas'], años:['año','años'], monedas:['moneda','monedas'], rondas:['ronda','rondas'],
  lamparitas:['lamparita','lamparitas'], estiramientos:['estiramiento','estiramientos'], horas:['hora','horas'], patas:['pata','patas'],
  minutos:['minuto','minutos'], besos:['beso','besos'], vecinos:['vecino','vecinos'],
};

/* ---------- los significados (del 1 al 9), por palo y por posición ---------- */
const T = {
  copas: {
    futuro: [
      '{N}, {carta} lo dice clarito: en {n} {días} vas a tener relaciones. Andá cambiando las sábanas.',
      'En {n} {días} alguien te va a invitar "a tomar algo"… y los dos saben que no va a ser solo algo.',
      '{Se viene|Se vienen} {n} {noches} de pasión. Tomá vitaminas y avisá en el trabajo que vas a llegar con sueño.',
      'La copa rebalsa: {n} {veces} esta semana. No es una predicción, es un aviso para tu colchón.',
      'En {n} {días} vas a recibir {n} {besos} de esos que hacen olvidar hasta la contraseña del celular.',
    ],
    presente: [
      'Ahora mismo alguien está pensando en vos de una forma que no se puede contar en el almuerzo del domingo.',
      'Tenés {n} {personas} que te {mira|miran} con ganas y vos como si nada. Las cartas te ven, {N}.',
      'Estás en tu mejor momento: {n} de cada 10 personas que te cruzan hoy se dan vuelta para mirarte.',
      'El ambiente está caliente: estos días tenés {n} {veces} más ganas que de costumbre. Se nota, {N}, se nota.',
    ],
    pasado: [
      'Hace {n} {días} tuviste un momento de pasión que todavía te saca una sonrisa cuando te acordás.',
      'En tu pasado hay {n} {copas} de vino que {terminó|terminaron} en algo más. Las cartas no juzgan.',
      'Tu historial dice que alguna vez hiciste temblar {n} {colchones}. Leyenda viva.',
      'Hubo una vez, hace {n} {semanas}, en que dijiste "solo un beso"… y las cartas todavía se ríen.',
    ],
  },
  espadas: {
    futuro: [
      'Mala suerte, {N}: con {carta} no vas a tener relaciones en {n} {días}. Paciencia y agua fría.',
      'Se viene una sequía de {n} {días}. Ni el ventilador te va a querer soplar.',
      'En {n} {días} vas a estar a punto… y justo va a sonar el teléfono, llegar la suegra o cortarse la luz.',
      '{n} {veces} vas a mandar un mensaje pícaro y te van a dejar en visto. Las espadas no perdonan.',
      'Durante {n} {días} tu única relación va a ser con la almohada. Abrazala fuerte, que es fiel.',
    ],
    presente: [
      'Ahora mismo estás en modo monasterio: hace tanto que no pasa nada que tu cama ya te trata de usted.',
      'Hoy tu único romance es con el control remoto: {n} {capítulos} {seguido|seguidos} de serie y a dormir.',
      'Tenés {n} {conversaciones} {abierta que no va|abiertas que no van} a ningún lado. {Cerrala|Cerralas} o animate, {N}.',
      'En este momento la persona que te gusta piensa que sos "re buena onda". Lo siento: eso es la zona de amistad.',
    ],
    pasado: [
      'Tuviste una racha de {n} {meses} de sequía que todavía figura en el libro de los récords.',
      'En tu pasado hubo {n} {citas} {desastrosa|desastrosas}. {Incluyó|Una incluyó} mosquitos, lluvia y un "mejor otro día".',
      'Hace {n} {días} se te cortó la inspiración en el peor momento. Las cartas no dirán más, por respeto.',
      'Alguna vez dijiste "esta noche sí" y a las nueve ya estabas roncando. Pasó {n} {veces}.',
    ],
  },
  oros: {
    futuro: [
      'En {n} {días} alguien va a gastar en vos: cena, perfume o al menos un tereré con galletitas. Después se cobra en mimos.',
      'Se viene una cita de lujo: {n} {platos} y un postre que no figura en el menú, si me entendés.',
      'Vas a recibir {n} {regalos} de alguien que quiere bastante más que tu amistad.',
      'Las monedas brillan: en {n} {días} tu encanto te va a rendir más que tu sueldo.',
    ],
    presente: [
      'Ahora mismo tu atractivo vale oro: {n} {personas} {pagaría|pagarían} la cuenta solo por tu número de teléfono.',
      'Estás invirtiendo en el amor: {n} {mensajes} por día. Las cartas dicen que la ganancia viene buena.',
      'Tu billetera está flaca, pero tu encanto está en alza. Comprá ahora, {N}, que después sube.',
      'Hoy no tenés plata, pero tenés esa mirada. Con eso ya pagás la mitad de la cena.',
    ],
    pasado: [
      'En tu pasado alguien gastó {n} {sueldos} intentando conquistarte. Pobre alma.',
      'Hubo un tiempo en que pagaste {n} {cenas} {seguida|seguidas} a alguien que después "no buscaba nada serio".',
      'Hace {n} {años} hiciste tu mejor inversión: aquel beso que todavía cotiza en bolsa.',
      'Alguna vez juntaste {n} {monedas} de la alcancía para una noche especial. Las cartas lo vieron todo.',
    ],
  },
  bastos: {
    futuro: [
      'Los bastos anuncian fuego: vas a tener energía para {n} {rondas} {seguida|seguidas}. Hidratate.',
      'En {n} {días} la cama va a crujir tanto que {n} {vecinos} {va|van} a golpear la pared.',
      'Se viene un encuentro tan intenso que vas a necesitar {n} {días} para caminar normal.',
      'En {n} {días} vas a tener una noche para contar a tus amistades (sin detalles, por favor).',
    ],
    presente: [
      'Tenés tanta energía guardada que podrías prender {n} {lamparitas}. Usala bien, {N}.',
      'Hoy estás con el fuego prendido: {n} de 10 en la escala de las ganas. Cuidado con lo que escribís de noche.',
      'Ahora mismo tenés más ganas que plata a fin de mes. Y eso que no hay plata.',
      'Tu cuerpo pide acción y vos le das {n} {estiramientos} mirando el celular. No alcanza, {N}.',
    ],
    pasado: [
      'En tu pasado hubo una noche de {n} {horas} sin dormir… y no fue por estudiar.',
      'Una vez rompiste {n} {patas} de una cama. Las cartas no mienten; la cama tampoco.',
      'Hace {n} {años} tuviste la mejor racha de tu vida. Las cartas piden que vuelva.',
      'Alguna vez te dio un calambre en el momento menos indicado. Duró {n} {minutos} y fue legendario.',
    ],
  },
};

/* ---------- las figuras (sota 10, caballo 11, rey 12) ---------- */
const F = {
  10: {
    oros: ['La Sota de Oros trae un mensaje: alguien más joven que vos está ahorrando para invitarte. Y no es al cine.',
           'La Sota de Oros dice que un regalito inesperado viene con segundas intenciones. Aceptalo igual.'],
    copas: ['La Sota de Copas es puro coqueteo: te va a llegar un mensajito con un fueguito cuando menos lo esperes.',
            'La Sota de Copas anuncia una mirada larga en una fiesta. Si la devolvés, ya sabés cómo termina.'],
    espadas: ['La Sota de Espadas avisa: un ex va a escribir "hola, ¿cómo estás?" a las dos de la mañana. No contestes. O sí. Vos sabés.',
              'La Sota de Espadas trae chisme: alguien anda contando que besás bien. Las cartas confirman.'],
    bastos: ['La Sota de Bastos dice que alguien te tiene ganas y no sabe cómo decírtelo. Ayudalo: sonreí más.',
             'La Sota de Bastos llega con energía joven: alguien te va a invitar a bailar y no te va a soltar.'],
  },
  11: {
    oros: ['El Caballo de Oros: un caballero pagará por hacerte el amor… bueno, por lo menos te paga la cena, el taxi y el desayuno.',
           'El Caballo de Oros llega con la billetera abierta: alguien va a pagar lo que sea por una noche con vos. Cobrá caro, {N}.'],
    copas: ['El Caballo de Copas llega galopando: alguien romántico te va a llevar serenata… y después no te va a dejar dormir.',
            'El Caballo de Copas trae a alguien con flores en una mano y vino en la otra. Las intenciones, en la mirada.'],
    espadas: ['El Caballo de Espadas viene apurado: el próximo encuentro va a durar menos que una propaganda. Pero con mucho entusiasmo.',
              'El Caballo de Espadas pasa de largo: alguien que te gustaba se fue con otra persona. Su pérdida, {N}.'],
    bastos: ['El Caballo de Bastos: te espera una cabalgata… las cartas no aclaran si en el campo o en tu pieza.',
             'El Caballo de Bastos trae a alguien con mucho aguante. Prepará las rodillas… para bailar, claro.'],
  },
  12: {
    oros: ['El Rey de Oros: alguien con mucha plata y poco pelo te va a tirar onda. Vos decidís si es amor o jubilación anticipada.',
           'El Rey de Oros te corona: vas a vivir una noche de lujo, con sábanas de esas que patinan.'],
    copas: ['El Rey de Copas te elige: vas a ser el plato principal del deseo de alguien con mucha experiencia.',
            'El Rey de Copas brinda por vos: se viene el mejor encuentro del año. Guardá el número.'],
    espadas: ['El Rey de Espadas manda: abstinencia por decreto real. Volvé a consultar el mes que viene.',
              'El Rey de Espadas es estricto: nada de nada hasta que ordenes tu pieza. Así de simple, {N}.'],
    bastos: ['El Rey de Bastos: alguien con mucha energía quiere conquistarte. Se viene una semana movida.',
             'El Rey de Bastos enciende todo: tu próxima noche va a ser tan caliente que vas a tener que abrir la ventana.'],
  },
};
const INTRO = {
  pasado: ['En tu pasado salió {carta}.', 'Mirando para atrás, aparece {carta}.'],
  presente: ['Hoy te acompaña {carta}.', 'En tu presente está {carta}.'],
  futuro: ['Y para tu futuro… ¡{carta}!', 'El futuro trae {carta}.'],
};

/* ---------- ropa interior ---------- */
const COLORES = [
  {k:'rojo', n:'Rojo', c:'#e0202f', t:'Rojo: andás buscando problemas y las cartas lo saben. Se acerca algo caliente, confirmado.'},
  {k:'negro', n:'Negro', c:'#111', t:'Negro: misterio y peligro. Tu ropa interior está lista para una cita aunque vos digas que no.'},
  {k:'blanco', n:'Blanco', c:'#f6f6f6', t:'Blanco: cara de inocencia… las cartas no te creen ni un poquito.'},
  {k:'rosa', n:'Rosa', c:'#ff7eb6', t:'Rosa: ternura por fuera, picardía por dentro. Combinación peligrosa.'},
  {k:'azul', n:'Azul', c:'#2f6fe0', t:'Azul: calma total, ropa interior de lunes. Igual las cartas ven una sorpresa para el fin de semana.'},
  {k:'verde', n:'Verde', c:'#2fae55', t:'Verde: esperanza pura. Esperás que esta semana pase algo… y las cartas te dan una mano.'},
  {k:'violeta', n:'Violeta', c:'#8a3fd1', t:'Violeta: pasión con clase. Tenés gustos finos y las cartas lo aprueban.'},
  {k:'amarillo', n:'Amarillo', c:'#ffd23f', t:'Amarillo: dicen que atrae la plata; en tu caso atrae miradas.'},
  {k:'gris', n:'Gris', c:'#8d8d95', t:'Gris: la de siempre, la cómoda, la que tiene historia. Las cartas respetan la tradición.'},
  {k:'animal', n:'Animal print', c:'repeating-radial-gradient(circle at 30% 30%,#3a2208 0 3px,#d99a3a 3px 7px)', t:'Estampado de animal: tu lado salvaje anda suelto. Que no se escape del todo.'},
  {k:'nada', n:'¡Ninguna!', c:'conic-gradient(#ff5d8f,#f6b94a,#ff5d8f)', t:'¿Nada? 🙈 Con razón las cartas se pusieron coloradas. Andá a ponerte algo, que refresca.'},
  {k:'otro', n:'Otro', c:'conic-gradient(red,orange,yellow,green,cyan,blue,violet,red)', t:'{color}: un color con personalidad, como vos. Quien te vea con eso no se olvida más.'},
];

function textoEdad(e){
  if(e < 25) return 'Con ' + e + ' años tenés toda la energía del mundo: las cartas solo te piden que te cuides y no te olvides de dormir.';
  if(e < 35) return 'A los ' + e + ' años estás en la edad justa: ya sabés lo que querés y la espalda todavía aguanta.';
  if(e < 50) return 'Con ' + e + ' años, la experiencia vale oro: lo que se pierde en velocidad se gana en técnica.';
  if(e < 65) return 'A los ' + e + ' años sos como el buen vino: mejorás con el tiempo. Eso sí, calentá antes de hacer ejercicio.';
  return 'Con ' + e + ' años y consultando un tarot picante… las cartas te aplauden de pie. ¡Leyenda!';
}

/* ---------- armar el texto ---------- */
function rellenar(t, num, palo, d){
  return t.replace(/\{([^}]+)\}/g, (m, k) => {
    if(k === 'n') return String(num);
    if(k === 'N') return d.nombre;
    if(k === 'carta') return nombreCarta(num, palo);
    if(k === 'color') return d.colorTxt;
    if(PL[k]) return PL[k][num === 1 ? 0 : 1];
    if(k.includes('|')) return k.split('|')[num === 1 ? 0 : 1];   // {singular|plural}
    return m;
  }).replace(/^./, c => c.toUpperCase());
}
function significado(c, pos, d){
  const t = c.num >= 10 ? azar(F[c.num][c.palo]) : azar(T[c.palo][pos]);
  return rellenar(t, c.num, c.palo, d);
}

/* ---------- dibujos de las cartas (SVG) ---------- */
function simbolo(palo, x, y, s){
  const g = (inner) => `<g transform="translate(${x} ${y}) scale(${s})">${inner}</g>`;
  if(palo === 'oros') return g('<circle r="10" fill="#f2b630" stroke="#a5600f" stroke-width="1.6"/><circle r="6.2" fill="none" stroke="#a5600f" stroke-width="1"/><circle r="2.4" fill="#c9302c"/>');
  if(palo === 'copas') return g('<path d="M-9 -9 H9 Q9 3 1.6 4 V8 H5 V10 H-5 V8 H-1.6 V4 Q-9 3 -9 -9Z" fill="#d9302c" stroke="#8a1414" stroke-width="1.1"/><path d="M-9 -9 H9 V-6.5 H-9Z" fill="#f2b630"/>');
  if(palo === 'espadas') return g('<path d="M0 -12 L2.4 -8 V5 H-2.4 V-8Z" fill="#cfd8e6" stroke="#3d5a8a" stroke-width=".9"/><rect x="-6" y="5" width="12" height="2.4" rx="1" fill="#2f6fe0"/><rect x="-1.4" y="7.4" width="2.8" height="4" fill="#8a5a2b"/><circle cy="12.4" r="1.6" fill="#f2b630"/>');
  return g('<path d="M-2 11 L-3.6 -8 Q0 -13 3.6 -8 L2 11Z" fill="#9a5a24" stroke="#5a3010" stroke-width="1"/><circle cx="-2.6" cy="-2" r="1.3" fill="#5a3010"/><circle cx="2.4" cy="3" r="1.2" fill="#5a3010"/><path d="M3 -6 q6 -3 6 3 q-4 0 -6 -3z" fill="#2fae55"/>');
}
const PIPS = {
  1:[[50,85]], 2:[[50,48],[50,122]], 3:[[50,42],[50,85],[50,128]], 4:[[32,50],[68,50],[32,120],[68,120]],
  5:[[32,46],[68,46],[50,85],[32,124],[68,124]], 6:[[32,44],[68,44],[32,85],[68,85],[32,126],[68,126]],
  7:[[32,42],[68,42],[50,63],[32,85],[68,85],[32,128],[68,128]], 8:[[32,40],[68,40],[50,62],[32,85],[68,85],[50,108],[32,130],[68,130]],
  9:[[30,44],[50,44],[70,44],[30,85],[50,85],[70,85],[30,126],[50,126],[70,126]],
};
const COLOR_PALO = {oros:'#c9842a', copas:'#c9302c', espadas:'#2f6fe0', bastos:'#2f8a45'};
// el marco cortado como en la baraja española: oros sin cortes, copas 1, espadas 2, bastos 3
const CORTES = {oros:'none', copas:'60 8', espadas:'26 6', bastos:'16 6'};
function svgFrente(num, palo){
  const col = COLOR_PALO[palo];
  let medio = '';
  if(num <= 9){
    const s = num === 1 ? 2.6 : (num >= 7 ? 1.05 : 1.25);
    medio = PIPS[num].map(([x, y]) => simbolo(palo, x, y, s)).join('');
  } else {
    const fig = {10:['SOTA','🧑'], 11:['CABALLO','🐎'], 12:['REY','🤴']}[num];
    medio = `<rect x="18" y="30" width="64" height="110" rx="6" fill="${col}" opacity=".12"/>
      <text x="50" y="44" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="9" fill="${col}">${fig[0]}</text>
      <text x="50" y="96" text-anchor="middle" font-size="40">${fig[1]}</text>${simbolo(palo, 50, 124, 1.3)}`;
  }
  return `<svg viewBox="0 0 100 170" xmlns="http://www.w3.org/2000/svg">
    <rect width="100" height="170" rx="7" fill="#fff8ec"/>
    <rect x="5" y="5" width="90" height="160" rx="5" fill="none" stroke="${col}" stroke-width="2" stroke-dasharray="${CORTES[palo]}"/>
    <text x="11" y="20" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="13" fill="${col}">${num}</text>
    <text x="89" y="160" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="13" fill="${col}" transform="rotate(180 89 155.5)">${num}</text>
    ${medio}</svg>`;
}
const SVG_DORSO = (() => {
  let p = '';
  for(let y = 18; y < 165; y += 22) for(let x = (y / 22 % 2 ? 22 : 11); x < 95; x += 22)
    p += `<path transform="translate(${x} ${y}) scale(.5)" d="M0 6 C-10 -2 -6 -10 0 -5 C6 -10 10 -2 0 6Z" fill="#ff5d8f" opacity=".35"/>`;
  return `<svg viewBox="0 0 100 170" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="dg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a1235"/><stop offset="1" stop-color="#2a0716"/></linearGradient></defs>
    <rect width="100" height="170" rx="7" fill="url(#dg)"/>${p}
    <rect x="5" y="5" width="90" height="160" rx="5" fill="none" stroke="#f6b94a" stroke-width="1.6"/>
    <circle cx="50" cy="85" r="21" fill="#2a0716" stroke="#f6b94a" stroke-width="1.6"/>
    <text x="50" y="93" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="20" fill="#ffe2a8">18+</text></svg>`;
})();

/* ---------- estado ---------- */
const POS = ['pasado', 'presente', 'futuro'];
const POS_N = {pasado:'Pasado', presente:'Presente', futuro:'Futuro'};
let datos = {nombre:'', color:'', colorTxt:'', edad:0};
let tirada = [];   // [{num, palo, txt}]
let vueltas = 0;

function pantalla(id){
  document.querySelectorAll('.pant').forEach(p => p.classList.toggle('on', p.id === id));
  window.scrollTo({top:0, behavior:'smooth'});
}
function toast(t){ const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2200); }
const guardar = () => { try{ localStorage.setItem('tpic_datos', JSON.stringify(datos)); }catch(e){} };

/* ---------- portada ---------- */
// Si alguien dijo que es menor (o puso una edad menor de 18), este aparato queda bloqueado 24 horas:
// así no puede volver atrás y cambiar la edad al toque.
const BLOQUEO = 24 * 3600e3;
function bloqueado(){ try{ return Date.now() - Number(localStorage.getItem('tpic_menor') || 0) < BLOQUEO; }catch(e){ return false; } }
function bloquear(){
  try{ localStorage.setItem('tpic_menor', String(Date.now())); localStorage.removeItem('tpic_mayor'); localStorage.removeItem('tpic_datos'); }catch(e){}
  mostrarBloqueo();
}
function mostrarBloqueo(){
  pantalla('pPortada');
  $('#btnMayor').classList.add('oculto'); $('#btnMenor').classList.add('oculto');
  $('#msgMenor').classList.remove('oculto');
}
let esMayor = false; try{ esMayor = localStorage.getItem('tpic_mayor') === '1'; }catch(e){}
$('#btnMayor').onclick = () => { try{ localStorage.setItem('tpic_mayor', '1'); }catch(e){} pantalla('pDatos'); };
$('#btnMenor').onclick = () => { bloquear(); setTimeout(() => location.href = '../', 4000); };

/* ---------- formulario ---------- */
const cajaCol = $('#colores');
cajaCol.innerHTML = COLORES.map(c => `<button class="col" data-k="${c.k}" type="button"><i style="background:${c.c}"></i><b>${c.n}</b></button>`).join('');
cajaCol.onclick = e => {
  const b = e.target.closest('.col'); if(!b) return;
  cajaCol.querySelectorAll('.col').forEach(x => x.classList.toggle('sel', x === b));
  datos.color = b.dataset.k;
  $('#fOtro').classList.toggle('oculto', datos.color !== 'otro');
  if(datos.color === 'otro') $('#fOtro').focus();
};
try{
  const v = JSON.parse(localStorage.getItem('tpic_datos') || 'null');
  if(v){
    $('#fNombre').value = v.nombre || ''; $('#fEdad').value = v.edad || '';
    if(v.color){ const b = cajaCol.querySelector(`[data-k="${v.color}"]`); if(b) b.click(); }
    if(v.color === 'otro') $('#fOtro').value = v.colorTxt || '';
  }
}catch(e){}
if(bloqueado()) mostrarBloqueo();
else if(esMayor) pantalla('pDatos');

function error(t){ const el = $('#err'); el.innerHTML = t; el.classList.toggle('oculto', !t); }
$('#btnTirar').onclick = () => {
  const nombre = $('#fNombre').value.trim().replace(/\s+/g, ' ');
  const edad = parseInt($('#fEdad').value, 10);
  if(!nombre) return error('¿Cómo te llamás? Las cartas necesitan saber a quién le hablan. 😏');
  if(!datos.color) return error('Falta el color de la ropa interior. Mirá nomás, nadie te está viendo. 🙈');
  let colorTxt = (COLORES.find(c => c.k === datos.color) || {}).n;
  if(datos.color === 'otro'){
    colorTxt = $('#fOtro').value.trim();
    if(!colorTxt) return error('Escribí qué color es (por ejemplo: celeste con puntitos).');
  }
  if(!edad) return error('Falta tu edad.');
  if(edad < 18){ error(''); return bloquear(); }
  if(edad > 120) return error('¿' + edad + ' años? ¡Ni las cartas son tan viejas! Poné tu edad de verdad. 😄');
  error('');
  datos = {nombre, color:datos.color, colorTxt, edad};
  guardar();
  nuevaTirada();
};

/* ---------- la tirada ---------- */
function barajar(){
  const m = [];
  for(const palo of Object.keys(PALOS)) for(let n = 1; n <= 12; n++) m.push({num:n, palo});
  for(let i = m.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [m[i], m[j]] = [m[j], m[i]]; }
  return m.slice(0, 3);
}
function nuevaTirada(){
  const color = datos.color === 'otro' ? 'otro:' + normal(datos.colorTxt) : datos.color;
  rnd = generador(semilla([normal(datos.nombre), color, datos.edad, diaPY()].join('|')));
  tirada = barajar().map((c, i) => ({...c, intro:rellenar(azar(INTRO[POS[i]]), c.num, c.palo, datos), txt:significado(c, POS[i], datos)}));
  rnd = Math.random;
  vueltas = 0;
  $('#cab').innerHTML = `<h2>🌶️ ${esc(datos.nombre)} 🌶️</h2><p>${datos.edad} años · ropa interior: ${esc(datos.colorTxt.toLowerCase())}</p>`;
  $('#msg').textContent = 'Tocá cada carta para darla vuelta';
  $('#lectura').innerHTML = '';
  $('#finBtns').classList.add('oculto');
  $('#btnTodas').classList.remove('oculto');
  $('#tirada').innerHTML = tirada.map((c, i) => `
    <div class="slot entra" data-i="${i}" style="animation-delay:${i * .15}s">
      <div class="pl">${POS_N[POS[i]]}</div>
      <div class="carta"><div class="giro" style="animation-delay:${i * .18}s">
        <div class="cara dorso">${SVG_DORSO}</div>
        <div class="cara frente">${svgFrente(c.num, c.palo)}</div>
      </div></div>
      <div class="nm">${esc(corto(c.num, c.palo))}</div>
    </div>`).join('');
  pantalla('pMesa');
  try{ window.JPY_CONTAR && window.JPY_CONTAR('p'); }catch(e){}   // contador del panel del dueño
}
$('#tirada').onclick = e => {
  const s = e.target.closest('.slot'); if(!s || s.classList.contains('vuelta')) return;
  darVuelta(s);
};
function darVuelta(s){
  s.classList.remove('entra'); s.classList.add('vuelta');
  vueltas++;
  const i = +s.dataset.i, c = tirada[i];
  chispas(s);
  const caja = mostrarLectura();
  const p = document.createElement('p'); p.className = 'c';
  p.innerHTML = `<span class="pos">${POS_N[POS[i]]}</span><span class="cn">${esc(c.intro)}</span> ${esc(c.txt)}`;
  // en orden: pasado, presente, futuro
  const otros = [...caja.querySelectorAll('p.c')];
  const desp = otros.find(o => +o.dataset.i > i);
  p.dataset.i = i;
  caja.insertBefore(p, desp || caja.querySelector('.fin'));
  $('#msg').textContent = vueltas < 3 ? (3 - vueltas === 1 ? 'Falta una carta…' : 'Faltan dos cartas…') : '¡Las cartas hablaron!';
  if(vueltas === 3) setTimeout(final, 900);
}
$('#btnTodas').onclick = () => {
  [...document.querySelectorAll('.slot:not(.vuelta)')].forEach((s, k) => setTimeout(() => darVuelta(s), k * 450));
};
function mostrarLectura(){
  let caja = $('#lectura .box');
  if(!caja){
    $('#lectura').innerHTML = `<div class="box"><h2>✦ Lo que dicen las cartas ✦</h2><div class="fin"></div></div>`;
    caja = $('#lectura .box');
  }
  return caja;
}
function calentura(){
  // copas y bastos suben, espadas baja, oros un poco; el número suma
  let v = 35;
  for(const c of tirada){
    const k = {copas:14, bastos:12, oros:6, espadas:-12}[c.palo];
    v += k + (c.palo === 'espadas' ? -1 : 1) * Math.min(c.num, 9);
  }
  if(datos.color === 'rojo' || datos.color === 'negro' || datos.color === 'animal') v += 8;
  if(datos.color === 'nada') v += 15;
  return Math.max(3, Math.min(99, v));
}
function textoTermo(v){
  if(v < 25) return 'Más frío que el agua de la ducha en julio.';
  if(v < 45) return 'Tibio, tibio… como mate olvidado.';
  if(v < 65) return 'Calentito: algo se está cocinando.';
  if(v < 85) return '¡Caliente! Abrí una ventana.';
  return '¡Fuego total! Llamen a los bomberos.';
}
function final(){
  const caja = mostrarLectura(), fin = caja.querySelector('.fin');
  const col = COLORES.find(c => c.k === datos.color);
  const v = calentura();
  tirada.v = v;
  fin.innerHTML = `
    <p class="extra">👙 ${esc(rellenar(col.t, 1, 'copas', datos))}</p>
    <p class="extra">🎂 ${esc(textoEdad(datos.edad))}</p>
    <div class="termo"><div class="t">Termómetro de calentura de ${esc(datos.nombre)}</div><div class="bar"><i></i></div><div class="v">${v}%</div><div class="d">${textoTermo(v)}</div></div>
    <p class="extra">🗓️ Las cartas de hoy ya hablaron, ${esc(datos.nombre)}: con los mismos datos te van a decir lo mismo hasta mañana.</p>`;
  requestAnimationFrame(() => setTimeout(() => { const i = fin.querySelector('.bar i'); if(i) i.style.width = v + '%'; }, 60));
  $('#btnTodas').classList.add('oculto');
  $('#finBtns').classList.remove('oculto');
}

/* ---------- compartir y repetir ---------- */
function link(){ return location.origin + location.pathname.replace(/index\.html$/, ''); }
$('#btnWa').onclick = () => {
  const lineas = tirada.map((c, i) => `• ${POS_N[POS[i]]}: ${corto(c.num, c.palo)} — ${c.txt}`);
  const texto = `🌶️ *Tarot Picante de ${datos.nombre}* 🌶️\n\n${lineas.join('\n\n')}\n\n🔥 Termómetro de calentura: ${tirada.v}%\n\n¿Y a vos qué te sale? (solo +18, es de broma)\n${link()}`;
  window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank');
};
$('#btnOtra').onclick = () => nuevaTirada();
$('#btnDatos').onclick = () => pantalla('pDatos');

/* ---------- chispas al dar vuelta ---------- */
const cv = $('#chispas'), cx = cv.getContext('2d');
let parts = [], anim = 0;
function medir(){ cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; }
medir(); addEventListener('resize', medir);
function chispas(el){
  const r = el.querySelector('.carta').getBoundingClientRect();
  const ems = ['❤️','🔥','🌶️','💋','✨'];
  for(let k = 0; k < 18; k++) parts.push({x:r.left + r.width / 2, y:r.top + r.height / 2, vx:(Math.random() - .5) * 7, vy:-Math.random() * 7 - 2, t:0, e:azarVisual(ems), s:14 + Math.random() * 12});
  if(!anim) anim = requestAnimationFrame(paso);
}
function paso(){
  const d = devicePixelRatio;
  cx.clearRect(0, 0, cv.width, cv.height);
  parts = parts.filter(p => p.t < 70);
  for(const p of parts){
    p.t++; p.x += p.vx; p.y += p.vy; p.vy += .18;
    cx.globalAlpha = Math.max(0, 1 - p.t / 70);
    cx.font = (p.s * d) + 'px serif';
    cx.fillText(p.e, p.x * d, p.y * d);
  }
  cx.globalAlpha = 1;
  anim = parts.length ? requestAnimationFrame(paso) : 0;
}

/* ---------- app instalable ---------- */
if('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
