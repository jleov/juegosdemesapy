// Compone y graba la música de fondo del Tarot Picante (un loop suave tipo lounge / R&B).
// Uso:  node musica.mjs salida.wav   y después   ffmpeg -i salida.wav -b:a 128k ../musica.mp3
// Todo es sintetizado acá mismo: piano eléctrico, bajo redondo, batería suave, colchón de cuerdas
// y una melodía tranquila. Acordes mayores y cálidos (Fa maj9, Mi m7, Re m9, Sol 13) a 84 pulsos por minuto.
import { writeFileSync } from 'node:fs';

const SR = 44100, BPM = 84, B = 60 / BPM, BAR = 4 * B, BARS = 16, LEN = BARS * BAR, TAIL = 5;
const N = Math.ceil((LEN + TAIL) * SR), LENs = Math.round(LEN * SR);
const L = new Float32Array(N), R = new Float32Array(N), REV = new Float32Array(N), ECO = new Float32Array(N);
let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const TAU = Math.PI * 2;

// acordes: bajo + voces
const CH = [
  {b:41, v:[57, 60, 64, 67]},   // Fa maj9
  {b:40, v:[55, 59, 62, 69]},   // Mi m7(11)
  {b:38, v:[53, 57, 60, 64]},   // Re m9
  {b:43, v:[53, 57, 59, 64]},   // Sol 13
];

function poner(i, l, r, rev = 0, eco = 0){ if(i < 0 || i >= N) return; L[i] += l; R[i] += r; REV[i] += (l + r) * .5 * rev; ECO[i] += (l + r) * .5 * eco; }

// piano eléctrico (FM), con trémolo estéreo suave
function piano(t0, m, vel, dur){
  const f = mtof(m), n = Math.floor((dur + 1.4) * SR), i0 = Math.floor(t0 * SR);
  for(let k = 0; k < n; k++){
    const t = k / SR;
    let env = Math.min(1, t / .004) * Math.exp(-t / 1.3);
    if(t > dur) env *= Math.exp(-(t - dur) / .18);
    if(env < 1e-5 && t > dur) break;
    const I = 1.6 * Math.exp(-t / .22) + .22;
    const v = Math.sin(TAU * f * t + I * Math.sin(TAU * f * t)) + .05 * Math.sin(TAU * f * 4 * t) * Math.exp(-t / .06);
    const T = t0 + t, p = .5 + .28 * Math.sin(TAU * 3.8 * T);
    const s = v * env * vel * .115;
    poner(i0 + k, s * (1 - p) * 1.4, s * p * 1.4, .35);
  }
}
// bajo redondo
function bajo(t0, m, vel, dur){
  const f = mtof(m), n = Math.floor((dur + .4) * SR), i0 = Math.floor(t0 * SR);
  for(let k = 0; k < n; k++){
    const t = k / SR;
    let env = Math.min(1, t / .01) * Math.exp(-t / 1.1);
    if(t > dur) env *= Math.exp(-(t - dur) / .07);
    const v = Math.sin(TAU * f * t) + .28 * Math.sin(TAU * 2 * f * t) * Math.exp(-t / .3) + .08 * Math.sin(TAU * 3 * f * t) * Math.exp(-t / .1);
    const s = v * env * vel * .2;
    poner(i0 + k, s, s, .05);
  }
}
// bombo suave
function bombo(t0, vel){
  const i0 = Math.floor(t0 * SR), n = Math.floor(.45 * SR); let ph = 0;
  for(let k = 0; k < n; k++){
    const t = k / SR, f = 46 + 70 * Math.exp(-t / .035);
    ph += TAU * f / SR;
    const s = Math.sin(ph) * Math.exp(-t / .2) * vel * .36;
    poner(i0 + k, s, s, 0);
  }
}
// aro / chasquido suave en el 2 y el 4
function aro(t0, vel){
  const i0 = Math.floor(t0 * SR), n = Math.floor(.35 * SR); let lp = 0, lp2 = 0;
  for(let k = 0; k < n; k++){
    const t = k / SR, w = rnd() * 2 - 1;
    lp += (w - lp) * .35; lp2 += (lp - lp2) * .08;          // banda alrededor de 1,5 kHz
    const s = ((lp - lp2) * Math.exp(-t / .09) * .55 + Math.sin(TAU * 205 * t) * Math.exp(-t / .03) * .22) * vel * .5;
    poner(i0 + k, s * .9, s * 1.1, .5);
  }
}
// platillo cerrado
function hat(t0, vel){
  const i0 = Math.floor(t0 * SR), n = Math.floor(.12 * SR); let lp = 0;
  for(let k = 0; k < n; k++){
    const t = k / SR, w = rnd() * 2 - 1; lp += (w - lp) * .5;
    const s = (w - lp) * Math.exp(-t / .025) * vel * .07;
    poner(i0 + k, s * .8, s * 1.2, .15);
  }
}
// colchón de cuerdas muy suave (sierras desafinadas y filtradas)
function cuerdas(t0, m, dur, vel){
  const f = mtof(m), n = Math.floor((dur + 1.2) * SR), i0 = Math.floor(t0 * SR);
  let p1 = rnd(), p2 = rnd(), lp = 0, lp2 = 0;
  for(let k = 0; k < n; k++){
    const t = k / SR;
    let env = Math.min(1, t / .9);
    if(t > dur) env *= Math.exp(-(t - dur) / .35);
    p1 = (p1 + f * 1.003 / SR) % 1; p2 = (p2 + f * .997 / SR) % 1;
    const w = (p1 * 2 - 1) + (p2 * 2 - 1);
    lp += (w - lp) * .06; lp2 += (lp - lp2) * .06;
    const s = lp2 * env * vel * .03;
    poner(i0 + k, s, s, .6);
  }
}
// melodía: voz suave con vibrato que entra de a poco
function voz(t0, m, dur, vel){
  const f = mtof(m), n = Math.floor((dur + .6) * SR), i0 = Math.floor(t0 * SR); let ph = 0;
  for(let k = 0; k < n; k++){
    const t = k / SR;
    let env = Math.min(1, t / .04) * (0.75 + .25 * Math.exp(-t / .3));
    if(t > dur) env *= Math.exp(-(t - dur) / .12);
    const vib = 1 + .0045 * Math.sin(TAU * 5.2 * t) * Math.min(1, Math.max(0, (t - .2) / .4));
    ph += TAU * f * vib / SR;
    const v = Math.sin(ph) + .18 * Math.sin(2 * ph) + .06 * Math.sin(3 * ph);
    const s = v * env * vel * .1;
    poner(i0 + k, s, s, .45, .35);
  }
}

const hum = () => (rnd() - .5) * .012;   // un poquito de "mano humana"
for(let bar = 0; bar < BARS; bar++){
  const t = bar * BAR, c = CH[bar % 4], sig = CH[(bar + 1) % 4];
  // piano: acorde en el 1 y otro sincopado en el "y" del 3
  c.v.forEach((m, j) => piano(t + j * .012 + hum(), m, .9 - j * .06, B * 1.6));
  c.v.forEach((m, j) => piano(t + 2.5 * B + j * .01 + hum(), m, .6 - j * .05, B * 1.1));
  if(bar % 2) c.v.slice(2).forEach((m, j) => piano(t + 1.5 * B + hum(), m + 12, .32, B * .4));
  // bajo
  bajo(t, c.b, 1, B * 1.3);
  bajo(t + 1.75 * B, c.b, .55, B * .25);
  bajo(t + 2.5 * B, c.b + 7, .8, B * .8);
  bajo(t + 3.5 * B, sig.b + (sig.b > c.b ? -1 : 1), .6, B * .4);
  // batería
  bombo(t, 1); bombo(t + 1.75 * B, .45); bombo(t + 2.5 * B, .8);
  aro(t + B, 1); aro(t + 3 * B, 1);
  for(let k = 0; k < 8; k++) hat(t + (k * .5 + (k % 2 ? .08 : 0)) * B + hum(), k % 2 ? .6 : 1);
  // cuerdas
  c.v.forEach(m => cuerdas(t, m, BAR - .2, bar < 8 ? .6 : 1));
}
// melodía (compases 9 a 16): [compás, pulso, nota, duración en pulsos]
const MEL = [
  [8, .5, 72, .5], [8, 1, 76, 1], [8, 2.5, 74, .5], [8, 3, 72, 1.5],
  [9, .5, 71, .5], [9, 1, 67, 2.5],
  [10, .5, 69, .5], [10, 1, 72, .5], [10, 1.5, 74, .5], [10, 2, 77, 1.5], [10, 3.5, 76, .5],
  [11, 0, 74, 2], [11, 2.5, 71, .5], [11, 3, 67, 1],
  [12, .5, 72, .5], [12, 1, 76, .75], [12, 1.75, 79, 1.25], [12, 3, 76, 1],
  [13, 0, 74, .5], [13, .5, 72, .5], [13, 1, 71, 2.5],
  [14, .5, 69, .5], [14, 1, 72, .5], [14, 1.5, 77, 1], [14, 2.5, 76, .5], [14, 3, 74, 1],
  [15, 0, 71, 1], [15, 1, 74, 2.6],
];
MEL.forEach(([bar, beat, m, d]) => voz(bar * BAR + beat * B + hum(), m, d * B * .95, 1));

// eco de la melodía (ping-pong de 3/4 de pulso)
{
  const d = Math.round(.75 * B * SR); const bl = new Float32Array(N), br = new Float32Array(N);
  for(let i = 0; i < N; i++){
    const inL = ECO[i] + (i >= d ? br[i - d] * .32 : 0), inR = (i >= d ? bl[i - d] * .32 : 0);
    bl[i] = inL; br[i] = inR;
    if(i >= d){ L[i] += bl[i - d] * .5; R[i] += br[i - d] * .5; REV[i] += (bl[i - d] + br[i - d]) * .15; }
  }
}
// reverberación tipo sala (filtros peine + pasa-todo)
function reverb(inp, extra){
  const combs = [1557, 1617, 1491, 1422, 1277, 1356].map(x => ({d:x + extra, b:new Float32Array(x + extra), i:0, lp:0}));
  const aps = [556, 441, 341].map(x => ({d:x + extra, b:new Float32Array(x + extra), i:0}));
  const out = new Float32Array(N);
  for(let n = 0; n < N; n++){
    const x = inp[n] * .015; let y = 0;
    for(const c of combs){ const o = c.b[c.i]; c.lp = o * .72 + c.lp * .28; c.b[c.i] = x + c.lp * .84; c.i = (c.i + 1) % c.d; y += o; }
    for(const a of aps){ const o = a.b[a.i]; const v = y + o * .5; a.b[a.i] = v; y = o - v * .5; a.i = (a.i + 1) % a.d; }
    out[n] = y;
  }
  return out;
}
const wl = reverb(REV, 0), wr = reverb(REV, 23);
for(let i = 0; i < N; i++){ L[i] += wl[i] * 2.2; R[i] += wr[i] * 2.2; }

// loop sin cortes: la cola del final se suma al principio
for(let i = LENs; i < N; i++){ L[i - LENs] += L[i]; R[i - LENs] += R[i]; }
let pico = 0; for(let i = 0; i < LENs; i++) pico = Math.max(pico, Math.abs(L[i]), Math.abs(R[i]));
const g = .9 / pico;
const wav = Buffer.alloc(44 + LENs * 4);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + LENs * 4, 4); wav.write('WAVE', 8); wav.write('fmt ', 12);
wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 4, 28);
wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(LENs * 4, 40);
for(let i = 0; i < LENs; i++){
  wav.writeInt16LE(Math.round(Math.tanh(L[i] * g * 1.1) / Math.tanh(1.1) * 32000), 44 + i * 4);
  wav.writeInt16LE(Math.round(Math.tanh(R[i] * g * 1.1) / Math.tanh(1.1) * 32000), 46 + i * 4);
}
writeFileSync(process.argv[2] || 'musica.wav', wav);
console.log('listo:', LEN.toFixed(2), 'segundos');
