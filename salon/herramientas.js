'use strict';
/* =====================================================================
   Salón de Belleza PY — herramientas 3D (modelos de Tripo). La que está
   elegida se ve en la mano, sobre el punto que se toca; las del compañero
   también. f: archivo; p: punta (el punto que toca); d: de la punta al
   mango; c: lado que se muestra; s: tamaño; col: pinta la parte de la
   punta con el color elegido (hasta esa distancia); mov: cómo se mueve.
   ===================================================================== */
const VHE=1;
const HERR={
  champu:{f:'champu', p:[.12,.93,0], d:[-.25,-1,0], c:[1,0,.3], s:.95, mov:'aprieta'}, acond:{f:'acond', p:[0,0,0], d:[0,1,0], c:[1,0,0], s:.85, mov:'aprieta'},
  enjuagar:{f:'ducha', p:[.17,.84,0], d:[-.15,-1,0], c:[0,0,1], s:1, lejos:.5, mov:'pasa'}, toalla:{f:'toalla', p:[0,.1,.2], d:[0,.4,-1], c:[0,1,.2], s:.8, mov:'frota'},
  tijera:{f:'tijera', p:[-.42,.035,0], d:[1,0,0], c:[0,1,0], s:1, mov:'corta'}, maquina:{f:'maquina', p:[.02,.98,0], d:[0,-1,0], c:[1,0,0], s:.8, mov:'vibra'}, peine:{f:'peine', p:[-.05,.55,.2], d:[.12,-.8,-.9], c:[1,.1,0], s:1, mov:'pasa'},
  tinte:{f:'tintura', p:[.49,.035,0], d:[-1,0,0], c:[0,1,0], s:1, col:.3, mov:'pasa'}, secador:{f:'secador', p:[0,.8,.5], d:[0,-.35,-1], c:[1,0,0], s:.78, lejos:.35, mov:'vibra'},
  planchita:{f:'planchita', p:[0,.15,.42], d:[0,0,-1], c:[1,0,0], s:1.05, mov:'pasa'}, buclera:{f:'buclera', p:[-.28,.36,.38], d:[.55,-.3,-.75], c:[.6,.5,.3], s:1.05, mov:'enrosca'}, laca:{f:'laca', p:[0,.96,0], d:[0,-1,0], c:[1,0,0], s:.85, lejos:.35, mov:'vibra'},
  labial:{f:'labial', p:[0,.98,0], d:[0,-1,0], c:[1,0,0], s:.55, col:.42, rojo:1, mov:'pasa'}, rubor:{f:'brocha', p:[0,.97,0], d:[0,-1,0], c:[1,0,0], s:.75, col:.26, mov:'frota'}, rimel:{f:'rimel', p:[0,.97,0], d:[0,-1,0], c:[1,0,0], s:.6, mov:'pasa'},
  delineador:{f:'lapiz', p:[0,1,0], d:[0,-1,0], c:[1,0,0], s:.65, mov:'pasa'}, pinza:{f:'pinza', p:[0,.97,.48], d:[0,-1,-1], c:[1,0,0], s:.5, mov:'aprieta'}, esponja:{f:'esponja', p:[0,0,0], d:[0,1,0], c:[1,0,0], s:.32, mov:'frota'},
  crema:{f:'crema', p:[.1,.6,0], d:[-.4,-1,0], c:[1,.7,0], s:.4, mov:'frota'}, navaja:{f:'navaja', p:[0,.62,.45], d:[0,-.35,-1], c:[1,0,0], s:.8, mov:'pasa'}, locion:{f:'locion', p:[0,.98,0], d:[0,-1,0], c:[1,0,0], s:.6, mov:'aprieta'},
  lima:{f:'lima', p:[0,.015,.48], d:[0,0,-1], c:[0,1,0], s:.7, mov:'frota'}, cortaunas:{f:'cortaunas', p:[.48,.08,0], d:[-1,.15,0], c:[0,.35,1], s:.5, mov:'aprieta'}, esmalte:{f:'esmalte', p:[0,.98,0], d:[0,-1,0], c:[1,0,0], s:.75, col:.13, rojo:1, mov:'pasa'},
};
// las que usan el mismo objeto
const HERR_DE={mechas:'tinte', puntas:'tinte', ondas:'buclera', sombra:'rubor', lapiz:'delineador', desmaq:'esponja', limpieza:'esponja', mascarilla:'crema', espuma:'rubor', recortar:'maquina', quitaesm:'locion', remojar:'enjuagar', secunas:'secador', diseno:'esmalte', cremamanos:'crema'};
const HE3={m:{}, pend:{}, puestas:{}, golpe:0};
const herrDe = t => HERR[t]||HERR[HERR_DE[t]]||null;
function pedirHerr(f){
  if(HE3.m[f]) return HE3.m[f]; if(HE3.pend[f] || !window.MeshoptDecoder || !window.THREE || !THREE.GLTFLoader) return null; HE3.pend[f]=1;
  cargarGlb('herramientas/'+f+'.glb?v='+VHE, x=>{ if(!x.g.attributes.normal) x.g.computeVertexNormals(); HE3.m[f]=x; delete HE3.pend[f]; }, ()=>setTimeout(()=>{ delete HE3.pend[f]; }, 9000)); return null;
}
// objeto con la punta en 0, el mango hacia +Y y la cara hacia +Z
function armarHerr(t){
  const h=herrDe(t), x=h&&pedirHerr(h.f); if(!x) return null;
  const U={uC:{value:new THREE.Color('#fff')}, uP:{value:new THREE.Vector3(...h.p)}, uL:{value:0}, uR:{value:h.rojo||0}, uCi:{value:0}};
  const m=new THREE.MeshStandardMaterial({map:x.map, roughness:.38, metalness:.08, side:THREE.DoubleSide});
  if(h.col) m.onBeforeCompile=s=>{ Object.assign(s.uniforms,U); s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vPh;').replace('#include <begin_vertex>','#include <begin_vertex>\nvPh=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vPh; uniform vec3 uC,uP; uniform float uL,uR;').replace('#include <map_fragment>',`#include <map_fragment>
      if(uL>0.){ vec3 q=diffuseColor.rgb; float mx=max(q.r,max(q.g,q.b)), k=1.-smoothstep(uL*.9,uL,distance(vPh,uP)); if(uR>.5) k*=smoothstep(.12,.3,q.r-max(q.g,q.b)); diffuseColor.rgb=mix(q,uC*(.45+.65*mx),k); }`); };
  // la planchita se cierra sobre el mechón: la chapa de arriba gira en la bisagra
  if(h.f==='planchita') m.onBeforeCompile=s=>{ s.uniforms.uCi=U.uCi; s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uCi;').replace('#include <begin_vertex>','#include <begin_vertex>\nif(position.y>.075+(position.z+.3)*.13 && position.z>-.32){ float a=uCi*.17, dy=position.y-.09, dz=position.z+.3; transformed.y=.09+dy*cos(a)-dz*sin(a); transformed.z=-.3+dy*sin(a)+dz*cos(a); }'); };
  const o=new THREE.Mesh(x.g,m); o.userData.fijo=true; o.position.set(-h.p[0],-h.p[1],-h.p[2]);
  const Y=new THREE.Vector3(...h.d).normalize(), Z=new THREE.Vector3(...h.c), X=new THREE.Vector3().crossVectors(Y,Z).normalize(); Z.crossVectors(X,Y);
  const gira=new THREE.Group(); gira.add(o); gira.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X,Y,Z)).invert(); const g=new THREE.Group(); g.add(gira); g.scale.setScalar(h.s*1.12);
  const r=new THREE.Group(); r.add(g); r.userData={h,U,g}; return r;
}
// qué le hace al pelo: 1 agarra el mechón, 2 lo sopla, 3 lo enrosca; sale: cuánto lo separa de la cabeza; pone: dónde va el mechón en la herramienta
const AGARRA={planchita:{tipo:1, sale:.5, pone:[.065,.14,0]}, buclera:{tipo:3, sale:.42, pone:[0,.24,0]}, ondas:{tipo:3, sale:.42, pone:[0,.24,0]}, peine:{tipo:1, sale:.1, f:.8}, tijera:{tipo:1, sale:.17, f:.9}, secador:{tipo:2}};
// si se toca al lado del pelo (la cara, el hombro), la herramienta va al mechón más cercano
function alMechon(t, p){ const c=curClient(); if(!p || !c || !AGARRA[t] || !AGARRA[t].pone || c.st!=='suelto') return p; let m=.75, q=null; for(const st of strands3(c)){ const N=st.pts.length; for(let i=1;i<N;i++){ const a=st.pts[i], d=Math.hypot(a[0]-p.x,(a[1]-p.y)*2,a[2]-p.z); if(d<m){ m=d; q=a; } } } return q && m>.14 ? new THREE.Vector3(q[0],q[1],q[2]) : p; }
// el mechón enroscado en el tubo de la buclera
function rulo(u, c, p, k){
  let r=u.rulo; if(!r){ const G=[]; for(let j=0;j<3;j++) G.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({length:60},(_,i)=>{ const v=i/59, a=v*Math.PI*2*4.2+j*.5, R=.066+.012*(j%2)+.004*Math.sin(a*3); return new THREE.Vector3(Math.cos(a)*R,.1+v*.26+j*.016,Math.sin(a)*R); })),110,.019,6)); const W=PEL.m.lacio; r=u.rulo=new THREE.Group(); const m=new THREE.MeshStandardMaterial({roughness:.42, map:W?W.map:null, bumpMap:W?W.map:null, bumpScale:.01}); if(m.map){ G.forEach(g=>{ const U=g.attributes.uv; for(let i=0;i<U.count;i++) U.setXY(i,.3+U.getY(i)*.12,.25+U.getX(i)*.5); }); } G.forEach(g=>r.add(new THREE.Mesh(g,m))); u.g.add(r); }
  const s=((Math.round(Math.atan2(p.x,p.z)/D2R/22.5)%16)+16)%16, q=col01(hairCol(c.hair[s])); r.children[0].material.color.setRGB(Math.min(1,q[0]*2),Math.min(1,q[1]*2),Math.min(1,q[2]*2)); r.visible=k>.15; r.children.forEach(m=>m.geometry.setDrawRange(0,Math.floor(m.geometry.index.count*clamp((k-.15)/.7,0,1)/3)*3)); }
const colHerr = (t,col) => t==='espuma' ? '#ffffff' : col || null;
// pone una herramienta en el punto p, mirando a la cámara
function mostrarHerr(quien, t, col, p, t0, usando){
  let H=HE3.puestas[quien]; if(H && H.t!==t){ SC.remove(H.o); H.o.traverse(m=>{ if(m.material) m.material.dispose(); }); H=null; delete HE3.puestas[quien]; }
  if(!H){ const o=armarHerr(t); if(!o) return false; H=HE3.puestas[quien]={t,o,p:p.clone(),v:0}; SC.add(o); }
  const o=H.o, u=o.userData, h=u.h; u.U.uL.value=colHerr(t,col)?h.col||0:0; if(u.U.uL.value) u.U.uC.value.set(colHerr(t,col));
  H.p.lerp(p, quien==='yo'?1:.35); H.v+=((usando?1:0)-H.v)*.25;
  const q=CAMERA.quaternion, R=new THREE.Vector3(1,0,0).applyQuaternion(q), A=new THREE.Vector3(0,1,0).applyQuaternion(q), F=new THREE.Vector3(0,0,1).applyQuaternion(q), k=H.v, s=Math.sin, mv=h.mov;
  // el mango va hacia abajo a la derecha y un poco hacia nosotros
  let dr=.72, da=-.62, giro=0, corre=0, sube=0, escX=1; if(t==='champu'||t==='acond'||t==='enjuagar'||t==='locion'||t==='quitaesm'||t==='laca'){ dr=.8; da=.35; if(t==='enjuagar'||t==='laca') da=-.35; }
  if(mv==='frota'){ corre=s(t0*13)*.07*k; sube=Math.cos(t0*13)*.05*k; } else if(mv==='pasa') sube=s(t0*8)*.05*k; else if(mv==='vibra'){ corre=s(t0*70)*.008*k; sube=s(t0*3)*.05*k; }
  else if(mv==='corta'){ giro=s(t0*16)*.16*k; escX=1-.35*k*(.5+.5*s(t0*16)); } else if(mv==='enrosca') giro=t0*3*k; else if(mv==='aprieta') escX=1-.09*k*(.5+.5*s(t0*9));
  // del lado izquierdo el mango sale para la izquierda, así no tapa la cara
  const lado=H.p.clone().project(CAMERA).x<-.1?-1:1; H.sg=H.sg==null?lado:H.sg+(lado-H.sg)*.2;
  const Y=R.clone().multiplyScalar(dr*H.sg).addScaledVector(A,da).addScaledVector(F,.42).normalize(), X=new THREE.Vector3().crossVectors(Y,F).normalize(), Z=new THREE.Vector3().crossVectors(X,Y);
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X,Y,Z)); u.g.rotation.y=mv==='enrosca'?giro:0; u.g.rotation.z=mv==='corta'?giro:0; const e=h.s*1.12; u.g.scale.set(e*(mv==='corta'?escX:escX),e,e);
  o.position.copy(H.p).addScaledVector(R,corre).addScaledVector(A,sube).addScaledVector(F,.05+(h.lejos||0)*.5); if(h.lejos) o.position.addScaledVector(Y,h.lejos*.6);
  const ag=AGARRA[t]; if(ag && zone()==='cab'){ const n=quien==='yo'?0:1, bor=ag.pone?suave01(.25,.6,Math.abs(H.p.clone().project(CAMERA).x)):0, sale=(ag.sale||0)*(1-.55*bor), rad=new THREE.Vector3(H.p.x,0,H.p.z).normalize(), O=ag.tipo===2 ? new THREE.Vector3(-Y.x,0,-Y.z).normalize() : rad.addScaledVector(new THREE.Vector3(F.x,0,F.z),.45).addScaledVector(new THREE.Vector3(R.x,0,R.z),ag.pone?lado*.75*(1-bor):0).normalize();
    const G=AGARRE.uAg.value[n], pg=H.pg||(H.pg=H.p.clone()); pg.lerp(H.p,H.v<.1?1:.4); H.O=H.O?H.O.lerp(O,.3).normalize():O; const y=clamp(pg.y,-2.2,.75); G.set(pg.x,y,pg.z,k*(ag.f||1)); AGARRE.uAd.value[n].copy(H.O); AGARRE.uAt.value[n]=ag.tipo; AGARRE.uAs.value[n]=sale; HE3.agN[n]=1;
    if(ag.pone){ // la herramienta queda atravesada, con el mechón adentro
      const T=new THREE.Vector3(0,1,0).cross(H.O).normalize(), sg=T.dot(R)*lado+T.dot(F)*.9; H.ls=H.ls||(sg<0?-1:1); if(Math.abs(sg)>.25) H.ls=sg<0?-1:1; const Yg=T.multiplyScalar(H.ls).addScaledVector(new THREE.Vector3(0,-1,0),.18+.75*bor).normalize(), Xg=H.O.clone().negate(), Zg=new THREE.Vector3().crossVectors(Xg,Yg).normalize(); Xg.crossVectors(Yg,Zg);
      const qg=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(Xg,Yg,Zg)), kk=suave01(.05,.7,k), of=new THREE.Vector3(...ag.pone).multiplyScalar(e).applyQuaternion(qg), pf=new THREE.Vector3(pg.x,y,pg.z).addScaledVector(H.O,sale).sub(of); o.quaternion.slerp(qg,kk); o.position.lerp(pf,kk); u.U.uCi.value=kk; if(ag.tipo===3){ u.g.rotation.y=Math.sin(t0*2.2)*.9; const cc=curClient(); if(cc) rulo(u,cc,pg,cae(cc.st)?kk:0); } } }
  if(u.rulo && k<.05) u.rulo.visible=false;
  o.visible=true; H.vis=t0; return true;
}
// se llama en cada cuadro, después de acomodar la cámara
function dibujarHerr(t0){
  AGARRE.uTi.value=t0; HE3.agN=[0,0]; ponerHerr(t0); for(const n of [0,1]) if(!HE3.agN[n]) AGARRE.uAg.value[n].w*=.8;   // lo que se suelta vuelve de a poco
}
function ponerHerr(t0){
  for(const k in HE3.puestas) HE3.puestas[k].o.visible=false; HE3.yo=false; HE3.otros={};
  if(!V || V.phase!=='play') return; const z=zone(), key=viewKey();
  const punto=(px,py)=>{ const st=$('#stage'), r=RAY(); r.setFromCamera(new THREE.Vector2(px/st.clientWidth*2-1,-(py/st.clientHeight)*2+1),CAMERA); const l=[]; (z==='manos'?G3.hands:G3.head).traverseVisible(o=>{ if(o.isMesh && (z==='manos'||o.userData.k)) l.push(o); }); const h=r.intersectObjects(l,false)[0]; if(h) return h.point; const c=new THREE.Vector3(0,z==='manos'?.1:-.2,0), n=new THREE.Vector3(0,0,1).applyQuaternion(CAMERA.quaternion); return r.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n,c),new THREE.Vector3()); };
  const T=TOOLS[UI.tool];
  if(T && herrDe(UI.tool) && UI.tool!=='mirar' && (T.cat==='unas')===(z==='manos') && iCanEdit()){
    const raton=matchMedia('(hover:hover)').matches, st=$('#stage'); let p=null; const toca=PTR.down;
    if((raton && PTR.in) || toca){ if(PTR.x!==HE3.px||PTR.y!==HE3.py||t0-(HE3.pt||0)>.25){ HE3.px=PTR.x; HE3.py=PTR.y; HE3.pt=t0; HE3.pp=alMechon(UI.tool,punto(PTR.x,PTR.y)); } p=HE3.pp; }
    else { // sin puntero (celular): queda esperando abajo a la derecha, sin tapar
      p=new THREE.Vector3(.5,-.52,-1).unproject(CAMERA); const d=p.sub(CAMERA.position).normalize(), D=z==='manos'?4.6:5; p=CAMERA.position.clone().addScaledVector(d,D); }
    if(p) HE3.yo=mostrarHerr('yo',UI.tool,T.pal?UI.col[T.pal]:null,p,t0,toca);
  }
  for(const pid in CUR){ const k=CUR[pid]; if(Date.now()-k.at>3000||k.key!==key||k.z!==z||!k.p||!herrDe(k.tool)) continue; const s=project3D(k.p,z); if(!s) continue; const p=alMechon(k.tool,punto(s[0],s[1])); if(p) HE3.otros[pid]=mostrarHerr(pid,k.tool,null,p,t0,true); }
}
/* ---------- dibujitos de los botones (hechos con los mismos modelos) ---------- */
// accesorios hechos en Tripo (si todavía no bajaron, se ve el de antes)
function accGlb(f){ const x=pedirHerr(f); if(!x){ if(!HE3.esp){ HE3.esp=setInterval(()=>{ if(!Object.keys(HE3.pend).length){ clearInterval(HE3.esp); HE3.esp=0; R3.keys.acc=null; } },300); } return null; } const m=new THREE.Mesh(x.g.clone(), new THREE.MeshStandardMaterial({map:x.map, roughness:.45, metalness:f==='coronita'?.25:0, side:THREE.DoubleSide})); return m; }
const HERR_IC={}; for(const t in TOOLS) if(herrDe(t)) HERR_IC[t]=herrDe(t).f;
const ACC_IC={corona:'coronita', piri:'piri'};
const icHerr = (t,e) => { const f=HERR_IC[t]; return f ? `<img class="hic" src="herramientas/ic/${f}.webp?v=${VHE}" alt="" onerror="this.outerHTML='${e}'">` : e; };
const IC2D={};
function icono2D(ctx, t, e, x, y, s){ const f=HERR_IC[t]; if(f){ let im=IC2D[f]; if(!im){ im=IC2D[f]=new Image(); im.src='herramientas/ic/'+f+'.webp?v='+VHE; } if(im.complete && im.naturalWidth){ ctx.drawImage(im,x-s*.35,y-s*.65,s,s); return; } } ctx.fillText(e,x,y); }
function ocultarHerr(){ for(const k in HE3.puestas) HE3.puestas[k].o.visible=false; }
