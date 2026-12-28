'use strict';
/* =====================================================================
   Carrera Guasu — los karts y sus pilotos en 3D, los objetos, los efectos
   y la cámara. La escena se arma una vez por pista y después solo se
   mueven las cosas (no se vuelve a armar en cada cuadro).
   ===================================================================== */

/* ---------- pilotos: animales del Paraguay, cada uno con su vehículo ---------- */
const PILOTOS = [
  {id:'jakare',  n:'Jakare',   esp:'el yacaré',        e:'🐊', veh:'Camioneta', color:'#3f9a45', vel:4, ace:2, man:2, peso:5},
  {id:'kapi',    n:'Kapi',     esp:'el carpincho',     e:'🦫', veh:'Carrito con toldo',  color:'#b07a3a', vel:3, ace:3, man:4, peso:3},
  {id:'tuka',    n:'Tukã',     esp:'el tucán',         e:'🦜', veh:'Descapotable',       color:'#ff9a1e', vel:2, ace:5, man:4, peso:1},
  {id:'jagua',   n:'Jaguarete',esp:'el jaguareté',     e:'🐆', veh:'Kart de carrera',    color:'#f2b01e', vel:5, ace:2, man:1, peso:4},
  {id:'kure',    n:'Kure',     esp:'el chanchito',     e:'🐷', veh:'Tractorcito',        color:'#f28aa8', vel:3, ace:2, man:3, peso:5},
  {id:'aguara',  n:'Aguara',   esp:'el aguará guazú',  e:'🦊', veh:'Jeep arenero',color:'#d8582a', vel:4, ace:3, man:4, peso:2},
  {id:'kai',     n:'Ka’i',     esp:'el monito',        e:'🐒', veh:'Carrito de tirar',   color:'#8a5a34', vel:4, ace:4, man:5, peso:1},
  {id:'lobope',  n:'Lobope',   esp:'la nutria gigante',e:'🦦', veh:'Bote con ruedas',    color:'#3b8fd0', vel:4, ace:4, man:3, peso:3},
];
const COLORES = ['#d52b1e','#1d6fe0','#f2c14e','#2fae5a','#ff7a1e','#c452d8','#19c2c2','#f4f1e8'];
const piloto = i => PILOTOS[((i|0)%PILOTOS.length+PILOTOS.length)%PILOTOS.length];

/* el muñeco del piloto (sentado), de frente a +z; los brazos van aparte (A.i / A.d) para poder festejar */
const HOMBRO = {x:.42, y:1.1, z:-.02};
function dibujarPiloto(b, id, A){
  const ojo = (x,y,z,r) => { b.esf(x,y,z,r||.11,'#ffffff',1,6); b.esf(x,y,z+(r||.11)*.6,(r||.11)*.55,'#111111',1,5); };
  const brazo = (l,x,y,z,sx,sy,sz,c,ry,rx) => (l<0?A.i:A.d).caja(x-l*HOMBRO.x, y-HOMBRO.y, z-HOMBRO.z, sx,sy,sz,c,ry,rx);
  const brazos = c => { brazo(-1,-.42,.95,.25,.16,.16,.6,c,0,.5); brazo(1,.42,.95,.25,.16,.16,.6,c,0,.5); };
  if(id==='jakare'){ const c='#3f9a45', c2='#c8d86a';
    b.esf(0,.95,-.05,.5,c,1.1,8); b.esf(0,.9,.12,.38,c2,1,7); brazos(c);
    b.caja(0,1.5,.15,.62,.4,.6,c); b.caja(0,1.5,.75,.5,.22,.8,c); b.caja(0,1.4,.72,.44,.1,.74,'#ffffff'); b.caja(0,1.32,.7,.46,.1,.76,'#2f7a35');
    ojo(-.2,1.95,.2,.13); ojo(.2,1.95,.2,.13); b.esf(-.2,1.9,.12,.17,c); b.esf(.2,1.9,.12,.17,c); b.esf(-.14,1.74,1.12,.05,'#1a3a1a'); b.esf(.14,1.74,1.12,.05,'#1a3a1a');
    b.cil(0,.5,-.6,.05,.26,1.1,c,6,-1.9); for(let i=0;i<4;i++) b.cil(0,1.02+i*.2,-.42-i*.03,0,.09,.18,'#2f7a35',4);
  } else if(id==='kapi'){ const c='#a8743a', c2='#8a5a2a';
    b.esf(0,.95,-.05,.52,c,1.05,8); brazos(c2); b.caja(0,1.45,.22,.66,.6,.8,c); b.caja(0,1.5,.66,.56,.42,.2,c2); b.caja(0,1.62,.77,.3,.16,.06,'#2a1a10');
    ojo(-.27,1.86,.42,.08); ojo(.27,1.86,.42,.08); b.esf(-.3,2.08,.02,.12,c2); b.esf(.3,2.08,.02,.12,c2); b.caja(0,1.44,.77,.14,.12,.05,'#ffffff');
    b.cil(0,2.02,.2,.5,.52,.08,'#e8d27a',10); b.cil(0,2.1,.2,.26,.3,.2,'#e8d27a',10);   // sombrero pirí
  } else if(id==='tuka'){ const c='#151515';
    b.esf(0,.95,-.05,.44,c,1.15,8); b.esf(0,1,.14,.34,'#ffffff',1,7); brazo(-1,-.44,.95,.1,.12,.5,.5,c,0,.3); brazo(1,.44,.95,.1,.12,.5,.5,c,0,.3);
    b.esf(0,1.72,.1,.38,c,1,8); b.esf(0,1.62,.3,.26,'#ffe37a',1,7); ojo(-.2,1.84,.34,.09); ojo(.2,1.84,.34,.09); b.esf(-.2,1.84,.3,.14,'#3ba0e0',1,6); b.esf(.2,1.84,.3,.14,'#3ba0e0',1,6);
    b.caja(0,1.62,.82,.24,.3,.9,'#ff9a1e'); b.caja(0,1.56,1.3,.22,.24,.24,'#111111'); b.caja(0,1.84,.8,.2,.1,.8,'#ffcf3a'); b.cil(0,.55,-.55,.3,.06,.7,c,5,-1.3);
  } else if(id==='jagua'){ const c='#f0a81e', c2='#fff3d8';
    b.esf(0,.95,-.05,.5,c,1.08,8); b.esf(0,.92,.14,.36,c2,1,7); brazos(c); b.esf(0,1.7,.12,.44,c,.95,9); b.esf(0,1.58,.44,.24,c2,.8,7); b.esf(0,1.66,.66,.07,'#2a1a10');
    ojo(-.19,1.82,.46,.09); ojo(.19,1.82,.46,.09); b.cil(-.3,2,.0,0,.15,.24,c,5); b.cil(.3,2,.0,0,.15,.24,c,5);
    for(const [x,y,z] of [[-.34,1.7,.2],[.34,1.72,.18],[0,2.08,.1],[-.2,2,-.14],[.24,1.96,-.18],[-.38,1,.1],[.4,1.1,-.1],[0,1.25,-.5],[.2,.8,-.48],[-.25,1,-.46]]) b.esf(x,y,z,.075,'#2a1a10',1,4);
    b.cil(0,.5,-.55,.07,.1,1,c,5,-.9); b.esf(0,1.12,-1.34,.1,'#2a1a10');
  } else if(id==='kure'){ const c='#f59ab4', c2='#e87a9a';
    b.esf(0,.95,-.05,.56,c,1,8); brazos(c2); b.esf(0,1.7,.12,.46,c,.95,9); b.cil(0,1.6,.52,.2,.22,.2,c2,8,1.5708); b.esf(-.08,1.6,.66,.04,'#7a2a44'); b.esf(.08,1.6,.66,.04,'#7a2a44');
    ojo(-.2,1.86,.44,.08); ojo(.2,1.86,.44,.08); b.caja(-.36,1.98,.12,.26,.3,.08,c2,0,.5,.5); b.caja(.36,1.98,.12,.26,.3,.08,c2,0,.5,-.5);
    b.cil(0,2.08,.1,.42,.46,.07,'#3b7be2',10); b.cil(0,2.14,.1,.22,.26,.22,'#3b7be2',10); b.cil(0,.8,-.6,.04,.04,.3,c2,5,-1);
  } else if(id==='aguara'){ const c='#d8582a', c2='#fff3e0', n='#1a1414';
    b.esf(0,.95,-.05,.42,c,1.2,8); b.esf(0,1.05,.12,.28,c2,1,7); brazo(-1,-.4,.95,.25,.13,.13,.62,n,0,.5); brazo(1,.4,.95,.25,.13,.13,.62,n,0,.5);
    b.esf(0,1.78,.1,.36,c,1,8); b.caja(0,1.62,.52,.22,.2,.56,c); b.caja(0,1.56,.56,.18,.1,.5,c2); b.esf(0,1.72,.82,.07,n); ojo(-.17,1.88,.36,.08); ojo(.17,1.88,.36,.08);
    b.cil(-.24,2.02,.0,0,.16,.56,c,5); b.cil(.24,2.02,.0,0,.16,.56,c,5); b.cil(-.24,2.38,.0,0,.08,.2,n,5); b.cil(.24,2.38,.0,0,.08,.2,n,5); b.caja(0,1.35,-.3,.2,.7,.14,n);
    b.cil(0,.5,-.5,.14,.08,.9,c,5,-1); b.esf(0,1,-1.2,.16,c2);
  } else if(id==='kai'){ const c='#7a4a2a', c2='#e8c8a0';
    b.esf(0,.95,-.05,.42,c,1.1,8); brazos(c); b.esf(0,1.66,.12,.4,c,1,9); b.esf(0,1.6,.3,.3,c2,.9,7); ojo(-.14,1.72,.52,.08); ojo(.14,1.72,.52,.08); b.esf(0,1.5,.56,.1,c2,.7); b.caja(0,1.46,.6,.2,.03,.05,'#5a2a1a');
    b.esf(-.42,1.7,.1,.15,c2); b.esf(.42,1.7,.1,.15,c2); b.cil(0,.5,-.5,.05,.07,1.3,c,5,-.5); b.esf(0,1.75,-1.2,.14,c);
    b.caja(0,2.02,.12,.5,.14,.5,'#d52b1e'); b.caja(0,2.02,.5,.36,.06,.3,'#d52b1e');
  } else { const c='#5a3a2a', c2='#f0dcb8';
    b.esf(0,.95,-.05,.48,c,1.12,8); b.esf(0,1.02,.14,.32,c2,1,7); brazos(c); b.esf(0,1.7,.12,.4,c,.92,9); b.esf(0,1.58,.4,.25,c2,.7,7); b.esf(0,1.64,.62,.08,'#1a1010');
    ojo(-.2,1.82,.4,.08); ojo(.2,1.82,.4,.08); b.esf(-.34,1.92,.0,.1,c); b.esf(.34,1.92,.0,.1,c); for(const s of [-1,1]) for(const y of [1.54,1.6]) b.caja(s*.36,y,.5,.34,.015,.015,'#ffffff',0,0,s*.15);
    b.caja(0,.5,-.75,.34,.12,.9,c,0,-.5);
    b.esf(-.2,1.98,.3,.13,'#3ba0e0',1,6); b.esf(.2,1.98,.3,.13,'#3ba0e0',1,6); b.caja(0,2,.24,.5,.06,.06,'#222');   // antiparras
  }
}
/* el vehículo de cada piloto; devuelve dónde van las ruedas [x,y,z,radio,ancho] (las 2 primeras doblan) */
function dibujarVehiculo(b, id, col){
  const osc=new THREE.Color(col).multiplyScalar(.62), gris='#3a3f4a', R=[];
  const volante = () => { b.cil(0,1,.62,.03,.03,.5,gris,5,-.9); b.cil(0,1.28,.4,.22,.22,.05,'#222',8,.7); };
  if(id==='jakare'){ // motocarro: una rueda adelante y caja de carga atrás
    b.caja(0,.42,-.5,1.5,.5,1.7,col); b.caja(0,.92,-.95,1.5,.5,.12,osc); b.caja(-.72,.92,-.5,.1,.5,1.7,osc); b.caja(.72,.92,-.5,.1,.5,1.7,osc);
    b.caja(0,.42,.7,.6,.4,1.4,col); b.caja(0,.8,1.25,.5,.5,.2,osc); b.caja(0,1.25,1.2,.9,.06,.06,gris); b.esf(0,1,1.4,.14,'#fff3b0'); b.caja(0,.6,.3,.9,.2,.5,'#222');
    b.esf(-.4,.95,-.9,.3,'#5aa84a'); b.esf(.3,.95,-1,.28,'#2f8f3f');   // sandías
    R.push([0,.42,1.25,.42,.3],[0,.42,1.25,.42,.3],[-.85,.45,-.7,.45,.34],[.85,.45,-.7,.45,.34]);
  } else if(id==='kapi'){ // carrito chipero con canasto y toldo
    b.caja(0,.4,0,1.3,.4,2.3,col); b.caja(0,.8,-.75,1.3,.55,.75,'#c79a55'); for(let i=0;i<6;i++) b.esf(-.4+(i%3)*.4,1.38,-.9+Math.floor(i/3)*.34,.17,'#e6b85a',.7,5);
    for(const x of [-.6,.6]) b.cil(x,.8,-1.05,.03,.03,1.5,gris,4); b.caja(0,2.3,-.75,1.5,.06,.9,'#ffffff'); b.caja(0,2.31,-.75,.5,.06,.92,'#d52b1e'); b.caja(0,.45,1.2,1.1,.3,.25,osc); volante();
    R.push([-.75,.36,.8,.36,.26],[.75,.36,.8,.36,.26],[-.75,.36,-.8,.36,.26],[.75,.36,-.8,.36,.26]);
  } else if(id==='kure'){ // tractorcito: ruedas grandes atrás y caño de escape
    b.caja(0,.6,.55,.9,.7,1.5,col); b.caja(0,1.3,.3,.8,.1,1,osc); b.cil(.3,1.3,.9,.06,.06,.9,gris,5); b.caja(0,.5,-.6,1.2,.6,1,col); b.caja(0,.75,1.32,.7,.4,.08,gris);
    for(const x of [-.62,.62]) b.caja(x,1.05,-.6,.34,.12,1.2,osc); volante(); b.esf(-.25,1,1.33,.1,'#fff3b0'); b.esf(.25,1,1.33,.1,'#fff3b0');
    R.push([-.72,.34,1,.34,.26],[.72,.34,1,.34,.26],[-.86,.62,-.6,.62,.42],[.86,.62,-.6,.62,.42]);
  } else if(id==='aguara'){ // arenero alto, con jaula
    b.caja(0,.75,0,1.1,.35,2.3,col); b.caja(0,.75,1.2,.9,.3,.3,osc); for(const x of [-.55,.55]){ b.cil(x,1.1,-.9,.04,.04,1.3,gris,5); b.cil(x,1.1,.5,.04,.04,1.3,gris,5,-.5); b.caja(x,2.36,-.55,.08,.08,1.5,gris); }
    b.caja(0,2.36,-.9,1.2,.08,.08,gris); volante(); for(const x of [-.8,.8]) for(const z of [.85,-.85]) b.caja(x*.75,.5,z,.5,.08,.08,gris);
    R.push([-.9,.5,.85,.5,.3],[.9,.5,.85,.5,.3],[-.9,.5,-.85,.5,.3],[.9,.5,-.85,.5,.3]);
  } else if(id==='kai'){ // karrito de madera
    b.caja(0,.4,0,1.1,.16,2.5,'#b8793a'); b.caja(0,.56,-.7,1.1,.5,.9,'#8a5a2a'); b.caja(0,.3,.95,1.7,.12,.16,'#6b4a2b'); b.caja(0,.3,-.85,1.7,.12,.16,'#6b4a2b'); b.caja(0,.56,.6,.7,.3,.9,col);
    b.caja(-.3,.7,1.1,.04,.04,1.1,'#e8d8b0',0,-.6); b.caja(.3,.7,1.1,.04,.04,1.1,'#e8d8b0',0,-.6); volante(); b.caja(0,1.06,-1.1,1.1,.08,.1,col);
    R.push([-.9,.3,.95,.3,.2],[.9,.3,.95,.3,.2],[-.9,.3,-.85,.3,.2],[.9,.3,-.85,.3,.2]);
  } else if(id==='lobope'){ // lancha con ruedas
    b.caja(0,.4,-.2,1.4,.55,2.2,col); b.caja(0,.4,1.15,1,.5,1,col,.785); b.caja(0,.95,-.2,1.5,.1,2.3,'#ffffff'); b.caja(0,.42,-1.35,.5,.6,.3,gris); b.caja(0,.3,-1.55,.08,.5,.3,'#222');
    b.caja(0,1.05,.55,1.1,.5,.06,'#bfe6ff',0,-.5); volante(); b.esf(0,.75,-1.05,.3,'#d52b1e',.7); b.esf(0,.75,-1.05,.2,'#ffffff',.75);
    R.push([-.78,.36,.75,.36,.26],[.78,.36,.75,.36,.26],[-.78,.36,-.8,.36,.26],[.78,.36,-.8,.36,.26]);
  } else { // kart bajito (tuka y jagua), con alerón
    const largo = id==='tuka';
    b.caja(0,.32,0,1.1,.3,2.5,col); b.caja(0,.32,1.4,largo?.5:1.5,.2,largo?.9:.3,largo?'#ff9a1e':osc); b.caja(-.75,.3,0,.34,.3,1.3,osc); b.caja(.75,.3,0,.34,.3,1.3,osc);
    b.caja(0,.62,-.75,1,.5,.7,osc); b.caja(-.5,1.1,-1.15,.08,.5,.3,gris); b.caja(.5,1.1,-1.15,.08,.5,.3,gris); b.caja(0,1.56,-1.2,1.6,.08,.5,col); b.caja(0,.6,.7,.7,.2,.7,col,0,-.2);
    if(id==='jagua'){ b.caja(0,.63,0,.3,.02,2.5,'#111'); b.cil(-.4,.5,-1.3,.09,.09,.3,gris,6,1.5708); b.cil(.4,.5,-1.3,.09,.09,.3,gris,6,1.5708); }
    volante();
    R.push([-.85,.34,.9,.34,.28],[.85,.34,.9,.34,.28],[-.88,.4,-.85,.4,.36],[.88,.4,-.85,.4,.36]);
  }
  return R;
}

const K3 = {gRueda:null, mRueda:null, mLlanta:null, gSombra:null, mSombra:null, mod:{}, veh:{}, esperan:[]};
/* modelos 3D de los animales y de sus vehículos (Poly Pizza, licencia CC-BY: los créditos están en "Cómo se juega",
   modelos/CREDITOS.txt y vehiculos/CREDITOS.txt). Se cargan aparte: mientras no llegan (o si no cargan) se ve lo hecho a mano de arriba.
   Animales: H = alto máximo, L = largo máximo, y/z = dónde se sienta, rx = cuánto se echa para atrás.
   Vehículos: L = largo, ry = para dónde mira el modelo, quitar = piezas que sobran, pinta = piezas que toman el color del kart,
   ruedas = dejar nuestras ruedas (el modelo no trae). */
const MODELOS = {jakare:{H:1.0, L:2.4, rx:-.15, y:.95, z:-.7}, kapi:{H:1.45, L:1.7, rx:-.45, y:.55, z:-.05}, tuka:{H:1.5, L:2.0, y:.35, z:-.25}, jagua:{H:1.4, L:1.8, rx:-.5, y:.25, z:-.35},
  kure:{H:1.35, L:1.7, rx:-.4, y:.85, z:-.7}, aguara:{H:1.5, L:1.8, rx:-.45, y:.6, z:-.25}, kai:{H:1.7, L:2.0, y:.5, z:-.3}, lobope:{H:1.6, L:2.0, rx:-.45, y:1.0, z:-.45}};
const VEHICULOS = {jakare:{L:3.1, ry:Math.PI, pinta:['M_0042_Sienna']}, kapi:{L:2.9, H:2.3, ry:Math.PI}, tuka:{L:2.8}, jagua:{L:2.7, ry:Math.PI/2, pinta:['01___Default']},
  kure:{L:2.8}, aguara:{L:2.7, quitar:1, pinta:['mat13']}, kai:{L:2.6, ry:Math.PI/2}, lobope:{L:2.7, y:.3, ruedas:1}};
const VMOD = 1;   // subir si se cambian los .glb
function normalizar(o, c, H, L){
  // quitar = sacar la base plana donde viene apoyado el modelo (la pieza más ancha y finita)
  if(c.quitar){ o.updateMatrixWorld(true); const B=new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()), fuera=[]; o.traverse(m=>{ if(m.isMesh){ const t=new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()); if(t.y<B.y*.15 && t.x>B.x*.8 && t.z>B.z*.8) fuera.push(m); } }); fuera.forEach(m=>m.parent.remove(m)); }
  o.traverse(m=>{ if(m.isMesh){ const lista=Array.isArray(m.material)?m.material:[m.material];
    const nuevos=lista.map(v=>{ if(v.map) v.map.encoding=THREE.LinearEncoding; const n=new THREE.MeshLambertMaterial({map:v.map||null, color:v.map?'#ffffff':v.color, vertexColors:!!m.geometry.attributes.color, side:v.side, skinning:!!m.isSkinnedMesh}); n.name=v.name; return n; });
    m.material=Array.isArray(m.material)?nuevos:nuevos[0]; } });
  const r=new THREE.Group(); r.rotation.y=c.ry||0; r.add(o); const w=new THREE.Group(); w.add(r); w.updateMatrixWorld(true);
  const b=new THREE.Box3().setFromObject(w), s=b.getSize(new THREE.Vector3()), e=Math.min((c.H||H)/s.y, (c.L||L)/Math.max(s.x,s.z));
  w.scale.setScalar(e); const z=new THREE.Group(); z.add(w); w.position.set(-(b.min.x+s.x/2)*e, -b.min.y*e, -(b.min.z+s.z/2)*e); return z;
}
/* pilotos hechos con Tripo: el animal con su vehículo en una sola pieza (karts/tripo/<id>.glb).
   Solo se piden los que están en esta lista; reemplazan al animal y al vehículo de arriba. Si no cargan, queda lo de antes.
   L = largo, H = alto, ry = para dónde mira, y = altura. Las piezas que se llamen rueda/wheel giran con el kart. */
const TRIPO = {jagua:{L:2.6, H:3.2}, kapi:{L:2.6, H:3.2}, jakare:{L:3.0, H:3.2}, tuka:{L:2.5, H:3.2}, kure:{L:2.6, H:3.2}, aguara:{L:2.6, H:3.2}, kai:{L:2.5, H:3.2}, lobope:{L:3.0, H:3.2}};
const VTRI = 2;     // subir si se cambian los .glb de Tripo
const esRueda = n => /rueda|wheel|tire|tyre|llanta/i.test(n||'');
function cargarModelos(){
  if(K3.cargando || !THREE.GLTFLoader) return; K3.cargando=true; const L=new THREE.GLTFLoader(); K3.tri=K3.tri||{};
  const listo=()=>{ K3.esperan=K3.esperan.filter(v=>{ if(v.tirado) return false; ponerModelo(v); return !(v.tri || (v.modelo && v.vehM)); }); };
  if(typeof cargarDecoTripo==='function') cargarDecoTripo();
  for(const id in TRIPO) L.load('tripo/'+id+'.glb?v='+VTRI, g=>{ g.scene.traverse(m=>{ if(m.isMesh) for(const x of [].concat(m.material)) if(x.isMeshStandardMaterial){ x.metalness=Math.min(x.metalness,.1); x.roughness=Math.max(x.roughness,.55); } }); K3.tri[id]=normalizar(g.scene, TRIPO[id], 2.4, 2.6); K3.triAnim=K3.triAnim||{}; K3.triAnim[id]=g.animations||[]; g.scene.traverse(m=>{ if(m.isSkinnedMesh) m.frustumCulled=false; }); listo(); }, undefined, ()=>{ delete TRIPO[id]; listo(); });
  for(const id in MODELOS) L.load('modelos/'+id+'.glb?v='+VMOD, g=>{ K3.mod[id]=normalizar(g.scene, MODELOS[id], 1.4, 2.2); listo(); }, undefined, ()=>{});
  for(const id in VEHICULOS) L.load('vehiculos/'+id+'.glb?v='+VMOD, g=>{ K3.veh[id]=normalizar(g.scene, VEHICULOS[id], 2.2, 2.7); listo(); }, undefined, ()=>{});
}
function copiar(t, mats){ let conHuesos=false; t.traverse(x=>{ if(x.isSkinnedMesh) conHuesos=true; });
  const m=conHuesos && THREE.SkeletonUtils ? THREE.SkeletonUtils.clone(t) : t.clone(true); m.traverse(x=>{ if(x.isMesh){ x.material=Array.isArray(x.material)?x.material.map(y=>y.clone()):x.material.clone(); [].concat(x.material).forEach(y=>mats.push(y)); } }); return m; }
function ponerModelo(v){
  const id=piloto(v.ch).id;
  if(TRIPO[id]){ if(v.tri || !K3.tri[id]) return; const c=TRIPO[id], m=copiar(K3.tri[id], v.mMod);
    if(v.modelo){ v.pil.remove(v.modelo); v.modelo=null; } if(v.vehM){ v.cuerpo.remove(v.vehM); v.vehM=null; }
    m.position.y=c.y||0; v.pil.add(m); v.tri=m; v.malla.visible=false; v.pilMallas.forEach(x=>x.visible=false); v.ruedas.forEach(r=>{ if(r) r.visible=false; });
    v.ruedasTri=[]; v.cabezaTri=null; m.traverse(x=>{ if(esRueda(x.name)){ x.rotation.order='YXZ'; x.userData.r0={x:x.rotation.x, y:x.rotation.y}; x.userData.del=/D[LR]?$|del|front/i.test(x.name); v.ruedasTri.push(x); } else if(/cabeza|head/i.test(x.name) && !v.cabezaTri){ x.userData.r0y=x.rotation.y; v.cabezaTri=x; } }); v.conSombra=false;
    // pilotos con esqueleto: el volante y los brazos giran con la dirección (animaciones de Tripo, manejadas a mano)
    const clips=(K3.triAnim||{})[id]||[], cl=n=>clips.find(c=>c.name===n);
    if(cl('recto') && cl('doblar_izq') && cl('doblar_der')){ const mx=new THREE.AnimationMixer(m), ac={}; for(const n of ['recto','doblar_izq','doblar_der']){ const a=mx.clipAction(cl(n)); a.play(); a.paused=true; a.setEffectiveWeight(n==='recto'?1:0); ac[n]=a; }
      mx.update(0); v.mixer=mx; v.acc=ac; v.volG=0; }
    if(v.op<1) v.fantasma(v.op); return; }
  if(!v.modelo && K3.mod[id]){ const c=MODELOS[id], m=copiar(K3.mod[id], v.mMod);
    m.position.set(0, c.y||.5, c.z||-.15); m.rotation.set(c.rx||0, 0, 0); v.pil.add(m); v.modelo=m; v.pilMallas.forEach(x=>x.visible=false); }
  if(!v.vehM && K3.veh[id]){ const c=VEHICULOS[id], ant=v.mMod.length, m=copiar(K3.veh[id], v.mMod);
    if(c.pinta) v.mMod.slice(ant).forEach(x=>{ if(c.pinta.includes(x.name)){ x.color.set(v.color); x.map=null; } });
    m.position.y=c.y||0; v.cuerpo.add(m); v.vehM=m; v.malla.visible=false; if(!c.ruedas) v.ruedas.forEach(r=>{ if(r) r.visible=false; }); }
  if(v.op<1) v.fantasma(v.op);
}
// g de -1 a 1, positivo = izquierda: una sola animación con peso 1 y el tiempo marca cuánto se gira
function girarVolante(v, g){ const a=v.acc, gi=Math.abs(g)<.02?0:g;
  a.recto.setEffectiveWeight(gi===0?1:0); a.doblar_izq.setEffectiveWeight(gi>0?1:0); a.doblar_der.setEffectiveWeight(gi<0?1:0);
  if(gi>0) a.doblar_izq.time=gi*.299; else if(gi<0) a.doblar_der.time=-gi*.299; v.mixer.update(0); }
function crearKart3D(ch, color){
  const p=piloto(ch), g=new THREE.Group(), cuerpo=new THREE.Group(); g.add(cuerpo);
  const b=new Obra(), bp=new Obra(), bi=new Obra(), bd=new Obra(); const ruedasDef=dibujarVehiculo(b, p.id, color||p.color); dibujarPiloto(bp, p.id, {i:bi, d:bd});
  const mat=new THREE.MeshLambertMaterial({vertexColors:true}), malla=b.malla(mat); cuerpo.add(malla);
  // el piloto y sus brazos (comparten el material: si el kart se vuelve fantasma, el piloto también)
  const pil=new THREE.Group(); cuerpo.add(pil); const mallas=[malla, bp.malla(mat)]; pil.add(mallas[1]);
  const brazos=[bi,bd].map((o,i)=>{ const q=new THREE.Group(); q.position.set(i?HOMBRO.x:-HOMBRO.x, HOMBRO.y, HOMBRO.z); q.rotation.order='ZXY'; if(o.pos.length){ const m=o.malla(mat); mallas.push(m); q.add(m); } pil.add(q); return q; });
  if(!K3.gRueda){ K3.gRueda=new THREE.CylinderGeometry(1,1,1,10); K3.gRueda.rotateZ(Math.PI/2); K3.mRueda=new THREE.MeshLambertMaterial({color:'#1c1c1f'});
    K3.gSombra=new THREE.CircleGeometry(1.5,12); K3.mSombra=new THREE.MeshBasicMaterial({color:0, transparent:true, opacity:.32, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-8, polygonOffsetUnits:-80});
    K3.gLlama=new THREE.ConeGeometry(.28,1.5,6); K3.gLlama.rotateX(-Math.PI/2); K3.gLlama.translate(0,0,-.75); K3.mLlama=new THREE.MeshBasicMaterial({color:'#ffb52e', transparent:true, opacity:.9});
    K3.gChispa=new THREE.BoxGeometry(.22,.22,.22); K3.gEscudo=new THREE.IcosahedronGeometry(1.9,1); K3.mEscudo=new THREE.MeshBasicMaterial({color:'#ffffff', wireframe:true, transparent:true, opacity:.7});
    K3.gHielo=new THREE.BoxGeometry(2.4,2.6,3.2); K3.mHielo=new THREE.MeshLambertMaterial({color:'#bfeaff', transparent:true, opacity:.55}); K3.mViento=new THREE.MeshBasicMaterial({color:'#fff3a0', wireframe:true, transparent:true, opacity:.8});
    K3.mSol=new THREE.MeshBasicMaterial({color:'#ffd23a', transparent:true, opacity:.38, depthWrite:false}); }
  const ruedas=ruedasDef.map((r,i)=>{ if(p.id==='jakare' && i===1) return null; const m=new THREE.Mesh(K3.gRueda, K3.mRueda); m.scale.set(r[4], r[3], r[3]); m.position.set(r[0], r[1], r[2]); m.rotation.order='YXZ'; cuerpo.add(m); return m; });
  const sombra=new THREE.Mesh(K3.gSombra, K3.mSombra); sombra.rotation.x=-Math.PI/2; g.add(sombra);
  // corazones del modo batalla (se muestran solo en la arena)
  if(!K3.mCor){ const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d'); x.font='52px system-ui,"Segoe UI Emoji",sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('❤️',32,36);
    K3.mCor=new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c), transparent:true, depthWrite:false}); }
  const cors=[0,1,2,3,4].map(i=>{ const s=new THREE.Sprite(K3.mCor); s.scale.set(.75,.75,1); s.position.y=2.75; s.visible=false; g.add(s); return s; });
  const llamas=[-.4,.4].map(x=>{ const m=new THREE.Mesh(K3.gLlama, K3.mLlama); m.position.set(x,.5,-1.3); m.visible=false; cuerpo.add(m); return m; });
  const mCh=new THREE.MeshBasicMaterial({color:'#5ad0ff'}); const chispas=[-.85,.85,-.7,.7].map((x,i)=>{ const m=new THREE.Mesh(K3.gChispa, mCh); m.position.set(x,.2,-1-(i>1?.3:0)); m.visible=false; cuerpo.add(m); return m; });
  const escudo=new THREE.Mesh(K3.gEscudo, K3.mEscudo); escudo.position.y=1; escudo.visible=false; g.add(escudo);
  const hielo=new THREE.Mesh(K3.gHielo, K3.mHielo); hielo.position.y=1.2; hielo.visible=false; g.add(hielo);
  const v={g, cuerpo, malla, pil, brazos, ruedas, sombra, llamas, chispas, mCh, escudo, hielo, cors, etiqueta:null, giro:0, extras:[], ch, color:color||p.color, op:1, pilMallas:mallas.slice(1), mMod:[],
    fantasma(op){ this.op=op; for(const m of [mat, ...this.mMod]){ m.transparent=op<1; m.opacity=op; } },
    tirar(){ this.tirado=true; this.mMod.forEach(m=>m.dispose()); mallas.forEach(m=>m.geometry.dispose()); mat.dispose(); mCh.dispose(); this.extras.forEach(m=>{ m.geometry.dispose(); if(m.material.map) m.material.map.dispose(); m.material.dispose(); }); if(this.etiqueta){ this.etiqueta.material.map.dispose(); this.etiqueta.material.dispose(); } }};
  cargarModelos(); ponerModelo(v); if(!(v.tri || (v.modelo && v.vehM))) K3.esperan.push(v);
  return v;
}
/* cartelito con el nombre (y la foto, si tiene) arriba del kart */
function etiquetaKart(v, nombre, color, cara){
  const c=document.createElement('canvas'); c.width=256; c.height=96; const g=c.getContext('2d');
  const pintar=img=>{ g.clearRect(0,0,256,96); const x0=img?76:0; g.font='900 30px system-ui,sans-serif'; const w=Math.min(250-x0, g.measureText(nombre).width+26);
    g.fillStyle='rgba(10,12,30,.72)'; const x=(256-w-x0)/2+x0; g.beginPath(); g.roundRect ? g.roundRect(x,28,w,44,14) : g.rect(x,28,w,44); g.fill();
    g.fillStyle=color; g.fillRect(x+6,64,w-12,4); g.fillStyle='#fff'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(nombre, x+w/2, 49, w-16);
    if(img){ g.save(); g.beginPath(); g.ellipse(x-34,48,32,40,0,0,6.283); g.closePath(); g.clip(); g.drawImage(img, x-66, 8, 64, 80); g.restore(); g.strokeStyle=color; g.lineWidth=4; g.beginPath(); g.ellipse(x-34,48,32,40,0,0,6.283); g.stroke(); }
    tex.needsUpdate=true; };
  if(v.etiqueta){ v.g.remove(v.etiqueta); v.etiqueta.material.map.dispose(); v.etiqueta.material.dispose(); }
  const tex=new THREE.CanvasTexture(c), sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex, transparent:true, depthWrite:false}));
  sp.scale.set(5.4,2,1); sp.position.y=3.6; v.g.add(sp); v.etiqueta=sp; pintar(null);
  if(cara){ const im=new Image(); im.onload=()=>pintar(im); im.src=cara; }
}

/* =====================================================================
   M3: el dibujante (renderer, cámara, sincronizar con la carrera)
   ===================================================================== */
const M3 = (() => {
  let rend=null, lienzo=null, esc=null, cam=null, mundo=null, T=null, calidad='media', vis={}, objs={}, lluvia=null, luzSol=null, luzAmb=null, camH=0, camPos=null, fov=72, vitrina=null, tLluvia=0;
  const v3=new THREE.Vector3();
  /* ---- partículas: humo de derrape, polvo, fuego del turbo, chispas y estrellas de los golpes ---- */
  const PT={pool:[], i:0, tex:null};
  const TIPOS={
    humo:{c:'#eef0f2', t:.95, s0:.7, s1:2.6, op:.5, g:-1.4, add:false},
    polvo:{c:'#b49a6a', t:1.1, s0:.8, s1:3.2, op:.55, g:-.5, add:false},
    fuego:{c:'#ffb02e', t:.28, s0:.75, s1:.15, op:.95, g:-1.5, add:true},
    chispa:{c:'#ffd76a', t:.4, s0:.28, s1:.04, op:1, g:12, add:true},
    estrella:{c:'#fff3a0', t:.65, s0:.55, s1:1.1, op:1, g:3, add:true},
    agua:{c:'#d6ecff', t:.7, s0:.5, s1:1.8, op:.7, g:8, add:false},
  };
  function partCrear(e){
    if(!PT.tex) PT.tex=texLienzo(64, 64, (g,w,h)=>{ const r=g.createRadialGradient(32,32,2,32,32,31); r.addColorStop(0,'rgba(255,255,255,1)'); r.addColorStop(.45,'rgba(255,255,255,.55)'); r.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=r; g.fillRect(0,0,w,h); });
    PT.pool=[]; PT.i=0; const n=calidad==='baja'?70:calidad==='alta'?260:160;
    for(let i=0;i<n;i++){ const m=new THREE.SpriteMaterial({map:PT.tex, transparent:true, depthWrite:false, opacity:0, fog:true}); const sp=new THREE.Sprite(m); sp.visible=false; sp.frustumCulled=false; e.add(sp); PT.pool.push({sp, m, vida:0, t:1, vx:0, vy:0, vz:0, ti:TIPOS.humo, rot:0}); }
  }
  function emitir(tipo, x, y, z, vx, vy, vz, col){
    if(!PT.pool.length) return; const p=PT.pool[PT.i++ % PT.pool.length], T0=TIPOS[tipo];
    p.ti=T0; p.t=p.vida=T0.t*(.8+Math.random()*.4); p.vx=vx||0; p.vy=vy||0; p.vz=vz||0; p.rot=(Math.random()-.5)*3;
    p.sp.position.set(x, y, z); p.sp.visible=true; p.m.color.set(col||T0.c); if(T0.add && typeof FX!=='undefined' && FX.post.on && FX.post.hdr) p.m.color.multiplyScalar(2.2); p.m.blending=T0.add?THREE.AdditiveBlending:THREE.NormalBlending; p.m.rotation=Math.random()*6.28;
  }
  function partPaso(dt){
    for(const p of PT.pool){ if(p.vida<=0) continue; p.vida-=dt; if(p.vida<=0){ p.sp.visible=false; continue; }
      const u=1-p.vida/p.t, T0=p.ti; p.vy-=T0.g*dt; const am=Math.max(0, 1-dt*2.2); p.vx*=am; p.vz*=am;
      p.sp.position.x+=p.vx*dt; p.sp.position.y+=p.vy*dt; p.sp.position.z+=p.vz*dt; p.m.rotation+=p.rot*dt;
      const sc=T0.s0+(T0.s1-T0.s0)*u; p.sp.scale.set(sc, sc, 1);
      p.m.opacity=T0.op*(T0.add ? 1-u : Math.min(1, u*6)*(1-u)); }
  }
  // humo, polvo y fuego que larga cada kart según lo que está haciendo
  function partKart(k, v, dt, yo){
    const d2=(k.x-cam.position.x)**2+(k.z-cam.position.z)**2; if(d2>4900) return;
    const h=k.h, sx=Math.sin(h), cz=Math.cos(h), lx=cz, lz=-sx, suelo=k.aire<=0, a=Math.abs(k.v), cant=calidad==='baja'?.45:1;
    const atras=(dx, alto)=>[k.x-sx*1.1+lx*dx, (k.ySuelo!=null?k.ySuelo:k.y)+(alto||.25), k.z-cz*1.1+lz*dx];
    v.acum=(v.acum||0)+dt;
    if(k.drift && suelo && a>8){ v.aH=(v.aH||0)+dt*34*cant; while(v.aH>=1){ v.aH--; const lado=Math.random()<.5?-.8:.8, [x,y,z]=atras(lado); const dn=k.dNivel||0;
      emitir('humo', x, y, z, -sx*a*.18+(Math.random()-.5)*1.5, .8+Math.random(), -cz*a*.18+(Math.random()-.5)*1.5, dn>=3?'#f3d8ff':dn===2?'#ffe1c4':dn===1?'#d9f2ff':null);
      if(dn>0 && Math.random()<.5) emitir('chispa', x, y, z, lx*lado*4+(Math.random()-.5)*3, 2+Math.random()*3, lz*lado*4+(Math.random()-.5)*3, dn>=3?'#d86bff':dn===2?'#ff8a1e':'#5ad0ff'); } }
    else if(k.fuera && suelo && a>6 && !k.enAtajo){ v.aP=(v.aP||0)+dt*22*cant*Math.min(1, a/20); while(v.aP>=1){ v.aP--; const [x,y,z]=atras(Math.random()<.5?-.8:.8, .2); emitir('polvo', x, y, z, -sx*a*.12+(Math.random()-.5)*2, .6+Math.random()*.8, -cz*a*.12+(Math.random()-.5)*2, T && T.tema.polvo); } }
    const turbo=k.boost>0||k.viento>0||k.sol>0;
    if(turbo){ v.aF=(v.aF||0)+dt*30*cant; while(v.aF>=1){ v.aF--; const [x,y,z]=atras(Math.random()<.5?-.4:.4, .55); emitir('fuego', x, y, z, -sx*6+(Math.random()-.5), (Math.random()-.2), -cz*6+(Math.random()-.5), k.sol>0?'#ffe96a':k.viento>0?'#bff3ff':null); if(Math.random()<.25) emitir('humo', x, y, z, -sx*3, .5, -cz*3, '#c8c8c8'); } }
    // aterrizaje: polvareda y rebote de la suspensión
    if(v.pAire>0 && suelo){ const f=Math.min(1, (v.pVy||0)/-12); if(f>.15){ for(let i=0;i<8*cant;i++){ const ang=Math.random()*6.28; emitir('polvo', k.x+Math.cos(ang)*1.2, k.y+.2, k.z+Math.sin(ang)*1.2, Math.cos(ang)*5*f, 1+Math.random()*1.5, Math.sin(ang)*5*f, T && T.tema.polvo); }
      v.sV=(v.sV||0)-4*f; if(k===yo){ sacudir(.45*f); if(typeof sfx!=='undefined' && sfx.aterriza) sfx.aterriza(f); } } }
    // golpe: estrellas
    if(k.spin>0 && !(v.pSpin>0)){ for(let i=0;i<10*cant;i++){ const ang=Math.random()*6.28; emitir('estrella', k.x, k.y+1.6, k.z, Math.cos(ang)*5, 3+Math.random()*3, Math.sin(ang)*5); } if(k===yo) sacudir(.8); }
    v.pAire=k.aire; v.pVy=k.vy; v.pSpin=k.spin;
  }
  /* temblor de cámara */
  const lento={t:0, n:0, s:0};
  let mirarAtras=false, atrasAntes=false; function atrasCam(v){ mirarAtras=!!v; }
  let temblor=0; function sacudir(f){ temblor=Math.min(1.2, Math.max(temblor, f)); }
  /* el cielo: sol con resplandor y nubes que siguen a la cámara */
  let cieloG=null, cieloM=null;
  function armarCielo(e, tema){
    cieloG=new THREE.Group(); cieloG.renderOrder=-5;
    const tSol=texLienzo(128, 128, (g,w,h)=>{ const r=g.createRadialGradient(64,64,4,64,64,63); r.addColorStop(0,'rgba(255,255,240,1)'); r.addColorStop(.12,'rgba(255,250,220,1)'); r.addColorStop(.2,'rgba(255,230,170,.55)'); r.addColorStop(1,'rgba(255,210,140,0)'); g.fillStyle=r; g.fillRect(0,0,w,h); });
    const sol=new THREE.Sprite(new THREE.SpriteMaterial({map:tSol, transparent:true, depthWrite:false, fog:false, blending:THREE.AdditiveBlending, color:tema.tarde?'#ffb070':'#fff6dc'})); sol.userData.sol=1; if(!cieloM) cieloG.add(sol); else { sol.material.map.dispose(); sol.material.dispose(); }
    const tNube=texLienzo(256, 128, (g,w,h)=>{ for(let i=0;i<14;i++){ const x=40+Math.random()*176, y=56+Math.random()*30, r=18+Math.random()*30; const gr=g.createRadialGradient(x,y,2,x,y,r); gr.addColorStop(0,'rgba(255,255,255,.95)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.beginPath(); g.arc(x,y,r,0,6.283); g.fill(); } });
    const n=calidad==='baja'?5:10;
    for(let i=0;i<n;i++){ const m=new THREE.SpriteMaterial({map:tNube, transparent:true, depthWrite:false, fog:false, opacity:.85, color:tema.tarde?'#ffd9c0':'#ffffff'}); const c=new THREE.Sprite(m); const a=i/n*6.283+Math.random()*.4; c.userData.a=a; c.userData.h=.2+Math.random()*.16; c.userData.e=.8+Math.random()*.7; cieloG.add(c); }
    e.add(cieloG);
  }
  function pasoCielo(t){
    if(!cieloG) return; const D=Math.min(cam.far*.85, 380); cieloG.position.copy(cam.position);
    for(const c of cieloG.children){ if(c.userData.sol){ v3.set(.5,1,.35).normalize().multiplyScalar(D); c.position.copy(v3); c.scale.setScalar(D*.32); continue; }
      const a=c.userData.a+t*.004; c.position.set(Math.sin(a)*D, D*c.userData.h, Math.cos(a)*D); const e=D*.42*c.userData.e; c.scale.set(e, e*.5, 1); }
  }
  /* líneas de velocidad con el turbo (encima del lienzo, liviano) */
  let veloDiv=null;
  function velo(on, f){ if(!lienzo) return; if(!veloDiv){ veloDiv=document.createElement('div'); veloDiv.id='velo'; lienzo.parentElement.insertBefore(veloDiv, lienzo.nextSibling); } veloDiv.style.opacity=on?Math.min(.9, f).toFixed(2):'0'; }
  function init(canvas){
    if(rend && lienzo===canvas) return true;
    try{ rend=new THREE.WebGLRenderer({canvas, alpha:true, antialias:calidad==='alta', powerPreference:'high-performance'}); }catch(e){ return false; }
    lienzo=canvas; cam=new THREE.PerspectiveCamera(72, 1, .3, 900); camPos=new THREE.Vector3();
    rend.shadowMap.enabled=true; rend.shadowMap.type=calidad==='alta'?THREE.PCFSoftShadowMap:THREE.PCFShadowMap; veloDiv=null;
    aplicarCalidad(); return true;
  }
  function aplicarCalidad(){ if(!rend) return; const d=window.devicePixelRatio||1; rend.setPixelRatio(calidad==='baja' ? Math.min(d,1)*.7 : calidad==='alta' ? Math.min(d,2) : Math.min(d,1.25)); tam(); }
  function setCalidad(q){ if(q===calidad) return; const eraAlta=calidad==='alta'; calidad=q; if(rend && (eraAlta!==(q==='alta'))){ /* el suavizado de bordes se elige al crear: se rehace */ const c=lienzo; try{ rend.dispose(); }catch(e){} const n=c.cloneNode(false); c.parentNode.replaceChild(n, c); rend=null; lienzo=null; init(n); } else aplicarCalidad(); }
  function tam(){ if(!rend) return; const w=lienzo.clientWidth||lienzo.parentElement.clientWidth||300, h=lienzo.clientHeight||lienzo.parentElement.clientHeight||200; rend.setSize(w, h, false); cam.aspect=w/h; cam.updateProjectionMatrix(); }
  function cielo(tema){
    const t=texLienzo(8, 256, (g,w,h)=>{ const gr=g.createLinearGradient(0,0,0,h); gr.addColorStop(0,tema.cielo[0]); gr.addColorStop(.62,tema.cielo[1]); gr.addColorStop(1,tema.niebla); g.fillStyle=gr; g.fillRect(0,0,w,h); });
    return t;
  }
  function limpiar(){
    for(const k in vis){ esc && esc.remove(vis[k].g); vis[k].tirar(); } vis={};
    for(const k in objs){ esc && esc.remove(objs[k]); } objs={};
    if(mundo){ esc.remove(mundo); mundo.userData.tirar(); mundo=null; }
    if(esc && esc.background && esc.background.dispose) esc.background.dispose();
    if(lluvia){ lluvia.geometry.dispose(); lluvia.material.dispose(); lluvia=null; }
    PT.pool.forEach(p=>p.m.dispose()); PT.pool=[];
    if(cieloG){ cieloG.children.forEach(c=>{ c.material.map.dispose(); c.material.dispose(); }); cieloG=null; }
    if(cieloM){ cieloM.geometry.dispose(); cieloM.material.dispose(); cieloM=null; }
    velo(false);
    esc=null; T=null; vitrina=null; cerrarPodio();
  }
  function cargar(pista){
    limpiar(); T=pista; const tema=T.tema;
    esc=new THREE.Scene(); const hayFX=typeof FX!=='undefined', lindo=calidad!=='baja' && hayFX; if(hayFX) FX.dirSol(tema);
    if(lindo){ esc.background=null; cieloM=FX.cielo(tema, 400); esc.add(cieloM); } else esc.background=cielo(tema);
    esc.fog=new THREE.Fog(tema.niebla, calidad==='baja'?60:90, tema.lejos*(calidad==='baja'?.72:1));
    const sombras=calidad!=='baja';
    luzAmb=new THREE.HemisphereLight(tema.tarde?'#ffd0a0':'#e8f2ff', tema.tarde?'#6a4a5a':'#7a8a6a', sombras?(tema.tarde?.68:.72):(tema.tarde?.85:.9)); esc.add(luzAmb);
    luzSol=new THREE.DirectionalLight(tema.tarde?'#ffb070':'#fff2d8', sombras?(tema.tarde?.95:.9):(tema.tarde?.75:.7)); luzSol.position.copy(lindo?FX.solDir:v3.set(.5,1,.35)); esc.add(luzSol); esc.add(luzSol.target);
    luzSol.castShadow=sombras;
    if(sombras){ const S2=calidad==='alta'?2048:1024, sc=luzSol.shadow.camera; luzSol.shadow.mapSize.set(S2, S2); sc.left=-34; sc.right=34; sc.top=34; sc.bottom=-34; sc.near=1; sc.far=260; sc.updateProjectionMatrix(); luzSol.shadow.bias=-.0006; luzSol.shadow.normalBias=.03; }
    mundo=armarMundo(T, calidad); esc.add(mundo);
    if(sombras) mundo.traverse(m=>{ if(m.isMesh && !(m.material && m.material.transparent)){ m.receiveShadow=true; if(calidad==='alta') m.castShadow=true; } });
    if(lindo){ FX.postArmar(rend, calidad==='alta'?2:1); } else if(hayFX) FX.postTirar();
    if(cieloM) cieloM.material.uniforms.alfa.value = FX.post.on ? 0 : 1;
    armarCielo(esc, tema); partCrear(esc); temblor=0; lento.t=lento.n=lento.s=0; rend.shadowMap.enabled=true;
    cam.far=tema.lejos*1.6; cam.updateProjectionMatrix(); camH=null;
    const n=calidad==='baja'?260:520, p=new Float32Array(n*3); for(let i=0;i<n*3;i+=3){ p[i]=(Math.random()-.5)*60; p[i+1]=Math.random()*30; p[i+2]=(Math.random()-.5)*60; }
    const gl=new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.BufferAttribute(p,3));
    lluvia=new THREE.Points(gl, new THREE.PointsMaterial({color:'#cfe6ff', size:.22, transparent:true, opacity:.8})); lluvia.visible=false; lluvia.frustumCulled=false; esc.add(lluvia);
  }
  function kart(k){
    let v=vis[k.pid]; if(v && v.ch===k.ch && v.color===k.color) return v;
    if(v){ esc.remove(v.g); v.tirar(); }
    v=vis[k.pid]=crearKart3D(k.ch, k.color); v.ch=k.ch; v.color=k.color; esc.add(v.g); v.conSombra=false; return v;
  }
  function etiqueta(k, nombre, cara){ const v=kart(k); const key=nombre+'|'+(cara?cara.length:0)+'|'+k.color; if(v.etKey===key) return; v.etKey=key; etiquetaKart(v, nombre, k.color, cara); }
  const OBJ3 = {
    mango(){ const b=new Obra(); b.esf(0,.35,0,.6,'#f6c21e',.5,7,1,1.5); b.caja(0,.3,.9,.3,.08,.9,'#f6d85a',0,.3); b.caja(.7,.3,-.4,.3,.08,.9,'#f6d85a',2.1,.3); b.caja(-.7,.3,-.4,.3,.08,.9,'#f6d85a',-2.1,.3); b.esf(0,.62,0,.14,'#6b4a2b'); return b.malla(); },
    coco(){   // la bola gira sola (hija), la sombra queda en el piso
      const raiz=new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({visible:false}));
      const b=new Obra(); b.esf(0,0,0,.8,'#6b4a2b',1,10); b.esf(.25,.4,.55,.13,'#24160c'); b.esf(-.25,.4,.55,.13,'#24160c'); b.esf(0,.15,.74,.13,'#24160c'); b.esf(0,.7,0,.3,'#8a6a45',.4);
      // vetas de fibra alrededor, para que se note que da vueltas
      for(let i=0;i<10;i++){ const a=i/10*6.283; b.esf(Math.sin(a)*.79*.35, Math.cos(a)*.79, Math.sin(a)*.79*.94, .09, i%2?'#4a3018':'#9a7448', 1, 5); b.esf(-Math.sin(a)*.79*.9, Math.cos(a)*.3*.79, -Math.cos(a)*.79*.35+(i%3)*.01, .07, '#3e2814', 1, 5); }
      const bola=b.malla(); bola.position.y=.8; raiz.add(bola);
      const so=new THREE.Mesh(new THREE.CircleGeometry(.85, 16), new THREE.MeshBasicMaterial({color:'#000000', transparent:true, opacity:.3, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-40}));
      so.rotation.x=-Math.PI/2; so.position.y=.06; raiz.add(so); return raiz; },
    guampa(){ const b=new Obra(); b.cil(0,0,0,.2,.16,.42,'#c8a070',8); b.cil(0,.42,0,.21,.21,.04,'#e8d27a',8); b.cil(0,.44,0,.17,.17,.02,'#6fb04a',8); b.cil(.06,.3,0,.025,.025,.5,'#d8dde6',4,0,-.35); return b.malla(); },
    trofeo(){ const b=new Obra(), o='#f2c14e', o2='#ffd96a'; b.caja(0,0,0,.42,.14,.42,'#6b4a2b'); b.cil(0,.14,0,.07,.11,.26,o,8); b.cil(0,.4,0,.34,.13,.44,o2,12); b.cil(0,.84,0,.36,.34,.05,o,12);
      b.esf(-.38,.66,0,.12,o,1,6,.7); b.esf(.38,.66,0,.12,o,1,6,.7); b.esf(0,.9,0,.09,'#fff3b0'); return b.malla(); },
    medalla(c){ const b=new Obra(); b.caja(-.09,.12,0,.05,.42,.03,'#1d6fe0',0,0); b.caja(.09,.12,0,.05,.42,.03,'#d52b1e',0,0); b.cil(0,0,0,.17,.17,.05,c,12,1.5708); return b.malla(); },
    bache(){
      const raiz=new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({visible:false}));
      const c=new Obra(); c.esf(0,.45,0,.45,'#8a8278',.8,6,1.1,.9); c.esf(.2,.6,.1,.25,'#6f675e',.8,5); c.esf(-.15,.35,-.15,.22,'#a39a8e',.8,5);
      const roca=c.malla(); roca.userData.roca=1; raiz.add(roca);
      const h=new Obra();
      h.cil(0,0,0,1.75,1.85,.06,'#2a2118',14); h.cil(0,.02,0,1.45,1.6,.06,'#3d3020',14);
      h.cil(0,.05,0,1.15,1.2,.04,'#5a4a30',12);   // agua barrosa
      for(let i=0;i<9;i++){ const a=i/9*6.283+.3, r=1.75+Math.random()*.25; h.caja(Math.sin(a)*r, 0, Math.cos(a)*r, .55+Math.random()*.4, .18+Math.random()*.12, .4+Math.random()*.3, i%3?'#4b4f57':'#5d616a', a+.5, .35, (Math.random()-.5)*.4); }
      // conito naranja al costado
      h.cil(2.3,0,.6,.42,.42,.08,'#ff6a1e',8); h.cil(2.3,.08,.6,.05,.32,.8,'#ff6a1e',8); h.cil(2.3,.35,.6,.2,.24,.14,'#ffffff',8);
      const hoyo=h.malla(new THREE.MeshLambertMaterial({vertexColors:true, polygonOffset:true, polygonOffsetFactor:-6, polygonOffsetUnits:-60})); hoyo.userData.hoyo=1; hoyo.visible=false; raiz.add(hoyo);
      const brillo=new THREE.Mesh(new THREE.CircleGeometry(1.1, 16), new THREE.MeshBasicMaterial({color:'#bfd8f0', transparent:true, opacity:.28, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-8, polygonOffsetUnits:-80}));
      brillo.rotation.x=-Math.PI/2; brillo.position.y=.1; brillo.userData.hoyo=1; brillo.visible=false; raiz.add(brillo);
      return raiz; },
    mainumby(){ const b=new Obra(), c='#1fa87a', c2='#2f7fe0';
      b.esf(0,1,0,.5,c,1,8,1,1.5); b.esf(0,1.25,.6,.32,c2,1,7); b.esf(0,1.2,.48,.28,'#e8344a',.6,6); b.cil(0,1.25,.85,.02,.07,.9,'#222',5,1.5708);
      b.esf(-.14,1.36,.78,.07,'#ffffff',1,5); b.esf(.14,1.36,.78,.07,'#ffffff',1,5); b.esf(-.15,1.37,.83,.04,'#111',1,4); b.esf(.15,1.37,.83,.04,'#111',1,4);
      b.caja(-.75,1.1,0,1.1,.06,.55,c2,0,0,.35); b.caja(.75,1.1,0,1.1,.06,.55,c2,0,0,-.35); b.caja(0,.95,-.85,.45,.05,.6,c,0,-.3); return b.malla(); },
    terere(){ const b=new Obra(); b.cil(0,.2,0,.42,.42,1.5,'#2f6fb0',9); b.cil(0,1.7,0,.3,.42,.25,'#d8dde6',9); b.cil(0,1.95,0,.16,.16,.3,'#d8dde6',7); b.caja(.5,.9,0,.14,.7,.14,'#d8dde6'); b.cil(-.75,.2,.3,.3,.22,.75,'#e8dcc0',8); b.cil(-.75,.9,.3,.03,.03,.8,'#c8ccd4',4,0,.3); b.esf(0,1,0,1.1,'#bfeaff',1.2,7); return b.malla(new THREE.MeshLambertMaterial({vertexColors:true, transparent:true, opacity:.9})); },
  };
  /* un cuadro: R = la carrera, yo = el kart que sigue la cámara */
  function sync(R, yo, dt){
    if(!esc || !mundo || vitrina) return;
    const t=R.reloj||0;
    for(const k of R.karts){
      const v=kart(k), g=v.g;
      g.position.set(k.x, k.y, k.z);
      v.cuerpo.rotation.order='YXZ';
      const des=k.desliz||0;
      v.giro = k.spin>0 ? v.giro+dt*15 : 0;
      v.cuerpo.rotation.y=k.h-des*.18+v.giro;
      // suspensión: cabecea al acelerar o frenar, se inclina en las curvas y rebota al caer (resortes)
      if(!v.conSombra && luzSol && luzSol.castShadow){ v.g.traverse(m=>{ if(m.isMesh && m!==v.sombra && !(m.material && m.material.transparent)) m.castShadow=true; }); v.conSombra=!!(v.tri||v.modelo||v.vehM)||(v.sinModeloT=(v.sinModeloT||0)+dt)>4; }
      const acc=dt>0 && v.pv!=null ? (k.v-v.pv)/dt : 0; v.pv=k.v;
      const pObj=Math.max(-.11, Math.min(.11, -acc*.0045)), rObj=Math.max(-.13, Math.min(.13, -(k.steerVis||0)*Math.min(1, Math.abs(k.v)/18)*.09))+des*.06;
      v.sP=(v.sP||0)+((pObj-(v.p||0))*140-(v.sP||0)*11)*dt; v.p=(v.p||0)+v.sP*dt;
      v.sR=(v.sR||0)+((rObj-(v.r||0))*120-(v.sR||0)*10)*dt; v.r=(v.r||0)+v.sR*dt;
      v.sV=(v.sV||0)+((0-(v.y||0))*160-(v.sV||0)*9)*dt; v.y=(v.y||0)+v.sV*dt;
      const bache = k.fuera && k.aire<=0 && Math.abs(k.v)>5 && !k.enAtajo ? (Math.sin(t*37+k.x)*.5+Math.sin(t*23+k.z)*.5)*.035 : 0;
      v.cuerpo.rotation.x=-(k.cabeceo||0)+v.p+bache;
      v.cuerpo.rotation.z=v.r+bache*.6;
      v.cuerpo.position.y=(k.hielo>0?Math.sin(t*40)*.03:0)+Math.max(-.25, v.y*.12)+Math.abs(bache)*.8;
      partKart(k, v, dt, yo);
      v.sombra.position.y=(k.ySuelo!=null?k.ySuelo:k.y)-k.y+.16; const al=Math.max(0, k.y-(k.ySuelo!=null?k.ySuelo:k.y)); v.sombra.scale.setScalar(Math.max(.5, 1-al*.08));
      const giroR=k.rodado||0;
      v.ruedas.forEach((r,i)=>{ if(!r) return; r.rotation.x=giroR; r.rotation.y=i<2?-(k.steerVis||0)*.45:0; });
      if(v.ruedasTri){ for(const r of v.ruedasTri){ const o=r.userData.r0; r.rotation.x=o.x+giroR; r.rotation.y=o.y+(r.userData.del ? -(k.steerVis||0)*.45 : 0); }
        if(v.cabezaTri){ const c=v.cabezaTri; c.rotation.y+=((c.userData.r0y-(k.steerVis||0)*.35)-c.rotation.y)*.2; }
        if(v.mixer){ const obj=Math.max(-1, Math.min(1, -(k.steerVis||0)*1.25)); v.volG+=(obj-v.volG)*Math.min(1, dt*12); girarVolante(v, v.volG); } }
      const turbo=k.boost>0||k.viento>0||k.sol>0;
      v.llamas.forEach((l,i)=>{ l.visible=turbo; if(turbo){ const s=.8+Math.random()*.7; l.scale.set(1,1,s*(k.viento>0?1.5:1)); } });
      const dn=k.drift?k.dNivel:0;
      v.chispas.forEach((c,i)=>{ c.visible=!!k.drift && k.aire<=0 && (dn>0 || i<2); if(c.visible){ c.position.y=.15+Math.random()*.5; c.rotation.set(Math.random()*3,Math.random()*3,0); } });
      if(k.drift) v.mCh.color.set(dn>=3?'#d86bff':dn===2?'#ff8a1e':dn===1?'#5ad0ff':'#dddddd');
      const sol=k.sol>0;
      v.escudo.visible=k.escudo>0||k.viento>0||sol; if(v.escudo.visible){ v.escudo.material=sol?K3.mSol:k.viento>0?K3.mViento:K3.mEscudo; v.escudo.rotation.y+=dt*2; v.escudo.rotation.x+=dt*.7; v.escudo.scale.setScalar(sol?1.05+Math.sin(t*12)*.08:1); }
      if(sol) K3.mSol.color.setHSL((t*.6)%1, 1, .6);
      v.hielo.visible=k.hielo>0; if(v.hielo.visible) v.hielo.rotation.y=k.h;
      // el mango que lleva colgando atrás
      if(k.sost && !v.mangoM){ v.mangoM=OBJ3.mango(); v.mangoM.scale.setScalar(.75); v.mangoM.position.set(0,.05,-2.4); v.cuerpo.add(v.mangoM); v.extras.push(v.mangoM); }
      if(v.mangoM){ v.mangoM.visible=!!k.sost; if(k.sost) v.mangoM.rotation.z=Math.sin(t*9)*.25; }
      // la guampa helada: en la mano, con cubitos de hielo girando (uno por carga)
      const gua=k.item==='guampa' && !(k.ruleta>0);
      if(gua && !v.guampaM){ v.guampaM=OBJ3.guampa(); v.guampaM.position.set(.1,-.12,.62); v.brazos[1].add(v.guampaM); v.extras.push(v.guampaM);
        v.cubos=[0,1,2].map(()=>{ const m=new THREE.Mesh(K3.gChispa, K3.mHielo); m.scale.setScalar(2.4); v.g.add(m); return m; }); }
      if(v.guampaM){ v.guampaM.visible=gua; const n=gua?Math.max(1, Math.min(3, k.itemN||3)):0; v.cubos.forEach((c,i)=>{ c.visible=i<n; const a=t*3+i*2.094; c.position.set(Math.sin(a)*1.9, 1.1+Math.sin(t*4+i)*.25, Math.cos(a)*1.9); c.rotation.set(t*2+i, t*3, 0); }); }
      if(R.arena){ const n=k.muerto||k===yo?0:Math.max(0, k.vidas|0); v.cors.forEach((c,i)=>{ c.visible=i<n; c.position.x=(i-(n-1)/2)*.72; c.position.y=2.75+Math.sin(t*3+i)*.08; }); if(k.muerto){ v.g.visible=false; if(v.etiqueta) v.etiqueta.visible=false; continue; } }
      g.visible = !(k.parpadeo>0 && Math.floor(t*14)%2);
      if(v.etiqueta) v.etiqueta.visible = k!==yo && !k.oculto;
    }
    for(const pid in vis) if(!R.karts.some(k=>k.pid===pid)){ esc.remove(vis[pid].g); vis[pid].tirar(); delete vis[pid]; }
    // objetos sueltos en la pista
    const vivos={}, EJE=new THREE.Vector3(), QR=new THREE.Quaternion();
    for(const o of R.objs){ vivos[o.id]=1; let m=objs[o.id]; if(!m){ m=objs[o.id]=(OBJ3[o.t]||OBJ3.coco)(); if(o.t==='guampa') m.scale.setScalar(2.4); if(o.t==='mainumby') m.scale.setScalar(1.3); esc.add(m); }
      if(o.t==='mainumby'){ const dx=o.x-m.position.x, dz=o.z-m.position.z; if(dx*dx+dz*dz>.0004) m.rotation.y=Math.atan2(dx, dz); m.position.set(o.x, o.y+Math.sin(t*14)*.15, o.z); m.rotation.z=Math.sin(t*30)*.12; continue; }
      if(o.t==='bache'){ const vuela=m.userData.py==null ? true : Math.abs(o.y-m.userData.py)>.0005; m.userData.py=o.y; m.position.set(o.x, o.y+(vuela?0:.13), o.z);
        if(vuela!==m.userData.vuela){ m.userData.vuela=vuela; m.children.forEach(c=>{ c.visible = c.userData.roca ? vuela : !vuela; });
          if(!vuela){ m.rotation.set(0, Math.random()*6.28, 0); for(let i=0;i<14;i++){ const a=Math.random()*6.28; emitir('polvo', o.x+Math.cos(a), o.y+.3, o.z+Math.sin(a), Math.cos(a)*6, 1.5+Math.random()*2, Math.sin(a)*6, '#8a7a62'); } } }
        if(vuela){ const r=m.children[0]; r.rotation.x+=dt*11; r.rotation.z+=dt*7; } continue; }
      if(o.t==='coco'){   // rueda de verdad: gira según lo que avanza, rebota un poco, levanta polvo y pasto
        const bola=m.children[0], so=m.children[1], dx=o.x-m.position.x, dz=o.z-m.position.z, d=Math.hypot(dx, dz);
        if(m.userData.ya && d>1e-4 && d<8){ EJE.set(dz, 0, -dx).normalize(); QR.setFromAxisAngle(EJE, d/.8); bola.quaternion.premultiply(QR);
          m.userData.bote=(m.userData.bote||0)+d*.55; const vel=d/Math.max(dt, 1e-3);
          if(Math.random()<dt*22){ emitir('polvo', o.x-dx/d*.7+(Math.random()-.5)*.6, o.y+.15, o.z-dz/d*.7+(Math.random()-.5)*.6, -dx/d*vel*.06+(Math.random()-.5)*2, 1+Math.random()*1.5, -dz/d*vel*.06+(Math.random()-.5)*2, '#9a8a6a'); } }
        m.userData.ya=1; m.position.set(o.x, o.y, o.z);
        const bt=Math.abs(Math.sin(m.userData.bote||0)); bola.position.y=.8+bt*.32; so.scale.setScalar(1-bt*.25); so.material.opacity=.3-bt*.1; continue; }
      m.position.set(o.x, o.y, o.z); if(o.t!=='mango'){ m.rotation.y+=dt*6; if(o.t==='guampa') m.rotation.x+=dt*9; } }
    for(const id in objs) if(!vivos[id]){ const o=objs[id]; esc.remove(o); o.traverse(x=>{ if(x.geometry) x.geometry.dispose(); if(x.material) x.material.dispose(); });
      if(o.userData.vuela===false){ for(let i=0;i<10;i++){ const a=Math.random()*6.28; emitir('agua', o.position.x+Math.cos(a)*.8, o.position.y+.3, o.position.z+Math.sin(a)*.8, Math.cos(a)*4, 3+Math.random()*3, Math.sin(a)*4); } }
      delete objs[id]; }
    // cajas
    const cj=mundo.userData.cajas; for(let i=0;i<cj.length;i++){ const c=cj[i], on=!(R.cajasOff[i]>t); c.m.visible=on; if(on){ c.m.rotation.y=t*1.6+i; c.m.rotation.x=t*.9; c.m.position.y=c.y+Math.sin(t*2.4+i)*.25; } }
    mundo.userData.texTurbo.offset.y=-(t*1.6%1);
    if(mundo.userData.agua) mundo.userData.agua.position.y=T.nivelAgua+Math.sin(t*.8)*.06;
    // tormenta
    const llueve=R.tormenta>0; tLluvia+=((llueve?1:0)-tLluvia)*Math.min(1,dt*3);
    if(lluvia){ lluvia.visible=tLluvia>.05; if(lluvia.visible){ const p=lluvia.geometry.attributes.position.array; for(let i=1;i<p.length;i+=3){ p[i]-=dt*46; if(p[i]<0) p[i]+=30; } lluvia.geometry.attributes.position.needsUpdate=true; lluvia.position.set(cam.position.x, cam.position.y-12, cam.position.z); } }
    luzSol.intensity=(T.tema.tarde?.75:.7)*(1-tLluvia*.6); luzAmb.intensity=(T.tema.tarde?.85:.9)*(1-tLluvia*.4);
    // cámara detrás del kart
    if(yo){
      if(camH==null){ camH=yo.h; camPos.set(yo.x, yo.y+6, yo.z); }
      let d=yo.h-(yo.desliz||0)*.2-camH; d=Math.atan2(Math.sin(d), Math.cos(d)); camH+=d*Math.min(1, dt*(yo.spin>0?1.5:5.5));
      // la cámara va un poco más lejos y más alta; con "mirar atrás" se pone adelante del kart mirando para atrás
      const vert=cam.aspect<1, atras=(vert?11.2:8.9)+(yo.boost>0?1:0), alto=vert?5.3:4.1;
      const ysu=yo.ySuelo!=null?Math.max(yo.ySuelo, yo.y-2.2):yo.y;
      if(mirarAtras){ const ad=vert?6.5:5.2; v3.set(yo.x+Math.sin(camH)*ad, ysu+(vert?3.6:2.9)+(yo.y-ysu)*.5, yo.z+Math.cos(camH)*ad); camPos.copy(v3); cam.position.copy(camPos); cam.lookAt(yo.x-Math.sin(camH)*12, yo.y+1.2, yo.z-Math.cos(camH)*12); atrasAntes=true; }
      else { if(atrasAntes){ v3.set(yo.x-Math.sin(camH)*atras, ysu+alto+(yo.y-ysu)*.5, yo.z-Math.cos(camH)*atras); camPos.copy(v3); atrasAntes=false; }
      v3.set(yo.x-Math.sin(camH)*atras, ysu+alto+(yo.y-ysu)*.5, yo.z-Math.cos(camH)*atras);
      camPos.lerp(v3, Math.min(1, dt*10)); cam.position.copy(camPos);
      cam.lookAt(yo.x+Math.sin(camH)*6, yo.y+1.6, yo.z+Math.cos(camH)*6); }
      const f=(vert?84:70)+(yo.boost>0||yo.viento>0?10:0)+Math.min(6, Math.abs(yo.v)*.12); fov+=(f-fov)*Math.min(1,dt*4);
      if(Math.abs(cam.fov-fov)>.05){ cam.fov=fov; cam.updateProjectionMatrix(); }
      // temblor (golpes, aterrizajes) y una vibración chiquita a mucha velocidad
      const rapido=Math.max(0, Math.abs(yo.v)-26)*.004+(yo.boost>0||yo.viento>0?.02:0)+(yo.fuera&&yo.aire<=0&&Math.abs(yo.v)>6?.025:0);
      const tb=temblor*temblor*.5+rapido; if(tb>.001){ cam.position.x+=(Math.random()-.5)*tb; cam.position.y+=(Math.random()-.5)*tb; cam.position.z+=(Math.random()-.5)*tb; }
      temblor=Math.max(0, temblor-dt*2.4);
      // la sombra del sol acompaña al jugador
      if(luzSol.castShadow){ luzSol.target.position.set(yo.x+Math.sin(camH)*10, yo.y, yo.z+Math.cos(camH)*10); if(cieloM) luzSol.position.copy(FX.solDir).multiplyScalar(110).add(luzSol.target.position); else luzSol.position.set(luzSol.target.position.x+40, yo.y+80, luzSol.target.position.z+28); }
      const tur=yo.boost>0||yo.viento>0||yo.sol>0; velo(tur, tur ? .55+Math.min(.4, Math.abs(yo.v)*.01) : 0);
    }
    pasoCielo(t); partPaso(dt);
    if(cieloM) cieloM.position.copy(cam.position);
    if(typeof FX!=='undefined'){ FX.viento.value=t; const ag=mundo && mundo.userData.agua; if(ag && ag.userData.aguaFX) FX.reflejar(rend, esc, cam, ag, t); }
    // si el aparato no da abasto (menos de ~38 cuadros por segundo durante unos segundos), se apagan las sombras solas
    // si sigue lento: primero se apagan las sombras, después el postproceso
    const pOn=typeof FX!=='undefined' && FX.post.on;
    if(dt>0 && dt<.2 && (luzSol.castShadow || pOn)){ lento.t+=dt; lento.n++; lento.s+=dt; if(lento.t>5){ if(lento.s/lento.n>1/38){
        if(luzSol.castShadow){ luzSol.castShadow=false; rend.shadowMap.enabled=false; esc.traverse(m=>{ if(m.material){ [].concat(m.material).forEach(x=>x.needsUpdate=true); } }); }
        else { FX.postTirar(); if(cieloM) cieloM.material.uniforms.alfa.value=1; } } lento.t=lento.n=lento.s=0; } }
    if(typeof FX!=='undefined' && FX.post.on) FX.postRender(rend, esc, cam, T && T.tema); else rend.render(esc, cam);
  }
  /* vista de paseo por la pista (antes de largar o mirando el final) */
  function paseo(R, t){
    if(T && T.arena){ if(!esc || !mundo) return; const a=t*.25, d=T.radio*1.1; cam.position.set(Math.sin(a)*d, 32, Math.cos(a)*d); cam.lookAt(0,0,0); camH=null; return; }
    if(!esc || !mundo) return; const s=T.S[Math.floor((t*9)%T.N)], o=T.S[Math.floor((t*9+14)%T.N)];
    cam.position.set(s.x+s.nx*6, s.y+13, s.z+s.nz*6); cam.lookAt(o.x, o.y+1, o.z); camH=null;
  }
  /* el podio: los tres primeros festejan (el 1º con la copa, el 2º contento, el 3º festeja pero medio triste) */
  let podio=null;
  function cerrarPodio(){
    if(!podio) return; podio.ks.forEach(v=>v.tirar());
    podio.esc.traverse(o=>{ if(o.userData.del){ if(o.geometry) o.geometry.dispose(); [].concat(o.material||[]).forEach(m=>{ if(m.map) m.map.dispose(); m.dispose(); }); } });
    podio.tirar.forEach(x=>{ try{ x.dispose(); }catch(e){} }); if(podio.env) podio.env.dispose();
    if(podio.esc.background && podio.esc.background.dispose) podio.esc.background.dispose(); podio=null;
  }
  function texto(t, color, tam){ const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d'); g.font='900 '+(tam||96)+'px system-ui,"Segoe UI Emoji",sans-serif'; g.textAlign='center'; g.textBaseline='middle';
    if(color){ g.lineWidth=10; g.strokeStyle='rgba(0,0,0,.55)'; g.strokeText(t,64,70); g.fillStyle=color; } g.fillText(t,64,70); return new THREE.CanvasTexture(c); }
  // final=true: entrega de la copa al terminar la copa completa (el campeón festeja, los demás quedan tristes)
  /* ===== el podio: escenario con luces, pantalla, fuegos artificiales y papelitos ===== */
  function mostrarPodio(lista, tema, final){
    if(!rend) return; cerrarPodio();
    tema = tema || {cielo:['#3f8fe0','#cfe9ff'], niebla:'#cfe6f7', suelo:'#5aa846', agua:'#3f8fb0'};
    const e=new THREE.Scene(), lindo=calidad!=='baja' && typeof FX!=='undefined', tirar=[], del=o=>{ o.userData.del=1; return o; };
    if(lindo){ FX.dirSol(tema); if(!FX.post.on) FX.postArmar(rend, calidad==='alta'?2:1); const cm=del(FX.cielo(tema, 300)); cm.material.uniforms.alfa.value=FX.post.on?0:1; e.add(cm); e.userData.cielo=cm; }
    else e.background=cielo(tema);
    e.fog=new THREE.Fog(tema.niebla, 60, 260);
    e.add(new THREE.HemisphereLight('#ffffff', '#6a7a5a', .75));
    const sol=new THREE.DirectionalLight('#fff2d8', .85); sol.position.set(8, 16, 12); sol.target.position.set(0,1,0); e.add(sol); e.add(sol.target);
    if(calidad!=='baja'){ sol.castShadow=true; sol.shadow.mapSize.set(1024,1024); const sc=sol.shadow.camera; sc.left=-14; sc.right=14; sc.top=14; sc.bottom=-6; sc.near=1; sc.far=60; sc.updateProjectionMatrix(); sol.shadow.bias=-.0008; sol.shadow.normalBias=.03; rend.shadowMap.enabled=true; }
    // reflejos para lo metálico (oro, plata y bronce)
    let env=null; if(lindo && rend.capabilities.isWebGL2!==undefined){ try{ const pm=new THREE.PMREMGenerator(rend), es=new THREE.Scene(), cm=FX.cielo(tema, 50); cm.material.uniforms.alfa.value=1; es.add(cm); es.add(new THREE.Mesh(new THREE.PlaneGeometry(200,200).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({color:tema.suelo}))); env=pm.fromScene(es, 0, .1, 200); e.environment=env.texture; pm.dispose(); cm.geometry.dispose(); cm.material.dispose(); }catch(x){ env=null; } }
    const std=(c, m, r, em)=>{ const x=new THREE.MeshStandardMaterial({color:c, metalness:m||0, roughness:r==null?.8:r}); if(em){ x.emissive.set(em); } return x; };
    // piso: pasto y una tarima redonda con borde de luces
    const piso=del(new THREE.Mesh(new THREE.CircleGeometry(120, 48).rotateX(-Math.PI/2), lindo ? (()=>{ const tx=FX.suelo(calidad, false); tirar.push(tx.map, tx.normalMap); tx.map.repeat.set(30,30); tx.normalMap.repeat.set(30,30); return new THREE.MeshStandardMaterial({color:tema.suelo, map:tx.map, normalMap:tx.normalMap, roughness:1}); })() : new THREE.MeshLambertMaterial({color:tema.suelo})));
    piso.receiveShadow=true; e.add(piso);
    const tarima=del(new THREE.Mesh(new THREE.CylinderGeometry(10.5, 11, .5, 48), std('#1a2a5a', .1, .55))); tarima.position.y=.25; tarima.receiveShadow=true; e.add(tarima);
    const led=del(new THREE.Mesh(new THREE.TorusGeometry(10.6, .09, 6, 64), new THREE.MeshBasicMaterial({color:new THREE.Color('#ffd84a').multiplyScalar(2.2)}))); led.rotation.x=Math.PI/2; led.position.y=.5; e.add(led);
    const alf=del(new THREE.Mesh(new THREE.BoxGeometry(3, .04, 12), std('#b01e22', 0, .9))); alf.position.set(0,.52,6.5); alf.receiveShadow=true; e.add(alf);
    // los tres escalones: blancos con la tapa y el frente de oro, plata y bronce
    const alt=[2.2,1.5,1.0], xs=[0,-3.9,3.9], metal=[['#f2c14e',.95,.28],['#d7dde6',.95,.25],['#cd7f43',.9,.33]], P0=.5;
    alt.forEach((h,i)=>{ if(!(i<lista.length || i===0)) return;
      const bl=del(new THREE.Mesh(new THREE.BoxGeometry(3.6, h, 3.8), std('#f3f0ea', 0, .45))); bl.position.set(xs[i], P0+h/2, 0); bl.castShadow=bl.receiveShadow=true; e.add(bl);
      const [c,m,r]=metal[i], tapa=del(new THREE.Mesh(new THREE.BoxGeometry(3.75, .16, 3.95), std(c, env?m:0, env?r:.6))); tapa.position.set(xs[i], P0+h, 0); tapa.castShadow=tapa.receiveShadow=true; e.add(tapa);
      const fr=del(new THREE.Mesh(new THREE.BoxGeometry(3.62, .22, .04), std(c, env?m:0, env?r:.6))); fr.position.set(xs[i], P0+.14, 1.91); e.add(fr);
      const num=del(new THREE.Mesh(new THREE.PlaneGeometry(1.7,1.7), new THREE.MeshBasicMaterial({map:texto(String(i+1), c), transparent:true}))); num.position.set(xs[i], P0+h*.52, 1.92); e.add(num); });
    // atrás: pórtico con la pantalla grande (nombre del ganador) y las banderas
    const port=new Obra();
    for(const x of [-9.5,9.5]){ port.caja(x,0,-5.2,1.1,11,1.1,'#2a3550'); port.caja(x,10.4,-5.2,1.4,.5,1.4,'#f2c14e'); }
    port.caja(0,9.2,-5.2,20.2,1.6,1.2,'#2a3550'); port.caja(0,9.4,-4.58,20,.4,.05,'#d52b1e'); port.caja(0,9.85,-4.58,20,.4,.05,'#ffffff'); port.caja(0,10.3,-4.58,20,.4,.05,'#0038a8');
    const pm2=del(port.malla()); pm2.castShadow=true; e.add(pm2);
    const gan=lista[0]||{nombre:'¡Ganador!'}, cv=document.createElement('canvas'); cv.width=1024; cv.height=384; const g=cv.getContext('2d');
    const gr=g.createLinearGradient(0,0,0,384); gr.addColorStop(0,'#0b1640'); gr.addColorStop(1,'#1d3f8a'); g.fillStyle=gr; g.fillRect(0,0,1024,384);
    g.strokeStyle='#f2c14e'; g.lineWidth=14; g.strokeRect(7,7,1010,370); g.textAlign='center'; g.textBaseline='middle';
    g.fillStyle='#f2c14e'; g.font='900 62px system-ui,sans-serif'; g.fillText(final?'🏆 CAMPEÓN DE LA COPA':'🏁 GANADOR', 512, 92);
    g.fillStyle='#ffffff'; g.font='900 128px system-ui,sans-serif'; g.fillText(String(gan.nombre||'').slice(0,14), 512, 232);
    g.fillStyle='#bcd2ff'; g.font='800 40px system-ui,sans-serif'; g.fillText('CARRERA GUASU · PARAGUAY', 512, 336);
    const tPan=new THREE.CanvasTexture(cv); tirar.push(tPan);
    const pan=del(new THREE.Mesh(new THREE.PlaneGeometry(13, 4.9), new THREE.MeshBasicMaterial({map:tPan, color:new THREE.Color(1.25,1.25,1.25)}))); pan.position.set(0, 5.6, -4.9); e.add(pan);
    const marco=del(new THREE.Mesh(new THREE.BoxGeometry(13.6, 5.5, .3), std('#111622', .4, .5))); marco.position.set(0, 5.6, -5.1); e.add(marco);
    // banderas que flamean
    const tBand=texLienzo(64, 48, (g2,w,h)=>{ g2.fillStyle='#d52b1e'; g2.fillRect(0,0,w,h/3); g2.fillStyle='#fff'; g2.fillRect(0,h/3,w,h/3); g2.fillStyle='#0038a8'; g2.fillRect(0,2*h/3,w,h/3); g2.fillStyle='#f2c14e'; g2.beginPath(); g2.arc(w/2,h/2,5,0,6.283); g2.fill(); }); tirar.push(tBand);
    const banderas=[]; for(const x of [-12.5,12.5,-15.5,15.5]){ const asta=del(new THREE.Mesh(new THREE.CylinderGeometry(.08,.1,8,6), std('#d8dde6',.6,.4))); asta.position.set(x,4,-3); e.add(asta);
      const bg=new THREE.PlaneGeometry(2.6,1.7,10,1); bg.translate(1.3,0,0); const b2=del(new THREE.Mesh(bg, new THREE.MeshLambertMaterial({map:tBand, side:THREE.DoubleSide}))); b2.position.set(x,7.1,-3); e.add(b2); banderas.push(b2); }
    // luces de escenario: conos de luz que barren el cielo (se ven con el brillo del postproceso)
    const conos=[]; const mCono=new THREE.ShaderMaterial({transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, uniforms:{c:{value:new THREE.Color('#fff3c0')}},
      vertexShader:'varying float vY; void main(){ vY=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:'uniform vec3 c; varying float vY; void main(){ gl_FragColor=vec4(c*.22*pow(vY, 1.6), 1.); }'});
    tirar.push(mCono);
    for(const [x,z] of [[-9.5,-5.2],[9.5,-5.2],[-14,3],[14,3]]){ const g3=new THREE.ConeGeometry(2.6, 30, 18, 1, true); g3.translate(0,-15,0); g3.rotateX(Math.PI); const cn=new THREE.Mesh(g3, mCono); cn.userData.del=1;
      const base=new THREE.Group(); base.position.set(x, x<0&&z<0||x>0&&z<0?11:1, z); base.add(cn); e.add(base); conos.push(base); cn.rotation.x=0; tirar.push(g3); }
    // los karts
    const abajo=[[-7.6,4.2,.55],[7.6,4.2,-.55],[-4.6,7.6,.25],[4.6,7.6,-.25],[-9.6,7.4,.55],[9.6,7.4,-.55]];
    const ks=lista.slice(0, final?9:3).map((q,i)=>{
      const v=crearKart3D(q.ch, q.color), ab=abajo[i-3]; if(i>=3 && !ab) return null;
      if(i<3){ v.g.position.set(xs[i], P0+alt[i]+.08, 0); v.g.rotation.y=i===1?.32:i===2?-.32:0; } else { v.g.position.set(ab[0], P0, ab[1]); v.g.rotation.y=ab[2]; v.g.scale.setScalar(.9); }
      v.sombra.visible=false; v.g.traverse(m=>{ if(m.isMesh) m.castShadow=true; }); e.add(v.g);
      etiquetaKart(v, q.nombre+(final&&q.pts!=null?' · '+q.pts:''), q.color, q.cara); v.etiqueta.position.y=i===0&&v.tri?6.4:i<3?4.6:3.9; if(i<3) v.etiqueta.scale.set(4.6,1.7,1); else v.etiqueta.scale.set(3.6,1.33,1);
      v.anim = !final ? ['gana','contento','triste'][i] : i===0 ? 'campeon' : i<3 ? 'triste' : 'llora';
      v.base={x:v.g.position.x, y:v.g.position.y, z:v.g.position.z, ry:v.g.rotation.y};
      if(i===0){ const tr=OBJ3.trofeo(); v.trofeoE=final?2.6:1.9; tr.scale.setScalar(v.trofeoE); if(env){ tr.material.dispose(); tr.material=new THREE.MeshStandardMaterial({vertexColors:true, metalness:.9, roughness:.25, emissive:new THREE.Color('#5a3a00')}); }
        if(v.tri){ tr.position.set(0, 3.1, 0); v.g.add(tr); } else { tr.position.set(0,-.05,.8); v.brazos[1].add(tr); } v.extras.push(tr); v.trofeo=tr; }
      else if(i<3){ const m=OBJ3.medalla(metal[i][0]); if(v.tri){ m.scale.setScalar(1.8); m.position.set(0, 3, 0); v.g.add(m); } else { m.position.set(0,1.05,.52); v.pil.add(m); } v.extras.push(m); v.medalla=m; }
      const emo = !final ? ['😁','😄','🥲'][i] : i===0 ? '🤩' : ['😢','😞','😭','😩','😢','😔'][(i-1)%6];
      const cara=new THREE.Sprite(new THREE.SpriteMaterial({map:texto(emo), transparent:true, depthWrite:false})); cara.scale.set(.95,.95,1); cara.position.set(-1.3,2.7,.3); (v.tri?v.g:v.pil).add(cara); v.extras.push(cara);
      return v; }).filter(Boolean);
    // papelitos de verdad (cuadraditos que giran al caer) y fuegos artificiales
    const nP=calidad==='baja'?140:calidad==='alta'?520:320, gP=new THREE.PlaneGeometry(.16,.22), mP=new THREE.MeshLambertMaterial({side:THREE.DoubleSide});
    const conf=new THREE.InstancedMesh(gP, mP, nP); conf.frustumCulled=false; conf.userData.del=1; const pal=['#d52b1e','#ffffff','#1d6fe0','#f2c14e','#2fae5a','#ff7a1e','#ff5fa8'].map(x=>new THREE.Color(x)), pp=[];
    for(let i=0;i<nP;i++){ pp.push({x:(Math.random()-.5)*22, y:Math.random()*14, z:(Math.random()-.5)*12, rx:Math.random()*6, ry:Math.random()*6, w:1+Math.random()*3, vy:1.2+Math.random()*1.2, f:Math.random()*6}); conf.setColorAt(i, pal[i%pal.length]); }
    conf.instanceColor.needsUpdate=true; e.add(conf);
    const fuegos=[]; if(calidad!=='baja'){ const tF=texLienzo(32,32,(g4,w,h)=>{ const r=g4.createRadialGradient(16,16,0,16,16,16); r.addColorStop(0,'rgba(255,255,255,1)'); r.addColorStop(.4,'rgba(255,255,255,.5)'); r.addColorStop(1,'rgba(255,255,255,0)'); g4.fillStyle=r; g4.fillRect(0,0,w,h); }); tirar.push(tF);
      for(let i=0;i<(calidad==='alta'?220:130);i++){ const m=new THREE.SpriteMaterial({map:tF, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}); const s=new THREE.Sprite(m); s.visible=false; s.userData.del=1; e.add(s); fuegos.push({s, m, vida:0, vx:0, vy:0, vz:0}); } }
    podio={esc:e, ks, conf, pp, fuegos, conos, banderas, led, tirar, env, final:!!final, t0:performance.now()/1000, proxFuego:.6, tema};
  }
  function fuegoArtificial(){
    const F=podio.fuegos; if(!F.length) return; const cols=['#ff4a3a','#ffd84a','#4ab0ff','#ffffff','#5aff8a','#ff7ad8'], c=new THREE.Color(cols[Math.random()*cols.length|0]).multiplyScalar(2.4);
    const cx=(Math.random()-.5)*34, cy=16+Math.random()*9, cz=-14-Math.random()*10, n=Math.min(40, F.length);
    for(let i=0;i<n;i++){ const p=F[podio.fi=(podio.fi|0)+1, podio.fi%F.length]; const a=Math.random()*6.283, b=Math.acos(2*Math.random()-1), v=6+Math.random()*3;
      p.s.position.set(cx,cy,cz); p.vx=Math.sin(b)*Math.cos(a)*v; p.vy=Math.cos(b)*v; p.vz=Math.sin(b)*Math.sin(a)*v; p.vida=p.t=1.4+Math.random()*.6; p.m.color.copy(c); p.s.visible=true; p.s.scale.setScalar(.9); }
  }
  function cuadroPodio(dt){
    if(!podio) return; const t=performance.now()/1000-podio.t0, S=Math.sin, A=Math.abs;
    podio.ks.forEach((v,i)=>{ const an=v.anim;
      if(v.tri){   // modelos de Tripo: se mueve el kart entero y la cabeza
        const G=v.g, B=v.base, cab=v.cabezaTri;
        if(an==='campeon' || an==='gana'){ const s=A(S(t*4)); G.position.y=B.y+s*.55; G.rotation.set(-s*.12, B.ry+S(t*1.2)*.45, S(t*4)*.05); if(cab) cab.rotation.y=(cab.userData.r0y||0)+S(t*2.4)*.35;
          if(v.trofeo){ const q=Math.min(1, t/1.8), ease=1-Math.pow(1-q,3); v.trofeo.position.y=3.1+(1-ease)*8+S(t*2)*.15; v.trofeo.rotation.y=t*(1.5+(1-ease)*8); v.trofeo.scale.setScalar(v.trofeoE*(.4+.6*ease)); } }
        else if(an==='contento'){ const s=A(S(t*3)); G.position.y=B.y+s*.3; G.rotation.set(-s*.08, B.ry+S(t*.9)*.25, 0); if(cab) cab.rotation.y=(cab.userData.r0y||0)+S(t*1.8)*.3; }
        else if(an==='llora'){ G.position.y=B.y; G.rotation.set(.12, B.ry, S(t*14)*.012); if(cab) cab.rotation.y=(cab.userData.r0y||0)+S(t*3)*.25; }
        else { const hop=Math.pow(Math.max(0, S(t*1.5)), 10)*.18; G.position.y=B.y+hop; G.rotation.set(.06, B.ry+S(t*.7)*.12, S(t*1.1)*.05); if(cab) cab.rotation.y=(cab.userData.r0y||0)+S(t*.8)*.2; }
        if(v.medalla){ v.medalla.rotation.y=t*2; v.medalla.position.y=3+S(t*2.2+i)*.12; }
        return; }
      const P=v.pil, bi=v.brazos[0], bd=v.brazos[1];
      if(an==='campeon' && t<2.2){ const q=Math.min(1, t/1.8), ease=1-Math.pow(1-q,3); P.position.y=.4; P.rotation.set(0,0,0); bd.rotation.set(-2.5, 0, -.12); bi.rotation.set(-2.5, 0, .12);
        if(v.trofeo){ v.trofeo.rotation.x=-bd.rotation.x; v.trofeo.rotation.y=t*7*(1-ease)+t; v.trofeo.position.y=-.05+(1-ease)*7; v.trofeo.scale.setScalar(v.trofeoE*(.4+.6*ease)); } }
      else if(an==='gana' || an==='campeon'){ const s=A(S(t*4.4)); P.position.y=.5+s*.75; P.rotation.set(0, S(t*1.3)*.4, 0); v.cuerpo.position.y=A(S(t*4.4+1.2))*.12;
        bd.rotation.set(-2.55+S(t*4.4)*.3, 0, -.12); bi.rotation.set(-2.2+S(t*9)*.3, 0, .55+S(t*9)*.3);
        if(v.trofeo){ v.trofeo.position.y=-.05; v.trofeo.scale.setScalar(v.trofeoE); v.trofeo.rotation.x=-bd.rotation.x; v.trofeo.rotation.y=t*1.5; } }
      else if(an==='llora'){ P.position.y=0; P.rotation.set(.34, 0, S(t*14)*.025); bi.rotation.set(-1.55+S(t*11)*.05, 0, -.45); bd.rotation.set(-1.55+S(t*11+1)*.05, 0, .45); }
      else if(an==='contento'){ P.position.y=.35+A(S(t*3.1))*.3; P.rotation.set(0, S(t*.9)*.3, 0); bi.rotation.set(-1.9+S(t*3.1)*.6, 0, .4); bd.rotation.set(-1.9-S(t*3.1)*.6, 0, -.4); }
      else { const hop=Math.pow(Math.max(0, S(t*1.5)), 10)*.22; P.position.y=.12+hop; P.rotation.set(.26, S(t*.7)*.15, S(t*1.1)*.1); bi.rotation.set(.35, 0, .12); bd.rotation.set(-1.15+S(t*2.2)*.25, 0, -.25+S(t*2.2)*.12); }
    });
    // papelitos
    const M=new THREE.Matrix4(), Q=new THREE.Quaternion(), E=new THREE.Euler(), V=new THREE.Vector3(), SC=new THREE.Vector3(1,1,1);
    podio.pp.forEach((p,i)=>{ p.y-=dt*p.vy; p.x+=S(t*1.7+p.f)*dt*.8; p.rx+=dt*p.w; p.ry+=dt*p.w*.7; if(p.y<.5){ p.y+=14; p.x=(Math.random()-.5)*22; } E.set(p.rx,p.ry,0); Q.setFromEuler(E); V.set(p.x,p.y,p.z); M.compose(V,Q,SC); podio.conf.setMatrixAt(i,M); });
    podio.conf.instanceMatrix.needsUpdate=true;
    // fuegos artificiales
    podio.proxFuego-=dt; if(podio.proxFuego<=0){ fuegoArtificial(); podio.proxFuego=.7+Math.random()*1.1; }
    for(const p of podio.fuegos){ if(p.vida<=0) continue; p.vida-=dt; if(p.vida<=0){ p.s.visible=false; continue; } p.vy-=dt*4; p.vx*=.985; p.vz*=.985; p.s.position.x+=p.vx*dt; p.s.position.y+=p.vy*dt; p.s.position.z+=p.vz*dt; p.m.opacity=Math.min(1, p.vida/p.t*1.6); }
    // conos de luz que barren, banderas que flamean, borde de luces que titila
    podio.conos.forEach((c,i)=>{ c.rotation.z=S(t*.6+i*1.7)*.55; c.rotation.x=-.25+S(t*.45+i)*.2; });
    podio.banderas.forEach((b,i)=>{ const p=b.geometry.attributes.position; for(let k=0;k<p.count;k++){ const x=p.getX(k); p.setZ(k, S(x*2.2-t*5+i)*.18*x/2.6); } p.needsUpdate=true; });
    podio.led.material.color.setHSL((t*.08)%1, .9, .6).multiplyScalar(2);
    // cámara: entra desde lejos y después gira despacio
    const vert=cam.aspect<1; cam.fov=vert?62:44; cam.updateProjectionMatrix(); fov=cam.fov;
    const lejos=podio.final?1.7:1.1, ent=Math.max(0, 1-t/3), ee=ent*ent*(3-2*ent);
    cam.position.set(S(t*.18)*3.2, (vert?5:4.4)*lejos+ee*4, ((vert?17:14)+ee*12)*lejos); cam.lookAt(0, (vert?3:2.9), podio.final?1.5:0);
    if(podio.esc.userData.cielo) podio.esc.userData.cielo.position.copy(cam.position);
    if(typeof FX!=='undefined' && FX.post.on) FX.postRender(rend, podio.esc, cam, podio.tema); else rend.render(podio.esc, cam);
  }
  /* vitrina del menú: el kart elegido girando */
  function mostrarVitrina(ch, color){
    if(!rend) return;
    if(!vitrina || !esc || mundo){ limpiar(); esc=new THREE.Scene(); esc.add(new THREE.HemisphereLight('#ffffff','#8a9a7a',1)); const l=new THREE.DirectionalLight('#fff6e0',.7); l.position.set(.5,1,.6); esc.add(l);
      const piso=new THREE.Mesh(new THREE.CylinderGeometry(3.2,3.4,.3,24), new THREE.MeshLambertMaterial({color:'#2a3a7a'})); piso.position.y=-.15; esc.add(piso);
      const aro=new THREE.Mesh(new THREE.TorusGeometry(3.25,.08,6,32), new THREE.MeshBasicMaterial({color:'#f2c14e'})); aro.rotation.x=Math.PI/2; aro.position.y=.02; esc.add(aro);
      vitrina={k:null, v:null}; esc.background=null; rend.setClearColor(0,0); }
    if(vitrina.v){ esc.remove(vitrina.v.g); vitrina.v.tirar(); }
    vitrina.v=crearKart3D(ch, color); vitrina.v.sombra.visible=false; esc.add(vitrina.v.g);
  }
  function cuadroVitrina(t){ if(!vitrina || !vitrina.v) return; vitrina.v.g.rotation.y=t*.9; cam.fov=40; cam.position.set(0,2.9,7.6); cam.lookAt(0,.95,0); cam.updateProjectionMatrix(); fov=40; rend.render(esc, cam); }
  return {sacudir, atrasCam, init, tam, cargar, limpiar, sync, paseo, kart, etiqueta, setCalidad, mostrarVitrina, cuadroVitrina, mostrarPodio, cuadroPodio, cerrarPodio, enPodio(){ return !!podio; }, get calidad(){ return calidad; }, set calidad(q){ calidad=q; }, get lienzo(){ return lienzo; }, get listo(){ return !!rend; }, foto(){ return lienzo.toDataURL('image/png'); }, get cam(){ return cam; }, get esc(){ return esc; }, get rend(){ return rend; }, enVitrina(){ return !!vitrina; }};
})();
