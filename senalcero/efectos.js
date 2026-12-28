// Prepara los efectos gráficos antes de empezar. Sin esto, el navegador los compila de uno en
// uno la primera vez que aparecen y congela la página (casi dos minutos la primera visita).
window.Efectos = (() => {
  // Godot compila para cada material una variante con todas las luces que nunca dibuja: se le
  // quitan las luces para que cueste poco. Las que sí se usan llevan siempre DISABLE_LIGHTMAP.
  const SOBRA = ['LIGHTMAP', 'LIGHT_DIRECTIONAL', 'LIGHT_OMNI', 'LIGHT_SPOT', 'LIGHT_AREA', 'FOG'].map(n => '#define DISABLE_' + n + '\n').join('');
  const P = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype;
  if (P) {
    const poner = P.shaderSource;
    P.shaderSource = function (s, t) {
      if (t.includes('#define BASE_PASS\n') && !t.includes('#define DISABLE_LIGHTMAP\n')) t = t.replace(/^(#version[^\n]*\n)/, '$1' + SOBRA);
      // El juego no usa atractores ni choques de partículas
      else if (t.includes('#define MAX_ATTRACTORS 32')) t = t.replace('#define MAX_ATTRACTORS 32', '#define MAX_ATTRACTORS 1').replace('#define MAX_COLLIDERS 32', '#define MAX_COLLIDERS 1');
      return poner.call(this, s, t);
    };
  }

  const EXTENSIONES = ('EXT_clip_control EXT_color_buffer_float EXT_color_buffer_half_float EXT_conservative_depth EXT_depth_clamp ' +
    'EXT_disjoint_timer_query_webgl2 EXT_float_blend EXT_polygon_offset_clamp EXT_texture_compression_bptc EXT_texture_compression_rgtc ' +
    'EXT_texture_filter_anisotropic EXT_texture_norm16 KHR_parallel_shader_compile NV_shader_noperspective_interpolation OES_texture_float_linear ' +
    'OVR_multiview2 WEBGL_blend_func_extended WEBGL_clip_cull_distance WEBGL_compressed_texture_s3tc WEBGL_compressed_texture_s3tc_srgb ' +
    'WEBGL_multi_draw WEBGL_polygon_mode').split(' ');

  // La lista sale de jugar de verdad (web/construir.ps1). Compilarlos aquí, varios a la vez,
  // los deja guardados en el navegador y Godot los encuentra hechos.
  const preparar = async (archivo, avance) => {
    if (!P || !/Chrome\//.test(navigator.userAgent) || !window.DecompressionStream) return;
    const r = await fetch(archivo);
    if (!r.ok) return;
    // Los textos se repiten mucho: van como listas de renglones
    const {R, T, L} = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
    const tx = T.map(t => t.map(i => R[i]).join('\n'));
    // El mismo lienzo, opciones y extensiones que abre Godot; si no, para el navegador serían otros efectos
    const gl = document.getElementById('canvas').getContext('webgl2', {alpha: false, depth: true, stencil: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'default', failIfMajorPerformanceCaveat: false, desynchronized: false});
    const ext = gl && gl.getExtension('KHR_parallel_shader_compile');
    if (!ext) return;
    for (const e of EXTENSIONES) gl.getExtension(e);
    const limite = performance.now() + 150000;
    let sigue = 0, hechos = 0, cola = [];
    while ((sigue < L.length || cola.length) && performance.now() < limite && !gl.isContextLost()) {
      while (sigue < L.length && cola.length < 12) {
        const d = L[sigue++], p = gl.createProgram();
        const partes = d.s.map((i, n) => {
          const s = gl.createShader(n ? gl.VERTEX_SHADER : gl.FRAGMENT_SHADER);
          gl.shaderSource(s, tx[i]); gl.compileShader(s); gl.attachShader(p, s);
          return s;
        });
        for (const [i, n] of d.a) gl.bindAttribLocation(p, i, n);
        if (d.v) gl.transformFeedbackVaryings(p, d.v[0], d.v[1]);
        gl.linkProgram(p);
        cola.push([p, partes]);
      }
      gl.flush();
      await new Promise(f => setTimeout(f, 30));
      cola = cola.filter(([p, partes]) => {
        if (!gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) return true;
        partes.forEach(s => gl.deleteShader(s));
        gl.deleteProgram(p);
        hechos++;
        return false;
      });
      avance(hechos / L.length);
    }
  };
  return {preparar};
})();
