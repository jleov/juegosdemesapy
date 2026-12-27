/* Casquillo y corredera de la Desert Eagle. Recibe THREE; no usa nada más.
   const cas = crearCasquillos(THREE, escena, { suelo: (x, z, y) => altura, alCaer: (punto, fuerza) => {} });
   cas.expulsar(arma, { velocidad: vectorDelJugador, escala: 1, lado: 1.9, alto: 1.75 });   // al disparar; arma = nodo con Pistol_expulsion dentro
   En primera persona: { lado: .55, alto: 1.5, escala: 1.3 } para que se vea subir y caer.
   cas.paso(dt);  cas.limpiar();
   const cor = crearCorredera(arma);  cor.disparar();  cor.paso(dt);  // corredera atrás y adelante (0,16 s) */
function crearCasquillos(T, escena, op) {
  op = Object.assign({ max: 24, vida: 3, suelo: () => 0, alCaer: null }, op);
  const R = .0069, H = .0326, perfil = [[0, 0], [R * .9, 0], [R, .0006], [R, .0016], [R * .82, .002], [R * .82, .003], [R, .0037], [R * .985, H], [R * .84, H], [R * .84, .012], [0, .012]].map(p => new T.Vector2(p[0], p[1] - H / 2));
  const geo = new T.LatheGeometry(perfil, 14), base = new T.CircleGeometry(R * .4, 10); base.rotateX(Math.PI / 2); base.translate(0, -H / 2 - .0002, 0);
  const laton = new T.MeshStandardMaterial({ color: '#d9a441', metalness: .3, roughness: .3, emissive: '#4a3208', emissiveIntensity: .55, side: T.DoubleSide }), cobre = new T.MeshStandardMaterial({ color: '#a8683a', metalness: .2, roughness: .5 });
  const lib = [], viv = [], q = new T.Quaternion(), d = new T.Vector3(), az = a => (Math.random() - .5) * 2 * a;
  const nuevo = () => { const g = new T.Group(), a = new T.Mesh(geo, laton); a.castShadow = true; g.add(a, new T.Mesh(base, cobre)); return { g, v: new T.Vector3(), w: new T.Vector3(), t: 0, n: 0, quieto: false }; };
  return {
    expulsar(arma, o) {
      o = o || {}; const e = arma.getObjectByName('Pistol_expulsion'); if (!e) return null;
      const c = lib.pop() || (viv.length >= op.max ? viv.shift() : nuevo()); e.updateWorldMatrix(true, false); e.getWorldQuaternion(q);
      c.g.position.setFromMatrixPosition(e.matrixWorld); c.g.scale.setScalar(o.escala || 1); c.g.quaternion.copy(q).multiply(new T.Quaternion().setFromAxisAngle(d.set(1, 0, 0), Math.PI / 2));
      // derecha del arma = -X, arriba = +Y, un poco hacia atrás
      c.v.set(-((o.lado || 1.9) + az(.25)), (o.alto || 1.75) + az(.25), -(.15 + az(.15))).applyQuaternion(q); if (o.velocidad) c.v.add(o.velocidad);
      c.w.set(az(9), 14 + az(8), 20 + az(9)); c.t = 0; c.n = 0; c.quieto = false; c.g.visible = true; (o.escena || escena).add(c.g); viv.push(c); return c.g;
    },
    paso(dt) {
      for (let i = viv.length - 1; i >= 0; i--) {
        const c = viv[i], p = c.g.position; c.t += dt;
        if (!c.quieto) {
          c.v.y -= 9.8 * dt; p.addScaledVector(c.v, dt); const a = c.w.length() * dt; if (a > 0) c.g.quaternion.premultiply(q.setFromAxisAngle(d.copy(c.w).normalize(), a));
          const s = op.suelo(p.x, p.z, p.y) + R * c.g.scale.x;
          if (p.y < s && c.v.y < 0) {
            const f = -c.v.y; p.y = s; c.n++; if (op.alCaer && f > .5) op.alCaer(p, Math.min(1, f / 4)); c.v.y = f * .38; c.v.x *= .6; c.v.z *= .6; c.w.multiplyScalar(.55);
            if (f < .6 || c.n > 5) { c.quieto = true; d.set(0, 1, 0).applyQuaternion(c.g.quaternion); d.y = 0; if (d.lengthSq() < .01) d.set(1, 0, 0); c.g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); }
          }
        }
        if (c.t > op.vida) { c.g.scale.multiplyScalar(Math.max(0, 1 - dt * 6)); if (c.t > op.vida + .5) { c.g.parent && c.g.parent.remove(c.g); viv.splice(i, 1); lib.push(c); } }
      }
    },
    limpiar() { for (const c of viv.splice(0)) { c.g.parent && c.g.parent.remove(c.g); lib.push(c); } },
    cuantos: () => viv.length
  };
}
function crearCorredera(arma) {
  const c = arma.getObjectByName('Pistol_corredera'), z0 = c ? c.position.z : 0, REC = .128; let t = 9;
  return { disparar() { t = 0; }, paso(dt) { if (!c || t > .2) return; t += dt; const k = t < .035 ? t / .035 : t < .06 ? 1 : Math.max(0, 1 - (t - .06) / .1); c.position.z = z0 - REC * (t < .035 ? 1 - (1 - k) * (1 - k) : k * k * (3 - 2 * k)); } };
}
/* tintineo del latón al caer (opcional): sonidoCasquillo(contextoDeAudio, fuerza 0-1, destino) */
function sonidoCasquillo(ac, f, dest) {
  const t = ac.currentTime, g = ac.createGain(); g.gain.setValueAtTime(.05 * f, t); g.gain.exponentialRampToValueAtTime(.0001, t + .16); g.connect(dest || ac.destination);
  for (const h of [3900, 6100, 8300]) { const o = ac.createOscillator(); o.frequency.value = h * (.96 + Math.random() * .08); o.connect(g); o.start(t); o.stop(t + .17); }
}
if (typeof module !== 'undefined') module.exports = { crearCasquillos, crearCorredera, sonidoCasquillo };