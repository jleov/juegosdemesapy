'use strict';
/* =====================================================================
   Banquero Paraguayo — mesa 3D (three.js) con piezas hechas en Tripo:
   marco del tablero, vaso de cuero, dados y porta-tarjetas (carpeta tripo/).
   El tablero se pinta como textura; todo sale del mismo estado (S, disp, VIEW)
   que usa la vista plana. Si el aparato no puede, queda la vista 3D anterior.
   ===================================================================== */
const M3 = (function(){
  const V3=THREE.Vector3, Q=THREE.Quaternion, UP=new V3(0,1,0), RAD=Math.PI/180;
  const E=6.1, DADO=.74, VASO_H=2.15;                 // medio tablero (una casilla mide 1), lado del dado y alto del vaso
  const R={ok:false, on:false, toks:{}, casas:{}, sigs:[], marcas:{}, mazos:{}, dados:[], vuelos:[], yaw:0, tilt:50, zoom:.82, foco:new V3(), hasta:0};
  const ease = x => x<=0?0:x>=1?1:x*x*(3-2*x), sal = x => 1-Math.pow(1-Math.max(0,Math.min(1,x)),3), mix=(a,b,t)=>a+(b-a)*t;
  const celu = Math.min(screen.width, screen.height)<700;
  const vivo = (ms=700) => { R.hasta=Math.max(R.hasta, performance.now()+ms); };   // solo se dibuja mientras algo se mueve (cuida la batería)

  // ---------- dónde está cada casilla ----------
  function lugar(i){   // centro y giro (el texto mira hacia afuera, como en el tablero de verdad)
    const c=E-.8, d=4.5;
    if(i===0) return {x:c,z:c,a:-45}; if(i===10) return {x:-c,z:c,a:45}; if(i===20) return {x:-c,z:-c,a:135}; if(i===30) return {x:c,z:-c,a:-135};
    const n=i%10-.5;
    return i<10 ? {x:d-n,z:c,a:0} : i<20 ? {x:-c,z:d-n,a:90} : i<30 ? {x:-d+n,z:-c,a:180} : {x:c,z:-d+n,a:-90};
  }
  function casillaEn(x,z){
    if(Math.abs(x)>E || Math.abs(z)>E) return -1;
    const col = v => v<-4.5 ? 1 : v>=4.5 ? 11 : Math.floor(v+4.5)+2, c=col(x), r=col(z);
    for(let i=0;i<40;i++){ const p=cellPos(i); if(p[0]===r && p[1]===c) return i; }
    return -1;
  }

  // ---------- el tablero pintado ----------
  const LADO = celu ? 2048 : 3072, U = LADO/(2*E);
  const FU='"Segoe UI","Roboto",Arial,sans-serif';
  function renglones(g, txt, ancho, max, tam, min){   // parte el nombre en renglones y achica la letra hasta que entre
    const ws=String(txt).split(/\s+/);
    for(let t=tam; ; t-=1){
      g.font=`800 ${t}px ${FU}`;
      const out=[]; let l='', cabe=true;
      for(const w of ws){ if(g.measureText(w).width>ancho) cabe=false; const j=l?l+' '+w:w; if(g.measureText(j).width<=ancho || !l) l=j; else { out.push(l); l=w; } }
      if(l) out.push(l);
      if((cabe && out.length<=max) || t<=min) return {l:out, t};
    }
  }
  function texto(g, r, y, color){ g.fillStyle=color; for(const l of r.l){ g.fillText(l,0,y+r.t*.5); y+=r.t*1.04; } return y; }
  function pintarCasilla(g, i, d){
    const L=lugar(i), sp=B[i], esq=i%10===0;
    g.save(); g.translate((L.x+E)*U, (L.z+E)*U);
    g.save(); if(!esq) g.rotate(L.a*RAD);
    const w=(esq?1.6:1)*U, h=1.6*U;
    const f=g.createLinearGradient(0,-h/2,0,h/2); f.addColorStop(0,'#fbf6e6'); f.addColorStop(1,'#f1e8cf');
    g.fillStyle=f; g.fillRect(-w/2,-h/2,w,h);
    if(!esq && sp.t==='st'){
      const b=g.createLinearGradient(0,-h/2,0,-h/2+h*.22); const c=GROUPS[sp.g].c; b.addColorStop(0,c); b.addColorStop(.5,c); b.addColorStop(1,'rgba(0,0,0,.18)');
      g.fillStyle=c; g.fillRect(-w/2,-h/2,w,h*.22); g.fillStyle='rgba(255,255,255,.16)'; g.fillRect(-w/2,-h/2,w,h*.05);
      g.fillStyle='#c79a3a'; g.fillRect(-w/2,-h/2+h*.22,w,U*.022);
    }
    if(d.dueno){ g.lineWidth=U*.075; g.strokeStyle=d.dueno; g.strokeRect(-w/2+U*.05,-h/2+U*.05,w-U*.1,h-U*.1); }
    g.lineWidth=U*.022; g.strokeStyle='#2b1c10'; g.strokeRect(-w/2,-h/2,w,h);
    g.restore();
    g.rotate(L.a*RAD); g.textAlign='center'; g.textBaseline='middle';
    if(d.hip) g.globalAlpha=.35;
    if(esq){
      g.font=`${U*.56}px ${FU}`; g.fillStyle='#000'; g.fillText(sp.ic,0,-U*.33);
      const y=texto(g, renglones(g, sp.n.toUpperCase(), U*1.32, 2, U*.2, U*.13), U*.1, '#2b1c10');
      texto(g, renglones(g, d.pr, U*1.15, 2, U*.125, U*.085), y+U*.03, '#5d4a35');
    } else {
      const ic=!!sp.ic; let y=sp.t==='st' ? -U*.3 : -U*.52;
      if(ic){ g.font=`${U*.42}px ${FU}`; g.fillStyle='#000'; g.fillText(sp.ic,0,-U*.36); y=U*.02; }
      const r=renglones(g, sp.s.toUpperCase(), U*.9, 3, U*.185, U*.115);
      if(!ic) y=U*.08-r.l.length*r.t*.52;
      texto(g, r, y, '#22160c');
      if(d.pr){ const alq=/💰/.test(d.pr); g.font=`800 ${U*(alq?.175:.165)}px ${FU}`; g.fillStyle=alq?'#0c7a2c':'#5d4a35'; g.fillText(d.pr,0,U*.62, U*.92); }
    }
    g.globalAlpha=1;
    if(d.hip){ g.rotate(-.5); g.fillStyle='#b01818'; g.fillRect(-U*.56,-U*.12,U*1.12,U*.24); g.fillStyle='#fff'; g.font=`900 ${U*.15}px ${FU}`; g.fillText('HIPOTECADA',0,0,U*1.02); }
    g.restore();
  }
  const NANDUTI=(g,x,y,r,col)=>{   // rosetón de ñandutí, dibujado con líneas finas
    g.save(); g.translate(x,y); g.strokeStyle=col; g.lineWidth=Math.max(1,r*.018);
    for(let k=1;k<=5;k++){ g.beginPath(); for(let a=0;a<=360;a+=3){ const q=r*(k/5)*(1+.05*Math.cos(a*RAD*24)); g.lineTo(q*Math.cos(a*RAD), q*Math.sin(a*RAD)); } g.stroke(); }
    for(let a=0;a<360;a+=15){ g.beginPath(); g.moveTo(0,0); g.lineTo(r*Math.cos(a*RAD), r*Math.sin(a*RAD)); g.stroke();
      g.beginPath(); g.ellipse(r*.7*Math.cos(a*RAD), r*.7*Math.sin(a*RAD), r*.11, r*.045, a*RAD, 0, 7); g.stroke(); }
    g.restore();
  };
  function pintarFondo(g){
    g.fillStyle='#2b1c10'; g.fillRect(0,0,LADO,LADO);
    const a=1.6*U, w=9*U, f=g.createRadialGradient(LADO/2,LADO/2,U,LADO/2,LADO/2,U*6); f.addColorStop(0,'#e2f1e1'); f.addColorStop(1,'#a9d0b1');
    g.fillStyle=f; g.fillRect(a,a,w,w);
    NANDUTI(g,LADO/2,LADO/2,U*4.35,'rgba(18,84,56,.17)');
    g.lineWidth=U*.03; g.strokeStyle='#c79a3a'; g.strokeRect(a+U*.13,a+U*.13,w-U*.26,w-U*.26); g.lineWidth=U*.012; g.strokeRect(a+U*.2,a+U*.2,w-U*.4,w-U*.4);
  }
  // el medallón del centro (logo) gira para quedar siempre de frente a la cámara
  function pintarLogo(){
    const g=R.logoCv.getContext('2d'), n=R.logoCv.width, c=n/2;
    g.clearRect(0,0,n,n);
    const f=g.createRadialGradient(c,c,10,c,c,c*.97); f.addColorStop(0,'#fffdf4'); f.addColorStop(1,'#efe5c6');
    g.fillStyle='#c79a3a'; g.beginPath(); g.arc(c,c,c*.98,0,7); g.fill();
    g.fillStyle='#0d5a3a'; g.beginPath(); g.arc(c,c,c*.955,0,7); g.fill();
    g.fillStyle='#e9c56a'; g.beginPath(); g.arc(c,c,c*.86,0,7); g.fill();
    g.fillStyle=f; g.beginPath(); g.arc(c,c,c*.845,0,7); g.fill();
    NANDUTI(g,c,c,c*.82,'rgba(160,120,40,.16)');
    g.fillStyle='#f3dc98'; g.font=`700 ${n*.036}px ${FU}`; g.textAlign='center'; g.textBaseline='middle';
    const vuelta='★ JUEGO DE MESA DEL PARAGUAY ★ COMPRÁ ★ CONSTRUÍ ★ COBRÁ '; for(let k=0;k<vuelta.length;k++){ g.save(); g.translate(c,c); g.rotate(k/vuelta.length*Math.PI*2-.95); g.fillText(vuelta[k],0,-c*.907); g.restore(); }
    const ciudad = S && S.city && S.city!=='asuncion' ? ciudadNombre(S.city).toUpperCase() : 'PARAGUAYO';
    g.lineJoin='round'; g.font=`900 ${n*.122}px "Arial Black",${FU}`; g.lineWidth=n*.022; g.strokeStyle='#fff'; g.strokeText('BANQUERO',c,n*.3,n*.72);
    g.fillStyle='#c8201a'; g.fillText('BANQUERO',c,n*.3,n*.72);
    g.fillStyle='#12389c'; g.font=`900 ${n*.052}px ${FU}`; g.fillText(ciudad.split('').join('\u200a\u200a'),c,n*.4,n*.6);
    if(R.pozoTxt){ g.font=`800 ${n*.05}px ${FU}`; g.fillStyle='#0c6a2c'; g.fillText('🧉 Pozo: '+R.pozoTxt,c,n*.8,n*.5); }
    R.logoTx.needsUpdate=true;
  }
  function pintarDorso(deck){   // dorso de las tarjetas
    const c=document.createElement('canvas'), W=c.width=512, H=c.height=788, g=c.getContext('2d'), cc=deck==='cc';
    const rr=(x,y,w,h,r)=>{ g.beginPath(); g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r); g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath(); };
    g.fillStyle='#fffaf0'; g.fillRect(0,0,W,H);
    rr(26,26,W-52,H-52,26); const f=g.createLinearGradient(0,0,W,H); f.addColorStop(0,cc?'#f39a35':'#2f6ad8'); f.addColorStop(1,cc?'#c4560a':'#0f2f86'); g.fillStyle=f; g.fill(); g.save(); g.clip();
    NANDUTI(g,W/2,H*.42,300,'rgba(255,255,255,.22)'); [[0,0],[W,0],[0,H],[W,H]].forEach(([x,y])=>NANDUTI(g,x,y,170,'rgba(255,255,255,.28)')); g.restore();
    rr(42,42,W-84,H-84,18); g.strokeStyle='#ffe6a6'; g.lineWidth=5; g.stroke();
    g.fillStyle='rgba(255,250,235,.95)'; g.beginPath(); g.arc(W/2,H*.4,122,0,7); g.fill(); g.lineWidth=8; g.strokeStyle='#e3b54d'; g.stroke();
    g.textAlign='center'; g.textBaseline='middle'; g.font=`140px ${FU}`; g.fillStyle='#000'; g.fillText(cc?'💳':'🏦',W/2,H*.4+8);
    g.fillStyle='#fff'; g.shadowColor='rgba(0,0,0,.45)'; g.shadowBlur=8; g.shadowOffsetY=4;
    (cc?['CUENTA','CORRIENTE']:['CAJA DE','AHORROS']).forEach((t,k)=>{ g.font=`900 68px "Arial Black",${FU}`; g.fillText(t,W/2,H*.68+k*76,W-120); });
    const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; t.anisotropy=8; return t;
  }

  // ---------- piezas ----------
  function entorno(){   // un "estudio" de luces para los reflejos del oro, el cuero y la madera
    const s=new THREE.Scene(), pm=new THREE.PMREMGenerator(R.rend);
    s.add(new THREE.Mesh(new THREE.BoxGeometry(20,12,20), new THREE.MeshBasicMaterial({color:'#4a4438', side:THREE.BackSide})));
    [[0,5.8,0,9,.1,5,2.6],[-9.5,2,2,.1,4,7,1.7],[9.5,2,-3,.1,3,5,1.2],[0,1.5,-9.6,8,3,.1,1.1],[2,2,9.6,6,3,.1,1.2]].forEach(([x,y,z,w,h,d,l])=>{
      const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d), new THREE.MeshBasicMaterial()); m.material.color.setRGB(l*1.0,l*.95,l*.85); m.position.set(x,y,z); s.add(m); });
    const t=pm.fromScene(s,.03).texture; pm.dispose(); return t;
  }
  function formaCarta(w,h,r){ const s=new THREE.Shape(), x=-w/2, y=-h/2; s.moveTo(x+r,y); s.lineTo(x+w-r,y); s.quadraticCurveTo(x+w,y,x+w,y+r); s.lineTo(x+w,y+h-r); s.quadraticCurveTo(x+w,y+h,x+w-r,y+h); s.lineTo(x+r,y+h); s.quadraticCurveTo(x,y+h,x,y+h-r); s.lineTo(x,y+r); s.quadraticCurveTo(x,y,x+r,y); return s; }
  function hacerCarta(deck, w, h){
    const g=new THREE.ExtrudeGeometry(formaCarta(w,h,.09),{depth:.018,bevelEnabled:false,curveSegments:5}), p=g.attributes.position, u=g.attributes.uv;
    for(let i=0;i<p.count;i++) u.setXY(i, p.getX(i)/w+.5, p.getY(i)/h+.5);
    const m=new THREE.Mesh(g,[R.matDorso[deck], R.matCanto]); m.castShadow=true; m.receiveShadow=true;
    const o=new THREE.Group(); m.rotation.x=-Math.PI/2; o.add(m); return o;   // acostada, con el dorso para arriba
  }
  function hacerDado(){
    const o=new THREE.Group(), m=R.mod.dado.clone(); m.scale.setScalar(DADO); m.position.y=-DADO/2; o.add(m);
    const N={1:[0,1,0],6:[0,-1,0],2:[0,0,1],5:[0,0,-1],3:[1,0,0],4:[-1,0,0]}, P={1:[[0,0]],2:[[-1,1],[1,-1]],3:[[-1,1],[0,0],[1,-1]],4:[[-1,1],[1,1],[-1,-1],[1,-1]],5:[[-1,1],[1,1],[0,0],[-1,-1],[1,-1]],6:[[-1,1],[-1,0],[-1,-1],[1,1],[1,0],[1,-1]]};
    for(const n in N){ const v=new V3(...N[n]), q=new Q().setFromUnitVectors(new V3(0,0,1),v);
      for(const [a,b] of P[n]){ const s=new THREE.Mesh(R.geoPunto,R.matPunto), k=+n===1?1.35:1; s.scale.set(k,k,.22); s.quaternion.copy(q);
        s.position.set(a*DADO*.215,b*DADO*.215,DADO*(R.cara||.492)).applyQuaternion(q); o.add(s); } }
    return o;
  }
  const NORMAL={1:new V3(0,1,0),6:new V3(0,-1,0),2:new V3(0,0,1),5:new V3(0,0,-1),3:new V3(1,0,0),4:new V3(-1,0,0)};
  const caraArriba=(n,giro)=>new Q().setFromAxisAngle(UP,giro).multiply(new Q().setFromUnitVectors(NORMAL[n],UP));
  const apoyo=q=>{ const e=new THREE.Matrix4().makeRotationFromQuaternion(q).elements; return DADO/2*(Math.abs(e[1])+Math.abs(e[5])+Math.abs(e[9])); };   // alto del centro cuando rueda sobre un canto

  const emo={};
  function dibujoEmoji(e){
    if(emo[e]) return emo[e];
    const c=document.createElement('canvas'); c.width=c.height=192; const g=c.getContext('2d'); g.font=`150px ${FU}`; g.textAlign='center'; g.textBaseline='middle'; g.fillText(e,96,104);
    const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; return emo[e]=t;
  }
  // ---------- figuras de los jugadores ----------
  // de Tripo: tripo/f_*.glb. [archivo, alto, ancho máximo, giro respecto de la cámara en grados]
  const FIG={'🧉':['f_mate',.86,.8,-20],'⚽':['f_pelota',.7,.7,20],'🚌':['f_colectivo',.72,.98,-52],'🦜':['f_loro',.95,1.02,-114],'🐄':['f_vaca',.8,1.06,-55],'🐆':[figYaguarete,.92,.9,-22],'🎩':[figGalera,.72,.86,0],'🚗':[figAuto,.62,.98,-52]};
  const pinta=(c,r,mt)=>new THREE.MeshStandardMaterial({color:new THREE.Color(c).convertSRGBToLinear(),roughness:r==null?.35:r,metalness:mt||0,envMapIntensity:.7});
  function pieza(g,geo,mat,x,y,z,sx,sy,sz){ const o=new THREE.Mesh(geo,mat); o.position.set(x||0,y||0,z||0); if(sx!=null) o.scale.set(sx,sy==null?sx:sy,sz==null?sx:sz); g.add(o); return o; }
  function figGalera(){
    const g=new THREE.Group(), V=(x,y)=>new THREE.Vector2(x,y), negro=pinta('#1d1d26',.32), rojo=pinta('#d2182b',.4), oro=pinta('#e9b949',.25,.9); negro.side=THREE.DoubleSide;
    pieza(g,new THREE.LatheGeometry([V(0,.03),V(.4,.03),V(.62,.06),V(.76,.13),V(.8,.16),V(.77,.17),V(.6,.1),V(.46,.09),V(.43,.13),V(.42,.4),V(.44,.7),V(.5,.96),V(.49,1),V(.46,1.02),V(.2,1.005),V(0,1)],48),negro);
    pieza(g,new THREE.LatheGeometry([V(.43,.11),V(.445,.12),V(.44,.34),V(.42,.35)],48),rojo);
    const h=pieza(g,new THREE.TorusGeometry(.085,.022,8,4),oro,0,.23,.45); h.rotation.z=Math.PI/4; h.scale.set(1.1,1.1,1); return g;
  }
  function redondeada(w,h,d,r,pts){   // caja de costado redondeado: perfil en Z-Y, ancho en X
    const s=new THREE.Shape(); pts.forEach((q,i)=>{ const a=pts[(i+pts.length-1)%pts.length], b=pts[(i+1)%pts.length], l=(u,v)=>Math.hypot(v[0]-u[0],v[1]-u[1]), k1=Math.min(r,l(q,a)/2)/l(q,a), k2=Math.min(r,l(q,b)/2)/l(q,b);
      const p1=[q[0]+(a[0]-q[0])*k1,q[1]+(a[1]-q[1])*k1], p2=[q[0]+(b[0]-q[0])*k2,q[1]+(b[1]-q[1])*k2]; i?s.lineTo(p1[0],p1[1]):s.moveTo(p1[0],p1[1]); s.quadraticCurveTo(q[0],q[1],p2[0],p2[1]); });
    const b=Math.min(.07,w/5), e=new THREE.ExtrudeGeometry(s,{depth:w-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:5,curveSegments:8}); e.translate(0,0,-(w-2*b)/2); e.rotateY(-Math.PI/2); return e;
  }
  function figAuto(){   // el frente mira a +Z
    const g=new THREE.Group(), rojo=pinta('#e01f26',.22), vidrio=pinta('#9fdcf5',.12,.1), cromo=pinta('#dfe5ea',.2,.85), goma=pinta('#1c1c20',.8), luz=pinta('#fff3c4',.2), cola=pinta('#ff7a1a',.3);
    pieza(g,redondeada(.8,0,0,.14,[[-.78,.2],[.78,.2],[.8,.52],[.5,.6],[-.62,.62],[-.8,.5]]),rojo);
    pieza(g,redondeada(.7,0,0,.16,[[-.56,.56],[.42,.56],[.2,1.02],[-.4,1.02]]),rojo);
    pieza(g,redondeada(.74,0,0,.07,[[-.42,.64],[-.12,.64],[-.12,.93],[-.32,.93]]),vidrio); pieza(g,redondeada(.74,0,0,.07,[[-.04,.64],[.28,.64],[.14,.93],[-.04,.93]]),vidrio);
    const pb=pieza(g,new THREE.BoxGeometry(.56,.34,.03),vidrio,0,.8,.375); pb.rotation.x=-.45; const lt=pieza(g,new THREE.BoxGeometry(.52,.28,.03),vidrio,0,.8,-.53); lt.rotation.x=.34;
    const ru=new THREE.CylinderGeometry(.2,.2,.17,24), ta=new THREE.CylinderGeometry(.11,.11,.19,20); ru.rotateZ(Math.PI/2); ta.rotateZ(Math.PI/2);
    for(const x of [-.4,.4]) for(const z of [-.48,.48]){ pieza(g,ru,goma,x,.2,z); pieza(g,ta,cromo,x,.2,z); }
    const es=new THREE.SphereGeometry(1,20,14); for(const x of [-.27,.27]){ pieza(g,es,cromo,x,.47,.83,.12,.12,.06); pieza(g,es,luz,x,.47,.86,.09,.09,.06); pieza(g,es,cola,x,.45,-.85,.08,.08,.05); }
    const pa=new THREE.CylinderGeometry(.045,.045,.78,12); pa.rotateZ(Math.PI/2); pieza(g,pa,cromo,0,.26,.87); pieza(g,pa,cromo,0,.26,-.87); return g;
  }
  function mancha(){   // piel de yaguareté: rosetas sobre dorado
    const c=document.createElement('canvas'); c.width=c.height=512; const x=c.getContext('2d'); x.fillStyle='#f2a02c'; x.fillRect(0,0,512,512); let s=7; const az=()=>(s=(s*16807)%2147483647)/2147483647;
    for(let f=0;f<8;f++) for(let k=0;k<8;k++){ const X=(k+.5+(f%2)*.5)*64+(az()-.5)*16, Y=(f+.5)*64+(az()-.5)*14, r=17+az()*6; for(const ox of [0,-512]){ x.save(); x.translate(X+ox,Y); x.rotate(az()*6); x.fillStyle='#cf7414'; x.beginPath(); x.arc(0,0,r*.8,0,7); x.fill(); x.strokeStyle='#24140c'; x.lineWidth=9; x.lineCap='round'; for(let i=0;i<4;i++){ x.beginPath(); x.arc(0,0,r,i*1.57+.2,i*1.57+1.25); x.stroke(); } x.restore(); } }
    const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=4; return t;
  }
  function figYaguarete(){   // sentado, mirando a +Z
    const g=new THREE.Group(), es=new THREE.SphereGeometry(1,28,20), piel=pinta('#ffffff',.42), oro=pinta('#f2a02c',.42), blanco=pinta('#fff4e0',.45), negro=pinta('#1b1310',.25), rosa=pinta('#d9756b',.4), ojo=pinta('#8fce3a',.15), brillo=pinta('#ffffff',.1); piel.map=mancha();
    pieza(g,es,piel,0,.42,-.08,.37,.44,.36); pieza(g,es,blanco,0,.42,.13,.22,.33,.18);
    for(const s of [-1,1]){ pieza(g,es,piel,s*.3,.2,.02,.17,.2,.28); pieza(g,es,oro,s*.33,.07,.25,.12,.08,.16);   // patas de atrás
      pieza(g,es,piel,s*.15,.3,.26,.105,.3,.12); pieza(g,es,oro,s*.15,.07,.36,.12,.08,.14); for(const k of [-1,0,1]) pieza(g,es,negro,s*.15+k*.045,.06,.485,.012,.03,.015);
      const o=pieza(g,es,piel,s*.27,1.27,-.02,.13,.14,.07); o.rotation.z=-s*.4; pieza(g,es,rosa,s*.265,1.26,.035,.075,.085,.03);
      pieza(g,es,blanco,s*.15,1.02,.34,.115,.125,.07); pieza(g,es,ojo,s*.15,1.02,.385,.085,.1,.05); pieza(g,es,negro,s*.15,1.02,.42,.05,.075,.03); pieza(g,es,brillo,s*.15+.025,1.055,.445,.018);
      pieza(g,es,blanco,s*.075,.83,.38,.12,.1,.1); pieza(g,es,negro,s*.15,1.16,.33,.05,.018,.03).rotation.z=s*.3; }
    pieza(g,es,piel,0,.97,.04,.38,.34,.34); pieza(g,es,blanco,0,.76,.3,.13,.08,.12); pieza(g,es,negro,0,.905,.465,.055,.038,.035);
    const co=new THREE.CatmullRomCurve3([[.1,.1,-.4],[.42,.08,-.38],[.56,.08,-.05],[.46,.08,.3],[.36,.09,.48]].map(v=>new V3(...v))); pieza(g,new THREE.TubeGeometry(co,28,.065,12),oro); pieza(g,es,negro,.36,.09,.48,.075); for(const k of [.35,.55,.75]){ const q=co.getPoint(k); pieza(g,es,negro,q.x,q.y,q.z,.07,.07,.035); }
    return g;
  }
  function figura(e){   // devuelve la figura lista, o null mientras se baja (queda el dibujo)
    const d=FIG[e]; if(!d) return null; R.figs=R.figs||{}; if(R.figs[e]!==undefined) return R.figs[e]; R.figs[e]=null;
    const lista=s=>{ s.traverse(m=>{ if(m.isMesh){ m.castShadow=true; m.receiveShadow=true; } }); const b=new THREE.Box3().setFromObject(s), t=b.getSize(new V3()), c=b.getCenter(new V3()), k=Math.min(d[1]/t.y,d[2]/Math.max(t.x,t.z)), g=new THREE.Group(); s.scale.multiplyScalar(k); s.position.sub(new V3(c.x,b.min.y,c.z).multiplyScalar(k)); g.add(s); g.rotation.y=d[3]*RAD; R.figs[e]=g; vivo(); };
    if(typeof d[0]==='function') lista(d[0]()); else bajarModelo(d[0]).then(lista).catch(()=>{});
    return R.figs[e];
  }
  function hacerFicha(p){
    const o=new THREE.Group(), col=new THREE.MeshStandardMaterial({color:new THREE.Color(p.color).convertSRGBToLinear(), roughness:.25, metalness:.15});
    const b=new THREE.Mesh(R.geoBase,col); b.castShadow=true; b.receiveShadow=true; o.add(b);
    const a=new THREE.Mesh(R.geoAro,R.matOro); a.rotation.x=Math.PI/2; a.position.y=.13; o.add(a);
    const fig=new THREE.Group(), tx=dibujoEmoji(p.emoji); fig.position.y=.14; o.add(fig);
    const f3=figura(p.emoji); if(f3) fig.add(f3.clone());
    else for(let k=0;k<7;k++){   // mientras se baja: el dibujo, con volumen
      const frente=k===6||k===0, m=new THREE.Mesh(R.geoFig,new THREE.MeshBasicMaterial({map:tx, alphaTest:.45, side:THREE.DoubleSide, color:frente?0xffffff:0x4a4a4a}));
      m.position.set(0,.42,(k-3)*.018); if(k===3){ m.castShadow=true; m.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:tx,alphaTest:.45}); } fig.add(m); }
    const luz=new THREE.Mesh(R.geoTurno,R.matTurno); luz.rotation.x=-Math.PI/2; luz.position.y=.012; luz.visible=false; o.add(luz);
    const reja=new THREE.Group(); for(let k=0;k<8;k++){ const m=new THREE.Mesh(R.geoReja,R.matReja); m.position.set(Math.cos(k*Math.PI/4)*.4,.45,Math.sin(k*Math.PI/4)*.4); m.castShadow=true; reja.add(m); }
    [.06,.88].forEach(y=>{ const m=new THREE.Mesh(R.geoRejaAro,R.matReja); m.rotation.x=Math.PI/2; m.position.y=y; reja.add(m); }); reja.visible=false; o.add(reja);
    o.userData={fig,luz,reja,col,x:0,z:0,t0:-9,pid:p.id,emoji:p.emoji,f3:!!f3}; return o;
  }
  function hacerCasas(h){
    const o=new THREE.Group(), pon=(g,m,x,y,z)=>{ const q=new THREE.Mesh(g,m); q.position.set(x,y,z); q.castShadow=true; q.receiveShadow=true; o.add(q); return q; };
    if(h===5){ pon(R.geoHotel,R.matHotel,0,.17,0); pon(R.geoTechoH,R.matTechoH,0,.34,0); pon(R.geoCartel,R.matCartel,0,.24,.155);
      for(const x of [-.23,-.14,.14,.23]) for(const y of [.12,.25]) pon(R.geoVent,R.matVent,x,y,.142); }
    else for(let k=0;k<h;k++){ const x=(k-(h-1)/2)*.235; pon(R.geoCasa,R.matCasa,x,.075,0); pon(R.geoTecho,R.matTecho,x,.15,0); pon(R.geoPuerta,R.matVent,x,.05,.083); pon(R.geoChim,R.matTecho,x+.05,.24,-.03); }
    return o;
  }
  const prisma=(w,h,d)=>{ const s=new THREE.Shape(); s.moveTo(-w/2,0); s.lineTo(w/2,0); s.lineTo(0,h); const g=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:false}); g.translate(0,0,-d/2); return g; };
  const lin=c=>new THREE.Color(c).convertSRGBToLinear();
  const mat=(c,r=.4,m=0,x)=>new THREE.MeshStandardMaterial(Object.assign({color:lin(c),roughness:r,metalness:m},x));

  function materiales(){
    R.matPunto=mat('#a50d12',.25); R.geoPunto=new THREE.SphereGeometry(DADO*.085,18,12);
    R.matOro=mat('#f0c34e',.22,1); R.geoAro=new THREE.TorusGeometry(.255,.022,10,40);
    R.geoBase=new THREE.LatheGeometry([[0,0],[.36,0],[.37,.03],[.35,.08],[.27,.115],[.26,.14],[0,.14]].map(p=>new THREE.Vector2(p[0],p[1])),40);
    R.geoFig=new THREE.PlaneGeometry(.92,.92);
    R.geoTurno=new THREE.RingGeometry(.39,.5,44); R.matTurno=new THREE.MeshBasicMaterial({color:lin('#ffd21f'),transparent:true,opacity:.95,depthWrite:false});
    R.geoReja=new THREE.CylinderGeometry(.022,.022,.85,8); R.geoRejaAro=new THREE.TorusGeometry(.4,.028,8,36); R.matReja=mat('#5b6068',.35,.9);
    R.matCasa=mat('#35b257',.45); R.matTecho=mat('#156b2b',.5); R.matHotel=mat('#d8322a',.4); R.matTechoH=mat('#7d150e',.5); R.matVent=mat('#ffe9a8',.3,0,{emissive:lin('#c98f2a'),emissiveIntensity:.35}); 
    R.geoCasa=new THREE.BoxGeometry(.17,.15,.16); R.geoTecho=prisma(.215,.12,.2); R.geoPuerta=new THREE.BoxGeometry(.045,.085,.01); R.geoChim=new THREE.BoxGeometry(.03,.09,.03);
    R.geoHotel=new THREE.BoxGeometry(.6,.34,.28); R.geoTechoH=prisma(.68,.14,.33); R.geoVent=new THREE.BoxGeometry(.05,.07,.01); R.geoCartel=new THREE.PlaneGeometry(.24,.1);
    { const c=document.createElement('canvas'); c.width=192; c.height=80; const g=c.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,192,80); g.fillStyle='#c0151a'; g.font=`900 56px ${FU}`; g.textAlign='center'; g.textBaseline='middle'; g.fillText('HOTEL',96,43,176); const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; R.matCartel=new THREE.MeshStandardMaterial({map:t,roughness:.5}); }
    R.matCanto=mat('#fffaf0',.7); R.matDorso={cc:new THREE.MeshStandardMaterial({map:pintarDorso('cc'),roughness:.38,envMapIntensity:.45}), ca:new THREE.MeshStandardMaterial({map:pintarDorso('ca'),roughness:.38,envMapIntensity:.45})};
    // marco dorado que brilla sobre una casilla
    const marco=(w,h)=>{ const s=new THREE.Shape(), a=w/2, b=h/2, t=.09, k=new THREE.Path(); s.moveTo(-a,-b); s.lineTo(a,-b); s.lineTo(a,b); s.lineTo(-a,b); k.moveTo(-a+t,-b+t); k.lineTo(-a+t,b-t); k.lineTo(a-t,b-t); k.lineTo(a-t,-b+t); s.holes.push(k); return new THREE.ShapeGeometry(s); };
    R.geoMarca=[marco(1.04,1.64),marco(1.64,1.64)]; R.matMarca=new THREE.MeshBasicMaterial({color:lin('#ffc400'),transparent:true,depthWrite:false});
    R.geoRelleno=[new THREE.PlaneGeometry(1,1.6),new THREE.PlaneGeometry(1.6,1.6)]; R.matRelleno=new THREE.MeshBasicMaterial({color:lin('#ffd84a'),transparent:true,opacity:.3,depthWrite:false});
  }

  // ---------- armar la mesa ----------
  const bajarModelo=n=>new Promise((ok,no)=>{ const l=new THREE.GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); l.load(`tripo/${n}.glb?v=1`, g=>{
      g.scene.traverse(m=>{ if(m.isMesh){ m.castShadow=true; m.receiveShadow=true;
        const p=m.geometry.attributes.position; if(p.normalized){ const f=new Float32Array(p.count*3), k=p.data?p.data.array.BYTES_PER_ELEMENT:p.array.BYTES_PER_ELEMENT, d=k===1?127:32767; for(let i=0;i<p.count;i++){ f[i*3]=Math.max(-1,p.getX(i)/d); f[i*3+1]=Math.max(-1,p.getY(i)/d); f[i*3+2]=Math.max(-1,p.getZ(i)/d); } m.geometry.setAttribute('position',new THREE.BufferAttribute(f,3)); }   // medidas reales, para poder calcular alturas y toques
        for(const k of ['map','normalMap','roughnessMap']) if(m.material[k]) m.material[k].anisotropy=4; } });
      ok(g.scene); }, undefined, no); });
  function cargar(){
    R.mod={}; return MeshoptDecoder.ready.then(()=>Promise.all(['marco','vaso','dado','porta'].map(n=>bajarModelo(n).then(s=>{ R.mod[n]=s; }))));
  }
  const altoEn=(o,x,z)=>{ o.updateMatrixWorld(true); const h=new THREE.Raycaster(new V3(x,50,z),new V3(0,-1,0)).intersectObject(o,true)[0]; return h?h.point.y:0; };
  async function init(){
    if(R.ok) return true;
    const cv=document.createElement('canvas'); cv.id='c3d';
    R.rend=new THREE.WebGLRenderer({canvas:cv, antialias:true, alpha:true, powerPreference:'high-performance'});   // si no hay WebGL, tira error y queda la vista anterior
    R.cv=cv; R.pr=Math.min(celu?2:2, window.devicePixelRatio||1); R.rend.setPixelRatio(R.pr);
    R.rend.outputEncoding=THREE.sRGBEncoding; R.rend.shadowMap.enabled=true; R.rend.shadowMap.type=THREE.PCFSoftShadowMap;
    await cargar();
    const sc=R.sc=new THREE.Scene(); R.cam=new THREE.PerspectiveCamera(30,1,1,120); R.ray=new THREE.Raycaster();
    sc.environment=entorno();
    sc.add(new THREE.HemisphereLight(0xfff6e4,0x33503f,.2));
    const sol=R.sol=new THREE.DirectionalLight(0xfff1d8,.8); sol.position.set(-5,13,-3); sol.castShadow=true; sol.shadow.mapSize.set(celu?1024:2048,celu?1024:2048); sol.shadow.bias=-.0006; sol.shadow.normalBias=.03; sol.shadow.radius=3;
    Object.assign(sol.shadow.camera,{left:-9.5,right:9.5,top:9.5,bottom:-9.5,near:2,far:28}); sc.add(sol);
    materiales();
    // marco de caoba (Tripo): el paño verde de adentro queda debajo del tablero
    const ma=R.mod.marco; ma.scale.set(14.5,14.5,14.19); sc.add(ma); let y0=0; for(let x=-6;x<=6;x+=1.5) for(let z=-6;z<=6;z+=1.5) y0=Math.max(y0,altoEn(ma,x+.1,z+.1)); ma.position.y=-y0-.02;
    // el tablero: un cartón grueso con el dibujo arriba
    R.bCv=document.createElement('canvas'); R.bCv.width=R.bCv.height=LADO; R.bG=R.bCv.getContext('2d'); pintarFondo(R.bG);
    R.bTx=new THREE.CanvasTexture(R.bCv); R.bTx.encoding=THREE.sRGBEncoding; R.bTx.anisotropy=Math.min(8,R.rend.capabilities.getMaxAnisotropy());
    const canto=mat('#5b3a20',.6), arriba=new THREE.MeshStandardMaterial({map:R.bTx,roughness:.5,envMapIntensity:.42});
    const tb=R.tab=new THREE.Mesh(new THREE.BoxGeometry(2*E,.1,2*E),[canto,canto,arriba,canto,canto,canto]); tb.position.y=-.05+.06; tb.receiveShadow=true; tb.castShadow=true; sc.add(tb);
    R.piso=.06;   // altura de la cara del tablero
    const j=R.jue=new THREE.Group(); j.position.y=R.piso; sc.add(j);
    // medallón
    R.logoCv=document.createElement('canvas'); R.logoCv.width=R.logoCv.height=1024; R.logoTx=new THREE.CanvasTexture(R.logoCv); R.logoTx.encoding=THREE.sRGBEncoding; R.logoTx.anisotropy=8;
    R.logo=new THREE.Mesh(new THREE.CylinderGeometry(2.05,2.08,.035,72),[R.matOro,new THREE.MeshStandardMaterial({map:R.logoTx,roughness:.45,envMapIntensity:.42}),R.matOro]);
    R.logo.position.y=.018; R.logo.receiveShadow=true; j.add(R.logo);
    // porta-tarjetas
    for(const d of ['cc','ca']){ const o=new THREE.Group(), s=d==='cc'?-1:1, p=R.mod.porta.clone(), K3=2.3; p.scale.setScalar(K3); o.add(p);
      const y=altoEn(p,0,0); o.userData={y}; o.position.set(2.92*s,0,2.92*s); o.rotation.y=Math.PI/4;
      R.cartaW=.53*K3; R.cartaH=.83*K3; const tapa=[]; for(let k=0;k<4;k++){ const c=hacerCarta(d,R.cartaW,R.cartaH); c.position.y=y+k*.02; c.rotation.y=(k-1.5)*.012*(k%2?1:-1); o.add(c); tapa.push(c); }
      o.userData.tapa=tapa[3]; o.userData.tapaY=y+.06; j.add(o); R.mazos[d]=o; }
    // vaso (el origen queda en el medio, para sacudirlo y volcarlo)
    { const o=R.vaso=new THREE.Group(), v=R.mod.vaso, b=new THREE.Box3().setFromObject(v), s=b.getSize(new V3()), c=b.getCenter(new V3()), e=VASO_H/s.y; v.scale.setScalar(e); v.position.set(-c.x*e,-b.min.y*e-VASO_H/2,-c.z*e);
      const g=new THREE.Group(); g.add(v); g.rotation.y=Math.PI/2; o.add(g); R.vasoR=s.z*e/2;
      // chapa dorada con el guaraní, pegada al cuero
      const q=document.createElement('canvas'); q.width=q.height=256; const k=q.getContext('2d'), f=k.createLinearGradient(0,0,256,256); f.addColorStop(0,'#f7dd8a'); f.addColorStop(.5,'#d9a93c'); f.addColorStop(1,'#f3d27a'); k.fillStyle=f; k.fillRect(0,0,256,256);
      k.strokeStyle='#8a6314'; k.lineWidth=6; k.strokeRect(14,14,228,228); k.fillStyle='#7a1712'; k.font=`900 190px "Arial Black",${FU}`; k.textAlign='center'; k.textBaseline='middle'; k.fillText('₲',128,136);
      const t=new THREE.CanvasTexture(q); t.encoding=THREE.sRGBEncoding; const an=.96, ch=new THREE.Mesh(new THREE.CylinderGeometry(R.vasoR*1.03,R.vasoR*1.03,.8,20,1,true,-an/2,an), new THREE.MeshStandardMaterial({map:t,roughness:.3,metalness:.75,side:THREE.DoubleSide})); ch.position.y=VASO_H*.28; o.add(ch); o.position.set(-3.05,VASO_H/2,3.05); j.add(o); }
    R.dados=[hacerDado(),hacerDado()]; R.dados.forEach(d=>j.add(d));
    // sombra de todo sobre la mesa verde de la página
    const sm=new THREE.Mesh(new THREE.PlaneGeometry(60,60), new THREE.ShadowMaterial({opacity:.34})); sm.rotation.x=-Math.PI/2; sm.position.y=ma.position.y; sm.receiveShadow=true; sc.add(sm);
    cables();
    R.ok=true; ver(); requestAnimationFrame(vuelta);
    return true;
  }

  // ---------- leer el estado y ponerlo en la mesa ----------
  function datos(i){
    const el=document.getElementById('c'+i), o=S.props[i], pr=el&&el.querySelector('.pr');
    return {pr:pr?pr.textContent:'', dueno:o&&P(o.o)?P(o.o).color:'', hip:!!(o&&o.m), h:o?o.h:0, marca:!!el&&(el.classList.contains('hl')||el.classList.contains('target'))};
  }
  function sincro(){
    let cambio=false;
    const cs=S.city+'|'+(rule('pozo')?S.pot||0:'');
    if(R.cs!==cs){ R.cs=cs; R.pozoTxt=rule('pozo')?fmt(S.pot||0):''; pintarLogo(); vivo(); }
    for(let i=0;i<40;i++){
      const d=datos(i), g=B[i].s+'|'+B[i].n+'|'+d.pr+'|'+d.dueno+'|'+d.hip;
      if(R.sigs[i]!==g){ R.sigs[i]=g; pintarCasilla(R.bG,i,d); cambio=true; }
      const c=R.casas[i];
      if((c?c.userData.h:0)!==d.h){
        if(c){ R.jue.remove(c); delete R.casas[i]; }
        if(d.h){ const o=hacerCasas(d.h), L=lugar(i); o.rotation.y=-L.a*RAD; o.position.set(0,0,-.62).applyAxisAngle(UP,o.rotation.y); o.position.x+=L.x; o.position.z+=L.z; o.userData={h:d.h,t0:performance.now()}; R.jue.add(o); R.casas[i]=o; }
        vivo(900);
      }
      if(d.marca && !R.marcas[i]){ const L=lugar(i), k=i%10===0?1:0, o=new THREE.Group(); [[R.geoRelleno,R.matRelleno,.012],[R.geoMarca,R.matMarca,.02]].forEach(([a,b,y])=>{ const m=new THREE.Mesh(a[k],b); m.rotation.x=-Math.PI/2; m.position.y=y; o.add(m); }); o.position.set(L.x,0,L.z); if(!k) o.rotation.y=-L.a*RAD; R.jue.add(o); R.marcas[i]=o; vivo(); }
      if(!d.marca && R.marcas[i]){ R.jue.remove(R.marcas[i]); delete R.marcas[i]; vivo(); }
    }
    if(cambio){ R.bTx.needsUpdate=true; vivo(); }
  }
  function fichas(t){
    const vis={}, por={};
    for(const p of S.players){ if(p.bk) continue; const pos=disp[p.id]!=null?disp[p.id]:p.pos; (por[pos]=por[pos]||[]).push(p); }
    for(const pos in por){ const L=lugar(+pos), g=por[pos], n=g.length, a=-L.a*RAD, esq=pos%10===0;
      g.forEach((p,k)=>{
        vis[p.id]=1; let o=R.toks[p.id];
        if(o && (o.userData.emoji!==p.emoji || o.userData.color!==p.color || (!o.userData.f3 && figura(p.emoji)))){ R.jue.remove(o); o=null; }
        const col=n>2?2:n, fx=n===1?0:((k%2)-.5)*(esq?.78:.46), fz=n<=2?0:(Math.floor(k/2)-(Math.ceil(n/2)-1)/2)*(esq?.5:.42), q=new V3(fx,0,fz+(esq?0:.12)).applyAxisAngle(UP,a), x=L.x+q.x, z=L.z+q.z, u0=n===1?1:esq?.82:.66;
        if(!o){ o=R.toks[p.id]=hacerFicha(p); o.userData.color=p.color; Object.assign(o.userData,{x,z,fx:x,fz:z,esc:u0}); R.jue.add(o); vivo(); }
        const u=o.userData;
        if(Math.abs(u.x-x)+Math.abs(u.z-z)>.001){ const lejos=Math.hypot(o.position.x-x,o.position.z-z); u.fx=o.position.x; u.fz=o.position.z; u.x=x; u.z=z; u.t0=t; u.dur=lejos>2?620:lejos>.6?STEP_MS*1.05:180; u.alto=lejos>2?2.2:lejos>.6?.42:.1; vivo(u.dur+200); }
        const k1=Math.min(1,(t-u.t0)/(u.dur||1)), e=ease(k1); o.position.set(mix(u.fx,x,e),Math.sin(k1*Math.PI)*(u.alto||0)*(k1<1?1:0),mix(u.fz,z,e));
        u.esc+=(u0-u.esc)*.2; o.scale.setScalar(u.esc); if(Math.abs(u0-u.esc)>.005) vivo(100);
        const mia=myMove() && cur().id===p.id, turno=S.phase==='play' && cur().id===p.id;
        if(u.luz.visible!==turno){ u.luz.visible=turno; vivo(); }
        if(mia){ if(lifted()) o.position.y=.55+Math.sin(t/180)*.05; else o.position.y+=Math.abs(Math.sin(t/260))*.2; vivo(200); }
        const preso=p.jail && +pos===10; if(u.reja.visible!==preso){ u.reja.visible=preso; vivo(); }
        u.fig.rotation.set(-Math.max(0,R.pitch-25)*(u.f3?.35:.8)*RAD,R.yaw*RAD,0,'YXZ');
      });
    }
    for(const id in R.toks) if(!vis[id]){ R.jue.remove(R.toks[id]); delete R.toks[id]; vivo(); }
  }

  // ---------- dados y vaso ----------
  const DIR=new V3(1,0,-1).normalize(), LADOV=new V3(1,0,1).normalize(), VUELCO=new V3(DIR.z,0,-DIR.x), CASA=new V3(-3.05,VASO_H/2,3.05);
  const azar=(a,b)=>a+Math.random()*(b-a);
  function tirar(r){   // mismos tiempos que la animación plana: salen al segundo, caen a los 2,1 s y a los 4,8 quedan en el centro
    if(!R.on) return false;
    const t0=performance.now();
    R.tiro={t0, d:r.map((n,k)=>{ const fin=new V3().addScaledVector(DIR,azar(.1,1)).addScaledVector(LADOV,(k?1:-1)*azar(.62,1.05)), giro=azar(-.7,.7);
      return {n, fin, q:caraArriba(n,giro), giro, eje:VUELCO.clone().applyAxisAngle(UP,azar(-.5,.5)).normalize(), ang:azar(9,12.5), torc:azar(-2.4,2.4), fase:azar(0,9)}; })};
    vivo(5400); return true;
  }
  const _q=new Q(), _q2=new Q(), _v=new V3();
  function moverDados(t){
    const r=S.roll||[1,1], T=R.tiro, s=T?(t-T.t0)/1000:99, yaw=R.yaw*RAD;
    // vaso
    const v=R.vaso; let ang=0; v.position.copy(CASA); _q2.identity();
    if(s<2.6){
      const sube=ease(s/.18)*(1-ease((s-1.75)/.6)), sac=s<.8?Math.sin(s*46)*Math.min(1,s*8)*(1-ease((s-.68)/.12)):0;
      ang=(ease((s-.76)/.3)*1.98)*(1-ease((s-1.7)/.55));
      v.position.y+=sube*.75+Math.abs(Math.sin(s*23))*(s<.76?.16:0); v.position.addScaledVector(DIR,ease((s-.7)/.35)*(1-ease((s-1.7)/.6))*.55).addScaledVector(LADOV,sac*.1);
      _q2.setFromAxisAngle(DIR,sac*.2);
    }
    v.quaternion.setFromAxisAngle(VUELCO,ang).multiply(_q2);
    R.dados.forEach((o,k)=>{
      const lug=_v.set((k?1:-1)*.62,0,.62).applyAxisAngle(UP,yaw).clone(), reposo=()=>caraArriba(r[k],yaw+(k?.16:-.12));
      if(!T || s>=4.75){ o.position.copy(lug).setY(DADO/2+.036); o.quaternion.copy(reposo()); return; }
      const d=T.d[k], sal0=1.03+k*.07, u=(s-sal0)/.98, dentro=new V3((k?.2:-.2),mix(-.62,.75,ease((s-.8)/.24)),(k?-.16:.16));
      if(u<0){   // adentro del vaso, sacudiéndose
        if(s<.8) dentro.y+=Math.abs(Math.sin(s*31+k*2))*.45*Math.min(1,s*5);
        o.position.copy(dentro.applyQuaternion(v.quaternion)).add(v.position); o.quaternion.setFromEuler(new THREE.Euler(d.fase+s*13,d.fase*2+s*9,s*11*(k?1:-1))); d.boca=o.position.clone(); d.q0=o.quaternion.clone(); return; }
      if(u<1){
        const e=sal(u), falta=1-e; o.quaternion.setFromAxisAngle(d.eje,-d.ang*falta).multiply(_q.setFromAxisAngle(UP,d.torc*falta)).multiply(d.q);
        if(u<.12 && d.q0) o.quaternion.slerp(d.q0,1-u/.12);
        const b=d.boca||CASA, y=apoyo(o.quaternion)+.036, cae=u<.3?1-(u/.3)*(u/.3):0, pique=u<.3?0:u<.62?Math.sin((u-.3)/.32*Math.PI)*.42:u<.84?Math.sin((u-.62)/.22*Math.PI)*.13:0;
        o.position.set(mix(b.x,d.fin.x,e),y+cae*Math.max(0,b.y-y)+pique,mix(b.z,d.fin.z,e)); return; }
      const g=ease((s-4.02)/.65); o.position.set(mix(d.fin.x,lug.x,g),DADO/2+.036+Math.sin(g*Math.PI)*.12,mix(d.fin.z,lug.z,g)); o.quaternion.copy(d.q).slerp(reposo(),g);
    });
    if(T && s>=4.9) R.tiro=null;
  }

  // ---------- tarjetas ----------
  function sacar(deck){   // la de arriba del mazo vuela hacia la cámara; después se abre la tarjeta para leer
    if(!R.on) return false; const m=R.mazos[deck], c=hacerCarta(deck,R.cartaW,R.cartaH); m.updateMatrixWorld(true);
    const a=m.localToWorld(new V3(0,m.userData.tapaY+.03,0)); R.sc.add(c); R.vuelos.push({c,a,q:m.getWorldQuaternion(new Q()),t0:performance.now()}); vivo(1300); return true;
  }
  function volarCartas(t){
    R.vuelos=R.vuelos.filter(w=>{ const u=(t-w.t0)/720; if(u>1.35){ R.sc.remove(w.c); return false; }
      const e=ease(u), f=new V3(0,0,-1).applyQuaternion(R.cam.quaternion), b=R.cam.position.clone().addScaledVector(f,8.2);
      w.c.position.lerpVectors(w.a,b,e); w.c.position.y+=Math.sin(Math.min(1,u)*Math.PI)*1.2;
      _q.copy(R.cam.quaternion).multiply(_q2.setFromAxisAngle(new V3(1,0,0),Math.PI/2)); w.c.quaternion.copy(w.q).slerp(_q,e); w.c.rotateOnAxis(new V3(0,0,1),Math.sin(e*Math.PI)*.5); return true; });
    for(const d in R.mazos){ const m=R.mazos[d], brilla=S.phase==='play'&&S.tp==='draw'&&S.drawDeck===d, k=m.userData.tapa;
      const y=m.userData.tapaY+(brilla?.16+Math.sin(t/190)*.09:0); if(Math.abs(k.position.y-y)>.001){ k.position.y+=(y-k.position.y)*.25; vivo(150); } if(brilla) vivo(200);
      if(brilla!==!!m.userData.aro){ if(brilla){ const a=new THREE.Mesh(new THREE.PlaneGeometry(2.15,2.8),R.matRelleno); a.rotation.x=-Math.PI/2; a.position.y=.012; m.add(a); m.userData.aro=a; } else { m.remove(m.userData.aro); m.userData.aro=null; } vivo(); } }
  }

  // ---------- cámara ----------
  function encuadre(){   // distancia justa para que el marco entero entre en la pantalla con esta inclinación
    const key=R.pitch.toFixed(1)+'|'+R.w+'x'+R.h; if(R.enc && R.enc.key===key) return R.enc;
    const c=R.cam.clone(), p=R.pitch*RAD; let d=30, z=0;
    for(let n=0;n<14;n++){ c.position.set(0,d*Math.sin(p),z+d*Math.cos(p)); c.lookAt(0,0,z); c.updateMatrixWorld(true); let mx=0,a=9,b=-9;
      for(const x of [-7,7]) for(const w of [-7.1,7.1]) for(const y of [-.5,.3]){ _v.set(x,y,w).project(c); mx=Math.max(mx,Math.abs(_v.x)); a=Math.min(a,_v.y); b=Math.max(b,_v.y); }
      z-=(a+b)/2*d*Math.tan(c.fov*RAD/2)/Math.max(.35,Math.sin(p)); d*=Math.max(mx,(b-a)/2)/.985; }
    return R.enc={key,d,z};
  }
  function camara(dt){
    const v=Math.min(1,dt*(R.arrastra?22:5)), a=(x,y,f)=>Math.abs(y-x)<.02?y:x+(y-x)*f, y0=R.yaw,t0=R.tilt,z0=R.zoom;
    R.yaw=a(R.yaw,VIEW.spin,v); R.tilt=a(R.tilt,VIEW.tilt,v); R.zoom=Math.abs(VIEW.zoom-R.zoom)<.002?VIEW.zoom:mix(R.zoom,VIEW.zoom,Math.min(1,dt*9)); R.pitch=Math.max(20,90-R.tilt);
    const cerca=Math.max(0,Math.min(1,(R.zoom-.9)/.7)), o=S.phase==='play'&&R.toks[cur().id], fx=o&&!R.tiro?o.position.x:0, fz=o&&!R.tiro?o.position.z:0, k=Math.min(1,dt*3.2), f0=R.foco.x+R.foco.z;
    R.foco.x=mix(R.foco.x,fx*.92*cerca,k); R.foco.z=mix(R.foco.z,fz*.92*cerca,k);
    if(y0!==R.yaw||t0!==R.tilt||z0!==R.zoom||Math.abs(f0-R.foco.x-R.foco.z)>.0008) vivo(120);
    const e=encuadre(), d=e.d*.82/R.zoom, p=R.pitch*RAD, y=R.yaw*RAD, z=e.z*(1-cerca), tx=R.foco.x+Math.sin(y)*z, tz=R.foco.z+Math.cos(y)*z;
    R.cam.position.set(tx+Math.sin(y)*Math.cos(p)*d,Math.sin(p)*d,tz+Math.cos(y)*Math.cos(p)*d); R.cam.lookAt(tx,0,tz); R.logo.rotation.y=y+Math.PI/2;
  }
  

  let ult=0, ultS=0, lentos=0;
  function vuelta(t){
    requestAnimationFrame(vuelta);
    if(!R.on || !S || S.phase==='lobby' || !S.players || !document.getElementById('c0') || !R.cv.offsetWidth) { ult=t; return; }
    const dt=Math.min(.06,(t-ult)/1000), real=t-ult; ult=t;
    if(t-ultS>110){ ultS=t; sincro(); }
    camara(dt); fichas(t);
    if(R.tiro || t<R.hasta){ moverDados(t); }
    volarCartas(t);
    const pul=.62+Math.sin(t/200)*.38; R.matMarca.opacity=pul; R.matRelleno.opacity=.14+pul*.24; if(Object.keys(R.marcas).length) vivo(200);
    for(const i in R.casas){ const o=R.casas[i], k=(t-o.userData.t0)/650; if(!o.userData.puesta){ const e=Math.min(1,k); o.userData.puesta=e>=1; vivo(200); o.position.y=(1-sal(e))*1.6; o.scale.setScalar(.5+.5*sal(e)); } }
    if(t>R.hasta) return;
    R.rend.render(R.sc,R.cam);
    // aparato lento: menos resolución y sin sombras suaves
    if(document.visibilityState==='visible' && real>45 && real<400) lentos++; else if(lentos>0) lentos-=.5;
    if(lentos>45 && R.pr>1){ lentos=0; R.pr=Math.max(1,R.pr*.7); R.rend.setPixelRatio(R.pr); medir(true); }
  }

  // ---------- tamaño, mostrar y tocar ----------
  function medir(forzar){
    if(!R.ok || !R.on) return; const st=document.getElementById('stage'), w=st.clientWidth, h=st.clientHeight; if(!w||!h||(!forzar&&R.w===w&&R.h===h)) return;
    R.w=w; R.h=h; R.enc=null; R.rend.setSize(w,h,false); R.cam.aspect=w/h; R.cam.updateProjectionMatrix(); vivo();
  }
  function ver(){
    if(!R.ok) return; const on=VIEW.mode==='3d', st=document.getElementById('stage');
    if(on!==R.on){ R.on=on; document.body.classList.toggle('gl3',on); if(on){ if(R.cv.parentElement!==st) st.appendChild(R.cv); R.yaw=VIEW.spin; R.sigs=[]; } }
    if(on){ medir(); vivo(); }
  }
  function rayo(e){ const r=R.cv.getBoundingClientRect(); R.ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),R.cam); return R.ray; }
  function casillaDe(e){ if(!R.on) return -1; const r=R.cv.getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) return -1; const p=rayo(e).ray.intersectPlane(new THREE.Plane(UP,-R.piso),new V3()); return p?casillaEn(p.x,p.z):-1; }
  function cables(){
    const cv=R.cv; let pel=null;
    cv.addEventListener('pointerdown',e=>{ R.arrastra=true; vivo(400);
      if(typeof myMove==='function' && S && myMove() && !lifted()){ const o=R.toks[cur().id]; if(o && rayo(e).intersectObject(o,true).length){ e.stopPropagation(); liftToken(e); LIFT_DOWN={x:e.clientX,y:e.clientY}; } } });
    addEventListener('pointerup',()=>{ R.arrastra=false; });
    cv.addEventListener('click',e=>{ if(!S || S.phase!=='play') return; const r=rayo(e);
      if(S.tp==='draw' && S.drawDeck && canAct(cur().id) && r.intersectObject(R.mazos[S.drawDeck],true).length) return doAct({type:'draw'});
      if(S.tp==='roll' && canAct(cur().id) && !R.tiro && r.intersectObject(R.vaso,true).length){ const b=[...document.querySelectorAll('#hud button')].find(x=>/type:'roll'/.test(x.getAttribute('onclick')||'')); if(b) return b.click(); }   // tocar el vaso también tira
      const i=casillaDe(e); if(i>=0) cellClick(i); });
    const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
    cv.addEventListener('touchstart',e=>{ if(e.touches.length===2){ pel={d:dist(e.touches),z:VIEW.zoom}; window.__pellizco3=true; } },{passive:true});
    cv.addEventListener('touchmove',e=>{ if(pel&&e.touches.length===2){ VIEW.zoom=acotar(pel.z*dist(e.touches)/pel.d); vivo(); } },{passive:true});
    cv.addEventListener('touchend',e=>{ if(pel&&e.touches.length<2){ pel=null; saveView(); window.__noClick=Date.now(); setTimeout(()=>{ window.__pellizco3=false; },120); } });
    cv.addEventListener('wheel',e=>{ e.preventDefault(); VIEW.zoom=acotar(VIEW.zoom*(e.deltaY<0?1.08:.93)); saveView(); vivo(); },{passive:false});
    cv.addEventListener('webglcontextlost',e=>{ e.preventDefault(); }); cv.addEventListener('webglcontextrestored',()=>{ R.bTx.needsUpdate=true; vivo(2000); });
    new ResizeObserver(()=>medir()).observe(document.getElementById('stage'));
    document.addEventListener('visibilitychange',()=>vivo());
  }
  const acotar = z => Math.max(.6,Math.min(2.4,z));
  return {init, ver, tirar, sacar, casillaDe, acotar, vivo, on:()=>R.on, R};
})();
