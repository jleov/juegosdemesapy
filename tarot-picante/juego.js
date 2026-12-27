/* =====================================================================
   Tarot Picante: tarot de broma para mayores de 18.
   Baraja española (oros, copas, espadas y bastos, del 1 al 12) más 10 arcanos picantes.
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
/* ---------- los arcanos picantes: cartas especiales que se mezclan con la baraja ----------
   k = cuánto suben (o bajan) el termómetro de calentura */
const ESP = [
  {art:'la', n:'Cama', e:'🛏️', k:12, t:{
    pasado:['La Cama recuerda todo: hubo una noche en que la hiciste chirriar tanto que pensaste en cambiarla por una de cemento.'],
    presente:['La Cama dice que ahora mismo está demasiado ordenada. Una cama tan prolija es una cama triste, {N}.'],
    futuro:['La Cama anuncia un fin de semana entero sin salir de ella. Comprá comida para tres días y avisá que no estás.']}},
  {art:'las', n:'Esposas', e:'', k:14, t:{
    pasado:['Las Esposas te recuerdan aquella vez que probaste algo nuevo… y se perdió la llavecita.'],
    presente:['Las Esposas dicen que hoy tenés ganas de que te aten… o de atar a alguien. Las cartas no preguntan quién.'],
    futuro:['Se vienen las Esposas de peluche: una noche en la que vas a obedecer todo lo que te pidan. Siempre con palabra de seguridad, {N}.']}},
  {art:'el', n:'Vecino', e:'👂', k:4, t:{
    pasado:['El Vecino lo escuchó todo. Desde aquella noche te saluda con una sonrisa rara.'],
    presente:['El Vecino está con la oreja pegada a la pared esperando que pase algo. Por ahora se aburre, {N}.'],
    futuro:['El Vecino anuncia que pronto vas a tener que regalarle tapones para los oídos. Y pedirle disculpas.']}},
  {art:'la', n:'Suegra', e:'👵', k:-12, t:{
    pasado:['La Suegra llegó sin avisar en el peor momento. Todavía dice que no vio nada… pero no te mira igual.'],
    presente:['La Suegra está por llamar por teléfono justo ahora. No contestes, {N}, que se enfría todo.'],
    futuro:['La Suegra viene a quedarse una semana entera. Adiós a la pasión, hola al mate de las seis de la mañana.']}},
  {art:'el', n:'Ex', e:'📱', k:-6, t:{
    pasado:['El Ex aparece en tu pasado con un "te extraño" a las tres de la mañana. Y vos contestaste. Las cartas lo vieron.'],
    presente:['El Ex está mirando tus estados ahora mismo. Subí una foto linda y que sufra.'],
    futuro:['El Ex va a volver a escribirte para "tomar un café". Las cartas avisan: es café recalentado.']}},
  {art:'el', n:'Motel', e:'🏩', k:15, t:{
    pasado:['El Motel guarda tu secreto: aquella vez que pidieron la pieza del espejo y no salieron en todo el turno.'],
    presente:['El Motel te está llamando, {N}. Esa lucecita de colores en la ruta tiene tu nombre.'],
    futuro:['El Motel anuncia una visita pronto: turno de tres horas, con jacuzzi, y nadie va a prender la tele.']}},
  {art:'la', n:'Ducha', e:'🚿', k:10, t:{
    pasado:['La Ducha recuerda una vez que entraron dos y salieron una hora después… con el agua ya fría.'],
    presente:['La Ducha dice que hoy necesitás agua fría. Mucha. Ya, {N}.'],
    futuro:['La Ducha anuncia que pronto vas a ahorrar agua: se van a bañar de a dos. Por el planeta, claro.']}},
  {art:'el', n:'Comodín', e:'🍆🍑', k:18, t:{
    pasado:['El Comodín revela que tu pasado es bastante más movido de lo que contás en los almuerzos familiares.'],
    presente:['El Comodín hace lo que quiere: hoy cualquier salida puede terminar en la cama. Hasta ir a comprar pan.'],
    futuro:['¡Salió el Comodín! Se viene la noche más loca de tu año. Las cartas no pueden decir más porque se pusieron coloradas.']}},
  {art:'la', n:'Luna de Miel', e:'🌙', k:12, t:{
    pasado:['La Luna de Miel te recuerda una época en que lo hacían en cada rincón de la casa. Hasta en el lavadero.'],
    presente:['La Luna de Miel dice que estás en una etapa dulce: besos largos, manos inquietas y muy poca ropa.'],
    futuro:['La Luna de Miel anuncia una escapada: no vas a ver el paisaje porque no van a salir de la pieza.']}},
  {art:'el', n:'Dolor de Cabeza', e:'🤕', k:-14, t:{
    pasado:['El Dolor de Cabeza fue tu excusa favorita: lo usaste tantas veces que ya merece una medalla.'],
    presente:['El Dolor de Cabeza aparece justo hoy: "hoy no, mi amor". Las cartas recetan una aspirina y otra oportunidad.'],
    futuro:['Se viene el Dolor de Cabeza: cuando todo esté listo, alguien va a decir "mejor mañana". Paciencia, {N}.']}},
];
function nombreCarta(num, palo){
  if(palo === 'esp'){ const s = ESP[num - 1]; return s.art + ' ' + s.n; }
  const p = PALOS[palo].n;
  if(num === 1) return 'el As de ' + p;
  if(num === 10) return 'la Sota de ' + p;
  if(num === 11) return 'el Caballo de ' + p;
  if(num === 12) return 'el Rey de ' + p;
  return 'el ' + num + ' de ' + p;
}
const corto = (num, palo) => nombreCarta(num, palo).replace(/^(el|la|las) /, '');

/* ---------- palabras que cambian con el número (1 día / 2 días) ---------- */
const PL = {
  días:['día','días'], noches:['noche','noches'], veces:['vez','veces'], copas:['copa','copas'], colchones:['colchón','colchones'],
  semanas:['semana','semanas'], capítulos:['capítulo','capítulos'], conversaciones:['conversación','conversaciones'], meses:['mes','meses'],
  citas:['cita','citas'], platos:['plato','platos'], regalos:['regalo','regalos'], personas:['persona','personas'], mensajes:['mensaje','mensajes'],
  sueldos:['sueldo','sueldos'], cenas:['cena','cenas'], años:['año','años'], monedas:['moneda','monedas'], rondas:['ronda','rondas'],
  lamparitas:['lamparita','lamparitas'], estiramientos:['estiramiento','estiramientos'], horas:['hora','horas'], patas:['pata','patas'],
  minutos:['minuto','minutos'], besos:['beso','besos'], vecinos:['vecino','vecinos'], orgasmos:['orgasmo','orgasmos'], suspiros:['suspiro','suspiros'],
  abrazos:['abrazo','abrazos'], posiciones:['posición','posiciones'], juguetitos:['juguetito','juguetitos'],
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
      'En {n} {días} vas a tener sexo del bueno, de ese que te deja mirando el techo y sonriendo sin motivo.',
      'Las copas anuncian {n} {orgasmos}… o por lo menos {n} {suspiros} bien fuertes. Las cartas redondean para arriba.',
      'En {n} {días} alguien te va a decir "¿subís a tomar un café?". Ya te aviso: no hay café.',
    ],
    presente: [
      'Ahora mismo alguien está pensando en vos de una forma que no se puede contar en el almuerzo del domingo.',
      'Tenés {n} {personas} que te {mira|miran} con ganas y vos como si nada. Las cartas te ven, {N}.',
      'Estás en tu mejor momento: {n} de cada 10 personas que te cruzan hoy se dan vuelta para mirarte.',
      'El ambiente está caliente: estos días tenés {n} {veces} más ganas que de costumbre. Se nota, {N}, se nota.',
      'Ahora mismo tenés tantas ganas que hasta el repartidor te parece atractivo. Respirá, {N}.',
      'Hoy tu cuerpo está en modo "acariciame": {n} {abrazos} no alcanzan, las cartas recetan algo más.',
      'Estás en temporada alta: {n} {veces} por día pensás en lo mismo. Y no es en el trabajo.',
    ],
    pasado: [
      'Hace {n} {días} tuviste un momento de pasión que todavía te saca una sonrisa cuando te acordás.',
      'En tu pasado hay {n} {copas} de vino que {terminó|terminaron} en algo más. Las cartas no juzgan.',
      'Tu historial dice que alguna vez hiciste temblar {n} {colchones}. Leyenda viva.',
      'Hubo una vez, hace {n} {semanas}, en que dijiste "solo un beso"… y las cartas todavía se ríen.',
      'Hace {n} {días} hiciste unos ruiditos que los vecinos todavía comentan en el grupo del edificio.',
      'En tu pasado hubo {n} {noches} en el auto que no fueron precisamente para dormir.',
      'Alguna vez probaste {n} {posiciones} en una sola noche. Las cartas te dan la medalla de oro en gimnasia.',
    ],
  },
  espadas: {
    futuro: [
      'Mala suerte, {N}: con {carta} no vas a tener relaciones en {n} {días}. Paciencia y agua fría.',
      'Se viene una sequía de {n} {días}. Ni el ventilador te va a querer soplar.',
      'En {n} {días} vas a estar a punto… y justo va a sonar el teléfono, llegar la suegra o cortarse la luz.',
      '{n} {veces} vas a mandar un mensaje pícaro y te van a dejar en visto. Las espadas no perdonan.',
      'Durante {n} {días} tu única relación va a ser con la almohada. Abrazala fuerte, que es fiel.',
      'Las espadas dicen: {n} {días} de abstinencia. Tu mano va a ser tu mejor amiga, {N}.',
      'En {n} {días} por fin vas a estar sin ropa con alguien… y te va a dar un calambre en la pierna. Clásico.',
      'Durante {n} {días} lo único que vas a tocar es el control remoto.',
    ],
    presente: [
      'Ahora mismo estás en modo monasterio: hace tanto que no pasa nada que tu cama ya te trata de usted.',
      'Hoy tu único romance es con el control remoto: {n} {capítulos} {seguido|seguidos} de serie y a dormir.',
      'Tenés {n} {conversaciones} {abierta que no va|abiertas que no van} a ningún lado. {Cerrala|Cerralas} o animate, {N}.',
      'En este momento la persona que te gusta piensa que sos "re buena onda". Lo siento: eso es la zona de amistad.',
      'Ahora mismo tu vida sexual tiene menos movimiento que la fila del banco un lunes.',
      'Tu cama está tan tranquila que ya la usan de ejemplo en un retiro espiritual.',
      'Tenés {n} {juguetitos} en el cajón y ninguno con pilas. Las espadas recomiendan ir al súper.',
    ],
    pasado: [
      'Tuviste una racha de {n} {meses} de sequía que todavía figura en el libro de los récords.',
      'En tu pasado hubo {n} {citas} {desastrosa|desastrosas}. {Incluyó|Una incluyó} mosquitos, lluvia y un "mejor otro día".',
      'Hace {n} {días} se te cortó la inspiración en el peor momento. Las cartas no dirán más, por respeto.',
      'Alguna vez dijiste "esta noche sí" y a las nueve ya estabas roncando. Pasó {n} {veces}.',
      'En tu pasado hubo un "¿ya está?" que todavía resuena. Pasó {n} {veces}. Tranqui, le pasa a cualquiera.',
      'Hace {n} {meses} quedaron a mitad de camino porque se cortó la luz… y con la luz se fueron las ganas.',
      'Alguna vez fingiste {n} {veces}. Las cartas lo saben y no te juzgan: era eso o seguir hasta el amanecer.',
    ],
  },
  oros: {
    futuro: [
      'En {n} {días} alguien va a gastar en vos: cena, perfume o al menos un tereré con galletitas. Después se cobra en mimos.',
      'Se viene una cita de lujo: {n} {platos} y un postre que no figura en el menú, si me entendés.',
      'Vas a recibir {n} {regalos} de alguien que quiere bastante más que tu amistad.',
      'Las monedas brillan: en {n} {días} tu encanto te va a rendir más que tu sueldo.',
      'En {n} {días} alguien te va a ofrecer pagar el motel. Las cartas recomiendan aceptar y pedir la pieza con jacuzzi.',
      'Se viene alguien que te va a regalar lencería. Muy poca tela y muy buenas intenciones.',
      'Vas a gastar {n} {sueldos} en ropa interior nueva. Las cartas dicen que vale cada guaraní.',
    ],
    presente: [
      'Ahora mismo tu atractivo vale oro: {n} {personas} {pagaría|pagarían} la cuenta solo por tu número de teléfono.',
      'Estás invirtiendo en el amor: {n} {mensajes} por día. Las cartas dicen que la ganancia viene buena.',
      'Tu billetera está flaca, pero tu encanto está en alza. Comprá ahora, {N}, que después sube.',
      'Hoy no tenés plata, pero tenés esa mirada. Con eso ya pagás la mitad de la cena.',
      'Hoy estás en oferta 2x1: un beso y lo que venga después.',
      'Tu cuenta del banco está en rojo y tus ganas también. Equilibrio total, {N}.',
      'Ahora mismo tu cuerpo es tu mejor inversión: {n} de cada 10 miradas en la calle son para vos.',
    ],
    pasado: [
      'En tu pasado alguien gastó {n} {sueldos} intentando conquistarte. Pobre alma.',
      'Hubo un tiempo en que pagaste {n} {cenas} {seguida|seguidas} a alguien que después "no buscaba nada serio".',
      'Hace {n} {años} hiciste tu mejor inversión: aquel beso que todavía cotiza en bolsa.',
      'Alguna vez juntaste {n} {monedas} de la alcancía para una noche especial. Las cartas lo vieron todo.',
      'En tu pasado pagaste {n} {veces} un motel… y una vez ni llegaron a usar la cama.',
      'Hace {n} {años} te regalaron una lencería que todavía guardás para "una ocasión especial".',
    ],
  },
  bastos: {
    futuro: [
      'Los bastos anuncian fuego: vas a tener energía para {n} {rondas} {seguida|seguidas}. Hidratate.',
      'En {n} {días} la cama va a crujir tanto que {n} {vecinos} {va|van} a golpear la pared.',
      'Se viene un encuentro tan intenso que vas a necesitar {n} {días} para caminar normal.',
      'En {n} {días} vas a tener una noche para contar a tus amistades (sin detalles, por favor).',
      'En {n} {días} vas a tener una noche tan movida que la cama va a pedir licencia por enfermedad.',
      'Se viene sexo con tanta energía que vas a quemar más calorías que en {n} {meses} de gimnasio.',
      'En {n} {días} vas a terminar contra la pared… y no es en penitencia.',
    ],
    presente: [
      'Tenés tanta energía guardada que podrías prender {n} {lamparitas}. Usala bien, {N}.',
      'Hoy estás con el fuego prendido: {n} de 10 en la escala de las ganas. Cuidado con lo que escribís de noche.',
      'Ahora mismo tenés más ganas que plata a fin de mes. Y eso que no hay plata.',
      'Tu cuerpo pide acción y vos le das {n} {estiramientos} mirando el celular. No alcanza, {N}.',
      'Ahora mismo estás tan caliente que el aire acondicionado no da abasto.',
      'Tus ganas están en {n} de 10 y subiendo. A esta altura cualquier roce te parece una propuesta.',
      'Hoy tenés energía para {n} {rondas}, pero en tu cama hay una sola persona: vos. Ánimo, {N}.',
    ],
    pasado: [
      'En tu pasado hubo una noche de {n} {horas} sin dormir… y no fue por estudiar.',
      'Una vez rompiste {n} {patas} de una cama. Las cartas no mienten; la cama tampoco.',
      'Hace {n} {años} tuviste la mejor racha de tu vida. Las cartas piden que vuelva.',
      'Alguna vez te dio un calambre en el momento menos indicado. Duró {n} {minutos} y fue legendario.',
      'Hace {n} {días} tuviste una noche tan movida que todavía te duelen músculos que no sabías que tenías.',
      'En tu pasado hubo {n} {rondas} en una sola noche. Los bomberos todavía investigan el incendio.',
      'Alguna vez lo hiciste en la cocina, y desde entonces no podés mirar la mesada igual.',
    ],
  },
};

/* ---------- las figuras (sota 10, caballo 11, rey 12) ---------- */
const F = {
  10: {
    oros: ['La Sota de Oros trae un mensaje: alguien está ahorrando para invitarte. Y no es al cine.',
           'La Sota de Oros dice que un regalito inesperado viene con segundas intenciones. Aceptalo igual.',
           'La Sota de Oros anuncia que alguien te va a pagar el pasaje… con la condición de que lleves muy poca ropa en la valija.'],
    copas: ['La Sota de Copas es puro coqueteo: te va a llegar un mensajito con un fueguito cuando menos lo esperes.',
            'La Sota de Copas anuncia una mirada larga en una fiesta. Si la devolvés, ya sabés cómo termina.',
            'La Sota de Copas trae una foto atrevida que te va a llegar al celular. Abrila sin nadie al lado.'],
    espadas: ['La Sota de Espadas avisa: un ex va a escribir "hola, ¿cómo estás?" a las dos de la mañana. No contestes. O sí. Vos sabés.',
              'La Sota de Espadas trae chisme: alguien anda contando que besás bien. Las cartas confirman.',
              'La Sota de Espadas te deja en visto justo después de que mandes la foto más atrevida de tu vida. Duele.'],
    bastos: ['La Sota de Bastos dice que alguien te tiene ganas y no sabe cómo decírtelo. Ayudalo: sonreí más.',
             'La Sota de Bastos llega con energía: alguien te va a invitar a bailar y no te va a soltar.',
             'La Sota de Bastos dice que alguien con muchísima energía quiere probar con vos el libro entero del Kama Sutra, capítulo por capítulo.'],
  },
  11: {
    oros: ['El Caballo de Oros: un caballero pagará por hacerte el amor… bueno, por lo menos te paga la cena, el taxi y el desayuno.',
           'El Caballo de Oros llega con la billetera abierta: alguien va a pagar lo que sea por una noche con vos. Cobrá caro, {N}.',
           'El Caballo de Oros te invita a un hotel de cinco estrellas con todo pago. El desayuno está incluido; dormir, no.'],
    copas: ['El Caballo de Copas llega galopando: alguien romántico te va a llevar serenata… y después no te va a dejar dormir.',
            'El Caballo de Copas trae a alguien con flores en una mano y vino en la otra. Las intenciones, en la mirada.',
            'El Caballo de Copas viene a cabalgar: se acerca una noche en la que te va a tocar estar arriba todo el tiempo.'],
    espadas: ['El Caballo de Espadas viene apurado: el próximo encuentro va a durar menos que una propaganda. Pero con mucho entusiasmo.',
              'El Caballo de Espadas pasa de largo: alguien que te gustaba se fue con otra persona. Su pérdida, {N}.',
              'El Caballo de Espadas llegó y se fue en dos minutos. Literal. Las cartas piden paciencia y comprensión.'],
    bastos: ['El Caballo de Bastos: te espera una cabalgata… las cartas no aclaran si en el campo o en tu pieza.',
             'El Caballo de Bastos trae a alguien con mucho aguante. Prepará las rodillas… para bailar, claro.',
             'El Caballo de Bastos anuncia una noche de jineteada: agarrate fuerte, {N}, que esto se mueve.'],
  },
  12: {
    oros: ['El Rey de Oros: alguien con mucha plata y poco pelo te va a tirar onda. Vos decidís si es amor o jubilación anticipada.',
           'El Rey de Oros te corona: vas a vivir una noche de lujo, con sábanas de esas que patinan.',
           'El Rey de Oros te va a llevar a un motel con espejo en el techo. Mirá para arriba y saludá.'],
    copas: ['El Rey de Copas te elige: vas a ser el plato principal del deseo de alguien con mucha experiencia.',
            'El Rey de Copas brinda por vos: se viene el mejor encuentro del año. Guardá el número.',
            'El Rey de Copas promete una noche con champán y frutillas. Las sábanas van a quedar pegajosas, pero va a valer la pena.'],
    espadas: ['El Rey de Espadas manda: abstinencia por decreto real. Volvé a consultar el mes que viene.',
              'El Rey de Espadas es estricto: nada de nada hasta que ordenes tu pieza. Así de simple, {N}.',
              'El Rey de Espadas dice que tu próximo encuentro se suspende por dolor de cabeza. Y no el tuyo.'],
    bastos: ['El Rey de Bastos: alguien con mucha energía quiere conquistarte. Se viene una semana movida.',
             'El Rey de Bastos enciende todo: tu próxima noche va a ser tan caliente que vas a tener que abrir la ventana.',
             'El Rey de Bastos, el rey del aguante: se viene alguien que no se cansa nunca. Llevá agua y una toalla.'],
  },
};
/* ---------- los textos más subidos de tono (se suman a los de arriba) ---------- */
const MAS = {
  copas: {
    futuro: [
      'En {n} {días} alguien te va a lamer el cuello tan despacito que se te van a olvidar hasta tus apellidos.',
      'Las copas anuncian que en {n} {días} te van a besar desde la boca hasta el ombligo… y las cartas no dicen dónde termina el viaje.',
      'En {n} {días} te van a morder la cola, {N}. Suavecito, pero con ganas. Andá pensando una excusa para las marcas.',
      'Se viene una noche en la que te van a lamer el pecho como si fuera helado en enero.',
    ],
    presente: [
      'Ahora mismo alguien se muere por sacarte la ropa interior con los dientes.',
      'Hoy tenés la piel tan sensible que un soplido en la nuca te desarma. Que nadie se entere, {N}.',
      'Estás en modo "tocame que me gusta": con {n} {caricias} te derretís.',
      'En este momento alguien está imaginando cómo sería besarte toda la espalda, de arriba abajo, sin apuro.',
    ],
    pasado: [
      'Hace {n} {días} te dejaron un chupón que tuviste que tapar con bufanda. En pleno verano paraguayo.',
      'En tu pasado hubo alguien que te mordía los labios tan rico que todavía te acordás cada vez que comés frutilla.',
      'Alguna vez te lamieron la oreja en un boliche y casi te desmayás. Pasó {n} {veces}.',
    ],
  },
  bastos: {
    futuro: [
      'En {n} {días} vas a terminar en cuatro… patas de cama rotas, digo. Las cartas se pusieron nerviosas.',
      'Se viene alguien que te va a agarrar de la cintura, te va a dar vuelta y te va a morder la nuca. Hidratate, {N}.',
      'En {n} {días} te van a dar {n} {nalgada|nalgadas} y vas a pedir otra. Las cartas no juzgan.',
      'Los bastos anuncian una noche tan salvaje que vas a amanecer con marcas de dientes en lugares que solo ve tu médico.',
    ],
    presente: [
      'Ahora mismo tenés tantas ganas que si alguien te besa el cuello, se te cae la ropa sola.',
      'Hoy estás para que te muerdan la cola y te digan cosas sucias al oído. Las cartas lo leen en tu cara.',
      'Tu cuerpo pide que lo recorran con la lengua de pies a cabeza. {n} de 10 en ganas, y subiendo.',
    ],
    pasado: [
      'Hace {n} {días} te agarraron del pelo en el momento justo, y desde entonces te acordás cada vez que te peinás.',
      'En tu pasado hubo una noche de {n} {nalgada|nalgadas} que todavía te hace sonreír al sentarte.',
      'Alguna vez terminaste con la espalda llena de rasguños… y no fue el gato.',
    ],
  },
  oros: {
    futuro: [
      'En {n} {días} alguien te va a pagar la cena para después comerte a vos de postre.',
      'Se viene una noche de lujo: te van a untar con chocolate y te lo van a sacar a lengüetazos. Invertí en sábanas, {N}.',
      'Te van a regalar ropa interior comestible. Las cartas calculan que te va a durar puesta {n} {minutos}.',
    ],
    presente: [
      'Ahora mismo tu cuerpo cotiza tan alto que alguien pagaría por lamerte el ombligo.',
      'Hoy tu cola vale oro: {n} {personas} {quiere|quieren} morderla y vos sin cobrar entrada.',
    ],
    pasado: [
      'Hace {n} {años} pagaste un motel solo para que te besaran entero bajo la ducha. Plata bien gastada.',
      'Alguna vez te lamieron crema del pecho. Las cartas confirman que fue la mejor merienda de tu vida.',
    ],
  },
  espadas: {
    futuro: [
      'Durante {n} {días} nadie te va a morder la cola. Ni el perro. Sequía total, {N}.',
      'En {n} {días} vas a estar a punto de que te laman el pecho… y va a sonar la alarma del auto del vecino.',
      'Las espadas dicen que la próxima vez que estés sin ropa con alguien les va a dar un ataque de risa. A los dos.',
    ],
    presente: [
      'Ahora mismo lo más cerca que estás de que te muerdan la cola es sentarte en una silla con astillas.',
      'Hace tanto que nadie te besa el cuello que tu bufanda ya se cree tu pareja.',
    ],
    pasado: [
      'Alguna vez intentaste desabrochar un corpiño con una sola mano y tardaste {n} {minutos}. Las cartas todavía lloran de risa.',
      'Hace {n} {meses} quisiste hacer un baile sensual y terminaste con tortícolis.',
    ],
  },
};
F[10].copas.push('La Sota de Copas trae a alguien que te va a lamer los dedos uno por uno. Sí, los diez.');
F[10].bastos.push('La Sota de Bastos dice que alguien quiere morderte la cola desde hace meses y por fin se va a animar.');
F[11].copas.push('El Caballo de Copas quiere besarte desde la nuca hasta los tobillos, despacito, sin saltarse nada.');
F[11].bastos.push('El Caballo de Bastos te va a agarrar de las caderas y no te va a soltar hasta el amanecer.');
F[12].oros.push('El Rey de Oros te va a cubrir de besos en lugares donde nunca te dio el sol.');
F[12].copas.push('El Rey de Copas te va a desnudar con los dientes. Va a tardar un poco, pero es un rey: tiene tiempo.');
F[12].bastos.push('El Rey de Bastos anuncia nalgadas reales: firmes, sonoras y con aplausos del vecino.');
const espMas = (n, pos, t) => ESP.find(x => x.n === n).t[pos].push(t);
espMas('Cama', 'futuro', 'La Cama anuncia que te van a atar suavecito a la cabecera y te van a besar entero. Avisá si tenés cosquillas.');
espMas('Ducha', 'presente', 'La Ducha dice que alguien quiere enjabonarte la espalda… y seguir bajando.');
espMas('Motel', 'futuro', 'El Motel trae la pieza del espejo: te vas a ver mientras te muerden la cola. Saludá, {N}.');
espMas('Comodín', 'futuro', 'El Comodín dice: esta semana te van a lamer, morder y besar en partes que todavía no tienen nombre en guaraní.');
espMas('Esposas', 'presente', 'Las Esposas dicen que hoy querés que te aten y te muerdan el cuello. Las cartas toman nota.');
PL.caricias = ['caricia', 'caricias'];

/* ---------- todavía más fuertes (se suman a los "más subidos") ---------- */
const MAS2 = {
  copas: {
    futuro: [
      'En {n} {días} alguien te va a besar las tetas con tanta devoción que vas a pensar en casamiento.',
      'Las copas dicen que en {n} {días} te van a agarrar el culo en plena cena romántica. Y vos vas a dejar.',
      'En {n} {días} vas a decir "¡la concha de la lora, qué bien la pasé!". Palabras textuales de las cartas.',
    ],
    presente: [
      'Ahora mismo alguien está pensando en tus tetas. En el trabajo, despierto y sin disimular.',
      'Hoy tu culo está para foto. No se la mandes a cualquiera, {N}.',
      'Estás tan caliente que hasta la frazada te parece una invitación.',
    ],
    pasado: [
      'Hace {n} {días} alguien te tocó el culo bailando y vos hiciste como que no te diste cuenta. Las cartas sí se dieron cuenta.',
      'En tu pasado hubo {n} {noches} en que terminaste sin ropa antes del postre.',
    ],
  },
  bastos: {
    futuro: [
      'En {n} {días} te van a dar vuelta como panqueque y te van a apretar el culo con las dos manos.',
      'Se viene una noche en la que vas a terminar con las piernas temblando como gelatina. No agendes nada para el otro día.',
      'Los bastos anuncian que te van a morder las tetas y vas a pedir que sigan. Siempre con un "sí" bien clarito.',
    ],
    presente: [
      'Ahora mismo tenés el fuego tan prendido que podrías calentar el agua del mate con el culo.',
      'Hoy cualquier persona que te apriete fuerte contra la pared se gana el premio mayor.',
    ],
    pasado: [
      'Hace {n} {años} tuviste la mejor noche de tu vida y al otro día no te podías sentar. Valió cada minuto.',
      'Alguna vez gritaste tanto que los vecinos pensaron que estaban carneando un chancho.',
    ],
  },
  oros: {
    futuro: [
      'En {n} {días} alguien te va a pagar un hotel solo para verte el culo en el jacuzzi.',
      'Se viene alguien con plata que te va a llenar las tetas de billetes… y después los va a sacar con la boca.',
      'Tu culo va a cotizar en bolsa: en {n} {días} alguien te va a ofrecer el oro y el moro por una noche.',
    ],
    presente: [
      'Hoy tus tetas valen más que el dólar. Y eso que el dólar está carísimo.',
      'Ahora mismo tenés un cuerpo de lujo y una billetera de oferta. Usá lo primero, {N}.',
    ],
    pasado: [
      'Hace {n} {años} pagaste un taxi a las cuatro de la mañana para ir a "una última copa". Las cartas saben que no hubo copa.',
      'Alguna vez te regalaron una tanga con brillitos. Las cartas preguntan si la usaste o la tenés de adorno.',
    ],
  },
  espadas: {
    futuro: [
      'Durante {n} {días} nadie te va a tocar ni las tetas ni el culo. Solo tu abuela, para pellizcarte los cachetes.',
      'En {n} {días} vas a estar en lo mejor y te va a dar un calambre en el culo. Sí, ahí. Las espadas son crueles.',
      'Las espadas dicen: {n} {días} de sequía. Vas a gritar "¡la concha de la lora!", pero de bronca.',
    ],
    presente: [
      'Ahora mismo tus tetas y tu culo están de vacaciones forzadas: nadie los visita hace rato.',
      'Hoy lo más caliente que vas a tocar es la pava del mate.',
    ],
    pasado: [
      'Hace {n} {meses} te agarró un ataque de hipo en pleno momento romántico. Nadie pudo terminar.',
      'Alguna vez te enredaste con el pantalón al sacártelo y caíste de culo. Las cartas lo vieron en cámara lenta.',
    ],
  },
};
for(const p in MAS2) for(const pos in MAS2[p]) MAS[p][pos].push(...MAS2[p][pos]);

/* ---------- más arcanos picantes ---------- */
ESP.push(
  {art:'el', n:'Espejo', e:'🪞', k:12, t:{
    pasado:['El Espejo te vio en tu mejor ángulo: aquella noche en cuatro que todavía recordás cada vez que te peinás frente a él.'],
    presente:['El Espejo dice que hoy te ves tan bien que hasta vos te darías una oportunidad, {N}.'],
    futuro:['El Espejo anuncia que pronto vas a ver tu culo rebotando en el espejo del motel. Saludate.']}},
  {art:'la', n:'Lencería', e:'👙', k:13, t:{
    pasado:['La Lencería te recuerda aquella vez que te pusiste algo tan chiquito que se perdió entre las sábanas. Todavía no apareció.'],
    presente:['La Lencería dice que lo que tenés puesto ahora no tapa casi nada. Y eso está perfecto.'],
    futuro:['La Lencería anuncia un regalo con muy poca tela: te va a durar puesto menos que un semáforo en verde.']}},
  {art:'la', n:'Pluma', e:'🪶', k:9, t:{
    pasado:['La Pluma recuerda cuando te hicieron cosquillas en las tetas y terminaste a las carcajadas y sin ropa.'],
    presente:['La Pluma dice que hoy tenés la piel tan sensible que un roce en el culo te hace saltar.'],
    futuro:['La Pluma anuncia que alguien te va a recorrer todo el cuerpo… las cartas no dicen con qué, pero no es una pluma.']}},
  {art:'el', n:'Jacuzzi', e:'🛁', k:12, t:{
    pasado:['El Jacuzzi guarda tu secreto: aquella noche las burbujas no eran del motor.'],
    presente:['El Jacuzzi te espera: agua caliente, espuma y alguien que te enjabone las tetas sin que se lo pidas.'],
    futuro:['El Jacuzzi anuncia una noche de burbujas: vas a salir con los dedos como pasa de uva, pero feliz.']}},
  {art:'la', n:'Crema', e:'🍦', k:13, t:{
    pasado:['La Crema recuerda aquella vez que el postre terminó en tus tetas y nadie usó cuchara.'],
    presente:['La Crema dice que hoy tenés gusto a dulce de leche. Alguien quiere comprobarlo con la lengua.'],
    futuro:['La Crema anuncia que te van a poner crema en el culo y te la van a sacar a lengüetazos. Comprá dos potes, {N}.']}},
  {art:'el', n:'Juguete', e:'🎁', k:11, t:{
    pasado:['El Juguete recuerda la vez que se le acabaron las pilas en el mejor momento. Fue el peor apagón de tu vida.'],
    presente:['El Juguete dice que en tu cajón hay algo que vibra y no es el celular.'],
    futuro:['El Juguete anuncia una compra secreta: va a llegar en una caja sin nombre y la vas a abrir con las persianas bajas.']}},
  {art:'el', n:'Culo', e:'🍑', k:15, t:{
    pasado:['El Culo recuerda la nalgada más sonora de tu vida: el eco todavía anda por el barrio.'],
    presente:['El Culo dice que hoy tu cola está en su mejor momento: hay más de una persona mirándotela cuando caminás.'],
    futuro:['Se viene el Culo: alguien te lo va a morder, apretar y adorar como si fuera patrimonio nacional.']}},
  {art:'las', n:'Tetas', e:'🍈🍈', k:15, t:{
    pasado:['Las Tetas recuerdan aquel verano en que alguien se quedó mirándotelas tanto que se chocó contra un poste.'],
    presente:['Las Tetas dicen que hoy cualquier abrazo apretado te calienta más de la cuenta.'],
    futuro:['Las Tetas anuncian que te las van a besar, lamer y morder suavecito toda una noche. Grandes, chicas o de varón: las cartas no discriminan, {N}.']}},
  {art:'la', n:'Mañanera', e:'☀️', k:12, t:{
    pasado:['La Mañanera recuerda el día que llegaste tarde al trabajo y dijiste que había tráfico. El tráfico tenía nombre.'],
    presente:['La Mañanera dice que mañana te vas a despertar con ganas. Poné la alarma media hora antes.'],
    futuro:['Se viene la Mañanera: sexo antes del café, con aliento a almohada y todo. Las cartas dicen que vale igual.']}},
  {art:'el', n:'Rapidito', e:'⏱️', k:-4, t:{
    pasado:['El Rapidito recuerda aquella vez en el baño de una fiesta. Duró menos que la canción que sonaba.'],
    presente:['El Rapidito dice que hoy no hay tiempo para mucho: cinco minutos y a seguir con el día.'],
    futuro:['El Rapidito anuncia algo veloz: en un ascensor, entre dos pisos. Rezá para que no se trabe… o sí.']}},
  {art:'el', n:'Gemido', e:'🔊', k:14, t:{
    pasado:['El Gemido recuerda una noche en que gritaste tan fuerte que el perro del vecino se puso a aullar.'],
    presente:['El Gemido dice que hoy estás para hacer ruido. Avisá a los vecinos o poné la música fuerte.'],
    futuro:['Se viene el Gemido: alguien te va a hacer gritar "¡la concha de la lora!" de puro placer.']}},
);

/* ---------- otra tanda de arcanos picantes ---------- */
ESP.push(
  {art:'la', n:'Tanga', e:'🩲', k:13, t:{
    pasado:['La Tanga recuerda aquella vez que se te asomó por arriba del pantalón y medio colectivo se quedó mirando.'],
    presente:['La Tanga dice que hoy tenés el culo tan lindo que da pena taparlo con tanta tela.'],
    futuro:['La Tanga anuncia que alguien te la va a sacar con los dientes. Elegí una que no tenga elástico duro, {N}.']}},
  {art:'el', n:'Chupón', e:'💋', k:11, t:{
    pasado:['El Chupón recuerda aquel que te dejaron en el cuello y que tuviste que explicar en la mesa familiar como "un golpe".'],
    presente:['El Chupón dice que hoy tenés el cuello pidiendo a gritos que alguien lo muerda.'],
    futuro:['Se viene el Chupón: te van a dejar uno tan grande que vas a usar polera en pleno enero.']}},
  {art:'la', n:'Previa', e:'🍻', k:10, t:{
    pasado:['La Previa recuerda la noche en que empezaste con "una cervecita" y terminaste sin ropa en la pileta del vecino.'],
    presente:['La Previa dice que hoy, después de dos tragos, te va a agarrar tanto cariño que vas a abrazar hasta el ventilador.'],
    futuro:['La Previa anuncia una juntada que va a terminar con menos ropa de la que empezó. Llevá la tanga linda, {N}.']}},
  {art:'el', n:'Auto', e:'🚗', k:12, t:{
    pasado:['El Auto guarda tu secreto: los vidrios empañados de aquella noche no eran por la lluvia.'],
    presente:['El Auto dice que el asiento de atrás te está llamando. Revisá que no haya nadie mirando.'],
    futuro:['El Auto anuncia una noche estacionados en un lugar oscuro… y la policía tocando el vidrio en el peor momento.']}},
  {art:'la', n:'Carpa', e:'⛺', k:10, t:{
    pasado:['La Carpa recuerda un campamento en el que nadie vio las estrellas, pero la carpa se movía como si hubiera viento.'],
    presente:['La Carpa dice que hoy tenés ganas de aventura: suelo duro, mosquitos y mucha pasión.'],
    futuro:['La Carpa anuncia un fin de semana de camping: van a terminar con el culo lleno de picaduras y una sonrisa enorme.']}},
  {art:'la', n:'Foto Atrevida', e:'📸', k:12, t:{
    pasado:['La Foto Atrevida recuerda aquella vez que la mandaste al grupo equivocado. Todavía te tiemblan las piernas.'],
    presente:['La Foto Atrevida dice que hoy tenés el ángulo perfecto. Pensalo dos veces antes de apretar "enviar", {N}.'],
    futuro:['La Foto Atrevida anuncia que te va a llegar una que te va a hacer apagar la pantalla en plena reunión.']}},
  {art:'el', n:'Baile del Caño', e:'🪩', k:13, t:{
    pasado:['El Baile del Caño recuerda la noche que te colgaste del poste de la luz para hacer un show. Las cartas todavía aplauden.'],
    presente:['El Baile del Caño dice que hoy estás para mover el culo hasta el piso, aunque después te duela la rodilla.'],
    futuro:['El Baile del Caño anuncia un show privado: luces bajas, música lenta y alguien con la boca abierta mirándote.']}},
  {art:'el', n:'Masaje', e:'💆', k:12, t:{
    pasado:['El Masaje recuerda aquel que empezó en la espalda y terminó muy lejos de la espalda.'],
    presente:['El Masaje dice que hoy tenés el cuerpo tenso y que unas manos con aceite te harían olvidar hasta tu nombre.'],
    futuro:['Se viene el Masaje: aceite tibio, manos lentas y un "date vuelta" que lo va a cambiar todo.']}},
  {art:'el', n:'Sillón', e:'🛋️', k:9, t:{
    pasado:['El Sillón recuerda una película que nadie terminó de ver porque a los diez minutos ya no había ropa.'],
    presente:['El Sillón dice que hoy la cama queda muy lejos: cualquier mueble sirve.'],
    futuro:['El Sillón anuncia una noche de "vemos una peli" en la que la peli va a ser lo de menos. Prepará una frazada, {N}.']}},
  {art:'la', n:'Pileta', e:'🏊', k:11, t:{
    pasado:['La Pileta recuerda la vez que te bañaste sin malla a medianoche. El cloro todavía se acuerda de tu culo.'],
    presente:['La Pileta dice que hoy hace tanto calor que la ropa sobra. Toda.'],
    futuro:['La Pileta anuncia una noche de verano con chapuzones sin malla y besos bajo el agua. Cuidado con los vecinos del segundo piso.']}},
  {art:'la', n:'Hamaca Paraguaya', e:'🌴', k:10, t:{
    pasado:['La Hamaca Paraguaya recuerda el día que intentaron hacerlo ahí y terminaron los dos de culo en el piso.'],
    presente:['La Hamaca Paraguaya dice que hoy estás para una siesta… pero no de las que se duerme.'],
    futuro:['La Hamaca Paraguaya anuncia una tarde de mucho vaivén. Revisá que los ganchos aguanten, {N}.']}},
);

const INTRO = {
  pasado: ['En tu pasado salió {carta}.', 'Mirando para atrás, aparece {carta}.', 'Tu pasado esconde {carta}.'],
  presente: ['Hoy te acompaña {carta}.', 'En tu presente está {carta}.', 'Ahora mismo te toca {carta}.'],
  futuro: ['Y para tu futuro… ¡{carta}!', 'El futuro trae {carta}.', 'Las cartas se ponen coloradas: tu futuro trae {carta}.'],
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

/* ---------- dibujos de las cartas (SVG), versión picante ----------
   oros = moneda con un beso, copas = copa de cóctel con cereza,
   espadas = candado con corazón (la sequía), bastos = ají picante */
const LABIOS = '<path d="M-8 0 Q-4.5 -5.5 0 -2 Q4.5 -5.5 8 0 Q0 1.6 -8 0Z" fill="#d81b3c"/><path d="M-8 0 Q0 1.6 8 0 Q4 7 0 7 Q-4 7 -8 0Z" fill="#b5122e"/><path d="M-3 3.2 Q0 4.4 3 3.2" stroke="#ff8fa6" stroke-width=".8" fill="none"/>';
function simbolo(palo, x, y, s){
  const g = (inner) => `<g transform="translate(${x} ${y}) scale(${s})">${inner}</g>`;
  if(palo === 'oros') return g('<circle r="10.5" fill="#f2b630" stroke="#a5600f" stroke-width="1.5"/><circle r="8" fill="none" stroke="#a5600f" stroke-width=".8" stroke-dasharray="1.5 1.2"/><g transform="translate(0 -1) scale(.75)">' + LABIOS + '</g>');
  if(palo === 'copas') return g('<path d="M-10 -9 H10 L1 0 V8.5 H5 V10.5 H-5 V8.5 H-1 V0Z" fill="#ffd6e4" fill-opacity=".55" stroke="#c2185b" stroke-width="1.1" stroke-linejoin="round"/><path d="M-7.4 -6.4 H7.4 L0.6 0.4 H-0.6Z" fill="#ff3d7f"/><path d="M4 -12.5 Q6 -10 5.4 -8.4" stroke="#2f8a45" stroke-width=".9" fill="none"/><circle cx="5.2" cy="-7.6" r="2.3" fill="#d81b3c"/><circle cx="-3" cy="-3.6" r=".8" fill="#fff" opacity=".8"/><circle cx="-1" cy="-2" r=".6" fill="#fff" opacity=".8"/>');
  if(palo === 'espadas') return g('<path d="M-5 -2 V-6.5 A5 5 0 0 1 5 -6.5 V-2" stroke="#7b8494" stroke-width="2.4" fill="none"/><rect x="-8" y="-2.5" width="16" height="13" rx="2.6" fill="#4a5a7a" stroke="#2b3550" stroke-width="1"/><path transform="translate(0 4) scale(.45)" d="M0 6 C-10 -2 -6 -10 0 -5 C6 -10 10 -2 0 6Z" fill="#ff5d8f"/>');
  return g('<path d="M-1.5 -8 Q7 -6 5.6 3.5 Q3.6 10.5 -6.5 12 Q0.5 6 -1 0 Q-2.6 -4.5 -1.5 -8Z" fill="#e0202f" stroke="#8a1414" stroke-width="1"/><path d="M-4 -8.6 Q-1.5 -10.6 1.6 -8.4 Q-1 -6.6 -4 -8.6Z" fill="#2fae55"/><path d="M-1.2 -9.4 Q-2.2 -12.4 0.8 -13.4" stroke="#2f8a45" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M1.4 -4 Q3.6 -1 2.6 3" stroke="#ff8f8f" stroke-width="1" fill="none" stroke-linecap="round"/>');
}
// esposas de peluche (para la carta especial)
const ESPOSAS = `<g transform="translate(50 92)">
  <path d="M-9 -2 Q0 -12 9 -2" stroke="#9aa3b2" stroke-width="2.4" fill="none" stroke-dasharray="3 1.4"/>
  <circle cx="-15" cy="6" r="11" fill="none" stroke="#ff7eb6" stroke-width="7"/><circle cx="-15" cy="6" r="11" fill="none" stroke="#ffd1e3" stroke-width="7" stroke-dasharray="1.2 2.2"/>
  <circle cx="15" cy="6" r="11" fill="none" stroke="#ff7eb6" stroke-width="7"/><circle cx="15" cy="6" r="11" fill="none" stroke="#ffd1e3" stroke-width="7" stroke-dasharray="1.2 2.2"/></g>`;
const PIPS = {
  1:[[50,85]], 2:[[50,48],[50,122]], 3:[[50,42],[50,85],[50,128]], 4:[[32,50],[68,50],[32,120],[68,120]],
  5:[[32,46],[68,46],[50,85],[32,124],[68,124]], 6:[[32,44],[68,44],[32,85],[68,85],[32,126],[68,126]],
  7:[[32,42],[68,42],[50,63],[32,85],[68,85],[32,128],[68,128]], 8:[[32,40],[68,40],[50,62],[32,85],[68,85],[50,108],[32,130],[68,130]],
  9:[[30,44],[50,44],[70,44],[30,85],[50,85],[70,85],[30,126],[50,126],[70,126]],
};
const COLOR_PALO = {oros:'#c9842a', copas:'#c2185b', espadas:'#3d4f78', bastos:'#d0202f'};
// el marco cortado como en la baraja española: oros sin cortes, copas 1, espadas 2, bastos 3
const CORTES = {oros:'none', copas:'60 8', espadas:'26 6', bastos:'16 6'};
function svgFrente(num, palo){
  if(palo === 'esp') return svgEspecial(ESP[num - 1]);
  const col = COLOR_PALO[palo];
  let medio = '';
  if(num <= 9){
    const s = num === 1 ? 2.6 : (num >= 7 ? 1.05 : 1.25);
    medio = PIPS[num].map(([x, y]) => simbolo(palo, x, y, s)).join('');
    if(num === 1) medio += `<g transform="translate(50 146) scale(.7)">${LABIOS}</g>`;
  } else {
    // sota = bailarina, caballo = jinete, rey = diablito con corona
    const fig = {10:['SOTA','💃',''], 11:['CABALLO','🏇',''], 12:['REY','😈','👑']}[num];
    medio = `<rect x="16" y="28" width="68" height="114" rx="8" fill="${col}" opacity=".13"/>
      <text x="50" y="42" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="9" fill="${col}">${fig[0]}</text>
      ${fig[2] ? `<text x="50" y="66" text-anchor="middle" font-size="18">${fig[2]}</text>` : ''}
      <text x="50" y="${fig[2] ? 103 : 98}" text-anchor="middle" font-size="40">${fig[1]}</text>
      ${simbolo(palo, 30, 126, 1)}${simbolo(palo, 70, 126, 1)}<g transform="translate(50 128) scale(.7)">${LABIOS}</g>`;
  }
  return `<svg viewBox="0 0 100 170" xmlns="http://www.w3.org/2000/svg">
    <rect width="100" height="170" rx="7" fill="#fff4f0"/>
    <rect x="5" y="5" width="90" height="160" rx="5" fill="none" stroke="${col}" stroke-width="2" stroke-dasharray="${CORTES[palo]}"/>
    <text x="11" y="20" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="13" fill="${col}">${num}</text>
    <text x="89" y="160" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="13" fill="${col}" transform="rotate(180 89 155.5)">${num}</text>
    ${medio}</svg>`;
}
function svgEspecial(s){
  const titulo = (s.art + ' ' + s.n).toUpperCase();
  const fs = titulo.length > 16 ? 5.8 : titulo.length > 12 ? 7 : 8.5;
  const dibujo = s.n === 'Esposas' ? ESPOSAS : `<text x="50" y="${s.e.length > 2 ? 100 : 104}" text-anchor="middle" font-size="${s.e.length > 2 ? 30 : 46}">${s.e}</text>`;
  return `<svg viewBox="0 0 100 170" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="eg${s.n.length}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe0ea"/><stop offset="1" stop-color="#ffb3c9"/></linearGradient></defs>
    <rect width="100" height="170" rx="7" fill="url(#eg${s.n.length})"/>
    <rect x="5" y="5" width="90" height="160" rx="5" fill="none" stroke="#b8860b" stroke-width="2"/>
    <rect x="8" y="8" width="84" height="154" rx="4" fill="none" stroke="#d81b3c" stroke-width=".8"/>
    <text x="13" y="21" text-anchor="middle" font-size="11" fill="#d81b3c">★</text>
    <text x="87" y="159" text-anchor="middle" font-size="11" fill="#d81b3c">★</text>
    <text x="50" y="34" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="${fs}" fill="#7a1235">${titulo}</text>
    ${dibujo}
    <text x="50" y="146" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="6.5" fill="#b8860b" letter-spacing="1">ARCANO PICANTE</text></svg>`;
}
const SVG_DORSO = (() => {
  let p = '';
  for(let y = 18; y < 165; y += 22) for(let x = (y / 22 % 2 ? 22 : 11); x < 95; x += 22)
    p += `<g transform="translate(${x} ${y}) scale(.55)" opacity=".4">${LABIOS}</g>`;
  return `<svg viewBox="0 0 100 170" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="dg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a1235"/><stop offset="1" stop-color="#2a0716"/></linearGradient></defs>
    <rect width="100" height="170" rx="7" fill="url(#dg)"/>${p}
    <rect x="5" y="5" width="90" height="160" rx="5" fill="none" stroke="#f6b94a" stroke-width="1.6"/>
    <circle cx="50" cy="85" r="21" fill="#2a0716" stroke="#f6b94a" stroke-width="1.6"/>
    <text x="50" y="93" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="20" fill="#ffe2a8">18+</text>
    ${simbolo('bastos', 50, 52, .9)}<g transform="translate(50 120) scale(.9)">${LABIOS}</g></svg>`;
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
// Opciones de texto para una carta en una posición. f = de los fuertes (salen más seguido).
function opciones(c, pos){
  if(c.palo === 'esp') return ESP[c.num - 1].t[pos].map(t => ({t, f:true}));
  if(c.num >= 10) return F[c.num][c.palo].map(t => ({t, f:true}));
  return [...MAS[c.palo][pos].map(t => ({t, f:true})), ...T[c.palo][pos].map(t => ({t, f:false}))];
}
const idTexto = t => semilla(t).toString(36);
// Saca 3 cartas cuyos textos todavía no salieron hoy en este aparato.
function armarTirada(usados){
  const m = [];
  for(const palo of Object.keys(PALOS)) for(let n = 1; n <= 12; n++) m.push({num:n, palo});
  ESP.forEach((x, i) => m.push({num:i + 1, palo:'esp'}));   // los arcanos picantes
  for(let i = m.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [m[i], m[j]] = [m[j], m[i]]; }
  const out = [];
  for(const pos of POS){
    let elegida = null;
    for(const c of m){
      if(out.some(o => o.num === c.num && o.palo === c.palo)) continue;
      const libres = opciones(c, pos).filter(o => !usados.has(idTexto(o.t)));
      if(!libres.length) continue;
      const fuertes = libres.filter(o => o.f);
      const o = fuertes.length && rnd() < .6 ? azar(fuertes) : azar(libres);
      elegida = {num:c.num, palo:c.palo, id:idTexto(o.t), tpl:o.t, itpl:azar(INTRO[pos])};
      break;
    }
    if(!elegida) return null;
    out.push(elegida); usados.add(elegida.id);
  }
  return out;
}
// Lo de hoy en este aparato: textos que ya salieron y la lectura de cada combinación de datos.
function leerHoy(){
  let h = null; try{ h = JSON.parse(localStorage.getItem('tpic_hoy') || 'null'); }catch(e){}
  if(!h || h.dia !== diaPY() || !Array.isArray(h.usados)) h = {dia:diaPY(), usados:[], lecturas:{}};
  return h;
}
/* ---------- barajar, repartir en tres mazos y elegir ---------- */
const espera = ms => new Promise(r => setTimeout(r, ms));
const MOV = !matchMedia('(prefers-reduced-motion: reduce)').matches;
function animar(el, frames, opts){
  const a = el.animate(frames, Object.assign({fill:'forwards', easing:'cubic-bezier(.4,.1,.3,1)'}, opts));
  return a.finished.then(() => { const last = frames[frames.length - 1]; if(last.transform !== undefined) el.style.transform = last.transform; if(last.opacity !== undefined) el.style.opacity = last.opacity; a.cancel(); }).catch(() => {});
}
let corrida = 0, listo = false;   // corrida: para cortar un barajado viejo si se vuelve a tirar
const VIS = 15;                    // cartas que se ven en el mazo animado (5 por montón)
const base = i => `translate(${(i % 3 - 1) * 0.4}px,${-i * 0.7}px)`;

async function ritual(){
  const yo = ++corrida, vivo = () => yo === corrida;
  listo = false;
  const zona = $('#zonaMazo'); zona.classList.remove('chica');
  zona.querySelectorAll('.mz,.pila').forEach(e => e.remove());
  const slots = [...document.querySelectorAll('#tirada .slot')];
  const els = [];
  for(let i = 0; i < VIS; i++){ const e = document.createElement('div'); e.className = 'mz'; e.innerHTML = SVG_DORSO; e.style.zIndex = i; e.style.transform = base(i); zona.appendChild(e); els.push(e); }
  $('#msg').textContent = 'Concentrate en tu vida amorosa…';
  await espera(900); if(!vivo()) return;

  // barajar: abanico y dos mezclas
  $('#msg').textContent = 'Barajando las cartas…';
  const w = zona.clientWidth, dx = Math.min(w * 0.2, 90);
  sonido.barajar(0.6);
  await Promise.all(els.map((e, i) => animar(e, [{transform:base(i)}, {transform:`translateY(-8px) rotate(${(i - (VIS - 1) / 2) * 8}deg)`}], {duration:600, delay:i * 18})));
  await espera(220);
  await Promise.all(els.map((e, i) => animar(e, [{transform:e.style.transform}, {transform:base(i)}], {duration:420})));
  for(let r = 0; r < (MOV ? 2 : 1); r++){
    if(!vivo()) return;
    const mitad = Math.ceil(VIS / 2), izq = els.slice(0, mitad), der = els.slice(mitad);
    await Promise.all([...izq.map((e, i) => animar(e, [{transform:e.style.transform}, {transform:`translate(${-dx}px,${-i * 0.7}px) rotate(-10deg)`}], {duration:360})),
      ...der.map((e, i) => animar(e, [{transform:e.style.transform}, {transform:`translate(${dx}px,${-i * 0.7}px) rotate(10deg)`}], {duration:360}))]);
    sonido.barajar(0.9);
    const orden = []; for(let i = 0; i < mitad; i++){ orden.push(izq[i]); if(der[i]) orden.push(der[i]); }
    await Promise.all(orden.map((e, k) => { e.style.zIndex = k; return animar(e, [{transform:e.style.transform}, {transform:`translate(0,${-k * 0.7 - 10}px)`}, {transform:base(k)}], {duration:400, delay:k * 40}); }));
    els.splice(0, els.length, ...orden);
  }
  if(!vivo()) return;

  // repartir en tres mazos, una carta por vez
  $('#msg').textContent = 'Repartiendo en tres mazos…';
  const gx = Math.min(w * 0.31, 130);
  const pilas = [[], [], []];
  for(let k = VIS - 1, n = 0; k >= 0; k--, n++){
    if(!vivo()) return;
    const e = els[k], gi = n % 3;
    pilas[gi].push(e); e.style.zIndex = 20 + n;
    sonido.repartir(.5);
    await animar(e, [{transform:e.style.transform}, {transform:`translate(${(gi - 1) * gx}px,${-(pilas[gi].length - 1) * 0.8}px) rotate(${(Math.random() * 6 - 3).toFixed(1)}deg)`}], {duration:MOV ? 190 : 60});
  }
  if(!vivo()) return;

  // la persona elige su mazo
  $('#msg').textContent = datos.nombre + ', elegí tu mazo';
  const elegido = await new Promise(res => {
    pilas.forEach((p, gi) => {
      const b = document.createElement('div'); b.className = 'pila';
      b.style.left = `calc(50% + ${(gi - 1) * gx}px - var(--mw)/2)`;
      b.setAttribute('role', 'button'); b.setAttribute('aria-label', 'Mazo ' + (gi + 1));
      b.innerHTML = `<b>${['Mazo 1', 'Mazo 2', 'Mazo 3'][gi]}</b>`;
      b.onclick = () => { zona.querySelectorAll('.pila').forEach(x => x.remove()); res(gi); };
      zona.appendChild(b);
    });
  });
  if(!vivo()) return;
  sonido.toque();
  $('#msg').textContent = 'Mmm… buena elección 😏';
  // los otros dos mazos se van
  pilas.forEach((p, gi) => { if(gi !== elegido) p.forEach((e, k) => animar(e, [{transform:e.style.transform, opacity:1}, {transform:`translate(${(gi - 1) * gx * 1.6}px,${40 - k}px) rotate(${(gi - 1) * 25}deg)`, opacity:0}], {duration:600, delay:k * 30})); });
  const mio = pilas[elegido];
  await Promise.all(mio.map((e, k) => animar(e, [{transform:e.style.transform}, {transform:`translate(${(elegido - 1) * gx}px,${-k * 0.8 - 18}px)`}], {duration:320})));
  await espera(250); if(!vivo()) return;

  // las tres cartas de arriba de su mazo van a la mesa
  for(let k = 0; k < slots.length; k++){
    if(!vivo()) return;
    const s = slots[k], cEl = s.querySelector('.carta'), top = mio.pop();
    const a = top.getBoundingClientRect(), b = cEl.getBoundingClientRect();
    top.remove();
    s.style.visibility = 'visible';
    sonido.repartir(1);
    await animar(cEl, [{transform:`translate(${a.left - b.left + (a.width - b.width) / 2}px,${a.top - b.top + (a.height - b.height) / 2}px) scale(${a.width / b.width}) rotate(${(Math.random() * 30 - 15).toFixed(1)}deg)`},
      {transform:'none'}], {duration:600, easing:'cubic-bezier(.2,.8,.3,1)'});
  }
  await espera(200);
  zona.classList.add('chica');
  setTimeout(() => { if(vivo()) zona.querySelectorAll('.mz').forEach(e => e.remove()); }, 800);
  $('#msg').textContent = 'Tocá cada carta para darla vuelta';
  $('#btnTodas').classList.remove('oculto');
  listo = true;
}

/* ---------- música de fondo con toque sensual (todo sintetizado) + efectos ---------- */
const sonido = (function(){
  let ctx = null, master = null, musica = null, on = true;
  try{ on = localStorage.getItem('tpic_musica') !== '0'; }catch(e){}
  const btn = $('#btnSnd');
  function pintar(){ btn.textContent = on ? '🎵' : '🔇'; btn.title = on ? 'Silenciar la música' : 'Activar la música'; }
  pintar();
  function crear(){
    if(ctx) return true;
    try{ ctx = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){ return false; }
    master = ctx.createGain(); master.gain.value = on ? 1 : 0;
    const del = ctx.createDelay(1.5); del.delayTime.value = .36; const fb = ctx.createGain(); fb.gain.value = .3; const wet = ctx.createGain(); wet.gain.value = .28;
    del.connect(fb); fb.connect(del); del.connect(wet); wet.connect(ctx.destination);
    master.connect(ctx.destination); master.connect(del);
    return true;
  }
  // acordes lentos y graves (La menor 9, Re menor 9, Fa maj7, Mi 7) a 72 pulsos por minuto
  const ACORDES = [[110, 130.81, 164.81, 246.94], [73.42, 174.61, 220, 261.63], [87.31, 164.81, 220, 261.63], [82.41, 146.83, 207.65, 246.94]];
  const BAJO = [55, 73.42, 43.65, 41.2];
  const PULSO = 60 / 72;
  function arrancarMusica(){
    if(musica || !ctx) return;
    const out = ctx.createGain(); out.gain.value = 0; out.connect(master);
    out.gain.setTargetAtTime(1, ctx.currentTime, 2.5);
    // colchón cálido con filtro que "respira"
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650; lp.Q.value = 1.2; lp.connect(out);
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .09; lg.gain.value = 280; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    const pad = ctx.createGain(); pad.gain.value = .045; pad.connect(lp);
    const osc = ACORDES[0].map((fq, i) => { const o = ctx.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = fq; o.detune.value = (i - 1.5) * 7; o.connect(pad); o.start(); return o; });
    let ac = 0, paso = 0;
    // el bajo marca el ritmo lento; cada 8 pulsos cambia el acorde
    const tic = () => {
      if(!musica) return;
      if(paso % 8 === 0){ ac = paso ? (ac + 1) % ACORDES.length : 0; osc.forEach((o, i) => o.frequency.setTargetAtTime(ACORDES[ac][i], ctx.currentTime, .6)); }
      const t = ctx.currentTime;
      if(paso % 4 === 0 || paso % 4 === 2 || (paso % 8 === 7)) bajo(BAJO[ac] * (paso % 8 === 7 ? 1.5 : 1), t);
      if(paso % 2 === 1) plato(t);
      if(paso % 8 === 3 && Math.random() < .7) suspiro(t);
      paso++;
    };
    const cada = setInterval(tic, PULSO * 1000);
    musica = {out, osc, lfo, cada};
    tic();
  }
  function bajo(fq, t){
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = fq; f.type = 'lowpass'; f.frequency.value = 380;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.16, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + PULSO * 1.6);
    o.connect(f); f.connect(g); g.connect(musica.out); o.start(t); o.stop(t + PULSO * 1.7);
  }
  function plato(t){   // un platillo muy suave, como escobilla
    const n = Math.floor(ctx.sampleRate * .12), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for(let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = ctx.createBufferSource(); s.buffer = buf; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6500;
    const g = ctx.createGain(); g.gain.value = .025; s.connect(f); f.connect(g); g.connect(musica.out); s.start(t);
  }
  function suspiro(t){   // una frase corta tipo saxo suave, con vibrato
    const NOTAS = [440, 523.25, 587.33, 659.25, 783.99];
    let k = Math.floor(Math.random() * 3);
    for(let j = 0; j < 3; j++){
      const ti = t + j * PULSO * .75, dur = PULSO * (j === 2 ? 2.2 : .8);
      const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(), vib = ctx.createOscillator(), vg = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = NOTAS[k] / 2; f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = 2;
      vib.frequency.value = 5; vg.gain.value = 4; vib.connect(vg); vg.connect(o.frequency);
      g.gain.setValueAtTime(0, ti); g.gain.linearRampToValueAtTime(.028, ti + .12); g.gain.setTargetAtTime(0, ti + dur * .7, .25);
      o.connect(f); f.connect(g); g.connect(musica.out); o.start(ti); vib.start(ti); o.stop(ti + dur + 1); vib.stop(ti + dur + 1);
      k = Math.max(0, Math.min(NOTAS.length - 1, k + (Math.random() < .5 ? 1 : -1)));
    }
  }
  function campanita(fq, vol, dur, cuando = 0){
    if(!ctx) return;
    const t = ctx.currentTime + cuando, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = fq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .05);
  }
  function ruido(dur, fq, vol, cuando = 0, q = 1.2, barrido){
    if(!ctx) return;
    const t = ctx.currentTime + cuando, n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for(let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ctx.createBufferSource(); s.buffer = buf; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fq; f.Q.value = q;
    if(barrido) f.frequency.exponentialRampToValueAtTime(barrido, t + dur);
    const g = ctx.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(master); s.start(t);
  }
  return {
    activar(){ if(!crear()) return; if(ctx.state === 'suspended') ctx.resume(); if(on) arrancarMusica(); },
    alternar(){
      on = !on; try{ localStorage.setItem('tpic_musica', on ? '1' : '0'); }catch(e){}
      if(crear()){ if(ctx.state === 'suspended') ctx.resume(); master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, .15); if(on) arrancarMusica(); }
      pintar();
    },
    toque(){ if(ctx && on){ campanita(659.25, .04, 1.2); campanita(987.77, .025, 1.4, .08); } },
    barajar(s){ if(!ctx || !on) return; const n = Math.round(10 * s) + 3; for(let i = 0; i < n; i++) ruido(.035, 2600 + Math.random() * 1800, .16, i * .045 + Math.random() * .02, 1.5); },
    repartir(v = 1){ if(ctx && on) ruido(.24, 900, .2 * v, 0, .8, 3500); },
    revelar(k){ if(!ctx || !on) return; const b = [440, 523.25, 659.25][k % 3]; campanita(b, .05, 2.2); campanita(b * 1.5, .03, 2.4, .09); campanita(b * 2, .015, 2.6, .18); },
  };
})();
$('#btnSnd').onclick = () => sonido.alternar();
// el primer toque en la página habilita el audio (los navegadores lo exigen)
addEventListener('pointerdown', function primero(){ sonido.activar(); removeEventListener('pointerdown', primero); }, {once:true});

function nuevaTirada(){
  const color = datos.color === 'otro' ? 'otro:' + normal(datos.colorTxt) : datos.color;
  const clave = [normal(datos.nombre), color, datos.edad].join('|');
  const h = leerHoy();
  let base = h.lecturas[clave];   // misma persona, mismos datos, mismo día: la misma lectura
  if(!base){
    rnd = generador(semilla(clave + '|' + diaPY()));
    const usados = new Set(h.usados);
    base = armarTirada(usados);
    if(!base){ h.usados = []; base = armarTirada(new Set()); }   // ya salieron todos los textos: se empieza de nuevo
    rnd = Math.random;
    h.usados.push(...base.map(c => c.id));
    h.lecturas[clave] = base;
    try{ localStorage.setItem('tpic_hoy', JSON.stringify(h)); }catch(e){}
  }
  tirada = base.map(c => ({...c, intro:rellenar(c.itpl, c.num, c.palo, datos), txt:rellenar(c.tpl, c.num, c.palo, datos)}));
  vueltas = 0;
  $('#cab').innerHTML = `<h2>🌶️ ${esc(datos.nombre)} 🌶️</h2><p>${datos.edad} años · ropa interior: ${esc(datos.colorTxt.toLowerCase())}</p>`;
  $('#msg').textContent = '';
  $('#lectura').innerHTML = '';
  $('#finBtns').classList.add('oculto');
  $('#btnTodas').classList.add('oculto');
  $('#tirada').innerHTML = tirada.map((c, i) => `
    <div class="slot" data-i="${i}" style="visibility:hidden">
      <div class="pl">${POS_N[POS[i]]}</div>
      <div class="carta"><div class="giro">
        <div class="cara dorso">${SVG_DORSO}</div>
        <div class="cara frente">${svgFrente(c.num, c.palo)}</div>
      </div></div>
      <div class="nm">${esc(corto(c.num, c.palo))}</div>
    </div>`).join('');
  pantalla('pMesa');
  ritual();
  try{ window.JPY_CONTAR && window.JPY_CONTAR('p'); }catch(e){}   // contador del panel del dueño
}
$('#tirada').onclick = e => {
  const s = e.target.closest('.slot'); if(!listo || !s || s.classList.contains('vuelta')) return;
  darVuelta(s);
};
function darVuelta(s){
  s.classList.remove('entra'); s.classList.add('vuelta');
  vueltas++;
  const i = +s.dataset.i, c = tirada[i];
  chispas(s); sonido.revelar(i);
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
  if(!listo) return;
  $('#btnTodas').classList.add('oculto');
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
    if(c.palo === 'esp'){ v += ESP[c.num - 1].k; continue; }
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
$('#btnDatos').onclick = () => { corrida++; pantalla('pDatos'); };

/* ---------- chispas al dar vuelta ---------- */
const cv = $('#chispas'), cx = cv.getContext('2d');
let parts = [], anim = 0;
function medir(){ cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; }
medir(); addEventListener('resize', medir);
function chispas(el){
  const r = el.querySelector('.carta').getBoundingClientRect();
  const ems = ['❤️','🔥','🌶️','💋','✨'];
  if(parts.length > 120) parts = parts.slice(-60);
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
