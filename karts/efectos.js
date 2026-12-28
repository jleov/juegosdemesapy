/* =====================================================================
   Carrera Guasu: efectos gráficos
   - texturas PBR hechas en el momento (asfalto, tierra, pasto): color, relieve (normal) y aspereza
   - pasto y flores por instancias, con viento
   - cielo con sol, bruma y luz que cambia según la pista
   - agua con reflejos planos (calidad alta) o reflejo del cielo
   - postproceso: brillo de lo luminoso (bloom), rayos de sol (luz volumétrica) y corrección de color
   Todo depende de la calidad: en "baja" casi nada de esto se usa.
   ===================================================================== */
const FX = (() => {
  /* ---------- ruido y texturas ---------- */
  function rng(seed){ let t=seed>>>0; return ()=>{ t+=0x6D2B79F5; let r=Math.imul(t^t>>>15, 1|t); r^=r+Math.imul(r^r>>>7, 61|r); return ((r^r>>>14)>>>0)/4294967296; }; }
  // ruido suave que se repite sin cortes (w x h, período en celdas)
  function ruido(w, h, per, oct, seed){
    const r=rng(seed), out=new Float32Array(w*h); let amp=1, tot=0;
    for(let o=0;o<oct;o++){ const px=per<<o, py=Math.max(1, Math.round(per*h/w))<<o, g=new Float32Array(px*py); for(let i=0;i<g.length;i++) g[i]=r();
      for(let y=0;y<h;y++){ const fy=y/h*py, y0=Math.floor(fy), ty=fy-y0, sy=ty*ty*(3-2*ty), y1=(y0+1)%py;
        for(let x=0;x<w;x++){ const fx=x/w*px, x0=Math.floor(fx), tx=fx-x0, sx=tx*tx*(3-2*tx), x1=(x0+1)%px;
          const a=g[y0*px+x0], b=g[y0*px+x1], c=g[y1*px+x0], d=g[y1*px+x1], ab=a+(b-a)*sx; out[y*w+x]+=amp*(ab+((c+(d-c)*sx)-ab)*sy); } }
      tot+=amp; amp*=.5; }
    for(let i=0;i<out.length;i++) out[i]/=tot; return out;
  }
  function lienzo(w, h){ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; }
  function texDe(c, rep){ const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=rep||4; return t; }
  // mapa de relieve a partir de una altura
  function normalDe(hm, w, h, k){
    const c=lienzo(w,h), g=c.getContext('2d'), im=g.createImageData(w,h), d=im.data;
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){
      const l=hm[y*w+(x-1+w)%w], r=hm[y*w+(x+1)%w], u=hm[((y-1+h)%h)*w+x], dn=hm[((y+1)%h)*w+x];
      const nx=(l-r)*k, ny=(dn-u)*k, L=Math.hypot(nx, ny, 1), i=(y*w+x)*4;
      d[i]=(nx/L*.5+.5)*255; d[i+1]=(ny/L*.5+.5)*255; d[i+2]=(1/L*.5+.5)*255; d[i+3]=255; }
    g.putImageData(im,0,0); return c;
  }
  function grisDe(v, w, h){ const c=lienzo(w,h), g=c.getContext('2d'), im=g.createImageData(w,h), d=im.data; for(let i=0;i<w*h;i++){ const q=Math.max(0, Math.min(255, v[i]*255)); d[i*4]=d[i*4+1]=d[i*4+2]=q; d[i*4+3]=255; } g.putImageData(im,0,0); return c; }

  /* El asfalto: u cruza la pista (0 = un borde, 1 = el otro), v va a lo largo. La textura mide 1 x 4 anchos de pista. */
  function asfalto(calidad, tierra){
    const W=calidad==='alta'?512:256, H=W*4, n1=ruido(W,H,W/2|0,1,7), n2=ruido(W,H,10,3,11), n3=ruido(W,H,W/4|0,2,19);
    const alt=new Float32Array(W*H), as=new Float32Array(W*H), col=lienzo(W,H), g=col.getContext('2d'), im=g.createImageData(W,H), d=im.data;
    const r=rng(5);
    for(let y=0;y<H;y++) for(let x=0;x<W;x++){
      const i=y*W+x, u=x/W;
      // por donde pisan las ruedas queda más oscuro y más liso
      const huella=Math.exp(-Math.pow((u-.3)/.07,2))+Math.exp(-Math.pow((u-.7)/.07,2));
      let v, a, h;
      if(tierra){ const surco=huella*.6; v=.78+n2[i]*.22+n1[i]*.12-surco*.14; h=n1[i]*.6+n3[i]*.4-surco*.5; a=.95-surco*.1;
        d[i*4]=v*230; d[i*4+1]=v*196; d[i*4+2]=v*150; }
      else { const piedra=n3[i]>.66 ? (n3[i]-.66)*2 : 0, gr=r(); v=.74+(n1[i]-.5)*.3+(n2[i]-.5)*.18+(gr<.04?.18:gr>.97?-.15:0)+piedra*.2-huella*.09; h=n1[i]*.6+n3[i]*.4; a=.9-huella*.2-piedra*.1;
        d[i*4]=d[i*4+1]=d[i*4+2]=Math.min(255, v*255); }
      alt[i]=h; as[i]=a; d[i*4+3]=255;
    }
    g.putImageData(im,0,0);
    // grietas y manchas
    if(!tierra){ g.strokeStyle='rgba(30,30,32,.55)'; for(let k=0;k<14;k++){ let x=r()*W, y=r()*H; g.lineWidth=1+r()*1.4; g.beginPath(); g.moveTo(x,y); for(let s=0;s<14;s++){ x+=(r()-.5)*W*.06; y+=r()*H*.012; g.lineTo(x,y); } g.stroke(); }
      for(let k=0;k<10;k++){ const x=r()*W, y=r()*H, rr=W*(.04+r()*.08), gr=g.createRadialGradient(x,y,1,x,y,rr); gr.addColorStop(0,'rgba(20,20,24,.28)'); gr.addColorStop(1,'rgba(20,20,24,0)'); g.fillStyle=gr; g.fillRect(x-rr,y-rr,rr*2,rr*2); }
      // marcas de goma de los derrapes
      g.strokeStyle='rgba(18,18,20,.22)'; for(let k=0;k<5;k++){ const x=W*(.2+r()*.6), y=r()*H; g.lineWidth=W*.018; g.beginPath(); g.moveTo(x,y); g.bezierCurveTo(x+W*.08,y+H*.03, x-W*.05,y+H*.06, x+W*.06,y+H*.09); g.stroke(); g.beginPath(); g.moveTo(x+W*.05,y); g.bezierCurveTo(x+W*.13,y+H*.03, x,y+H*.06, x+W*.11,y+H*.09); g.stroke(); }
      // líneas pintadas: blancas a los costados, amarilla cortada al medio
      g.fillStyle='#f4f4f0'; g.fillRect(W*.025,0,W*.03,H); g.fillRect(W*.945,0,W*.03,H);
      g.fillStyle='#ffd84a'; for(let k=0;k<4;k++) g.fillRect(W*.49, k*H/4, W*.02, H/4*.55);
    } else { g.fillStyle='rgba(110,80,50,.25)'; g.fillRect(W*.25,0,W*.1,H); g.fillRect(W*.65,0,W*.1,H);
      for(let k=0;k<160;k++){ const x=r()*W, y=r()*H, s=1+r()*3; g.fillStyle=`rgba(${120+r()*60|0},${100+r()*40|0},${70+r()*30|0},.7)`; g.fillRect(x,y,s,s); } }
    const map=texDe(col, 8), normalMap=texDe(normalDe(alt, W, H, tierra?4:1.6), 8), roughnessMap=texDe(grisDe(as, W, H), 8);
    return {map, normalMap, roughnessMap, tirar(){ map.dispose(); normalMap.dispose(); roughnessMap.dispose(); }};
  }
  /* El pasto de fondo: detalle claro que se multiplica por el color del terreno (se repite cada 6 m) */
  function suelo(calidad, tierra){
    const W=calidad==='alta'?512:256, n1=ruido(W,W,16,4,3), n2=ruido(W,W,64,2,9), alt=new Float32Array(W*W);
    const c=lienzo(W,W), g=c.getContext('2d'), im=g.createImageData(W,W), d=im.data;
    for(let i=0;i<W*W;i++){ const v=.8+n1[i]*.2+(n2[i]-.5)*.14; alt[i]=n1[i]*.5+n2[i]*.5; const q=Math.min(255, v*255);
      if(tierra){ d[i*4]=q; d[i*4+1]=q*.97; d[i*4+2]=q*.92; } else { d[i*4]=q*.97; d[i*4+1]=q; d[i*4+2]=q*.94; } d[i*4+3]=255; }
    g.putImageData(im,0,0);
    const r=rng(13); if(!tierra){ for(let k=0;k<W*6;k++){ const x=r()*W, y=r()*W, l=2+r()*5; const v=r()<.5?'rgba(255,255,230,.18)':'rgba(20,50,10,.18)'; g.strokeStyle=v; g.lineWidth=1; g.beginPath(); g.moveTo(x,y); g.lineTo(x+(r()-.5)*2, y-l); g.stroke(); } }
    else { for(let k=0;k<W*2;k++){ const x=r()*W, y=r()*W; g.fillStyle=r()<.5?'rgba(255,240,210,.25)':'rgba(70,50,30,.2)'; g.fillRect(x,y,1+r()*2,1+r()*2); } }
    const map=texDe(c, 8), normalMap=texDe(normalDe(alt, W, W, 2.2), 8);
    return {map, normalMap, tirar(){ map.dispose(); normalMap.dispose(); }};
  }

  /* ---------- pasto y flores por instancias ---------- */
  const viento={value:0};
  function texMata(flor){
    const W=128, c=lienzo(W,W), g=c.getContext('2d'), r=rng(flor?21:17);
    for(let k=0;k<(flor?14:26);k++){ const x=W*.12+r()*W*.76, h=W*(.45+r()*.5), inc=(r()-.5)*W*.25, an=2+r()*3.5;
      const gr=g.createLinearGradient(0,W,0,W-h); gr.addColorStop(0,'#2d5a1c'); gr.addColorStop(1, r()<.5?'#a8d86a':'#7fc04e'); g.fillStyle=gr;
      g.beginPath(); g.moveTo(x-an,W); g.quadraticCurveTo(x+inc*.4,W-h*.6,x+inc,W-h); g.quadraticCurveTo(x+inc*.4+1,W-h*.6,x+an,W); g.fill(); }
    if(flor){ const cs=['#ffffff','#ffe14a','#ff8fc8','#c79bff','#ff6a4a']; for(let k=0;k<7;k++){ const x=W*.15+r()*W*.7, y=W*(.08+r()*.4), col=cs[k%cs.length];
      g.fillStyle=col; for(let p=0;p<5;p++){ const a=p/5*6.283; g.beginPath(); g.arc(x+Math.cos(a)*4,y+Math.sin(a)*4,3.6,0,6.283); g.fill(); } g.fillStyle='#ffcf3a'; g.beginPath(); g.arc(x,y,2.6,0,6.283); g.fill(); } }
    const t=new THREE.CanvasTexture(c); t.anisotropy=2; return t;
  }
  function geoMata(){
    // tres planos cruzados, con la normal para arriba (así se ilumina parejo, como el pasto de verdad)
    const p=[], u=[], n=[], idx=[]; for(let k=0;k<3;k++){ const a=k/3*Math.PI, cx=Math.cos(a)*.5, cz=Math.sin(a)*.5, b=p.length/3;
      p.push(-cx,0,-cz, cx,0,cz, cx,1,cz, -cx,1,-cz); u.push(0,0, 1,0, 1,1, 0,1); for(let q=0;q<4;q++) n.push(0,1,0); idx.push(b,b+1,b+2, b,b+2,b+3); }
    const g=new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p,3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u,2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n,3)); g.setIndex(idx); return g;
  }
  function matMata(map){
    const m=new THREE.MeshLambertMaterial({map, alphaTest:.45, side:THREE.DoubleSide});
    m.onBeforeCompile=s=>{ s.uniforms.uViento=viento;
      s.vertexShader='uniform float uViento;\n'+s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float fase=instanceMatrix[3].x*.21+instanceMatrix[3].z*.17;
          transformed.x+=sin(uViento*1.9+fase)*.16*position.y; transformed.z+=cos(uViento*1.4+fase*1.3)*.1*position.y;
        #endif`); };
    return m;
  }
  /* reparte matas al costado de la pista (más cerca, más tupido). Devuelve un grupo y su función para tirar. */
  function pasto(T, calidad, terreno){
    const G=new THREE.Group(), tema=T.tema, seco=tema.seco||tema.tierra, arena=tema.arena;
    let n=calidad==='alta'?9000:calidad==='media'?4200:0; if(!n) return null; if(seco) n=n*.55|0; if(arena) n=n*.4|0;
    const r=rng(T.L|0), S=T.S, N=T.N, pos=[];
    for(let k=0, m=0; k<n && m<n*4; m++){
      const s=S[(r()*N)|0], l=r()<.5?1:-1, dd=1.6+Math.pow(r(), 1.8)*42, x=s.x+s.nx*l*(s.w+dd)+(r()-.5)*3, z=s.z+s.nz*l*(s.w+dd)+(r()-.5)*3, t=terreno(T, x, z);
      if(t.borde<1.4 || t.agua>.02) continue; pos.push(x, t.y, z); k++; }
    const cnt=pos.length/3, nF=(cnt*(seco?.04:.13))|0, base=new THREE.Color(seco?'#b8a468':tema.suelo), c=new THREE.Color();
    const geo=geoMata(), tM=texMata(false), tF=texMata(true), mM=matMata(tM), mF=matMata(tF);
    const im=new THREE.InstancedMesh(geo, mM, cnt-nF), iF=new THREE.InstancedMesh(geo, mF, Math.max(1,nF));
    const M=new THREE.Matrix4(), Q=new THREE.Quaternion(), E=new THREE.Euler(), P=new THREE.Vector3(), SC=new THREE.Vector3();
    for(let i=0;i<cnt;i++){ const fl=i<nF, mesh=fl?iF:im, j=fl?i:i-nF, e=fl?(.7+r()*.4):(.6+r()*.9);
      E.set(0, r()*6.283, 0); Q.setFromEuler(E); P.set(pos[i*3], pos[i*3+1]-.05, pos[i*3+2]); SC.set(e*1.3, e*(fl?.9:.8), e*1.3); M.compose(P,Q,SC); mesh.setMatrixAt(j, M);
      c.copy(base).offsetHSL((r()-.5)*.04, (r()-.5)*.15, (r()-.35)*.14); if(fl) c.set('#ffffff').lerp(base,.25); mesh.setColorAt(j, c); }
    for(const m of [im, iF]){ m.instanceMatrix.needsUpdate=true; if(m.instanceColor) m.instanceColor.needsUpdate=true; m.frustumCulled=false; m.receiveShadow=true; m.userData.pasto=1; G.add(m); }
    G.userData.tirar=()=>{ geo.dispose(); tM.dispose(); tF.dispose(); mM.dispose(); mF.dispose(); };
    return G;
  }

  /* ---------- cielo ---------- */
  const solDir=new THREE.Vector3(.62,.5,.6).normalize();
  function dirSol(tema){ solDir.set(.62, tema && tema.tarde ? .2 : .5, .6).normalize(); return solDir; }
  function cielo(tema, radio){
    const tarde=!!tema.tarde;
    const mat=new THREE.ShaderMaterial({ depthWrite:false, fog:false, side:THREE.BackSide, transparent:false,
      uniforms:{ arriba:{value:new THREE.Color(tema.cielo[0])}, horiz:{value:new THREE.Color(tema.cielo[1])}, bruma:{value:new THREE.Color(tema.niebla)},
        sol:{value:solDir}, solCol:{value:new THREE.Color(tarde?'#ffb070':'#fff1d2')}, alfa:{value:0} },
      vertexShader:`varying vec3 vDir; void main(){ vDir=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }`,
      fragmentShader:`uniform vec3 arriba, horiz, bruma, sol, solCol; uniform float alfa; varying vec3 vDir;
        void main(){ vec3 d=normalize(vDir); float h=d.y;
          vec3 c=mix(horiz, arriba, pow(clamp(h,0.,1.), .45));
          c=mix(bruma, c, smoothstep(-.03, .1, h));
          float s=max(dot(d, sol), 0.);
          c+=solCol*(pow(s, 1400.)*7.+pow(s, 90.)*.45+pow(s, 8.)*.16);
          c=mix(c, bruma*.92, smoothstep(.0, -.25, h));
          gl_FragColor=vec4(c, alfa); }`  // alfa 0 = cielo (lo usan los rayos de sol); 1 si no hay postproceso
    });
    const m=new THREE.Mesh(new THREE.SphereGeometry(radio, 32, 16), mat); m.frustumCulled=false; m.renderOrder=-10; m.userData.cielo=1;
    return m;
  }

  /* ---------- agua: reflejo plano (alta) o del cielo ---------- */
  function agua(geo, tema, conReflejo, res){
    const rt = conReflejo ? new THREE.WebGLRenderTarget(res, res, {minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter, format:THREE.RGBAFormat}) : null;
    const u=THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { tRef:{value:null}, texM:{value:new THREE.Matrix4()}, color:{value:new THREE.Color(tema.agua)}, cieloC:{value:new THREE.Color(tema.cielo[1]).lerp(new THREE.Color(tema.cielo[0]), .55)},
      t:{value:0}, conRef:{value:conReflejo?1:0}, camPos:{value:new THREE.Vector3()}, sol:{value:solDir}, solCol:{value:new THREE.Color(tema.tarde?'#ffb070':'#fff1d2')} }]);
    u.tRef.value = rt ? rt.texture : null;
    const mat=new THREE.ShaderMaterial({ uniforms:u, fog:true, transparent:true,
      vertexShader:`uniform mat4 texM; varying vec4 vUv; varying vec3 vPos;
        #include <fog_pars_vertex>
        void main(){ vec4 w=modelMatrix*vec4(position,1.); vPos=w.xyz; vUv=texM*vec4(position,1.); vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader:`uniform sampler2D tRef; uniform vec3 color, cieloC, camPos, sol, solCol; uniform float t, conRef; varying vec4 vUv; varying vec3 vPos;
        #include <fog_pars_fragment>
        void main(){
          vec2 w=vec2(sin(vPos.x*.31+t*1.3)+sin(vPos.z*.53-t*.9)+sin((vPos.x-vPos.z)*1.1+t*2.3)*.4, cos(vPos.z*.37+t*1.1)+sin((vPos.x+vPos.z)*.23+t)+cos((vPos.x+vPos.z*.5)*1.3-t*2.)*.4);
          vec3 V=normalize(camPos-vPos); vec3 n=normalize(vec3(w.x*.07, 1., w.y*.07));
          float fr=.12+.6*pow(1.-max(dot(V,n),0.), 4.);
          vec3 ref=cieloC;
          if(conRef>.5){ vec4 q=vUv; q.xy+=w*.012*q.w; ref=texture2DProj(tRef, q).rgb; }
          vec3 c=mix(color, ref, fr);
          vec3 H=normalize(V+sol); c+=solCol*pow(max(dot(n,H),0.), 220.)*2.4;
          gl_FragColor=vec4(c, mix(.78, .96, fr));
          #include <fog_fragment>
        }` });
    const m=new THREE.Mesh(geo, mat); m.userData.aguaFX={rt, mat, cam:new THREE.PerspectiveCamera()};
    m.userData.tirarFX=()=>{ if(rt) rt.dispose(); mat.dispose(); };
    return m;
  }
  // dibuja lo que se refleja en el agua (cámara espejada con plano de corte oblicuo, como un espejo)
  const _p=new THREE.Plane(), _n=new THREE.Vector3(0,1,0), _v=new THREE.Vector3(), _tg=new THREE.Vector3(), _la=new THREE.Vector3(), _rm=new THREE.Matrix4(), _q=new THREE.Vector4(), _cp=new THREE.Vector4(), _pw=new THREE.Vector3(), _cw=new THREE.Vector3();
  function reflejar(rend, esc, cam, ag, t){
    const A=ag.userData.aguaFX; A.mat.uniforms.t.value=t; A.mat.uniforms.camPos.value.copy(cam.position); if(!A.rt) return;
    ag.updateMatrixWorld(); _pw.setFromMatrixPosition(ag.matrixWorld); _cw.setFromMatrixPosition(cam.matrixWorld);
    _v.subVectors(_pw, _cw); if(_v.dot(_n)>0) return;   // la cámara está debajo del agua
    _v.reflect(_n).negate().add(_pw);
    _rm.extractRotation(cam.matrixWorld); _la.set(0,0,-1).applyMatrix4(_rm).add(_cw);
    _tg.subVectors(_pw, _la).reflect(_n).negate().add(_pw);
    const vc=A.cam; vc.position.copy(_v); vc.up.set(0,1,0).applyMatrix4(_rm).reflect(_n); vc.lookAt(_tg); vc.far=cam.far; vc.updateMatrixWorld(); vc.projectionMatrix.copy(cam.projectionMatrix);
    const tm=A.mat.uniforms.texM.value; tm.set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1); tm.multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse).multiply(ag.matrixWorld);
    _p.setFromNormalAndCoplanarPoint(_n, _pw); _p.applyMatrix4(vc.matrixWorldInverse); _cp.set(_p.normal.x, _p.normal.y, _p.normal.z, _p.constant);
    const pm=vc.projectionMatrix, e=pm.elements; _q.x=(Math.sign(_cp.x)+e[8])/e[0]; _q.y=(Math.sign(_cp.y)+e[9])/e[5]; _q.z=-1; _q.w=(1+e[10])/e[14];
    _cp.multiplyScalar(2/_cp.dot(_q)); e[2]=_cp.x; e[6]=_cp.y; e[10]=_cp.z+1-.003; e[14]=_cp.w;
    const antes=rend.getRenderTarget(), sAuto=rend.shadowMap.autoUpdate; ag.visible=false; rend.shadowMap.autoUpdate=false;
    ocultarPasto(esc, true);
    rend.setRenderTarget(A.rt); rend.clear(); rend.render(esc, vc); rend.setRenderTarget(antes);
    ocultarPasto(esc, false); rend.shadowMap.autoUpdate=sAuto; ag.visible=true;
  }
  // el pasto no hace falta en el reflejo (ahorra mucho)
  let pastoRef=[]; function ocultarPasto(esc, si){ if(si){ pastoRef=[]; esc.traverse(o=>{ if(o.userData.pasto && o.visible){ pastoRef.push(o); o.visible=false; } }); } else { pastoRef.forEach(o=>o.visible=true); pastoRef=[]; } }

  /* ---------- postproceso ---------- */
  const P={on:false, nivel:0, w:0, h:0};
  const VS=`varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy, 0., 1.); }`;
  function sh(frag, uniforms){ return new THREE.ShaderMaterial({uniforms, vertexShader:VS, fragmentShader:frag, depthTest:false, depthWrite:false}); }
  function postArmar(rend, nivel){
    postTirar(); if(!nivel) return false;
    const gl2=rend.capabilities.isWebGL2, hf=gl2 || (rend.extensions.get('OES_texture_half_float') && rend.extensions.get('EXT_color_buffer_half_float'));
    P.hdr=!!hf; P.nivel=nivel; P.tipo=hf ? THREE.HalfFloatType : THREE.UnsignedByteType;
    P.escena=new THREE.Scene(); P.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1); P.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2)); P.quad.frustumCulled=false; P.escena.add(P.quad);
    const um=P.hdr ? 1.0 : .82;
    P.mBrillo=sh(`uniform sampler2D t; uniform float um; varying vec2 vUv;
      void main(){ vec3 c=texture2D(t, vUv).rgb; float l=max(c.r, max(c.g, c.b)); float k=clamp((l-um+.25)/.5, 0., 1.); k=k*k*(3.-2.*k); gl_FragColor=vec4(c*k*max(l-um*.8, 0.)/max(l, .001), 1.); }`, {t:{value:null}, um:{value:um}});
    P.mBlur=sh(`uniform sampler2D t; uniform vec2 dir; varying vec2 vUv;
      void main(){ vec3 c=texture2D(t, vUv).rgb*.227; c+=texture2D(t, vUv+dir*1.385).rgb*.316; c+=texture2D(t, vUv-dir*1.385).rgb*.316; c+=texture2D(t, vUv+dir*3.231).rgb*.07; c+=texture2D(t, vUv-dir*3.231).rgb*.07; gl_FragColor=vec4(c, 1.); }`, {t:{value:null}, dir:{value:new THREE.Vector2()}});
    // rayos: lo que es cielo cerca del sol, borroneado hacia el sol
    P.mMasc=sh(`uniform sampler2D t; uniform vec2 sol; uniform float asp; varying vec2 vUv;
      void main(){ vec4 c=texture2D(t, vUv); vec2 d=vUv-sol; d.x*=asp; float f=exp(-dot(d,d)*7.); gl_FragColor=vec4(c.rgb*(1.-c.a)*f, 1.); }`, {t:{value:null}, sol:{value:new THREE.Vector2()}, asp:{value:1}});
    P.mRayos=sh(`uniform sampler2D t; uniform vec2 sol; varying vec2 vUv;
      void main(){ vec2 d=(vUv-sol)*(1./36.)*.92; float j=fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453); vec2 p=vUv-d*j; float w=1.; vec3 c=vec3(0.);
        for(int i=0;i<36;i++){ p-=d; c+=texture2D(t, p).rgb*w; w*=.95; } float lej=length(vUv-sol); gl_FragColor=vec4(c*(1./14.)*exp(-lej*1.6), 1.); }`, {t:{value:null}, sol:{value:new THREE.Vector2()}});
    // final: suma todo, corrige el color y oscurece un poco las esquinas
    P.mFinal=sh(`uniform sampler2D t, tBloom, tRayos; uniform float bloomK, rayosK, tarde, sat, contraste; uniform vec3 solCol; uniform vec2 px; varying vec2 vUv;
      vec3 suave(vec3 c){ vec3 a=min(c, vec3(.8)); vec3 b=max(c-.8, 0.); return a+.2*(1.-exp(-b/.2)); }
      void main(){
        vec3 c=texture2D(t, vUv).rgb;
        c+=texture2D(tBloom, vUv).rgb*bloomK;
        c+=texture2D(tRayos, vUv).rgb*solCol*rayosK;
        c=suave(c);
        float l=dot(c, vec3(.2126,.7152,.0722));
        c=mix(vec3(l), c, sat);
        c=(c-.5)*contraste+.5;
        // sombras apenas frías, luces apenas cálidas (más a la tarde)
        c+=mix(vec3(-.012,.0,.02), vec3(.03,.012,-.02)*(1.+tarde*1.5), smoothstep(.15,.85,l));
        vec2 q=vUv-.5; c*=1.-dot(q,q)*.55;
        c+=(fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
        gl_FragColor=vec4(clamp(c,0.,1.), 1.); }`,
      {t:{value:null}, tBloom:{value:null}, tRayos:{value:null}, bloomK:{value:.85}, rayosK:{value:0}, tarde:{value:0}, sat:{value:1.12}, contraste:{value:1.05}, solCol:{value:new THREE.Color('#fff1d2')}, px:{value:new THREE.Vector2()}});
    P.on=true; P.w=P.h=0; return true;
  }
  function rtNuevo(w, h, tipo, ms, rend){
    const o={minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter, format:THREE.RGBAFormat, type:tipo, depthBuffer:!!ms, stencilBuffer:false};
    if(ms && rend.capabilities.isWebGL2 && THREE.WebGLMultisampleRenderTarget && P.nivel>=2){ const r=new THREE.WebGLMultisampleRenderTarget(w, h, o); r.samples=4; return r; }
    return new THREE.WebGLRenderTarget(w, h, o);
  }
  function postTam(rend){
    const v=rend.getDrawingBufferSize(new THREE.Vector2()), w=Math.max(2, v.x|0), h=Math.max(2, v.y|0); if(w===P.w && h===P.h) return;
    for(const k of ['rtE','rtA','rtB','rtR','rtR2']) if(P[k]) P[k].dispose();
    P.w=w; P.h=h; const q=P.nivel>=2?4:5, w4=Math.max(2,w/q|0), h4=Math.max(2,h/q|0);
    P.rtE=rtNuevo(w, h, P.tipo, true, rend); P.rtA=rtNuevo(w4, h4, P.tipo, false, rend); P.rtB=rtNuevo(w4, h4, P.tipo, false, rend);
    P.rtR=rtNuevo(w4, h4, P.tipo, false, rend); P.rtR2=rtNuevo(w4, h4, P.tipo, false, rend);
  }
  function pasada(rend, mat, dest){ P.quad.material=mat; rend.setRenderTarget(dest); rend.render(P.escena, P.cam); }
  const _s=new THREE.Vector3(), _f=new THREE.Vector3();
  function postRender(rend, esc, cam, tema){
    postTam(rend);
    const clr=rend.getClearAlpha(); rend.setClearAlpha(0);
    rend.setRenderTarget(P.rtE); rend.clear(); rend.render(esc, cam);
    rend.setClearAlpha(clr);
    // bloom
    P.mBrillo.uniforms.t.value=P.rtE.texture; pasada(rend, P.mBrillo, P.rtA);
    const iter=P.nivel>=2?2:1;
    for(let i=0;i<iter;i++){ const s=1+i*1.5;
      P.mBlur.uniforms.t.value=P.rtA.texture; P.mBlur.uniforms.dir.value.set(s/P.rtA.width, 0); pasada(rend, P.mBlur, P.rtB);
      P.mBlur.uniforms.t.value=P.rtB.texture; P.mBlur.uniforms.dir.value.set(0, s/P.rtA.height); pasada(rend, P.mBlur, P.rtA); }
    // rayos de sol (solo si el sol está adelante)
    cam.getWorldDirection(_f); const frente=_f.dot(solDir); let rk=0;
    if(frente>.05){ _s.copy(solDir).multiplyScalar(cam.far*.5).add(cam.position).project(cam); const sx=_s.x*.5+.5, sy=_s.y*.5+.5;
      const dentro=1-Math.min(1, Math.max(0, Math.max(Math.abs(sx-.5), Math.abs(sy-.5))-.5)/.6); rk=Math.min(1, (frente-.05)/.4)*dentro*(tema && tema.tarde?.8:.5);
      if(rk>.01){ P.mMasc.uniforms.t.value=P.rtE.texture; P.mMasc.uniforms.sol.value.set(sx, sy); P.mMasc.uniforms.asp.value=P.w/P.h; pasada(rend, P.mMasc, P.rtR);
        P.mRayos.uniforms.t.value=P.rtR.texture; P.mRayos.uniforms.sol.value.set(sx, sy); pasada(rend, P.mRayos, P.rtR2); } }
    const F=P.mFinal.uniforms; F.t.value=P.rtE.texture; F.tBloom.value=P.rtA.texture; F.tRayos.value=P.rtR2.texture; F.rayosK.value=rk; F.tarde.value=tema && tema.tarde?1:0; F.solCol.value.set(tema && tema.tarde?'#ffb070':'#fff1d2');
    F.bloomK.value=P.hdr?.9:.6;
    pasada(rend, P.mFinal, null);
  }
  function postTirar(){ if(!P.on) return; for(const k of ['rtE','rtA','rtB','rtR','rtR2']) if(P[k]){ P[k].dispose(); P[k]=null; } for(const k of ['mBrillo','mBlur','mMasc','mRayos','mFinal']) P[k] && P[k].dispose(); P.quad.geometry.dispose(); P.on=false; P.w=P.h=0; }

  return { asfalto, suelo, pasto, viento, cielo, dirSol, solDir, agua, reflejar, post:P, postArmar, postRender, postTirar };
})();
