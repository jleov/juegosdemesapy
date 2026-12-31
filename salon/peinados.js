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
// cuánto se nota lo mojado: también un pelo a medio secar tiene que verse húmedo
const hum = w => w<=.02 ? 0 : Math.min(1,Math.pow(w,.6));
// lo que las herramientas le hacen al pelo mientras lo tocan (yo y un compañero):
// uAg: punto y fuerza; uAd: hacia afuera (o para dónde sopla); uAt: 1 agarra, 2 sopla, 3 enrosca
const AGARRE={uAg:{value:[new THREE.Vector4(),new THREE.Vector4()]}, uAd:{value:[new THREE.Vector3(0,0,1),new THREE.Vector3(0,0,1)]}, uAt:{value:[0,0]}, uAs:{value:[.3,.3]}, uTi:{value:0}};
const GLSL_AG=`
  vLk=0.; vCo=0.; for(int i=0;i<2;i++){ float f=uAg[i].w; if(f<.01) continue; vec3 G=uAg[i].xyz, o=uAd[i], d=transformed-G, tn=normalize(cross(vec3(0.,1.,0.),o)); float la=dot(d,tn), fr=dot(d,o), h=d.y;
    if(uAt[i]==2.){ float m=f*(1.-smoothstep(.25,1.05,length(d)))*smoothstep(.75,-.1,transformed.y); float q=sin(uTi*17.+position.x*9.+position.y*5.)*.5+sin(uTi*27.+position.z*13.-position.y*8.)*.35; transformed+=o*m*(.16+.09*q)+vec3(0.,1.,0.)*m*(.05+.05*q)+tn*m*.05*sin(uTi*21.+position.y*11.); }
    else { float an=uAt[i]==3.?.62:1., m=f*(1.-smoothstep(.1*an,.2*an,abs(la)))*smoothstep(-.5,-.28,fr); if(m<.001) continue; float s=uAs[i]; vLk=max(vLk,m*step(.2,s));
      if(uAt[i]==3. && h<.0){ vCo=max(vCo,m*smoothstep(0.,-.05,h)); }
      else { float a=h>0. ? 1.-smoothstep(0.,.8,h) : 1.-.5*smoothstep(0.,1.6,-h), pl=exp(-h*h*40.); transformed+=o*(m*a*s-fr*m*max(pl,.55*a)*.92)-tn*la*m*pl*.25; } } }`;
function matPeluca(W){
  if(W.mat) return W.mat;
  const m=W.mat=new THREE.MeshStandardMaterial({map:W.map, bumpMap:W.map, bumpScale:.012, roughness:.45, metalness:.05, side:THREE.DoubleSide, vertexColors:true}); m.userData.fijo=true;
  m.onBeforeCompile=s=>{ Object.assign(s.uniforms,AGARRE);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aMe; attribute vec2 aAg; uniform vec4 uAg[2]; uniform vec3 uAd[2]; uniform float uAt[2]; uniform float uAs[2]; uniform float uTi; varying float vLk; varying float vCo; varying vec4 vMe; varying vec2 vAg; varying vec3 vPp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvMe=aMe; vPp=position; vAg=aAg;'+GLSL_AG);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vMe; varying vec3 vPp; varying vec2 vAg; varying float vLk; varying float vCo; float gPelo;')
      .replace('#include <color_fragment>',`{ if(vCo>.3) discard;   /* esta parte del mechón está enroscada en la buclera */ float g=diffuseColor.r/.7, a=atan(vPp.x,vPp.z); vec3 b=vColor;
        float st=smoothstep(.15,.6,sin(a*23.+sin(a*7.)*1.6+vPp.y*.6)*.6+sin(a*61.+vPp.y)*.4); b=mix(b,vMe.rgb,vMe.a*st);
        diffuseColor.rgb=b*mix(.5,1.,clamp(g,0.,1.))*(1.+max(0.,g-1.)*1.1)+vec3(.03,.028,.027)*smoothstep(.95,1.4,g); if(!gl_FrontFacing) diffuseColor.rgb*=.5;
        gPelo=g; float w=vAg.y; diffuseColor.rgb*=1.+.45*smoothstep(.55,.95,vLk)-.55*smoothstep(.02,.2,vLk)*(1.-smoothstep(.35,.7,vLk));   /* el mechón agarrado se despega del resto */ diffuseColor.rgb*=mix(1.,mix(.35,1.,clamp(g*g,0.,1.)),w*.7);
        float an=atan(vPp.x,vPp.z), al=smoothstep(-1.6,.5,vPp.y), es=vAg.x*(.45+.4*al+.5*sin(an*34.+sin(vPp.y*5.+an*9.)*1.5)*sin(vPp.y*7.+an*13.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.87,.92)*mix(.75,1.,clamp(g,0.,1.)),smoothstep(.2,.75,es)*.92); }`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.24,vAg.y*(1.-vAg.x));')
      // brillo de pelo mojado: rayas de luz a lo largo de los mechones
      .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',`{ vec3 N=normalize(normal), V2=normalize(vViewPosition), up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz), T=normalize(up-N*dot(up,N)+N*(gPelo-1.)*.35);
        vec3 H1=normalize(normalize(vec3(.35,.75,.6))+V2), H2=normalize(normalize(vec3(-.6,.3,.7))+V2); float a1=dot(T,H1), a2=dot(T,H2), hebra=smoothstep(.75,1.25,gPelo);
        float br=pow(max(0.,1.-a1*a1),60.)*.9+pow(max(0.,1.-a2*a2),90.)*.5; outgoingLight+=vec3(.95,.98,1.)*br*(.15+hebra)*vAg.y*(1.-vAg.x)*.7*(gl_FrontFacing?1.:0.); }
      gl_FragColor = vec4( outgoingLight, diffuseColor.a );`); };
  return m;
}
function mallaPeluca(M, c, e){
  const W=e.W, F=ajustarPeluca(M,W), n=F.Y.length, H=c.hair, P=new Float32Array(F.A), C=new Float32Array(n*3), ME=new Float32Array(n*4), AG=new Float32Array(n*2), id=W.id, puntas=[], perlas=[], hayE=H.some(h=>h.foam>.05), celdas=new Map();
  const col=H.map(h=>col01(hairCol(h)).map(v=>v*1.06*(1-.36*hum(h.wet)))), tip=H.map(h=>h.tip&&h.tA>.05?col01(mix(hairCol(h),h.tip,Math.min(1,h.tA))).map(v=>v*1.06*(1-.5*hum(h.wet))):null), me=H.map(h=>h.mech&&h.mA>.05?[...col01(h.mech),Math.min(1,h.mA)]:[0,0,0,0]);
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
    const wet=hum(L('wet')), fz=L('frizz')*(1-wet*.8); // mojado: pierde volumen, se pega a la cabeza y se junta en mechones con punta
    if(!rec && wet>.02){ const rs=F.RS[i]*1.03, r=Math.hypot(x,y,z), pe=wet*(1-L('foam')*.7);
      if(y>-.35 && r>rs){ const k=(rs+(r-rs)*(1-.5*pe))/r; x*=k; y*=k; z*=k; } else if(y<=-.35){ const k=1-.16*pe*suave01(-.2,-.7,y)-.04*pe; x*=k; z*=k; }
      const ya=Math.atan2(x,z)/D2R, an=corto?15:8.5, cel=Math.floor(ya/an), ce=(cel+.5+(hsh(cel+60,3,9)-.5)*.5)*an, ju=pe*(corto?.45:.12+.68*suave01(.1,1,t))*(F.EL[i]>60?.2:1), gi=(ce-ya)*ju*D2R, co=Math.cos(gi), si=Math.sin(gi), xx=x*co+z*si; z=z*co-x*si; x=xx;
      if(largo) y-=(hsh(cel+60,5,2)-.35)*.16*pe*suave01(.5,1,t); }
    if(fz>.15){ const d=fz*(rec?.012:.026), j=id[i]; x+=(hsh(j,1,3)-.5)*d; y+=(hsh(j,2,3)-.5)*d; z+=(hsh(j,3,3)-.5)*d; }
    // hombros, pecho y espalda: que no se metan adentro
    if(y<-.86){ const zf=cuerpoZ(M,x,y,1), zb=cuerpoZ(M,x,y,-1); if(zf!=null&&zb!=null&&zf>zb){ const m=.035+.03*hsh(id[i],5,5); if(z>zb-m && z<zf+m) z = z>(zf+zb)/2 ? zf+m : zb-m; } }
    P[i*3]=x; P[i*3+1]=y; P[i*3+2]=z;
    const ta=tip[a], tb=tip[b], u=(ta||tb)?suave01(rec&&y0==null?9:.5,.82,t):0;
    for(let k=0;k<3;k++){ let v=ca[k]+(cb[k]-ca[k])*w; if(u>0){ const q=(ta||ca)[k]*(1-w)+(tb||cb)[k]*w; v+=(q-v)*u; } C[i*3+k]=v; }
    const s=w<.5?a:b; ME.set(me[s],i*4);
    const fo=L('foam'); AG[i*2]=fo; AG[i*2+1]=wet; if(wet>.35 && fo<.4 && id[i]===i && !tapa[i] && (t>.8||(corto&&y<.2)) && hsh(i,4,8)<.05) puntas.push([x,y,z,wet]);
    if(wet>.5 && fo<.3 && id[i]===i && !tapa[i] && F.R[i]>1.04 && hsh(i,9,4)<170/n) perlas.push([x,y,z,(wet-.4)*(.6+.8*hsh(i,2,9))]);
    if(e.cl){ const v=F.EL[i]>52?e.mas:e.cl[Math.round(f)%16]; tapa[i]=v===e.k?0:1; }
    if(fle) tapa[i]=(Math.abs(F.Y[i])>50||y<-.35||z<.1)?1:0;
  }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(P,3)); g.setAttribute('normal',W.g.attributes.normal.clone()); g.setAttribute('uv',W.g.attributes.uv.clone()); g.setAttribute('color',new THREE.BufferAttribute(C,3)); g.setAttribute('aMe',new THREE.BufferAttribute(ME,4));
  let I=W.g.index.array; if(e.cl||fle){ const J=[]; for(let t=0;t<I.length;t+=3) if(tapa[I[t]]+tapa[I[t+1]]+tapa[I[t+2]]<2) J.push(I[t],I[t+1],I[t+2]); I=new Uint32Array(J); } else I=I.slice(); g.setIndex(new THREE.BufferAttribute(I,1));
  const mt=matPeluca(W); mt.roughness=clamp(.56-avg(H.map(h=>h.shine))*.24-avg(H.map(h=>h.wet))*.22,.2,.6);
  g.setAttribute('aAg',new THREE.BufferAttribute(AG,2));
  // montoncitos de espuma: uno por celda, así tapan parejo sin amontonarse
  if(hayE) for(let q=0;q<n && foam.length<1700;q++){ const i=(q*7919)%n; if(id[i]!==i || tapa[i] || F.R[i]<1.02) continue; const fo=AG[i*2], x=P[i*3], y=P[i*3+1], z=P[i*3+2]; if(fo<.06) continue;
    const alto=suave01(-1.7,.2,y), k=Math.floor(x/.075)+'|'+Math.floor(y/.075)+'|'+Math.floor(z/.075); const ve=(celdas.get(k)||0)+1; celdas.set(k,ve); if(ve!==(alto<.55?5:2)) continue;   /* en pelitos sueltos no se junta espuma */ const man=.5+.5*Math.sin(x*5.3+z*4.1+1)*Math.sin(y*4.6+x*2.2); if(hsh(i,7,7)>fo*(alto*1.05*(fo+(1-fo)*1.7*man*man)+(1-alto)*.75*man)+.02) continue; const chico=hsh(i,8,1), ra=(.022+fo*.075)*(.5+.95*chico*chico)*(.62+.55*alto); if(ra>.026) foam.push([x,y,z,ra,i]); }
  const m=new THREE.Mesh(g,mt); m.userData.k='pelo'; m.userData.peluca=true; return {m, foam, puntas, perlas};
}
// arma el cabello; false: que lo dibuje el de siempre mientras baja
function ponerPeluca(M, c){
  let L=null; try{ L=elegirPelucas(c); }catch(e){ console.error(e); } if(!L) return false;
  const foam=[], puntas=[], perlas=[]; for(const e of L){ const r=mallaPeluca(M,c,e); G3.dyn.add(r.m); foam.push(...r.foam); puntas.push(...r.puntas); perlas.push(...r.perlas); }
  casquete(M,c,L.length>0 && avg(c.hair.map(h=>h.L))>.09);
  if(foam.length) espumaPelo(foam); gotasPelo(puntas); perlasPelo(perlas);
  return true;
}
// espuma cremosa: montoncitos irregulares con burbujitas, y alguna burbuja transparente
function texBurbujas(){ if(PEL.tb) return PEL.tb; const cv=document.createElement('canvas'); cv.width=cv.height=256; const x=cv.getContext('2d'); x.fillStyle='#f6f8fb'; x.fillRect(0,0,256,256);
  for(let i=0;i<900;i++){ const a=hsh(i,1,1)*256, b=hsh(i,2,1)*256, r=2+Math.pow(hsh(i,3,1),3)*11; x.fillStyle='rgba(255,255,255,.5)'; x.strokeStyle='rgba(120,150,190,.6)'; x.lineWidth=1.1; x.beginPath(); x.arc(a,b,r,0,7); x.fill(); x.stroke(); x.fillStyle='#fff'; x.beginPath(); x.arc(a-r*.3,b-r*.35,r*.28,0,7); x.fill(); }
  PEL.tb=new THREE.CanvasTexture(cv); PEL.tb.wrapS=PEL.tb.wrapT=THREE.RepeatWrapping; return PEL.tb; }
function espumaPelo(l){
  if(!PEL.gE){ const g=PEL.gE=new THREE.SphereGeometry(1,14,10), P=g.attributes.position; for(let i=0;i<P.count;i++){ const a=P.getX(i), b=P.getY(i), c=P.getZ(i), k=1+.13*Math.sin(a*4.1+1)*Math.sin(b*4.7)+.1*Math.sin(c*6.3+b*3); P.setXYZ(i,a*k,b*k,c*k); } g.computeVertexNormals();
    PEL.mE=new THREE.MeshStandardMaterial({color:'#c9d1de', map:texBurbujas(), bumpMap:texBurbujas(), bumpScale:.006, roughness:.62, emissive:'#c4d2e6', emissiveIntensity:.23}); PEL.mE.userData.fijo=true;
    // la luz se calcula casi como si fuera una sola superficie: así los montoncitos se funden en crema
    PEL.mE.onBeforeCompile=s=>{ s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRad; varying float vAlt;').replace('#include <begin_vertex>','#include <begin_vertex>\n{ vec4 q=instanceMatrix*vec4(position,1.); vec3 ce=instanceMatrix[3].xyz; vRad=normalize(normalMatrix*vec3(q.x,q.y*.45+.12,q.z)); vAlt=dot(normalize(q.xyz-ce),normalize(vec3(ce.x,ce.y*.4+.25,ce.z))); }');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRad; varying float vAlt;').replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(mix(normal,normalize(vRad),.66));').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=mix(vec3(.8,.85,.93),vec3(1.05),smoothstep(-.25,.75,vAlt));'); };
    PEL.mB=new THREE.MeshStandardMaterial({color:'#e6f4ff', roughness:.04, metalness:.1, transparent:true, opacity:.42, depthWrite:false}); PEL.mB.userData.fijo=true; }
  const o=new THREE.Object3D(), pone=(mt,L,f)=>{ const im=new THREE.InstancedMesh(PEL.gE,mt,L.length); im.userData.fijo=true; L.forEach((p,j)=>{ f(p); o.updateMatrix(); im.setMatrixAt(j,o.matrix); }); im.frustumCulled=false; G3.dyn.add(im); };
  pone(PEL.mE,l,p=>{ const r=p[3], h=p[4], d=Math.hypot(p[0],p[1]*.4,p[2])||1, s=r*.35/d; o.position.set(p[0]*(1+s),p[1]+r*.12,p[2]*(1+s)); o.rotation.set(hsh(h,1,2)*6,hsh(h,2,2)*6,hsh(h,3,2)*6); o.scale.set(r*(.9+.4*hsh(h,4,2)),r*(.8+.3*hsh(h,5,2)),r); });
  const B=l.filter(p=>hsh(p[4],6,2)<.07); if(B.length) pone(PEL.mB,B,p=>{ const r=.02+.04*hsh(p[4],9,2), d=Math.hypot(p[0],p[1]*.4,p[2])||1, s=(p[3]*1.2+r*.5)/d; o.position.set(p[0]*(1+s),p[1]+p[3]*.5,p[2]*(1+s)); o.rotation.set(0,0,0); o.scale.setScalar(r); });
}
// gotas que se juntan en las puntas y caen
function perlasPelo(L){ if(!L.length || !PEL.gG) return; const im=new THREE.InstancedMesh(PEL.gG,PEL.mG,L.length), m=new THREE.Matrix4(); im.userData.fijo=true; im.frustumCulled=false; L.forEach((p,i)=>{ const r=.021*p[3], d=Math.hypot(p[0],p[1]*.4,p[2])||1, s=1+.012/d; m.makeScale(r,r*1.3,r); m.setPosition(p[0]*s,p[1],p[2]*s); im.setMatrixAt(i,m); }); G3.dyn.add(im); }
function gotasPelo(L){
  PEL.gotas=null; if(!L.length) return; const k=Math.max(1,L.length/46), S=[]; for(let i=0;i<L.length;i+=k) S.push(L[Math.floor(i)]);
  if(!PEL.gG){ PEL.gG=new THREE.SphereGeometry(1,10,8); const P=PEL.gG.attributes.position; for(let i=0;i<P.count;i++){ const y=P.getY(i); if(y>0){ const q=1-y*.75; P.setXYZ(i,P.getX(i)*q,y*1.9,P.getZ(i)*q); } } PEL.gG.computeVertexNormals(); PEL.mG=new THREE.MeshStandardMaterial({color:'#bfe3ff', roughness:.03, metalness:.15, emissive:'#5f93b8', emissiveIntensity:.35, transparent:true, opacity:.8}); PEL.mG.userData.fijo=true; }
  const im=new THREE.InstancedMesh(PEL.gG,PEL.mG,S.length); im.userData.fijo=true; im.frustumCulled=false; G3.dyn.add(im); PEL.gotas={im,S}; animarAgua(PEL.tA||0);
}
function animarAgua(t){
  PEL.tA=t; const G=PEL.gotas; if(!G || !G.im.parent) return; const m=PEL.mt4||(PEL.mt4=new THREE.Matrix4());
  G.S.forEach((p,i)=>{ const T=1.3+hsh(i,1,6)*2.2+(1-p[3])*4, u=((t+hsh(i,2,6)*T)%T), ca=.75, cr=T-ca, r=.017+.012*hsh(i,3,6); let y=p[1]-.01, s; if(u<cr) s=r*(.25+.75*u/cr); else { const q=u-cr; y-=3.6*q*q; s=r*(1-suave01(.55,.75,q)); } m.makeScale(s,s*1.15,s); m.setPosition(p[0],y,p[2]); G.im.setMatrixAt(i,m); }); G.im.instanceMatrix.needsUpdate=true;
}
// los clientes sin muñeca (los abuelos): la cabeza de siempre, con la capa
const MVIEJO={id:'viejo', viejo:true, D:{sex:'f',f:{}}, K:Array.from({length:36},()=>new Array(14).fill(1))};
const CAPA=[[-1.36,.36],[-1.5,.7],[-1.72,1.25],[-2.05,1.62],[-2.5,1.74],[-3.4,1.78]];
function capaZ(x, y, sg){ if(y>-1.36) return null; let r=1.78; for(let i=0;i<5;i++) if(y<=CAPA[i][0]&&y>CAPA[i+1][0]){ const a=CAPA[i],b=CAPA[i+1]; r=a[1]+(b[1]-a[1])*(a[0]-y)/(a[0]-b[0]); break; } return Math.abs(x)<r ? sg*.5*Math.sqrt(r*r-x*x) : null; }
