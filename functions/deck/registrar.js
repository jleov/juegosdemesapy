// Cloudflare Pages Function: POST /deck/registrar {id, clave, url}
// El Deck de una PC (deck-celu, remoto.mjs) anota acá el link de su túnel, que cambia en cada arranque.
// El primer registro de un ID guarda el hash de su clave; después solo esa PC puede cambiar el link.
// Usa la base D1 (variable DB) de las otras funciones.
const hex = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function onRequestPost({ request, env }) {
  const json = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  if (!env.DB) return json({ ok: false, error: 'sin base' }, 503);
  let b;
  try { b = await request.json(); } catch { return json({ ok: false, error: 'datos inválidos' }, 400); }
  const id = String(b.id || ''), clave = String(b.clave || ''), url = String(b.url || '');
  if (!/^\d{9}$/.test(id) || !/^[a-f0-9]{48}$/.test(clave) || !/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(url)) return json({ ok: false, error: 'datos inválidos' }, 400);
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS deck_pcs (id TEXT PRIMARY KEY, clave TEXT NOT NULL, url TEXT NOT NULL, ts INTEGER NOT NULL)').run();
  const h = await hex(clave);
  const fila = await env.DB.prepare('SELECT clave FROM deck_pcs WHERE id = ?').bind(id).first();
  if (fila && fila.clave !== h) return json({ ok: false, error: 'Ese ID es de otra PC' }, 403);
  await env.DB.prepare('INSERT INTO deck_pcs (id, clave, url, ts) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET url = excluded.url, ts = excluded.ts').bind(id, h, url, Date.now()).run();
  return json({ ok: true });
}
