// Cloudflare Pages Function: GET /deck/r/<ID de 9 números>
// Lleva al Deck de esa PC (su túnel). Si el aparato tiene guardada una llave («Recordar este aparato»),
// entra solo; la llave vive en el localStorage de juegospy.com porque el link de la PC cambia.
const pagina = (cuerpo) => new Response(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Deck</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#000;color:#e8eaf0;font-family:system-ui,sans-serif;text-align:center;padding:20px;box-sizing:border-box}p{color:#9aa1ad}</style></head><body>${cuerpo}</body></html>`,
  { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });

export async function onRequestGet({ params, env, request }) {
  // ?pc=1 → desde otra PC: la pantalla para manejarla con mouse y teclado (/control); si no, el Deck del celular
  const id = String(params.id || '');
  // ?n=ID: si es el ID de un celular que comparte por esa PC, la PC lo lleva a su pantalla
  const destino = (new URL(request.url).searchParams.get('pc') ? '/control' : '/') + '?n=' + id;
  if (!/^\d{9}$/.test(id)) return pagina('<div><div style="font-size:42px">❓</div><h2>Ese ID no existe</h2><p>Revisá los 9 números.</p></div>');
  let fila = null;
  try { fila = env.DB ? await env.DB.prepare('SELECT url, ts FROM deck_pcs WHERE id = ?').bind(id).first() : null; } catch {}
  if (!fila || Date.now() - fila.ts > 50 * 60e3) {
    return pagina('<div><div style="font-size:42px">💤</div><h2>La PC está apagada o sin internet</h2><p>Cuando la PC esté prendida con el Deck abierto y el acceso remoto activado, volvé a entrar a este link.</p></div>');
  }
  const url = JSON.stringify(fila.url);
  return pagina(`<div><div style="font-size:42px">🔌</div><h2>Conectando con la PC…</h2></div>
<script>
(function () {
  var id = ${JSON.stringify(id)}, url = ${url}, destino = ${JSON.stringify(destino)}, clave = 'deckllave-' + id;
  var g = /#guardar=([a-f0-9]{64})/.exec(location.hash);
  try { if (g) localStorage.setItem(clave, g[1]); } catch (e) {}
  history.replaceState(null, '', location.pathname + location.search);
  var llave = null; try { llave = localStorage.getItem(clave); } catch (e) {}
  location.replace(g || !llave ? url + destino : url + destino + '#llave=' + llave);
})();
</script>`);
}
