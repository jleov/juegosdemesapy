'use strict';
/* =====================================================================
   Salón de Belleza PY — cabello realista (modelos de Tripo, solo el pelo,
   en gris). Cada peinado es una malla en las medidas de la cabeza del juego:
   - se acomoda sobre el cráneo y los hombros de cada persona (fitP, cuerpoZ);
   - el largo de cada mechón estira o acorta esa parte de la malla;
   - el color, las mechas y las puntas se pintan por vértice;
   - lacio, ondas y rulos se mezclan mechón por mechón.
   Mientras baja un peinado se ve el pelo de siempre (munecas.js).
   ===================================================================== */
const VPE=1;   // subir si se cambian los .glb
const PEL={m:{}, pend:{}, NOM:['lacio','ondas','rulos','corto','flequillo','cola','trenza','trenzas','mono','rodete','media','corona','colitas','lateral']};
// desde qué altura cuelga lo que se estira o se acorta en cada peinado
const CUELGA={cola:.45, trenza:-.35, trenzas:-.3, colitas:.3, lateral:-.35};
const suave01=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
function cargarGlb(url, ok, mal){ const l=new THREE.GLTFLoader(); if(window.MeshoptDecoder) l.setMeshoptDecoder(MeshoptDecoder); l.load(url, x=>ok(geoDe(x)), undefined, mal||(()=>{})); }
function pedirPeluca(n){
  if(PEL.m[n]) return PEL.m[n]; if(PEL.pend[n] || !window.THREE || !THREE.GLTFLoader || !window.MeshoptDecoder) return null;
  PEL.pend[n]=1; cargarGlb('peinados/'+n+'.glb?v='+VPE, x=>{ const P=x.g.attributes.position; if(x.map){ x.map.generateMipmaps=true; x.map.anisotropy=8; }
    // los vértices repetidos (costuras de la textura) comparten número, para que no se abran al moverlos
    const id=new Uint32Array(P.count), k=new Map(); for(let i=0;i<P.count;i++){ const s=Math.round(P.getX(i)*500)+'|'+Math.round(P.getY(i)*500)+'|'+Math.round(P.getZ(i)*500); let r=k.get(s); if(r===undefined) k.set(s,r=i); id[i]=r; }
    PEL.m[n]={n, g:x.g, map:x.map, id, fit:{}}; delete PEL.pend[n]; if(typeof R3!=='undefined') R3.keys.hair=R3.keys.acc=null; }, ()=>{ setTimeout(()=>{ delete PEL.pend[n]; }, 9000); });
  return null;
}
const radioCraneo=(M,yaw,el)=>{ const d=unitDir(yaw,el); return kDe(M,yaw,Math.max(el,-8))/Math.hypot(d[0]/HEAD.sx,d[1]/HEAD.sy,d[2]/HEAD.sz); };
function anchoEn(PR, g, y){ const a=Math.floor(g)%36, b=(a+1)%36, u=g-Math.floor(g), v=clamp((.3-y)/.09-.5,0,40.99), j=Math.floor(v), w=v-j, f=q=>PR[q*42+j]*(1-w)+PR[q*42+j+1]*w; return f(a)*(1-u)+f(b)*u; }
// la malla apoyada sobre esta cabeza (se calcula una vez)
function ajustarPeluca(M, W){
  if(W.fit[M.id]) return W.fit[M.id];
  const P=W.g.attributes.position, n=P.count, A=new Float32Array(n*3), Y=new Float32Array(n), R=new Float32Array(n), RS=new Float32Array(n), EL=new Float32Array(n), min=new Float32Array(36).fill(9);
  for(let i=0;i<n;i++){
    const q=fitP(M,[P.getX(i),P.getY(i),P.getZ(i)]), r=Math.hypot(q[0],q[1],q[2])||1, yaw=Math.atan2(q[0],q[2])/D2R, el=Math.asin(clamp(q[1]/r,-1,1))/D2R, rs=radioCraneo(M,yaw,el);
    if(el>-12 && r<rs*1.035){ const k=rs*(1.035+.02*r/rs)/r; q[0]*=k; q[1]*=k; q[2]*=k; }
    A.set(q,i*3); Y[i]=yaw; EL[i]=el; R[i]=Math.hypot(q[0],q[1],q[2])/rs; RS[i]=rs; const b=((Math.round(yaw/10)%36)+36)%36; if(q[1]<min[b]) min[b]=q[1];
  }
  const fin=new Float32Array(36); let abajo=9; for(let b=0;b<36;b++){ let s=0, w=0; for(let d=-3;d<=3;d++){ const v=min[(b+d+36)%36], k=4-Math.abs(d); if(v<5){ s+=v*k; w+=k; } } fin[b]=w?s/w:-1; if(min[b]<abajo) abajo=min[b]; }
  // ancho del pelo a cada altura, para que al acortarlo no se abra como sombrilla
  const PR=new Float32Array(36*42), PN=new Float32Array(36*42); for(let i=0;i<n;i++){ const j=Math.floor((.3-A[i*3+1])/.09); if(j<0||j>41) continue; const b=((Math.round(Y[i]/10)%36)+36)%36, r=Math.hypot(A[i*3],A[i*3+2]); for(let d=-2;d<=2;d++){ const q=(b+d+36)%36*42+j; PR[q]+=r; PN[q]++; } }
  for(let b=0;b<36;b++) for(let j=0;j<42;j++){ const q=b*42+j; PR[q]=PN[q]>4?PR[q]/PN[q]:j?PR[q-1]:1; }
  return W.fit[M.id]={A,Y,R,RS,EL,fin,abajo,PR};
}
// altura donde termina el pelo de cada mechón
function alturaFin(c, s, L){ const P=hairPath('suelto',s,2,false); let i=0; while(i<P.t.length-1 && P.t[i+1]<L) i++; const a=P.pts[i], b=P.pts[Math.min(P.pts.length-1,i+1)], u=clamp((L-P.t[i])/((P.t[i+1]||P.t[i]+1)-P.t[i]),0,1); return a[1]+(b[1]-a[1])*u; }
// qué mallas hacen falta para este pelo; null: todavía no están
function elegirPelucas(c){
  const base=c.st==='suelto'||c.st==='media', H=c.hair, atras=[...Array(NSEC).keys()].filter(s=>!isFrontSec(s));
  if(!base){ const W=pedirPeluca(c.st); return W ? [{W, modo:'recogido'}] : null; }
  if(c.st==='media'){ const W=pedirPeluca('media'); return W ? [{W, modo:'largo'}] : null; }
  if(Math.max(...H.map(h=>h.L))<.05) return [];
  if(atras.filter(s=>H[s].L<(c.sex==='m'?.36:.24)).length>7){ const W=pedirPeluca('corto'); return W ? [{W, modo:'corto'}] : null; }
  const cl=H.map(h=>h.cu<.5?0:h.cu<1.5?1:2), cu=[0,0,0]; cl.forEach(v=>cu[v]++); const mas=cu.indexOf(Math.max(...cu)), out=[];
  for(let k=0;k<3;k++) if(cu[k]){ const W=pedirPeluca(['lacio','ondas','rulos'][k]); if(!W) return null; out.push({W, modo:'largo', cl: cu[k]===NSEC?null:cl, k, mas}); }
  if([0,1,15].some(s=>isFringe(c,s)&&H[s].L>.04)){ const W=pedirPeluca('flequillo'); if(W) out.push({W, modo:'flequillo'}); }
  return out;
}
function matPeluca(W){
  if(W.mat) return W.mat;
  const m=W.mat=new THREE.MeshStandardMaterial({map:W.map, bumpMap:W.map, bumpScale:.012, roughness:.45, metalness:.05, side:THREE.DoubleSide, vertexColors:true}); m.userData.fijo=true;
  m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aMe; varying vec4 vMe; varying vec3 vPp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvMe=aMe; vPp=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vMe; varying vec3 vPp;')
      .replace('#include <color_fragment>',`{ float g=diffuseColor.r/.7, a=atan(vPp.x,vPp.z); vec3 b=vColor;
        float st=smoothstep(.15,.6,sin(a*23.+sin(a*7.)*1.6+vPp.y*.6)*.6+sin(a*61.+vPp.y)*.4); b=mix(b,vMe.rgb,vMe.a*st);
        diffuseColor.rgb=b*mix(.5,1.,clamp(g,0.,1.))*(1.+max(0.,g-1.)*1.1)+vec3(.03,.028,.027)*smoothstep(.95,1.4,g); if(!gl_FrontFacing) diffuseColor.rgb*=.5; }`); };
  return m;
}
function mallaPeluca(M, c, e){
  const W=e.W, F=ajustarPeluca(M,W), n=F.Y.length, H=c.hair, P=new Float32Array(F.A), C=new Float32Array(n*3), ME=new Float32Array(n*4), id=W.id;
  const col=H.map(h=>col01(hairCol(h)).map(v=>v*1.06)), tip=H.map(h=>h.tip&&h.tA>.05?col01(mix(hairCol(h),h.tip,Math.min(1,h.tA))).map(v=>v*1.06):null), me=H.map(h=>h.mech&&h.mA>.05?[...col01(h.mech),Math.min(1,h.mA)]:[0,0,0,0]);
  const rec=e.modo==='recogido', largo=e.modo==='largo', corto=e.modo==='corto', fle=e.modo==='flequillo', y0=rec?CUELGA[c.st]:.12;
  // dónde termina cada mechón (los de adelante caen al costado: cuentan con los de al lado)
  const yE=H.map((h,s)=>alturaFin(c,s,Math.max(.05,h.L*LMAX*curlShrink(h.cu)))); if(largo) for(const [a,b] of [[3,2],[4,1],[13,14],[12,15]]) if(!isFringe(c,b) && Math.abs(yE[a]-yE[b])<.6) yE[a]=Math.min(yE[a],yE[a]*.6+yE[b]*.4);
  if(largo){ for(const [a,b] of [[2,3],[1,3],[0,3],[14,13],[15,13]]) yE[a]=yE[b]; }
  const yT=rec&&y0!=null ? y0-.15-Math.max(.25,tailLen(c)) : 0, FL=[0,1,2,14,15].filter(s=>isFringe(c,s)&&H[s].L>.04).map(s=>H[s].L), Lf=FL.length?avg(FL):.16;
  const tapa=new Uint8Array(n), foam=[];
  for(let i=0;i<n;i++){
    const f=((F.Y[i]/22.5)%16+16)%16, a=Math.floor(f)%16, b=(a+1)%16, w=f-Math.floor(f), ca=col[a], cb=col[b], ha=H[a], hb=H[b], L=(k)=>ha[k]+(hb[k]-ha[k])*w; let x=P[i*3], y=P[i*3+1], z=P[i*3+2], t=0;
    if(largo && y<y0){ const g=((F.Y[i]/10)%36+36)%36, g0=Math.floor(g)%36, fw=F.fin[g0]+(F.fin[(g0+1)%36]-F.fin[g0])*(g-Math.floor(g)), fin=Math.min(y0-.12,yE[a]+(yE[b]-yE[a])*w); t=(y0-y)/(y0-fw); const yv=y; y=y0-(y0-fin)*t; if(y>yv){ const k=anchoEn(F.PR,g,y)/anchoEn(F.PR,g,yv); if(k<1){ x*=k; z*=k; } } }
    else if(rec && y0!=null && y<y0){ const q=Math.max(suave01(1.14,1.36,F.R[i]),suave01(-.55,-.8,y)); t=(y0-y)/(y0-F.abajo); y+=q*((y0-(y0-yT)*t)-y); t*=q; }
    else if(corto){ const g=clamp((L('L')-.045)/.115,0,1.75), r0=F.RS[i]*1.012, r=F.R[i]*F.RS[i], k=(r0+Math.max(0,r-r0)*g)/r; x*=k; y*=k; z*=k; t=clamp((F.R[i]-1.05)*4,0,1); }
    else if(fle && y<.72){ const u=(.72-y)/.55; t=u; y=.72-u*.55*clamp(Lf/.2,.35,1); }
    if(largo||fle){ if(y<-.8 || F.EL[i]<30 || fle){ /* el pelo mojado se pega, el frizz lo abre */ } }
    const wet=L('wet'), fz=L('frizz')*(1-wet*.8); if(!rec){ const k=1-.035*wet*suave01(1.03,1.2,F.R[i]); x*=k; z*=k; }
    if(fz>.15){ const d=fz*(rec?.012:.026), j=id[i]; x+=(hsh(j,1,3)-.5)*d; y+=(hsh(j,2,3)-.5)*d; z+=(hsh(j,3,3)-.5)*d; }
    // hombros, pecho y espalda: que no se metan adentro
    if(y<-.86){ const zf=cuerpoZ(M,x,y,1), zb=cuerpoZ(M,x,y,-1); if(zf!=null&&zb!=null&&zf>zb){ const m=.035+.03*hsh(id[i],5,5); if(z>zb-m && z<zf+m) z = z>(zf+zb)/2 ? zf+m : zb-m; } }
    P[i*3]=x; P[i*3+1]=y; P[i*3+2]=z;
    const ta=tip[a], tb=tip[b], u=(ta||tb)?suave01(rec&&y0==null?9:.5,.82,t):0;
    for(let k=0;k<3;k++){ let v=ca[k]+(cb[k]-ca[k])*w; if(u>0){ const q=(ta||ca)[k]*(1-w)+(tb||cb)[k]*w; v+=(q-v)*u; } C[i*3+k]=v; }
    const s=w<.5?a:b; ME.set(me[s],i*4);
    if(H[s].foam>.08 && id[i]===i && F.R[i]>1.03 && y>-1.5 && hsh(i,7,7)<780/n) foam.push([x,y,z,(.035+H[s].foam*.055)*(.6+.8*hsh(i,8,1))]);
    if(e.cl){ const v=F.EL[i]>52?e.mas:e.cl[Math.round(f)%16]; tapa[i]=v===e.k?0:1; }
    if(fle) tapa[i]=(Math.abs(F.Y[i])>50||y<-.35||z<.1)?1:0;
  }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(P,3)); g.setAttribute('normal',W.g.attributes.normal.clone()); g.setAttribute('uv',W.g.attributes.uv.clone()); g.setAttribute('color',new THREE.BufferAttribute(C,3)); g.setAttribute('aMe',new THREE.BufferAttribute(ME,4));
  let I=W.g.index.array; if(e.cl||fle){ const J=[]; for(let t=0;t<I.length;t+=3) if(tapa[I[t]]+tapa[I[t+1]]+tapa[I[t+2]]<2) J.push(I[t],I[t+1],I[t+2]); I=new Uint32Array(J); } else I=I.slice(); g.setIndex(new THREE.BufferAttribute(I,1));
  const mt=matPeluca(W); mt.roughness=clamp(.56-avg(H.map(h=>h.shine))*.24-avg(H.map(h=>h.wet))*.22,.2,.6);
  const m=new THREE.Mesh(g,mt); m.userData.k='pelo'; m.userData.peluca=true; return {m, foam};
}
// arma el cabello; false: que lo dibuje el de siempre mientras baja
function ponerPeluca(M, c){
  let L=null; try{ L=elegirPelucas(c); }catch(e){ console.error(e); } if(!L) return false;
  const foam=[]; for(const e of L){ const r=mallaPeluca(M,c,e); G3.dyn.add(r.m); foam.push(...r.foam); }
  casquete(M,c,L.length>0 && avg(c.hair.map(h=>h.L))>.09);
  if(foam.length) espumaPelo(foam);
  return true;
}
function espumaPelo(l){ const im=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,8), mat('#ffffff',{roughness:.25}), l.length), m4=new THREE.Matrix4(); l.forEach((p,i)=>{ const r=p[3]; m4.makeScale(r,r,r); m4.setPosition(p[0]*1.02,p[1]*1.01,p[2]*1.02); im.setMatrixAt(i,m4); }); G3.dyn.add(im); }
// los clientes sin muñeca (los abuelos): la cabeza de siempre, con la capa
const MVIEJO={id:'viejo', viejo:true, D:{sex:'f',f:{}}, K:Array.from({length:36},()=>new Array(14).fill(1))};
const CAPA=[[-1.36,.36],[-1.5,.7],[-1.72,1.25],[-2.05,1.62],[-2.5,1.74],[-3.4,1.78]];
function capaZ(x, y, sg){ if(y>-1.36) return null; let r=1.78; for(let i=0;i<5;i++) if(y<=CAPA[i][0]&&y>CAPA[i+1][0]){ const a=CAPA[i],b=CAPA[i+1]; r=a[1]+(b[1]-a[1])*(a[0]-y)/(a[0]-b[0]); break; } return Math.abs(x)<r ? sg*.5*Math.sqrt(r*r-x*x) : null; }
