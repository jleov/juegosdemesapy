'use strict';
/* =====================================================================
   Salón de Belleza PY — muñecas 3D (modelos hechos con Tripo, sin pelo ni
   maquillaje). El pelo, el maquillaje, la barba y las uñas los pone el juego:
   - la cabeza se agranda para que coincida con las medidas del modelo;
   - el pelo del modelo se acomoda sobre el cráneo y los hombros de cada una;
   - el maquillaje se pinta en un lienzo que el material proyecta de frente;
   - al apuntar, el punto se pasa a la cara "de siempre" (toCara), así las
     herramientas, los pedidos y el puntaje no cambian.
   Medidas de la cara tomadas del .glb (alto 1, piso en 0, mira a +Z).
   ===================================================================== */
const VMU=1;   // subir si se cambian los .glb
const MUNECAS={
  arami:  {n:'Arami',   e:'🌸', sex:'f', skin:'#e0a66c', eye:'#8a4a1c', d:'Morocha de ojos color miel',
    chin:.511, ex:.089, ey:.722, ew:.045, et:.757, eb:.689, br:.792, bw:.05, no:.65, my:.592, mw:.056, mt:.609, mb:.5626},
  panambi:{n:'Panambi', e:'🦋', sex:'f', skin:'#f0bd97', eye:'#1f7fd0', d:'Rubia de ojos azules',
    chin:.498, ex:.091, ey:.712, ew:.046, et:.749, eb:.681, br:.785, bw:.05, no:.631, my:.582, mw:.051, mt:.595, mb:.551},
  jasy:   {n:'Jasy',    e:'🌙', sex:'f', skin:'#a5673a', eye:'#8a8f1e', d:'De rulos y ojos verdes',
    chin:.445, ex:.097, ey:.696, ew:.05, et:.737, eb:.664, br:.772, bw:.052, no:.607, my:.542, mw:.074, mt:.5645, mb:.513},
  mateo:  {n:'Mateo',   e:'😎', sex:'m', skin:'#bd8152', eye:'#4a2614', d:'El galán, con barba para afeitar',
    chin:.4907, ex:.0695, ey:.753, ew:.036, et:.771, eb:.735, br:.786, bw:.04, no:.6636, my:.6, mw:.066, mt:.616, mb:.579},
};
const MU3={m:{}, pend:{}, hand:null, handP:false};
for(const id in MUNECAS){ const D=MUNECAS[id], s=D.s=2.1/(1-D.chin), cy=D.cy=(1+D.chin)/2, y=v=>(v-cy)*s;
  D.f={chin:-1.05, ex:D.ex*s, ey:y(D.ey), ew:D.ew*s, et:y(D.et), eb:y(D.eb), br:y(D.br), bw:D.bw*s, no:y(D.no), my:y(D.my), mw:D.mw*s, mt:y(D.mt), mb:y(D.mb)};
  const f=D.f; // filas: [y en la muñeca, y en la cara de siempre, escala de x]
  D.rows=[[-1.05,-1.05,.2/f.mw*.95],[f.my,-.5,.2/f.mw],[f.no,-.14,.33/f.ex],[f.ey,.06,.33/f.ex],[f.br,.27,.33/f.ex],[1.05,1.05,.33/f.ex]]; }
const dollOf = c => c && c.doll && MUNECAS[c.doll] ? MUNECAS[c.doll] : null;
function filaMap(R, y, a, b){ let i=0; while(i<R.length-2 && y>R[i+1][a]) i++; const p=R[i], q=R[i+1], u=clamp((y-p[a])/(q[a]-p[a]),-.5,1.5); return [p[b]+(q[b]-p[b])*u, p[2]+(q[2]-p[2])*clamp(u,0,1)]; }
function toCara(D, x, y){ const [Y,k]=filaMap(D.rows,y,0,1); return [x*k, Y]; }
function deCara(D, x, y){ const [Y,k]=filaMap(D.rows,y,1,0); return [x/k, Y]; }

/* ---------- carga ---------- */
function floatAttr(g, n){ const a=g.attributes[n], f=new Float32Array(a.count*a.itemSize), get=['getX','getY','getZ']; for(let i=0;i<a.count;i++) for(let k=0;k<a.itemSize;k++) f[i*a.itemSize+k]=a[get[k]](i);
  // en esta versión de three getX no divide los enteros normalizados
  const T=(a.array||a.data.array).constructor, q=!a.normalized?1:T===Int8Array?127:T===Uint8Array?255:T===Int16Array?32767:T===Uint16Array?65535:1; if(q>1) for(let i=0;i<f.length;i++) f[i]/=q; g.setAttribute(n, new THREE.BufferAttribute(f,a.itemSize)); }
function geoDe(gltf){ let o=null; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse(m=>{ if(m.isMesh && !o) o=m; });
  const g=o.geometry.clone(); for(const n of ['position','normal','uv']) floatAttr(g,n); g.applyMatrix4(o.matrixWorld);
  const map=o.material.map; if(map){ map.encoding=THREE.LinearEncoding; map.anisotropy=4; map.needsUpdate=true; } return {g, map}; }
function pedirMuneca(id){
  if(MU3.m[id] || MU3.pend[id] || !window.THREE || !THREE.GLTFLoader) return MU3.m[id]||null;
  MU3.pend[id]='cargando';
  new THREE.GLTFLoader().load('munecas/'+id+'.glb?v='+VMU, x=>{ MU3.m[id]=armarMuneca(id, geoDe(x)); delete MU3.pend[id]; if(typeof R3!=='undefined') R3.keys={}; },
    undefined, ()=>{ MU3.pend[id]='mal'; setTimeout(()=>{ if(MU3.pend[id]==='mal') delete MU3.pend[id]; }, 8000); });
  return null;
}
function armarMuneca(id, {g, map}){
  const D=MUNECAS[id], P=g.attributes.position; g.translate(0,-D.cy,0); g.scale(D.s,D.s,D.s);
  let z0=9, z1=-9; for(let i=0;i<P.count;i++) if(P.getY(i)>.35){ const z=P.getZ(i); if(z<z0) z0=z; if(z>z1) z1=z; }
  g.translate(0,0,-(z0+z1)/2); g.computeBoundingSphere(); g.computeBoundingBox();
  // medidas: radio del cráneo por dirección, y alto del cuerpo de frente y de atrás
  const K=[], NY=36, NE=14, ZC=new Float32Array(6561).fill(-9); for(let i=0;i<NY;i++) K.push(new Array(NE).fill(0));
  const GX=32, GY=26, ZF=new Float32Array(GX*GY).fill(-9), ZB=new Float32Array(GX*GY).fill(9), I=g.index.array;
  const pt=(x,y,z)=>{
    if(y>-.95 && (y>-.45||z<-.1)){ const r=Math.hypot(x,y,z), yaw=Math.atan2(x,z)/D2R, el=Math.asin(y/r)/D2R; if(el>-45){ const a=((Math.round(yaw/10)%NY)+NY)%NY, b=Math.round((el+40)/10);
      if(b>=0 && b<NE){ const d=unitDir(yaw,el), re=1/Math.hypot(d[0]/HEAD.sx,d[1]/HEAD.sy,d[2]/HEAD.sz), k=r/re; if(k>K[a][b]) K[a][b]=k; } } }
    if(z>0 && y>-1.25 && y<.76 && Math.abs(x)<1){ const q=Math.round((y+1.25)*40)*81+Math.round((x+1)*40); if(z>ZC[q]) ZC[q]=z; }
    if(y<-.85){ const i=Math.round((x+1.86)/.12), j=Math.round((-.85-y)/.1); if(i>=0&&i<GX&&j>=0&&j<GY){ const q=j*GX+i; if(z>ZF[q]) ZF[q]=z; if(z<ZB[q]) ZB[q]=z; } }
  };
  const v=n=>[P.getX(n),P.getY(n),P.getZ(n)];
  for(let t=0;t<I.length;t+=3){ const a=v(I[t]), b=v(I[t+1]), c=v(I[t+2]); for(const w of [[1,0,0],[0,1,0],[0,0,1],[.5,.5,0],[0,.5,.5],[.5,0,.5],[.34,.33,.33]]) pt(a[0]*w[0]+b[0]*w[1]+c[0]*w[2], a[1]*w[0]+b[1]*w[1]+c[1]*w[2], a[2]*w[0]+b[2]*w[1]+c[2]*w[2]); }
  for(let a=0;a<NY;a++){ const y=a>18?360-a*10:a*10; if(y>=60&&y<=130) for(let b=0;b<6;b++) K[a][b]=K[a][6]; for(let b=0;b<NE;b++) if(!K[a][b]) K[a][b]=K[a][b-1]||K[a][5]||.9; }
  for(let a=1;a<18;a++) for(let b=0;b<NE;b++) K[a][b]=K[NY-a][b]=Math.max(K[a][b],K[NY-a][b]);
  const top=Math.max(...K.map(r=>r[NE-1])); K.forEach(r=>r[NE-1]=top);
  for(let k=0;k<3;k++){ const o=ZC.slice(); for(let q=82;q<6479;q++) if(o[q]<-8){ let n=0,t=0; for(const d of [-1,1,-81,81]) if(o[q+d]>-8){ n++; t+=o[q+d]; } if(n>1) ZC[q]=t/n; } }
  const M={id, D, K, ZC, ZF, ZB, GX, GY, box:g.boundingBox};
  // material: la textura de Tripo con el maquillaje proyectado de frente
  const cv=M.cv=document.createElement('canvas'); cv.width=cv.height=1024; const tx=M.tex=new THREE.CanvasTexture(cv); tx.premultiplyAlpha=true; tx.anisotropy=4;
  const m=new THREE.MeshStandardMaterial({map, color:0xf0eeee, roughness:.58, metalness:0});
  m.onBeforeCompile=s=>{ s.uniforms.mkMap={value:tx};
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vPo; varying vec3 vNo;').replace('#include <begin_vertex>','#include <begin_vertex>\nvPo=position; vNo=normal;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vPo; varying vec3 vNo; uniform sampler2D mkMap;')
      .replace('#include <map_fragment>',`#include <map_fragment>
      { vec2 mu=vec2(vPo.x*.5+.5,(vPo.y+1.25)*.5); float mm=smoothstep(-.05,.2,normalize(vNo).z)*step(.12,vPo.z)*step(0.,mu.y)*step(mu.y,1.)*step(abs(vPo.x),1.);
        vec4 mk=texture2D(mkMap,mu); diffuseColor.rgb=diffuseColor.rgb*(1.-mk.a*mm)+mk.rgb*mm; }`); };
  M.mesh=new THREE.Mesh(g,m); M.mesh.userData.k='muneca'; M.mesh.userData.fijo=true;
  M.ext=new THREE.Group(); M.g=new THREE.Group(); M.g.add(M.mesh, M.ext); M.g.visible=false;
  return M;
}

/* ---------- el pelo sobre cada cabeza ---------- */
function kDe(M, yaw, el){ const a=((yaw/10)%36+36)%36, b=clamp((el+40)/10,0,13), a0=Math.floor(a), b0=Math.min(12,Math.floor(b)), u=a-a0, w=b-b0, A=M.K[a0%36], B=M.K[(a0+1)%36];
  return (A[b0]*(1-u)+B[b0]*u)*(1-w)+(A[b0+1]*(1-u)+B[b0+1]*u)*w; }
// profundidad de la cara de frente, y para dónde mira la piel ahí
function zCara(M,x,y){ const i=Math.round((x+1)*40), j=Math.round((y+1.25)*40); if(i<0||i>80||j<0||j>80) return null; const v=M.ZC[j*81+i]; return v>-8?v:null; }
function nCara(M,x,y){ const e=.05, a=zCara(M,x-e,y), b=zCara(M,x+e,y), c=zCara(M,x,y-e), d=zCara(M,x,y+e); return new THREE.Vector3(a==null||b==null?Math.sign(x)*1.2:clamp((a-b)/(2*e),-3,3), c==null||d==null?-.3:clamp((c-d)/(2*e),-3,3), 1).normalize(); }
// p: punto del modelo; pegado: sigue la forma del cráneo también abajo (nuca)
function fitP(M, p, pegado){
  const r=Math.hypot(p[0],p[1],p[2])||1, yaw=Math.atan2(p[0],p[2])/D2R, el=Math.asin(clamp(p[1]/r,-1,1))/D2R, k=kDe(M,yaw,pegado?el:Math.max(el,-8))*1.012;
  return pegado || el>=-8 ? [p[0]*k,p[1]*k,p[2]*k] : [p[0]*k, p[1]-(k-1)*.14, p[2]*k];
}
function cuerpoZ(M, x, y, sg){ if(M.viejo) return capaZ(x,y,sg); const G=sg>0?M.ZF:M.ZB, fx=clamp((x+1.86)/.12,0,M.GX-1.001), fy=clamp((-.85-y)/.1,0,M.GY-1.001), i=Math.floor(fx), j=Math.floor(fy); let s=0, w=0;
  for(const [a,b] of [[0,0],[1,0],[0,1],[1,1]]){ const v=G[(j+b)*M.GX+i+a]; if(Math.abs(v)>8) continue; const q=(a?fx-i:1-fx+i)*(b?fy-j:1-fy+j); s+=v*q; w+=q; } return w>.05 ? s/w : null; }
// una hebra entera: cráneo arriba y apoyada en los hombros, el pecho o la espalda abajo
function fitPts(M, pts, alto){
  const e=pts[pts.length-1], sg=e[2]>=0?1:-1; let ext=null;
  return pts.map(p=>{ const q=fitP(M,p);
    if(q[1]<-.95){ const zs=cuerpoZ(M,q[0],q[1],sg);
      if(zs!=null){ const t=zs+sg*(alto||.06), b=clamp((-1.3-q[1])/.5,0,1); q[2] = sg*q[2]<sg*t ? t : t+(q[2]-t)*(1-b*.8); }
      if(ext!=null && sg*q[2]<sg*ext) q[2]=ext+(q[2]-ext)*.12; ext=q[2]; }
    q[3]=p[3]; return q; });
}
// saca el temblequeo punto a punto (el frizz se muestra con pelitos sueltos) y deja las ondas
function suave(P, n){ for(let k=0;k<n;k++) P=P.map((p,i)=>{ if(!i||i===P.length-1) return p; const a=P[i-1], b=P[i+1]; return [(a[0]+2*p[0]+b[0])/4,(a[1]+2*p[1]+b[1])/4,(a[2]+2*p[2]+b[2])/4,p[3]]; }); return P; }
const H3={k:null, M:null, l:null, t:null};
const munLista = c => { const D=dollOf(c); return D && MU3.m[c.doll] || null; };
function strands3(c){
  const M=munLista(c), base=hairStrands(c); if(!M) return base;
  if(H3.k===base && H3.M===M) return H3.l;
  H3.k=base; H3.M=M; const su=cae(c.st);
  // cada mechón a una altura apenas distinta, para que no se pisen
  return H3.l=base.map(s=>Object.assign({},s,{pts:fitPts(M,(su?suave(s.pts,3):s.pts).map((p,i)=>{ const k=(su?1:.98)+.0055*((s.s*NSTR+s.j)*3%7)-(i<5?.055*(1-i/5):0); return [p[0]*k,p[1]*k,p[2]*k,p[3]]; }),.05+.035*((s.j*7+s.s*3)%5)/4)}));
}
function tails3(c){ const M=munLista(c), T=tailPaths(c); if(!M) return T;
  return T.map(t=>t.bun ? Object.assign({},t,{p:fitP(M,t.p), pts:[fitP(M,t.p)]}) : Object.assign({},t,{pts:fitPts(M,t.pts,t.w*.6)})); }

/* ---------- maquillaje (lienzo que se proyecta sobre la cara) ---------- */
function pintarMuneca(M, c, t, blink){
  const x=M.cv.getContext('2d'), D=M.D, f=D.f, mk=c.mk, F=c.face, sk=D.skin, at=(a,b)=>deCara(D,a,b);
  x.setTransform(1,0,0,1,0,0); x.clearRect(0,0,1024,1024); x.setTransform(512,0,0,-512,512,1024-1.25*512); x.lineCap='round'; x.lineJoin='round';
  const mancha=(cx,cy,rx,ry,col,a)=>{ x.save(); x.translate(cx,cy); x.scale(rx,ry); const g=x.createRadialGradient(0,0,0,0,0,1), [r,gg,b]=hexRgb(col); g.addColorStop(0,`rgba(${r},${gg},${b},${a})`); g.addColorStop(.55,`rgba(${r},${gg},${b},${a*.6})`); g.addColorStop(1,`rgba(${r},${gg},${b},0)`); x.fillStyle=g; ellP(x,0,0,1,1); x.fill(); x.restore(); };
  if(F.glow>.02) for(const [a,b] of [[-.47,-.12],[.47,-.12],[0,.55]]){ const p=at(a,b); mancha(p[0],p[1],.22,.16,'#ffffff',F.glow*.3); }
  if(F.red>.02) mancha(0,-.8,.6,.35,'#e0414a',F.red*.45);
  for(const i of F.spots){ const p=at(...SPOTS[i]); mancha(p[0],p[1],.05,.05,'#d9534f',.6); x.fillStyle='#d9534f'; ellP(x,p[0],p[1],.022,.022); x.fill(); x.fillStyle='#ffe9d0'; ellP(x,p[0]+.005,p[1]+.006,.008,.008); x.fill(); }
  // sombra de barba (los pelos van aparte, en 3D)
  const B=c.beard; if(B){ const col=c.age==='mayor'?'#a9a6a1':B.col;
    if(B.L>.015){ x.fillStyle=col; for(let i=0;i<1500;i++){ const a=(hsh(i,4,4)-.5)*1.5, b=-.2-hsh(i,7,1)*.9; if(!zonaBarba(a,b)) continue; const p=at(a,b); x.globalAlpha=Math.min(.75,.25+B.L*2); ellP(x,p[0],p[1],.009+B.L*.03,.012+B.L*.045); x.fill(); } x.globalAlpha=1; }
    if(B.mus>.02){ const y0=(f.mt+f.no)/2-.01, h=(f.no-f.mt)*.32*(.5+B.mus); x.fillStyle=col; for(let i=0;i<420;i++){ const u=hsh(i,3,8)*2-1, w=f.mw*(1.02+B.mus*.25); x.globalAlpha=Math.min(.9,.3+B.mus*2); ellP(x,u*w,y0-Math.abs(u)*.05+(hsh(i,9,2)-.5)*h*(1-.4*Math.abs(u)),.01,.018); x.fill(); } x.globalAlpha=1; } }
  // rubor
  for(let i=0;i<2;i++){ const a=mk.blA[i]; if(a<.02) continue; const p=at(i?.5:-.5,-.2); mancha(p[0],p[1],.25+Math.max(0,a-1)*.1,.2+Math.max(0,a-1)*.08,mk.bl,Math.min(.85,a*.5)); }
  // ojos
  for(let i=0;i<2;i++){
    const s=i?1:-1; x.save(); x.translate(s*f.ex,0); x.scale(s,1);     // el lado de afuera queda en +x
    const w=f.ew, ojo=()=>{ x.moveTo(-w,f.eb+.03); x.bezierCurveTo(-w*.7,f.et+.02,w*.35,f.et+.03,w,f.ey+.045); x.bezierCurveTo(w*.8,f.eb-.02,-w*.3,f.eb-.02,-w,f.eb+.03); };
    if(!F.pep){
      const sa=mk.shA[i]; if(sa>.02){ x.save(); x.beginPath(); x.rect(-1,-2,2,4); ojo(); x.clip('evenodd'); const y=f.et; mancha(w*.08,y-.005,w*1.25,(f.br-f.et)*1.0+.03,mk.sh,Math.min(.92,sa*.8)); mancha(w*.75,y-.03,w*.6,.09,mk.sh,Math.min(.8,sa*.6)); x.restore(); }
      if(blink){ x.beginPath(); ojo(); x.fillStyle=sa>.1?mix(shade(sk,-.06),mk.sh,Math.min(.8,sa*.7)):shade(sk,-.06); x.fill(); x.strokeStyle='#2a1a14'; x.lineWidth=.022; x.beginPath(); x.moveTo(-w,f.eb+.03); x.bezierCurveTo(-w*.3,f.eb-.02,w*.8,f.eb-.02,w,f.ey+.045); x.stroke(); }
      const ln=mk.ln[i]; if(ln>.02){ x.strokeStyle='#120c0c'; x.globalAlpha=Math.min(1,.4+ln); x.lineWidth=.014+ln*.022; x.beginPath(); x.moveTo(-w*.95,f.eb+.05); x.bezierCurveTo(-w*.7,f.et+.03,w*.35,f.et+.04,w*1.02,f.ey+.055); if(ln>.35) x.lineTo(w*(1.05+ln*.35),f.ey+.075+ln*.06); x.stroke(); x.globalAlpha=1; }
      const rm=mk.rm[i]; if(rm>.05){ x.strokeStyle='#0c0808'; x.lineWidth=.006+rm*.004; x.beginPath(); for(let k=0;k<13;k++){ const u=-.6+k*.13, yy=f.ey+(f.et+.015-f.ey)*(1-u*u*.55)+(u>0?u*.012:-.01*u); x.moveTo(u*w,yy); const e=.45+.55*Math.max(0,u+.3); x.quadraticCurveTo(u*w*1.02+.004,yy+(.012+rm*.018)*e,u*w*1.12+.03*u+.008,yy+(.02+rm*.045)*e); } x.stroke(); }
    }
    // ceja, pelito por pelito
    const b=c.brow[i], bc=c.bdef[i]>.05?shade(browCol(c),-.3*c.bdef[i]):browCol(c), n=90+Math.round(c.bdef[i]*70), g=.012+b*(c.sex==='m'?.05:.036); x.strokeStyle=bc; x.lineWidth=.0065+c.bdef[i]*.004;
    const cej=u=>[f.bw*(-1.0+2.05*u), f.br-.015+Math.sin(u*2.5)*.055-(u>.75?(u-.75)*.12:0)];
    x.globalAlpha=.8; x.beginPath(); for(let k=0;k<n;k++){ const u=k/n, p=cej(u), v=(hsh(k,i,9)-.5)*2*g*(1-.62*u); x.moveTo(p[0]-.012,p[1]+v-.012); x.lineTo(p[0]+.02+.012*u,p[1]+v+.014*(1-u*1.5)); } x.stroke();
    const ms=c.bmess[i]; if(ms>.05){ x.lineWidth=.007; x.beginPath(); for(let k=0;k<ms*14;k++){ const u=hsh(k,i,3), p=cej(u), v=(hsh(k,i,4)-.5)*.12; x.moveTo(p[0],p[1]+v); x.lineTo(p[0]+(hsh(k,9,i)-.3)*.05,p[1]+v+.03); } x.stroke(); } x.globalAlpha=1;
    x.restore();
  }
  if(Math.min(...c.brow)>.74 && Math.min(...c.bmess)>.35){ x.strokeStyle=browCol(c); x.globalAlpha=.6; x.lineWidth=.007; x.beginPath(); for(let k=0;k<8;k++){ const a=(hsh(k,2,2)-.5)*.16, b=f.br-.03+(hsh(k,5,2)-.5)*.07; x.moveTo(a,b); x.lineTo(a+.01,b+.03); } x.stroke(); x.globalAlpha=1; }
  // labios
  const la=mk.lipA; if(la>.02 && mk.lip){ if(la>1.02) mancha(0,f.my,f.mw*1.35,.17,mk.lip,Math.min(.8,(la-1)*3));
    const w=f.mw*.98, lab=(e)=>{ x.beginPath(); x.moveTo(-w,f.my+.012); x.bezierCurveTo(-w*.6,f.my+.05,-w*.35,f.mt+e,-w*.14,f.mt+e); x.quadraticCurveTo(0,f.mt-.018+e,w*.14,f.mt+e); x.bezierCurveTo(w*.35,f.mt+e,w*.6,f.my+.05,w,f.my+.012); x.bezierCurveTo(w*.7,f.mb+.03,w*.35,f.mb-e,0,f.mb-e); x.bezierCurveTo(-w*.35,f.mb-e,-w*.7,f.mb+.03,-w,f.my+.012); x.closePath(); };
    x.globalAlpha=Math.min(.88,la*.88); x.fillStyle=mk.lip; lab(.006); x.fill(); x.strokeStyle=shade(mk.lip,-.45); x.globalAlpha=Math.min(.7,la*.7); x.lineWidth=.012; x.beginPath(); x.moveTo(-w*.93,f.my+.01); x.bezierCurveTo(-w*.4,f.my-.012,w*.4,f.my-.012,w*.93,f.my+.01); x.stroke(); x.globalAlpha=1;
    if(la>.3) mancha(w*.18,(f.my+f.mb)/2,w*.3,.022,'#ffffff',.5); }
  // mascarilla
  const Q={fr:[0,.58,.52,.24], mi:[-.5,-.2,.26,.25], md:[.5,-.2,.26,.25], na:[0,-.08,.13,.24], me:[0,-.82,.36,.17]};
  for(const k in Q){ const a=F.mask[k]; if(a<.02) continue; const [cx,cy,rx,ry]=Q[k], p=at(cx,cy), q=at(cx+rx,cy); x.globalAlpha=Math.min(.93,a); x.fillStyle='#8cc56a'; ellP(x,p[0],p[1],Math.abs(q[0]-p[0]),ry*.9); x.fill(); x.fillStyle='#a7d98a'; for(let i=0;i<14;i++){ ellP(x,p[0]+(hsh(i,k.length,7)-.5)*rx*1.5,p[1]+(hsh(i,3,k.charCodeAt(0))-.5)*ry*1.4,.018,.012); x.fill(); } x.globalAlpha=1; }
  M.tex.needsUpdate=true;
}
function zonaBarba(a,b){ const ax=Math.abs(a); if(b>-.16||ax>.68) return false; if(ell(a,b,0,-.5,.27,.12)) return false; return ax>.55 ? true : b<-.62 || (b<-.34-(.55-ax)*.55 && ax>.3); }
// pelos de la barba, espuma y pepinos: piezas de verdad
function extrasMuneca(M, c){
  const E=M.ext, D=M.D, f=D.f; clearGroup(E); const m4=new THREE.Matrix4(), q=new THREE.Quaternion(), up=new THREE.Vector3(0,-1,0);
  if(!M.bpts && c.beard){ M.bpts=[]; for(let i=0;i<2100;i++){ const mus=i>=1750, a=(hsh(i,11,4)-.5)*1.5, b=-.2-hsh(i,17,1)*.88; if(!mus && !zonaBarba(a,b)) continue;
      const p=mus ? [(hsh(i,2,6)*2-1)*f.mw*1.05, 0] : deCara(D,a,b); if(mus) p[1]=f.mt+(f.no-f.mt)*.42-Math.abs(p[0])*.16+(hsh(i,6,6)-.5)*.06;
      const z=zCara(M,p[0],p[1]); if(z!=null && z>.1) M.bpts.push({p:new THREE.Vector3(p[0],p[1],z), n:nCara(M,p[0],p[1]), mus}); } }
  const B=c.beard;
  if(B && (B.L>.06||B.mus>.08)){ const l=M.bpts.filter(b=>b.mus?B.mus>.08:B.L>.06), im=new THREE.InstancedMesh(new THREE.ConeGeometry(.012,1,4), mat(c.age==='mayor'?'#a9a6a1':B.col,{roughness:.85}), l.length);
    l.forEach((b,i)=>{ const L=(b.mus?.045+B.mus*.08:.035+B.L*.3)*(.75+.5*hsh(i,8,8)), j=B.neat?.08:.3, d=new THREE.Vector3(b.p.x*.12+(hsh(i,1,5)-.5)*j+(b.mus?Math.sign(b.p.x)*.5:0),-1,0).addScaledVector(b.n,.3+(hsh(i,2,5)-.5)*j).normalize(); q.setFromUnitVectors(up,d);   // la punta del cono (+y) queda en la piel
      m4.compose(b.p.clone().addScaledVector(d,L*.42), q, new THREE.Vector3(1,L,1)); im.setMatrixAt(i,m4); }); E.add(im); }
  if(B && B.foam>.05 && M.bpts){ const l=M.bpts.filter((b,i)=>i%5===0), im=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,8), mat('#ffffff',{roughness:.35}), l.length); l.forEach((b,i)=>{ const s=(.035+hsh(i,4,4)*.035)*(.4+B.foam); m4.makeScale(s,s,s); m4.setPosition(b.p.clone().addScaledVector(b.n,.02)); im.setMatrixAt(i,m4); }); E.add(im); }
  if(c.face.pep) for(const s of [-1,1]){ const z=zCara(M,s*f.ex,f.ey); if(z==null) continue; const g=new THREE.Group(), R=f.ew*1.02;
    const a=new THREE.Mesh(new THREE.CylinderGeometry(R,R,.05,28), mat('#3f8f3a')), b=new THREE.Mesh(new THREE.CylinderGeometry(R*.88,R*.88,.056,28), mat('#cdeaa8')); g.add(a,b); for(let k=0;k<8;k++){ const o=new THREE.Mesh(new THREE.SphereGeometry(.014,8,6), mat('#f3f7dc')); o.position.set(Math.cos(k*Math.PI/4)*R*.5,.028,Math.sin(k*Math.PI/4)*R*.5); o.scale.set(1,.4,1); g.add(o); }
    g.rotation.order='YXZ'; g.rotation.set(Math.PI/2,0,0); const w=new THREE.Group(); w.add(g); w.rotation.y=s*.3; w.position.set(s*f.ex,f.ey,z+.09); E.add(w); }
}

/* ---------- manos ---------- */
// dedos medidos en munecas/mano.glb (hacia el pulgar, hacia la punta), de base a punta
const MANO_S=2.6, MANO_Y=-1.7;
const DEDOS=[[.165,.427,.296,.651,.066],[.07,.63,.137,.956,.056],[-.016,.65,-.0156,.998,.056],[-.093,.63,-.153,.958,.054],[-.178,.573,-.299,.825,.046]];
function dedo3(n){ const h=n<5?0:1, m=h?-1:1, d=DEDOS[n%5], bx=HANDX[h]+d[0]*MANO_S*m, by=d[1]*MANO_S+MANO_Y, tx=HANDX[h]+d[2]*MANO_S*m, ty=d[3]*MANO_S+MANO_Y, L=Math.hypot(tx-bx,ty-by); return {bx,by,ux:(tx-bx)/L,uy:(ty-by)/L,len:L,w:d[4]*MANO_S}; }
const una3 = (n,L) => { const g=dedo3(n), l=.13+clamp(L,0,1)*.24; return {g, st:g.len-.145, l, w:g.w*.8}; };
// del punto tocado en la mano 3D al dibujo de siempre (y al revés)
function manoAGame(x, y, c){ let best=null; for(let n=0;n<10;n++){ const U=una3(n,c.nails[n].L), g=U.g, dx=x-g.bx, dy=y-g.by, al=dx*g.ux+dy*g.uy, ac=dx*g.uy-dy*g.ux; if(al<-.05||al>U.st+U.l+.08||Math.abs(ac)>g.w/2+.05) continue; const q=Math.abs(ac); if(!best||q<best.q) best={q,n,al,ac,U}; }
  if(!best) return [x,y]; const F=fingerGeom(best.n), N=nailGeom(best.n,c.nails[best.n].L), U=best.U, a = best.al<U.st ? best.al/U.st*N.st : N.st+(best.al-U.st)/U.l*N.l, k=best.ac/U.w*N.w; return [F.bx+F.ux*a+F.uy*k, F.by+F.uy*a-F.ux*k]; }
function gameAMano(x, y, c){ const n=hitNail(x,y,c); if(n<0) return [x,y]; const F=nailGeom(n,c.nails[n].L), U=una3(n,c.nails[n].L), g=U.g, dx=x-F.cx, dy=y-F.cy, al=(dx*F.ux+dy*F.uy)/F.l*U.l+U.st+U.l/2, ac=(dx*F.uy-dy*F.ux)/F.w*U.w; return [g.bx+g.ux*al+g.uy*ac, g.by+g.uy*al-g.ux*ac]; }
function pedirMano(){ if(MU3.hand || MU3.handP || !window.THREE || !THREE.GLTFLoader) return MU3.hand; MU3.handP=true;
  new THREE.GLTFLoader().load('munecas/mano.glb?v='+VMU, x=>{ const {g,map}=geoDe(x), P=g.attributes.position, N=g.attributes.normal;
    // de parada (dorso hacia +X, pulgar hacia +Z) a acostada: dorso arriba, dedos adelante; esta es la mano 0, la otra va espejada
    for(const A of [P,N]) for(let i=0;i<A.count;i++) A.setXYZ(i, A.getZ(i), A.getX(i), -A.getY(i));
    const I=g.index.array; for(let i=0;i<I.length;i+=3){ const t=I[i]; I[i]=I[i+1]; I[i+1]=t; }   // al espejarla se dan vuelta las caras
    g.scale(MANO_S,MANO_S,MANO_S); g.translate(0,.11,-MANO_Y); g.computeBoundingBox(); g.computeBoundingSphere(); MU3.hand={g,map}; if(typeof R3!=='undefined'){ R3.keys={}; G3.nails=null; } }, undefined, ()=>{});
  return null; }

/* ---------- pelo con volumen para las muñecas ---------- */
function texPelo(){ if(MU3.pelo) return MU3.pelo; const cv=document.createElement('canvas'); cv.width=128; cv.height=256; const x=cv.getContext('2d'); x.fillStyle='#ededed'; x.fillRect(0,0,128,256);
  for(let i=0;i<150;i++){ const g=Math.round(165+hsh(i,1,1)*90), u=hsh(i,2,7)*128, w=.6+hsh(i,3,3)*2.2; x.strokeStyle=`rgba(${g},${g},${g},.55)`; x.lineWidth=w; x.beginPath(); x.moveTo(u,-4); x.bezierCurveTo(u+(hsh(i,4,1)-.5)*14,80,u+(hsh(i,5,1)-.5)*14,170,u,260); x.stroke(); }
  const t=MU3.pelo=new THREE.CanvasTexture(cv); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=8; return t; }
// material con el brillo a lo largo del pelo
function matPelo(o){ const m=new THREE.MeshStandardMaterial(Object.assign({map:texPelo(), roughness:.42, metalness:.02, side:THREE.DoubleSide, vertexColors:true},o||{})); m.userData.fijo=true; return m; }
function tubo(out, pts, colDe, ancho, grosor){
  // cinta abombada de 5 puntos de ancho: parece un mechón y no una tira de papel
  const n=pts.length, W=5, base=out.P.length/3;
  let vx=0, vy=0, vz=0, largo=0;
  for(let i=0;i<n;i++){
    const p=pts[i], a=pts[Math.max(0,i-1)], b=pts[Math.min(n-1,i+1)]; let dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2]; const dl=Math.hypot(dx,dy,dz)||1; dx/=dl; dy/=dl; dz/=dl;
    let ox=p[0], oy=p[1]>-.2?p[1]:p[1]*.05, oz=p[2]; const ol=Math.hypot(ox,oy,oz)||1; ox/=ol; oy/=ol; oz/=ol;
    let sx=dy*oz-dz*oy, sy=dz*ox-dx*oz, sz=dx*oy-dy*ox; const sl=Math.hypot(sx,sy,sz); if(sl<.05){ sx=vx; sy=vy; sz=vz; } else { sx/=sl; sy/=sl; sz/=sl; if(i && sx*vx+sy*vy+sz*vz<0){ sx=-sx; sy=-sy; sz=-sz; } } vx=sx; vy=sy; vz=sz;
    let nx=sy*dz-sz*dy, ny=sz*dx-sx*dz, nz=sx*dy-sy*dx; if(nx*ox+ny*oy+nz*oz<0){ nx=-nx; ny=-ny; nz=-nz; }
    if(i) largo+=Math.hypot(p[0]-a[0],p[1]-a[1],p[2]-a[2]);
    const u=i/(n-1), w=ancho(u), g=grosor*w, col=colDe(u);
    for(let k=0;k<W;k++){ const q=k/(W-1)*2-1, h=Math.sqrt(1-q*q*.96)*g; out.P.push(p[0]+sx*w*q+nx*h, p[1]+sy*w*q+ny*h, p[2]+sz*w*q+nz*h);
      const m1=q*.85, m2=Math.sqrt(1-m1*m1); out.N.push(sx*m1+nx*m2, sy*m1+ny*m2, sz*m1+nz*m2); out.U.push(out.u0+(q+1)*.16, largo*.55); const s=1-.22*q*q; out.C.push(col[0]*s,col[1]*s,col[2]*s); }
    if(i<n-1) for(let k=0;k<W-1;k++){ const A=base+i*W+k, B=A+1, C=A+W, E=C+1; out.I.push(A,B,C,B,E,C); }
  }
}
const col01 = h => hexRgb(h).map(v=>v/255);
function mallaPelo(o, mt){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(o.P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(o.N,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(o.U,2)); g.setAttribute('color',new THREE.Float32BufferAttribute(o.C,3)); g.setIndex(o.I); const m=new THREE.Mesh(g,mt); m.userData.k='pelo'; return m; }
const nuevo = () => ({P:[],N:[],U:[],C:[],I:[],u0:0});
function buildHairMun(M, c){
  if(ponerPeluca(M,c)) return;   // cabello de Tripo (peinados.js)
  const list=strands3(c), o=nuevo(), mt=MU3.mPelo||(MU3.mPelo=matPelo()); mt.roughness=clamp(.55-avg(c.hair.map(h=>h.shine))*.3-avg(c.hair.map(h=>h.wet))*.2,.18,.6);
  const suelto=cae(c.st), coloDe=(st,br,L)=>{ const h=c.hair[st.s]; let b=hairCol(h); if(h.mech && h.mA>.05 && st.j%2===1) b=mix(b,h.mech,Math.min(1,h.mA)*.9);
    const bc=col01(b), tc=h.tip&&h.tA>.05?col01(mix(b,h.tip,Math.min(1,h.tA))):bc; return u=>{ const k=br*(.84+.24*Math.min(1,u*L/.5)), t=clamp((u-.42)/.3,0,1); return [0,1,2].map(i=>(bc[i]+(tc[i]-bc[i])*t)*k); }; };
  const pocos=(P,cu)=>{ if(P.length<30||cu>1.2) return P; return P.filter((p,i)=>i<22||i%2===0||i===P.length-1); };
  const punta=(w,L)=>u=>w*Math.min(1,.2+u*L*4)*(1-.35*u*u)*(u>.9?1-(u-.9)*8.5:1)+.003;
  for(let i=0;i<list.length;i++){
    const st=list[i], h=c.hair[st.s], pts=st.pts; if(pts.length<2) continue; const L=pts[pts.length-1][3]||1;
    o.u0=hsh(st.s,st.j,8); tubo(o, pocos(pts,h.cu), coloDe(st,.88+.24*hsh(st.s,st.j,5),L), punta(suelto?.105:.12,L), suelto?.38:.2);
    // relleno: mechones entre este y el de al lado, para que quede tupido
    const s2=list[(i+1)%list.length], q=s2.pts; if(suelto && L>.25 && q.length>1 && (st.s*NSTR+st.j+1)%(NSEC*NSTR)===s2.s*NSTR+s2.j && isFringe(c,st.s)===isFringe(c,s2.s)){
      const m=Math.min(pts.length,q.length); let lejos=0; for(let k=0;k<m;k+=6) lejos=Math.max(lejos,Math.hypot(pts[k][0]-q[k][0],pts[k][2]-q[k][2]));
      if(lejos<.75) for(const t of lejos>.3?[.25,.5,.75]:[.5]){ const n=Math.max(2,Math.round(m*(.9+.1*hsh(st.s,st.j,t*40)))), R=[]; for(let k=0;k<n;k++){ const A=pts[k], B=q[k], f=k/14, on=Math.min(1,f)*(.012+.022*h.cu)*Math.sin(k*(.35+.2*h.cu)+t*9+st.j); R.push([(A[0]+(B[0]-A[0])*t)*.985+on,A[1]+(B[1]-A[1])*t,(A[2]+(B[2]-A[2])*t)*.985+on,A[3]]); }
        o.u0=hsh(st.s,st.j,t*30); tubo(o, pocos(R,h.cu), coloDe(st,.72+.2*hsh(st.j,st.s,t*20),L), punta(.1,L), .3); } }
    // pelitos parados
    const fz=suelto?h.frizz*(1-h.wet*.8):0; if(fz>.12) for(let k=0;k<Math.round(fz*5);k++){ const a=Math.floor(hsh(st.s,st.j,k+20)*(pts.length-1)), p=pts[a], d=[hsh(k,st.s,st.j)-.5,hsh(k,st.j,st.s)-.35,hsh(st.j,k,st.s)-.5], R=[0,1,2,3].map(z=>[p[0]*(1.01+z*.012)+d[0]*.05*z,p[1]+d[1]*.05*z,p[2]*(1.01+z*.012)+d[2]*.05*z]); tubo(o,R,coloDe(st,1,L),u=>.006*(1-u)+.0015,.3); }
  }
  if(o.P.length) G3.dyn.add(mallaPelo(o, mt));
  casquete(M,c,false);
  // cola, trenzas, moño y rodete
  const base=hairBase(c), bc=col01(base), tips=c.hair.filter(h=>h.tip&&h.tA>.2), tc=tips.length>5?col01(tips[0].tip):bc, me=c.hair.filter(h=>h.mech&&h.mA>.2), mc=me.length>3?col01(me[0].mech):bc, rul=clamp(avg(c.hair.map(h=>h.cu)),0,2);
  const goma=(p,r)=>{ const t=new THREE.Mesh(new THREE.TorusGeometry(r,r*.3,10,28), mat('#d61f8a',{roughness:.4})); t.position.set(p[0],p[1],p[2]); return t; };
  for(const tp of tails3(c)){ const T=nuevo();
    if(tp.bun){ const r=tp.r*1.15, ce=new THREE.Vector3(...tp.p).multiplyScalar(1+r*.35), ej=ce.clone().normalize(), a=new THREE.Vector3(1,0,0), b=new THREE.Vector3().crossVectors(ej,a).normalize(); a.crossVectors(b,ej).normalize();
      // mechones enroscados formando una espiral hacia el centro
      for(let k=0;k<11;k++){ const pts=[], f0=k/11*Math.PI*2; for(let i=0;i<=26;i++){ const u=i/26, an=f0+u*Math.PI*1.7, R=r*(1.02-.92*u), al=r*(.1+.78*Math.sin(Math.min(1,u*1.05+.08)*Math.PI*.5)); const v=ce.clone().addScaledVector(a,Math.cos(an)*R).addScaledVector(b,Math.sin(an)*R).addScaledVector(ej,al-r*.35); pts.push([v.x,v.y,v.z]); }
        T.u0=hsh(k,1,1); const q=k%4===1?mc:bc, m=.85+.3*hsh(k,5,5); tuboLibre(T,pts,()=>q.map(v=>v*m),u=>r*.29*Math.min(1,.03+u*5)*(1-.45*u)*(u>.92?(1-u)*12+.04:1)); }
      G3.dyn.add(mallaPelo(T,mt)); const s=new THREE.Mesh(new THREE.SphereGeometry(r*.8,24,16), mat(shade(base,-.25))); s.position.copy(ce); s.userData.k='pelo'; G3.dyn.add(s); continue; }
    const n=tp.pts.length; if(n<2) continue; const p0=tp.pts[0], dir=new THREE.Vector3(p0[0],p0[1]*.4,p0[2]).normalize();
    if(tp.braid){ const paso=.62; for(let k=0;k<3;k++){ const pts=[]; for(let i=0;i<n*3;i++){ const j=i/3, a=Math.floor(j), u=j-a, p=tp.pts[Math.min(n-1,a)], q=tp.pts[Math.min(n-1,a+1)], f=j*paso+k*Math.PI*2/3, w=tp.w*(1-.4*j/n), lx=dir.z, lz=-dir.x; const s=Math.sin(f)*w*.62, d=Math.sin(f*2)*w*.32+w*.3; pts.push([p[0]+(q[0]-p[0])*u+lx*s+dir.x*d, p[1]+(q[1]-p[1])*u, p[2]+(q[2]-p[2])*u+lz*s+dir.z*d]); }
        T.u0=k*.3; const q=k===1?mc:bc; tuboLibre(T,pts,u=>q.map((v,i)=>(v+(tc[i]-v)*clamp((u-.55)/.2,0,1))*(.92+.1*k)),u=>tp.w*.5*(1-.4*u)); }
      const e=tp.pts[n-1]; G3.dyn.add(mallaPelo(T,mt)); const g=goma([e[0]+dir.x*tp.w*.3,e[1]+.03,e[2]+dir.z*tp.w*.3],tp.w*.36); g.rotation.x=Math.PI/2; G3.dyn.add(g); }
    else { for(let k=0;k<22;k++){ const an=k*2.399, rr=Math.sqrt((k+.5)/22), pts=[], cut=.8+.2*hsh(k,3,3), m=Math.max(2,Math.round(n*cut)); for(let i=0;i<m;i++){ const u=i/(n-1), ab=Math.min(1,.35+u*4)*(1-.45*Math.max(0,u-.5)*2)*tp.w*1.15, on=rul*.05*Math.min(1,u*3), p=tp.pts[i]; const lx=Math.cos(an)*rr*ab+Math.sin(i*.55+k)*on, ld=(Math.sin(an)*rr+.55)*ab+Math.cos(i*.55+k)*on*.6; pts.push([p[0]+dir.z*lx+dir.x*ld, p[1]+(i<5?Math.sin(i/4*Math.PI)*.05:0), p[2]-dir.x*lx+dir.z*ld]); }
        T.u0=hsh(k,2,2); const q=k%4===1?mc:bc, b=.78+.34*hsh(k,7,7); tuboLibre(T,pts,u=>q.map((v,i)=>(v+(tc[i]-v)*clamp((u-.5)/.2,0,1))*b),u=>tp.w*.36*(1-.6*u*u)+.004); }
      G3.dyn.add(mallaPelo(T,mt)); }
    const g=goma(p0,tp.w*.62); g.lookAt(p0[0]*3,p0[1]*3,p0[2]*3); g.position.addScaledVector(dir,tp.w*.25); G3.dyn.add(g);
  }
  // espuma
  const foam=[]; for(const st of list){ const h=c.hair[st.s]; if(h.foam<.08) continue; for(let i=st.j%3;i<Math.min(st.pts.length,26);i+=3) foam.push([st.pts[i],(.05+h.foam*.07)*(.6+.8*hsh(i,st.s,st.j))]); }
  if(foam.length){ const im=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,8), mat('#ffffff',{roughness:.25}), foam.length), m4=new THREE.Matrix4(); foam.forEach(([p,r],i)=>{ m4.makeScale(r,r,r); m4.setPosition(p[0]*1.04,p[1]*1.02,p[2]*1.04); im.setMatrixAt(i,m4); }); G3.dyn.add(im); }
}
// pelo pegado al cráneo (bajo: hay un peinado encima, se nota menos)
function casquete(M, c, bajo){
  const amt=avg(c.hair.map(h=>Math.min(1,h.L/.06)));
  if(amt>.03){
    const g=new THREE.SphereGeometry(1.02,72,40,0,Math.PI*2,0,Math.PI*.64), P=g.attributes.position, C=[], U=g.attributes.uv;
    for(let i=0;i<P.count;i++){ let x=P.getX(i), y=P.getY(i), z=P.getZ(i), yaw=Math.atan2(x,z)/D2R, el=Math.asin(clamp(y/1.02,-1,1))/D2R; const ay=Math.abs(yaw), lin=(ay<60?36-ay*.1+(ay<14?-(14-ay)*.12:0):ay<78?30-(ay-60)*1.75:ay<112?-1.5+Math.sin((ay-78)/34*Math.PI)*13  :-1.5-Math.min(26,(ay-112)*.62))+hsh(Math.round(yaw),3,3)*1.6+(bajo?5:0);
      if(el<lin){ const k=Math.cos(lin*D2R)*1.02, f=k/Math.max(.001,Math.hypot(x,z)); x*=f; z*=f; y=Math.sin(lin*D2R)*1.02; }
      const p=fitP(M,[x*HEAD.sx,y*HEAD.sy,z*HEAD.sz],true); P.setXYZ(i,p[0],p[1],p[2]); U.setXY(i,(yaw+180)/360*9,el/90*1.1);
      const s=((Math.round(yaw/22.5)%16)+16)%16, h=c.hair[s], q=col01(hairCol(h)), k=bajo?.62:.9; C.push(q[0]*k,q[1]*k,q[2]*k); }
    g.setAttribute('color',new THREE.Float32BufferAttribute(C,3)); g.computeVertexNormals();
    const mc=MU3.mCap||(MU3.mCap=matPelo()); mc.roughness=.6; mc.transparent=amt<.6; mc.opacity=amt<.6?.45+amt*.5:1; mc.needsUpdate=true; const m=new THREE.Mesh(g,mc); m.userData.k='pelo'; G3.dyn.add(m);
  }
}
// mechón redondo (para trenzas, colas y moños, que se ven de todos lados)
function tuboLibre(out, pts, colDe, radio){ const n=pts.length, W=10, base=out.P.length/3; let sx=1, sy=0, sz=0, largo=0;
  for(let i=0;i<n;i++){ const p=pts[i], a=pts[Math.max(0,i-1)], b=pts[Math.min(n-1,i+1)]; let dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2]; const dl=Math.hypot(dx,dy,dz)||1; dx/=dl; dy/=dl; dz/=dl; if(i) largo+=Math.hypot(p[0]-a[0],p[1]-a[1],p[2]-a[2]);
    if(!i && Math.abs(dx)>.9){ sx=0; sy=1; } let d=sx*dx+sy*dy+sz*dz; sx-=dx*d; sy-=dy*d; sz-=dz*d; const sl=Math.hypot(sx,sy,sz)||1; sx/=sl; sy/=sl; sz/=sl; const tx=dy*sz-dz*sy, ty=dz*sx-dx*sz, tz=dx*sy-dy*sx, u=i/(n-1), r=radio(u), c=colDe(u);
    for(let k=0;k<W;k++){ const f=k/(W-1)*Math.PI*2, co=Math.cos(f), si=Math.sin(f), nx=sx*co+tx*si, ny=sy*co+ty*si, nz=sz*co+tz*si; out.P.push(p[0]+nx*r,p[1]+ny*r,p[2]+nz*r); out.N.push(nx,ny,nz); out.U.push(out.u0+k/(W-1)*.5,largo*.7); out.C.push(c[0],c[1],c[2]); }
    if(i<n-1) for(let k=0;k<W-1;k++){ const A=base+i*W+k, B=A+1, C=A+W, E=C+1; out.I.push(A,B,C,B,E,C); } } }

/* ---------- accesorios: del tamaño de cada cabeza ---------- */
function acomodarAcc(M){
  const f=M.D.f;
  for(const o of G3.acc.children){ const t=o.userData.a, p=o.position;
    if(t==='lentes'){ p.x=Math.sign(p.x)*f.ex; p.y=f.ey; const s=(f.ew+.05)/.16; o.scale.setScalar(s); p.z=(zCara(M,f.ex,f.ey)||.7)+.15; if(o.geometry.type==='TorusGeometry'){ o.geometry.dispose(); o.geometry=new THREE.TorusGeometry(.16,.011,10,36); const b=new THREE.Mesh(new THREE.CylinderGeometry(.009,.009,p.x>0?.95:.95,8), o.material), q=new THREE.Mesh(new THREE.CylinderGeometry(.011,.011,Math.max(.02,f.ex/s-.16),8), o.material); b.rotation.x=Math.PI/2; b.position.set(Math.sign(p.x)*.16,.03,-.47); q.rotation.z=Math.PI/2; q.position.set(-Math.sign(p.x)*(.16+Math.max(.02,f.ex/s-.16)/2),.03,0); o.add(b,q); } continue; }
    if(t==='aros'){ p.set(Math.sign(p.x)*(M.D.sex==='m'?.88:.9),f.no-.08,M.oreja||(M.oreja=orejaZ(M))); o.scale.setScalar(1.25); continue; }
    if(t==='collar'){ o.scale.set(1.12,1.02,1); p.set(0,-1.5,cuerpoZ(M,0,-1.5,1)-.4); continue; }
    if(t==='piri'||t==='corona'||t==='peineta'){ const q=fitP(M,[0,1.05,0]); p.y+=q[1]-(t==='corona'?1.1:1.03); const k=kDe(M,90,20); o.scale.multiplyScalar(clamp(k*1.06,.8,1.1)); continue; }
    if(t==='vincha'){ const k=kDe(M,90,40); o.scale.x*=k*1.16; o.scale.y*=1.13; continue; }
    const q=fitP(M,[p.x,p.y,p.z]); p.set(q[0]*1.06,q[1]*1.06,q[2]*1.06);
  }
}
function orejaZ(M){ const P=M.mesh.geometry.attributes.position; let m=0, z=0; for(let i=0;i<P.count;i++) if(P.getY(i)>-.75 && Math.abs(P.getX(i))>m){ m=Math.abs(P.getX(i)); z=P.getZ(i); } return z+.06; }

/* ---------- manos de muñeca con uñas que se pintan ---------- */
function manosMun(c){
  const H=MU3.hand; if(!H.tono){ const cv=document.createElement('canvas'); cv.width=cv.height=16; const x=cv.getContext('2d'); try{ x.drawImage(H.map.image,0,0,16,16); const d=x.getImageData(0,0,16,16).data; let n=0,s=[0,0,0]; for(let i=0;i<d.length;i+=4){ if(d[i]<90) continue; n++; for(let k=0;k<3;k++) s[k]+=d[i+k]; } H.tono=s.map(v=>v/n); }catch(e){ H.tono=[200,150,110]; } }
  const s=hexRgb(c.skin), m=new THREE.MeshStandardMaterial({map:H.map, roughness:.6}); m.color.setRGB(...s.map((v,i)=>Math.min(1.4,v/H.tono[i]*.86))); m.userData.fijo=true;
  const r=RAY(), dn=new THREE.Vector3(0,-1,0); G3.nails=[];
  for(let h=0;h<2;h++){ const o=new THREE.Mesh(H.g,m); o.userData.k='mano'; o.userData.fijo=true; o.position.x=HANDX[h]; if(h) o.scale.x=-1; G3.handDyn.add(o); o.updateMatrixWorld(true);
    for(let f=0;f<5;f++){ const n=h*5+f, cv=document.createElement('canvas'); cv.width=96; cv.height=224; const pl=new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(cv), color:0xd6cfcf, transparent:true, alphaTest:.35, roughness:.16, side:THREE.DoubleSide})); pl.userData.k='una'; G3.handDyn.add(pl);
      // perfil del dedo: altura de la piel a lo ancho y a lo largo
      const g=dedo3(n), st=g.len-.145, alt=(al,ac)=>{ r.set(new THREE.Vector3(g.bx+g.ux*al+g.uy*ac,2,-(g.by+g.uy*al-g.ux*ac)),dn); const q=r.intersectObject(o,false)[0]; return q?q.point.y:null; };
      const y0=alt(st,0)||.1, y1=alt(st+.09,0)||y0; let cs=[-1,-.5,0,.5,1].map(k=>{ const v=alt(st+.04,k*g.w*.4); return v==null?null:v-(y0+(y1-y0)*.45); });
      if(cs[0]==null) cs[0]=cs[4]; if(cs[4]==null) cs[4]=cs[0]; cs=cs.map(v=>v==null?-.02:clamp(v,-.07,.03));
      G3.nails.push({pl, cv, key:'', y0, pen:clamp((y1-y0)/.09,-.7,.2), cs}); } }
}
function unasMun(c){
  for(let n=0;n<10;n++){ const nl=c.nails[n], N=G3.nails[n], key=JSON.stringify(nl); if(N.key===key) continue; N.key=key; const {g,st,l,w}=una3(n,nl.L), P=[], U=[], I=[], A=9, B=9;
    for(let j=0;j<B;j++) for(let i=0;i<A;i++){ const a=i/(A-1)*2-1, v=j/(B-1), al=st+l*v, ac=a*w/2, q=(a+1)*2, k=Math.min(3,Math.floor(q)), cur=N.cs[k]+(N.cs[k+1]-N.cs[k])*(q-k); P.push(g.bx+g.ux*al+g.uy*ac, N.y0+N.pen*l*v*(1-.45*v)+cur+.012+.01*(1-a*a), -(g.by+g.uy*al-g.ux*ac)); U.push((a+1)/2,v); if(i<A-1&&j<B-1){ const o=j*A+i; I.push(o,o+1,o+A,o+1,o+A+1,o+A); } }
    const G=N.pl.geometry; G.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); G.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); G.setIndex(I); G.computeVertexNormals(); const nn=G.attributes.normal; for(let i=0;i<nn.count;i++) if(nn.getY(i)<0) nn.setXYZ(i,-nn.getX(i),-nn.getY(i),-nn.getZ(i)); G.computeBoundingSphere();
    const x=N.cv.getContext('2d'); x.setTransform(1,0,0,1,0,0); x.clearRect(0,0,96,224); x.setTransform(92/w,0,0,-216/(l*1.04),48,214); drawNailShape(x,nl,w,l); N.pl.material.map.needsUpdate=true; }
}

/* ---------- fotos en 3D (espejo) ---------- */
function foto3D(c, w, h, z, cam){
  if(!window.THREE || !R3.ok || (z==='cab' ? !munLista(c) : !MU3.hand)) return null;
  const pr=RD.getPixelRatio(), sz=RD.getSize(new THREE.Vector2()), as=CAMERA.aspect, y=CAM3.cab.yaw; if(!cam) CAM3.cab.yaw=0;
  R3.keys.foto=true; poner3D(c,z,1,false); ocultarHerr(); R3.keys.foto=false; RD.setPixelRatio(1); RD.setSize(w*2,h*2,false); CAMERA.aspect=w/h; CAMERA.updateProjectionMatrix();
  const k=cam||(z==='manos'?{p:[0,5.4,2.6],t:[0,0,-.1]}:{p:[.9,-.1,6.3],t:[0,-.42,0]}); CAMERA.position.set(...k.p); CAMERA.lookAt(...k.t); RD.render(SC,CAMERA); const u=RD.domElement.toDataURL('image/jpeg',.88);
  CAM3.cab.yaw=y; RD.setPixelRatio(pr); RD.setSize(sz.x,sz.y,false); CAMERA.aspect=as; CAMERA.updateProjectionMatrix(); return u;
}

/* ---------- elegir muñeca ---------- */
function tarjetasMun(accion){ return `<div class="muns">${Object.keys(MUNECAS).map(id=>{ const m=MUNECAS[id]; return `<button class="mun" onclick="${accion}('${id}')"><img src="munecas/${id}.jpg?v=${VMU}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><b>${m.e} ${m.n}</b><small>${m.d}</small></button>`; }).join('')}</div>`; }
function vista3dSi(){ if(VIEW.mode!=='3d' && window.THREE && !R3.failed){ VIEW.mode='3d'; PREF.vista='3d'; savePref(); CTRLKEY=''; } }
function jugarConMuneca(id){ if(needName()) return; vista3dSi(); pedirMuneca(id); pedirMano(); localStart(false,true); doMyAct({type:'start'}); doMyAct({type:'newClient',doll:id}); }
function otraMuneca(id){ closeModal(); vista3dSi(); pedirMuneca(id); doMyAct({type:'newClient',doll:id}); applyView(); }
{ const el=document.querySelector('#menuMun'); if(el) el.innerHTML=tarjetasMun('jugarConMuneca'); }
