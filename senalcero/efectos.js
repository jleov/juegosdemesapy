// Prepara los efectos gráficos antes de empezar. Sin esto, el navegador los compila de uno en
// uno la primera vez que aparecen y congela la página (casi dos minutos la primera visita).
window.Efectos = (() => {
  // Godot compila para cada material una variante con todas las luces que nunca dibuja: se le
  // quitan las luces para que cueste poco. Las que sí se usan llevan siempre DISABLE_LIGHTMAP.
  const SOBRA = ['LIGHTMAP', 'LIGHT_DIRECTIONAL', 'LIGHT_OMNI', 'LIGHT_SPOT', 'LIGHT_AREA', 'FOG'].map(n => '#define DISABLE_' + n + '\n').join('');
  const P = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype;
  // Los efectos preparados se guardan aquí y se le entregan al juego cuando pide uno igual. El
  // navegador solo recuerda unos 270 y hay más del doble: los demás se repetirían en plena partida.
  const O = {}, listos = new Map(), pedidos = new Set(), conocidos = new Set();
  const texto = new WeakMap(), sinCompilar = new WeakSet(), datos = new WeakMap(), hecho = new WeakMap();
  // Cada texto distinto, un número: se comparan números y no textos de cien mil letras
  const numeros = new Map(), num = t => { let i = numeros.get(t); if (i === undefined) numeros.set(t, i = numeros.size); return i; };
  const clave = d => JSON.stringify([d.s, d.a, d.v]);
  const dato = p => datos.get(p) || datos.set(p, {s: [], a: [], v: 0}).get(p);
  if (P) {
    for (const n of ['shaderSource', 'compileShader', 'getShaderParameter', 'getShaderInfoLog', 'attachShader', 'detachShader', 'bindAttribLocation',
      'transformFeedbackVaryings', 'linkProgram', 'deleteProgram', 'getProgramParameter']) O[n] = P[n];
    P.shaderSource = function (s, t) {
      if (t.includes('#define BASE_PASS\n') && !t.includes('#define DISABLE_LIGHTMAP\n')) t = t.replace(/^(#version[^\n]*\n)/, '$1' + SOBRA);
      // El juego no usa atractores ni choques de partículas
      else if (t.includes('#define MAX_ATTRACTORS 32')) t = t.replace('#define MAX_ATTRACTORS 32', '#define MAX_ATTRACTORS 1').replace('#define MAX_COLLIDERS 32', '#define MAX_COLLIDERS 1');
      texto.set(s, num(t));
      return O.shaderSource.call(this, s, t);
    };
    // Lo que ya se compiló igual en la preparación solo se compila de nuevo si hace falta
    P.compileShader = function (s) {
      if (conocidos.has(texto.get(s))) sinCompilar.add(s); else O.compileShader.call(this, s);
    };
    P.getShaderParameter = function (s, q) { return q === 0x8B81 && sinCompilar.has(s) ? true : O.getShaderParameter.call(this, s, q); };
    P.getShaderInfoLog = function (s) { return sinCompilar.has(s) ? '' : O.getShaderInfoLog.call(this, s); };
    P.attachShader = function (p, s) { dato(p).s.push(texto.get(s)); return O.attachShader.call(this, p, s); };
    P.detachShader = function (p, s) { if (!hecho.has(p)) O.detachShader.call(this, p, s); };
    P.bindAttribLocation = function (p, i, n) { dato(p).a.push([i, n]); return O.bindAttribLocation.call(this, p, i, n); };
    P.transformFeedbackVaryings = function (p, v, m) { dato(p).v = [v, m]; return O.transformFeedbackVaryings.call(this, p, v, m); };
    P.linkProgram = function (p) {
      const k = clave(dato(p)), q = listos.get(k);
      pedidos.add(k);
      if (q) {
        listos.delete(k);
        if (O.getProgramParameter.call(this, q, 0x8B82)) { hecho.set(p, q); return; }
        O.deleteProgram.call(this, q);  // salió mal: que lo haga el juego
      }
      for (const s of this.getAttachedShaders(p)) if (sinCompilar.delete(s)) O.compileShader.call(this, s);
      return O.linkProgram.call(this, p);
    };
    P.deleteProgram = function (p) {
      if (hecho.has(p)) { O.deleteProgram.call(this, hecho.get(p)); hecho.delete(p); }
      return O.deleteProgram.call(this, p);
    };
    for (const n of ['useProgram', 'getProgramParameter', 'getProgramInfoLog', 'validateProgram', 'getUniformLocation', 'getUniform', 'getActiveUniform',
      'getActiveUniforms', 'getUniformIndices', 'getUniformBlockIndex', 'uniformBlockBinding', 'getActiveUniformBlockName', 'getActiveUniformBlockParameter',
      'getActiveAttrib', 'getAttribLocation', 'getFragDataLocation', 'getTransformFeedbackVarying']) {
      const f = P[n];
      P[n] = function (p, ...r) { return f.call(this, p && hecho.get(p) || p, ...r); };
    }
    // Algunas tarjetas (AMD con Chrome o Brave) estiran a ratos los cuerpos en triángulos enormes
    // si se dibujan de una vez: van por partes (con 60000 aún fallaba; múltiplo de 3) y se entrega
    // cada cuerpo doblado antes de seguir.
    const acabar = P.endTransformFeedback;
    P.endTransformFeedback = function () { acabar.call(this); this.flush(); };
    const PARTE = 12000;
    for (const n of ['drawElements', 'drawElementsInstanced']) {
      const dibujar = P[n];
      P[n] = function (modo, cuantos, tipo, desde, copias) {
        if (modo !== 4 || cuantos <= PARTE) return dibujar.call(this, modo, cuantos, tipo, desde, copias);
        const mide = tipo === 0x1405 ? 4 : tipo === 0x1403 ? 2 : 1;
        for (let i = 0; i < cuantos; i += PARTE) dibujar.call(this, modo, Math.min(PARTE, cuantos - i), tipo, desde + i * mide, copias);
      };
    }
  }

  const EXTENSIONES = ('EXT_clip_control EXT_color_buffer_float EXT_color_buffer_half_float EXT_conservative_depth EXT_depth_clamp ' +
    'EXT_disjoint_timer_query_webgl2 EXT_float_blend EXT_polygon_offset_clamp EXT_texture_compression_bptc EXT_texture_compression_rgtc ' +
    'EXT_texture_filter_anisotropic EXT_texture_norm16 KHR_parallel_shader_compile NV_shader_noperspective_interpolation OES_texture_float_linear ' +
    'OVR_multiview2 WEBGL_blend_func_extended WEBGL_clip_cull_distance WEBGL_compressed_texture_s3tc WEBGL_compressed_texture_s3tc_srgb ' +
    'WEBGL_multi_draw WEBGL_polygon_mode').split(' ');

  // La lista sale de jugar de verdad (web/juntar_efectos.py). Los B primeros hacen falta para
  // empezar; los de cada mapa (M) se piden al montarlo y se hacen mientras el juego lo arma.
  let gl = null, lista = null, tx = null;
  const pedir = n => {
    const d = lista.L[n], k = clave({s: d.s.map(i => num(tx[i])), a: d.a, v: d.v});
    if (pedidos.has(k) || listos.has(k)) return null;
    const p = gl.createProgram();
    const partes = d.s.map((i, n) => {
      const s = gl.createShader(n ? gl.VERTEX_SHADER : gl.FRAGMENT_SHADER);
      O.shaderSource.call(gl, s, tx[i]); O.compileShader.call(gl, s); O.attachShader.call(gl, p, s);
      conocidos.add(num(tx[i]));
      return s;
    });
    for (const [i, n] of d.a) O.bindAttribLocation.call(gl, p, i, n);
    if (d.v) O.transformFeedbackVaryings.call(gl, p, d.v[0], d.v[1]);
    O.linkProgram.call(gl, p);
    partes.forEach(s => gl.deleteShader(s));  // se van solos con su programa
    listos.set(k, p);
    return p;
  };
  const preparar = async (archivo, avance) => {
    if (!P || !/Chrome\//.test(navigator.userAgent) || !window.DecompressionStream) return;
    const r = await fetch(archivo);
    if (!r.ok) return;
    // Los textos se repiten mucho: van como listas de renglones
    const datos = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
    tx = datos.T.map(t => t.map(i => datos.R[i]).join('\n'));
    // El mismo lienzo, opciones y extensiones que abre Godot: los efectos solo valen dentro de él
    gl = document.getElementById('canvas').getContext('webgl2', {alpha: false, depth: true, stencil: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'default', failIfMajorPerformanceCaveat: false, desynchronized: false});
    const ext = gl && gl.getExtension('KHR_parallel_shader_compile');
    if (!ext) return;
    for (const e of EXTENSIONES) gl.getExtension(e);
    lista = datos;
    const cuantos = lista.B || lista.L.length, limite = performance.now() + 150000;
    let sigue = 0, hechos = 0, cola = [];
    while ((sigue < cuantos || cola.length) && performance.now() < limite && !gl.isContextLost()) {
      while (sigue < cuantos && cola.length < 12) {
        const p = pedir(sigue++);
        if (p) cola.push(p); else hechos++;
      }
      gl.flush();
      await new Promise(f => setTimeout(f, 30));
      cola = cola.filter(p => { const falta = !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR); if (!falta) hechos++; return falta; });
      avance(hechos / cuantos);
    }
  };
  // Lo llama el juego al empezar a montar un mapa (_construir en mundo.gd)
  const mapa = nombre => {
    if (!lista || !lista.M || !lista.M[nombre] || gl.isContextLost()) return;
    const n = lista.M[nombre].filter(i => pedir(i)).length;
    gl.flush();
    console.log('Efectos del mapa ' + nombre + ': ' + n);
  };
  return {preparar, mapa};
})();
