// ---------- Monde 3D : rendu, lumière, ciel, terrain, ville, habitants ----------
// Tout est généré par le code (aucun fichier externe). Le monde est le même à chaque partie (aléatoire à graine fixe).
const World=(()=>{
const QUAL={high:{pr:2,shadow:2048,grass:9000},med:{pr:1.5,shadow:1024,grass:4500},low:{pr:1,shadow:0,grass:0}};
const renderer=new THREE.WebGLRenderer({canvas:document.getElementById('gl'),antialias:true,powerPreference:'high-performance'});
renderer.outputEncoding=THREE.sRGBEncoding;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(60,1,.05,1000);
const C=h=>new THREE.Color(h).convertSRGBToLinear();
const mat=(c,o={})=>new THREE.MeshStandardMaterial(Object.assign({color:C(c),roughness:.85,metalness:0},o));
const shadowed=(m,cast=true,recv=true)=>{m.castShadow=cast;m.receiveShadow=recv;return m};
let sd=20261220;const rnd=()=>{sd=(sd*16807)%2147483647;return(sd-1)/2147483646};
const rr=(a,b)=>a+rnd()*(b-a),pick=a=>a[Math.floor(rnd()*a.length)];
const cnv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h||w;return[c,c.getContext('2d')]};
const tex=(c,o={})=>{const t=new THREE.CanvasTexture(c);if(o.srgb!==false)t.encoding=THREE.sRGBEncoding;if(o.rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(o.rep[0],o.rep[1])}t.anisotropy=8;return t};
// bruit de valeur lissé (pour textures et couleurs)
const H2=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)};
const sm=t=>t*t*(3-2*t);
function vnoise(x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=sm(x-xi),yf=sm(y-yi);
  const a=H2(xi,yi),b=H2(xi+1,yi),c=H2(xi,yi+1),d=H2(xi+1,yi+1);return a+(b-a)*xf+(c-a)*yf+(a-b-c+d)*xf*yf}
const fbm=(x,y)=>vnoise(x,y)*.5+vnoise(x*2.1,y*2.1)*.27+vnoise(x*4.3,y*4.3)*.15+vnoise(x*8.7,y*8.7)*.08;
// fusionne des géométries (positions, normales, couleurs par sommet)
function merge(parts){const pos=[],nor=[],col=[];const c=new THREE.Color();
  for(const p of parts){const g=(p.geo.index?p.geo.toNonIndexed():p.geo.clone());if(p.m)g.applyMatrix4(p.m);if(!g.attributes.normal)g.computeVertexNormals();
    const P=g.attributes.position,N=g.attributes.normal;c.copy(C(p.c));
    for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i);pos.push(x,y,z);
      if(p.nf){const n=p.nf(x,y,z,N.getX(i),N.getY(i),N.getZ(i));nor.push(n[0],n[1],n[2])}else nor.push(N.getX(i),N.getY(i),N.getZ(i));
      const k=p.shade?p.shade(x,y,z):1,j=p.jit?1+(rnd()-.5)*p.jit:1;col.push(c.r*k*j,c.g*k*j,c.b*k*j)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));return g}
const M4=(x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new THREE.Vector3(sx,sy,sz));
const vcMat=(o={})=>new THREE.MeshStandardMaterial(Object.assign({vertexColors:true,roughness:.85,metalness:0},o));

// ---------- Ciel (jour, coucher de soleil, nuit) ----------
const SUN_DIR=new THREE.Vector3(-.42,.5,-.75).normalize();
const SKY_U={top:{value:C('#2f6fd6')},hor:{value:C('#cfe6fb')},bot:{value:C('#e9f2f7')},sun:{value:SUN_DIR.clone()},sunc:{value:new THREE.Color(1,.86,.62)},stars:{value:0}};
const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:SKY_U,
  vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform vec3 top,hor,bot,sun,sunc;uniform float stars;varying vec3 vP;
  void main(){float h=vP.y;vec3 c=h>0.?mix(hor,top,pow(clamp(h,0.,1.),.5)):mix(hor,bot,clamp(-h*4.,0.,1.));float s=max(dot(vP,sun),0.);
  c+=sunc*(pow(s,900.)*6.+pow(s,40.)*.35+pow(s,6.)*.12);
  if(stars>0.&&h>0.){vec3 d=floor(vP*380.);float r=fract(sin(dot(d,vec3(12.9898,78.233,45.164)))*43758.5453);c+=vec3(.9,.95,1.)*step(.9975,r)*stars*smoothstep(0.,.25,h)*(.5+.5*fract(r*91.7));}
  gl_FragColor=vec4(c,1.);}`});
const sky=new THREE.Mesh(new THREE.SphereGeometry(900,32,16),skyMat);sky.renderOrder=-1;scene.add(sky);
scene.fog=new THREE.Fog(C('#cfe3f2'),110,640);
// ambiances : une est tirée à chaque lancer
const ATM={
 day:{top:'#2f6fd6',hor:'#cfe6fb',bot:'#e9f2f7',sun:[-.42,.5,-.75],sunc:[1,.86,.62],light:'#fff1da',li:2.6,hs:'#dcecff',hg:'#55703a',hi:.45,fog:'#cfe3f2',exp:1,win:0,lamp:0,stars:0,
   env:['#2f6fd6','#86b6ea','#d8ebfb','#8a9a72','#5b7240','#46592f']},
 sunset:{top:'#3b4f9a',hor:'#ffb27a',bot:'#f6c9a0',sun:[-.25,.09,-.96],sunc:[1.4,.62,.25],light:'#ffb070',li:2.3,hs:'#ffd2b0',hg:'#4a4a3a',hi:.5,fog:'#e8b59a',exp:1.05,win:.35,lamp:.6,stars:0,
   env:['#3b4f9a','#c98f9a','#ffc08a','#7a6a50','#4f4a35','#3a3428']},
 night:{top:'#050a1c',hor:'#1b2a52',bot:'#121a30',sun:[.3,.62,-.72],sunc:[.55,.6,.75],light:'#9fb4ff',li:.55,hs:'#3a4c80',hg:'#141a22',hi:.55,fog:'#16213d',exp:1.25,win:1,lamp:1.6,stars:1,
   env:['#050a1c','#101a3a','#2a3a66','#1b2230','#10151c','#0a0d12']}};
// carte d'environnement (reflets réalistes sur l'avion, les vitres et le métal), utilisable par tout renderer
function makeEnv(r,id='day'){const A=ATM[id],[c,g]=cnv(512,256);const gr=g.createLinearGradient(0,0,0,256);
  [0,.35,.49,.51,.7,1].forEach((p,i)=>gr.addColorStop(p,A.env[i]));g.fillStyle=gr;g.fillRect(0,0,512,256);
  const sd=new THREE.Vector3(...A.sun).normalize(),sx=(Math.atan2(sd.x,-sd.z)/(2*Math.PI)+.5)*512,sy=(.5-Math.asin(sd.y)/Math.PI)*256;const sg=g.createRadialGradient(sx,sy,0,sx,sy,40);sg.addColorStop(0,id==='night'?'rgba(220,230,255,.8)':'rgba(255,240,210,1)');sg.addColorStop(1,'rgba(255,248,225,0)');g.fillStyle=sg;g.fillRect(sx-40,sy-40,80,80);
  for(let x=0;x<512;x+=10+rnd()*14){const h=6+rnd()*30;g.fillStyle=id==='night'?`rgba(${30+rnd()*30},${30+rnd()*30},${50+rnd()*30},.9)`:`rgba(${110+rnd()*60},${110+rnd()*50},${120+rnd()*50},.8)`;g.fillRect(x,128-h,8+rnd()*10,h);
    if(id!=='day')for(let k=0;k<4;k++){g.fillStyle='rgba(255,200,120,.8)';g.fillRect(x+rnd()*8,128-rnd()*h,1.5,1.5)}}
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.mapping=THREE.EquirectangularReflectionMapping;
  const pm=new THREE.PMREMGenerator(r);const e=pm.fromEquirectangular(t).texture;pm.dispose();t.dispose();return e}
const envs={};
scene.environment=envs.day=makeEnv(renderer,'day');

// ---------- Lumières ----------
const hemi=new THREE.HemisphereLight(C('#dcecff'),C('#55703a'),.45);scene.add(hemi);
const sun=new THREE.DirectionalLight(C('#fff1da'),2.6);sun.position.copy(SUN_DIR).multiplyScalar(70);scene.add(sun);scene.add(sun.target);
sun.shadow.camera.left=sun.shadow.camera.bottom=-30;sun.shadow.camera.right=sun.shadow.camera.top=30;sun.shadow.camera.near=1;sun.shadow.camera.far=180;
sun.shadow.bias=-.0003;sun.shadow.normalBias=.03;

// ---------- Terrain infini : le sol suit le joueur par pas de 100 m ----------
const hill=(x,z)=>3*Math.exp(-(x*x+z*z)/40);
// collines lointaines sur les côtés (au-delà de la ville), mêmes partout le long du parcours
function farH(x,z){const a=Math.abs(x);return a>150?(fbm(x*.006+3,z*.006)*30-6)*Math.min(1,(a-150)/90):0}
const groundH=hill;
function grassTex(){const[c,g]=cnv(1024);g.fillStyle='#4f8a34';g.fillRect(0,0,1024,1024);
  for(let i=0;i<260;i++){const x=rnd()*1024,y=rnd()*1024,r=30+rnd()*110,gr=g.createRadialGradient(x,y,0,x,y,r);const l=rnd()<.5;
    gr.addColorStop(0,l?'rgba(150,180,70,.22)':'rgba(30,70,25,.22)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,2*r,2*r)}
  g.lineCap='round';
  for(let i=0;i<60000;i++){const x=rnd()*1024,y=rnd()*1024,len=4+rnd()*10,a=-Math.PI/2+(rnd()-.5)*.9;
    g.strokeStyle=`hsla(${78+rnd()*32},${40+rnd()*25}%,${22+rnd()*32}%,${.35+rnd()*.4})`;g.lineWidth=.8+rnd()*1.4;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*len,y+Math.sin(a)*len);g.stroke()}
  for(let i=0;i<900;i++){g.fillStyle=rnd()<.5?'rgba(196,180,110,.45)':'rgba(240,240,200,.5)';g.fillRect(rnd()*1024,rnd()*1024,1.5,1.5)}
  return tex(c,{rep:[140,140]})}
const GSZ=1000,GSEG=200,GSTEP=100;  // GSTEP = 14 tuiles d'herbe exactement : le motif ne saute pas
const gGeo=new THREE.PlaneGeometry(GSZ,GSZ,GSEG,GSEG);gGeo.rotateX(-Math.PI/2);gGeo.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(gGeo.attributes.position.count*3),3));
const gX=Float32Array.from({length:gGeo.attributes.position.count},(_,i)=>gGeo.attributes.position.getX(i)),gZ=Float32Array.from({length:gGeo.attributes.position.count},(_,i)=>gGeo.attributes.position.getZ(i));
const ground=shadowed(new THREE.Mesh(gGeo,new THREE.MeshStandardMaterial({map:grassTex(),vertexColors:true,roughness:1,metalness:0})),false,true);scene.add(ground);
let groundZ=null;
function placeGround(cz){const z0=Math.round((cz-GSZ*.3)/GSTEP)*GSTEP;if(z0===groundZ)return;groundZ=z0;ground.position.z=z0;
  const p=gGeo.attributes.position,col=gGeo.attributes.color;for(let i=0;i<p.count;i++){const x=gX[i],z=gZ[i]+z0;p.setY(i,hill(x,z)+farH(x,z));
    const n=fbm(x*.015,z*.015),m=fbm(x*.08+9,z*.08);const k=.78+n*.42,y=(m-.5)*.18;col.setXYZ(i,k*(1+y),k*(1+y*.4),k*(1-y*.5))}
  p.needsUpdate=col.needsUpdate=true;gGeo.computeVertexNormals();gGeo.computeBoundingSphere()}
placeGround(0);
// ---------- Bande de ville de 300 m, répétée à l'infini (les bandes passées repassent devant) ----------
const SEG=300,NSEG=3,ROAD_X=14,ROAD_W=6.5,WALK_W=2.6;
const strip=new THREE.Group();
function asphaltTex(){const[c,g]=cnv(256);g.fillStyle='#4a4d55';g.fillRect(0,0,256,256);
  for(let i=0;i<14000;i++){const v=50+rnd()*60;g.fillStyle=`rgba(${v},${v},${v+6},.55)`;g.fillRect(rnd()*256,rnd()*256,1+rnd()*1.5,1+rnd()*1.5)}
  for(let i=0;i<6;i++){g.strokeStyle='rgba(25,25,30,.35)';g.lineWidth=1;g.beginPath();let x=rnd()*256,y=rnd()*256;g.moveTo(x,y);for(let k=0;k<8;k++){x+=(rnd()-.5)*30;y+=rnd()*25;g.lineTo(x,y)}g.stroke()}
  return tex(c,{rep:[1,SEG/5]})}
function paveTex(){const[c,g]=cnv(128);g.fillStyle='#bdb8ae';g.fillRect(0,0,128,128);
  for(let i=0;i<3000;i++){const v=150+rnd()*60;g.fillStyle=`rgba(${v},${v-4},${v-10},.5)`;g.fillRect(rnd()*128,rnd()*128,1.5,1.5)}
  g.strokeStyle='rgba(90,85,80,.55)';g.lineWidth=2;for(let k=0;k<=128;k+=64){g.beginPath();g.moveTo(0,k);g.lineTo(128,k);g.stroke();g.beginPath();g.moveTo(k,0);g.lineTo(k,128);g.stroke()}return tex(c,{rep:[1,SEG/2.5]})}
{const asph=new THREE.MeshStandardMaterial({map:asphaltTex(),roughness:.92}),pave=new THREE.MeshStandardMaterial({map:paveTex(),roughness:.95}),curbM=mat('#d9d6cf',{roughness:.8});
 for(const s of[-1,1]){const r=shadowed(new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W,SEG),asph),false,true);r.rotation.x=-Math.PI/2;r.position.set(s*ROAD_X,.03,-SEG/2);strip.add(r);
   for(const e of[-1,1]){const w=shadowed(new THREE.Mesh(new THREE.BoxGeometry(WALK_W,.16,SEG),pave),false,true);w.position.set(s*ROAD_X+e*(ROAD_W/2+WALK_W/2),.08,-SEG/2);strip.add(w);
     const cb=shadowed(new THREE.Mesh(new THREE.BoxGeometry(.18,.2,SEG),curbM),false,true);cb.position.set(s*ROAD_X+e*(ROAD_W/2+.09),.1,-SEG/2);strip.add(cb)}
   const dash=new THREE.PlaneGeometry(.14,2.8),dl=[];for(let z=-2.5;z>-SEG;z-=5)dl.push({geo:dash,m:M4(s*ROAD_X,.045,z,-Math.PI/2),c:'#f2efe6'});
   for(const e of[-1,1])dl.push({geo:new THREE.PlaneGeometry(.12,SEG),m:M4(s*ROAD_X+e*(ROAD_W/2-.3),.045,-SEG/2,-Math.PI/2),c:'#f2efe6'});
   strip.add(shadowed(new THREE.Mesh(merge(dl),vcMat({roughness:.7})),false,true))}}
// bandes de tonte sur le terrain de lancer
{const[c,g]=cnv(4,64);for(let i=0;i<2;i++){g.fillStyle=i?'rgba(255,255,230,.10)':'rgba(0,25,0,.07)';g.fillRect(0,i*32,4,32)}
 const geo=new THREE.PlaneGeometry(22,SEG);geo.rotateX(-Math.PI/2);geo.translate(0,.03,-SEG/2);
 const t=tex(c,{rep:[1,SEG/8]});t.magFilter=THREE.NearestFilter;
 strip.add(shadowed(new THREE.Mesh(geo,new THREE.MeshStandardMaterial({map:t,transparent:true,depthWrite:false,roughness:1})),false,true))}

// ---------- Herbe en relief (instanciée) ----------
function bladeGeo(){const g=new THREE.BufferGeometry(),P=[],Cc=[],segs=3,h=.32,w=.045;
  for(let i=0;i<segs;i++){const y0=i/segs,y1=(i+1)/segs,w0=w*(1-y0),w1=w*(1-y1),b0=y0*y0*.12,b1=y1*y1*.12,c0=.6+y0*.55,c1=.6+y1*.55;
    P.push(-w0,y0*h,b0, w0,y0*h,b0, w1,y1*h,b1, -w0,y0*h,b0, w1,y1*h,b1, -w1,y1*h,b1);[c0,c0,c1,c0,c1,c1].forEach(v=>Cc.push(v,v,v))}
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(Cc,3));g.computeVertexNormals();
  const n=g.attributes.normal;for(let i=0;i<n.count;i++)n.setXYZ(i,0,1,0);return g}
const GR_MAX=12000;
const grass=new THREE.InstancedMesh(bladeGeo(),vcMat({side:THREE.DoubleSide,roughness:.95}),GR_MAX);grass.receiveShadow=true;
{const o=new THREE.Object3D(),col=new THREE.Color();for(let i=0;i<GR_MAX;i++){let x,z;do{x=(rnd()-.5)*21;z=-rnd()*SEG}while(z>-9&&Math.abs(x)<9);
  o.position.set(x,0,z);o.rotation.set((rnd()-.5)*.35,rnd()*6.3,(rnd()-.5)*.35);const s=.6+rnd()*.9;o.scale.set(s,s*(.7+rnd()*.7),s);o.updateMatrix();grass.setMatrixAt(i,o.matrix);
  col.setHSL(.22+rnd()*.07,.5+rnd()*.15,.26+rnd()*.14).convertSRGBToLinear();grass.setColorAt(i,col)}}
strip.add(grass);
const FL_N=700;const petal=new THREE.CircleGeometry(.05,6);petal.rotateX(-Math.PI/2);const heart=new THREE.CircleGeometry(.018,5);heart.rotateX(-Math.PI/2);
const flowerG=merge([{geo:new THREE.CylinderGeometry(.006,.006,.2,3,1,true),m:M4(0,.1,0),c:'#3e7a2a'},{geo:petal,m:M4(0,.2,0),c:'#ffffff'},{geo:heart,m:M4(0,.203,0),c:'#f5c518'}]);
const flowers=new THREE.InstancedMesh(flowerG,vcMat({roughness:.7}),FL_N);
{const o=new THREE.Object3D(),cols=['#ffffff','#fff1a6','#ffb3d1','#c9b6ff','#ffffff'];for(let i=0;i<FL_N;i++){let x,z;do{x=(rnd()-.5)*22;z=-rnd()*SEG}while(z>-9&&Math.abs(x)<9);o.position.set(x,0,z);o.rotation.y=rnd()*6;o.scale.setScalar(.8+rnd()*.6);o.updateMatrix();flowers.setMatrixAt(i,o.matrix);flowers.setColorAt(i,C(pick(cols)))}}
strip.add(flowers);
// ---------- Repères de distance : arcs jusqu'à 300 m, puis barres + panneaux qui suivent sans fin ----------
function label(txt,bg='#ffffff',fg='#1d1442'){const[c,g]=cnv(256,110);
  g.fillStyle='rgba(29,20,66,.35)';g.beginPath();(g.roundRect?g.roundRect(10,16,236,86,28):g.rect(10,16,236,86));g.fill();
  g.fillStyle=bg;g.beginPath();(g.roundRect?g.roundRect(10,6,236,86,28):g.rect(10,6,236,86));g.fill();
  g.font='58px "Lilita One", sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle=fg;g.fillText(txt,128,52);
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex(c),depthWrite:false}));s.scale.set(2.4,1.03,1);return s}
const arc=(r,col,w)=>{const m=new THREE.Mesh(new THREE.RingGeometry(r-w,r+w,96,1,Math.PI/2-1.1,2.2),new THREE.MeshBasicMaterial({color:C(col),side:THREE.DoubleSide,transparent:true,opacity:.75}));m.rotation.x=-Math.PI/2;m.position.y=.07;return m};
const FAR_MARKS=[];let marksReady=false;
(document.fonts?document.fonts.load('58px "Lilita One"').catch(()=>{}):Promise.resolve()).then(()=>{
  for(let d=10;d<=300;d+=d<150?10:25){scene.add(arc(d,d%50?'#ffffff':'#ffd400',d%50?.06:.12));const l=label(d+' m',d%50?'#ffffff':'#ffd400');l.position.set(0,1,-d);scene.add(l)}
  const barG=new THREE.PlaneGeometry(22,.24);barG.rotateX(-Math.PI/2);
  for(let i=0;i<14;i++){const bar=new THREE.Mesh(barG,new THREE.MeshBasicMaterial({color:C('#ffffff'),transparent:true,opacity:.75}));bar.position.y=.07;scene.add(bar);
    FAR_MARKS.push({bar,lab:null,d:-1})}
  marksReady=true;lastMarkBase=null});
let lastMarkBase=null;
function updMarks(camZ){if(!marksReady)return;const start=Math.max(350,Math.floor((-camZ-40)/50)*50);if(start===lastMarkBase)return;lastMarkBase=start;
  // 14 repères tous les 50 m, recyclés devant le joueur
  for(const M of FAR_MARKS){const d0=M.d;if(d0>=start&&d0<start+50*FAR_MARKS.length)continue;M.d=-1}
  for(let d=start;d<start+50*FAR_MARKS.length;d+=50){if(FAR_MARKS.some(M=>M.d===d))continue;const M=FAR_MARKS.find(M=>M.d<0);if(!M)break;M.d=d;
    const big=d%100===0,col=big?'#ffd400':'#ffffff';M.bar.material.color.copy(C(col));M.bar.scale.z=big?1.6:1;M.bar.position.z=-d;
    if(M.lab){scene.remove(M.lab);M.lab.material.map.dispose();M.lab.material.dispose()}M.lab=label(d+' m',col);M.lab.position.set(0,1,-d);scene.add(M.lab)}}

// ---------- Ambiance : jour, coucher de soleil, nuit ----------
let curTime='day';
function setTime(id){const A=ATM[id]||ATM.day;curTime=id in ATM?id:'day';
  SKY_U.top.value.copy(C(A.top));SKY_U.hor.value.copy(C(A.hor));SKY_U.bot.value.copy(C(A.bot));SUN_DIR.set(...A.sun).normalize();SKY_U.sun.value.copy(SUN_DIR);SKY_U.sunc.value.setRGB(...A.sunc);SKY_U.stars.value=A.stars;
  sun.color.copy(C(A.light));sun.intensity=A.li;hemi.color.copy(C(A.hs));hemi.groundColor.copy(C(A.hg));hemi.intensity=A.hi;scene.fog.color.copy(C(A.fog));
  renderer.toneMappingExposure=A.exp;scene.environment=envs[curTime]||(envs[curTime]=makeEnv(renderer,curTime));
  for(const m of emissiveMats)m.emissiveIntensity=A.win*(m===shopMat?.9:1.1);lampMat.emissiveIntensity=A.lamp*1.6;
  lampGlowMat.opacity=Math.min(.9,A.lamp*.6);lampPoolMat.opacity=Math.min(.55,A.lamp*.35);lampConeMat.opacity=Math.min(.07,A.lamp*.045);for(const g of glowSprites)g.visible=A.lamp>0}
// ---------- Arbres réalistes (tronc, branches, feuillage en cartes de feuilles) ----------
function leafTex(){const[c,g]=cnv(256);g.clearRect(0,0,256,256);
  for(let i=0;i<260;i++){const x=24+rnd()*208,y=24+rnd()*208;if(Math.hypot(x-128,y-128)>112)continue;const a=rnd()*6.3,l=10+rnd()*9;
    g.save();g.translate(x,y);g.rotate(a);g.fillStyle=`hsl(${85+rnd()*35},${45+rnd()*25}%,${24+rnd()*30}%)`;g.beginPath();g.ellipse(0,0,l,l*.45,0,0,7);g.fill();
    g.strokeStyle='rgba(20,50,10,.35)';g.lineWidth=1;g.beginPath();g.moveTo(-l,0);g.lineTo(l,0);g.stroke();g.restore()}
  const t=tex(c);return t}
const LEAF=leafTex();
const leafMat=new THREE.MeshStandardMaterial({map:LEAF,alphaTest:.45,side:THREE.DoubleSide,vertexColors:true,roughness:.8});
const leafDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:LEAF,alphaTest:.45});
const barkMat=vcMat({roughness:.95});
// un prototype d'arbre = géométrie bois (tronc + branches + volume sombre) + géométrie feuilles
function treeProto(kind){const wood=[],leaves=[];const H=kind==='pine'?7:kind==='poplar'?8:kind==='bush'?0:4.6;
  const bark='#5e4632';
  if(kind!=='bush'){wood.push({geo:new THREE.CylinderGeometry(kind==='pine'?.14:.16,kind==='pine'?.3:.32,H*.62,9,4),m:M4(0,H*.31,0),c:bark,jit:.15});
    if(kind==='oak')for(let i=0;i<4;i++){const a=i*1.6+rnd(),l=1.4+rnd()*.6;wood.push({geo:new THREE.CylinderGeometry(.06,.11,l,6),m:M4(Math.cos(a)*l*.35,H*.55+i*.18,Math.sin(a)*l*.35,Math.sin(a)*.9,0,-Math.cos(a)*.9),c:bark})}}
  let clumps=[];
  if(kind==='oak'){const cy=H*.82;for(let i=0;i<16;i++){const a=rnd()*6.3,e=(rnd()-.3)*1.2,r=1.5+rnd()*.5;clumps.push([Math.cos(a)*Math.cos(e)*r*.9,cy+Math.sin(e)*r*.75,Math.sin(a)*Math.cos(e)*r*.9,1.05+rnd()*.5])}clumps.push([0,cy,0,1.8])}
  if(kind==='poplar'){for(let i=0;i<14;i++){const t=i/13,r=.75*Math.sin(Math.PI*(.15+t*.85))+.15,a=rnd()*6.3;clumps.push([Math.cos(a)*r*.6,1.6+t*(H-1.4),Math.sin(a)*r*.6,.55+r*.55])}}
  if(kind==='bush'){for(let i=0;i<7;i++){const a=rnd()*6.3;clumps.push([Math.cos(a)*.55,.45+rnd()*.35,Math.sin(a)*.55,.5+rnd()*.25])}}
  const top=kind==='pine'?H:Math.max(...clumps.map(c=>c[1]+c[3])),bot=kind==='pine'?1:Math.min(...clumps.map(c=>c[1]-c[3]));
  const shade=(x,y,z)=>.45+.65*Math.max(0,Math.min(1,(y-bot)/(top-bot)));
  if(kind==='pine'){for(let i=0;i<7;i++){const t=i/6,y=1.4+t*(H-1.9),r=1.75*(1-t*.82);const geo=new THREE.ConeGeometry(r,1.7,10,2,true);const p=geo.attributes.position;for(let k=0;k<p.count;k++){const f=1+(rnd()-.5)*.22;p.setX(k,p.getX(k)*f);p.setZ(k,p.getZ(k)*f)}
      wood.push({geo,m:M4(0,y,0,0,rnd()*3),c:'#24492c',shade,jit:.12});
      for(let k=0;k<14;k++){const a=rnd()*6.3;leaves.push({geo:new THREE.PlaneGeometry(.9,.9),m:M4(Math.cos(a)*r*.75,y-.35,Math.sin(a)*r*.75,-.9+rnd()*.5,-a+Math.PI/2,0),c:'#2f5c33',shade,jit:.2})}}}
  else for(const[x,y,z,s]of clumps){const geo=new THREE.IcosahedronGeometry(s*.72,1);const p=geo.attributes.position;for(let k=0;k<p.count;k++){const f=1+(rnd()-.5)*.25;p.setXYZ(k,p.getX(k)*f,p.getY(k)*f,p.getZ(k)*f)}
      wood.push({geo,m:M4(x,y,z),c:'#2c4f24',shade,jit:.1});
      const n=Math.round(9*s);for(let k=0;k<n;k++){const u=rnd()*6.3,v=Math.acos(2*rnd()-1);const dx=Math.sin(v)*Math.cos(u),dy=Math.cos(v),dz=Math.sin(v)*Math.sin(u);
        leaves.push({geo:new THREE.PlaneGeometry(1.15*s,1.15*s),m:M4(x+dx*s*.78,y+dy*s*.7,z+dz*s*.78,rnd()*3,rnd()*3,rnd()*3),c:kind==='poplar'?'#5f8f3a':'#6a9a3c',shade,jit:.25})}}
  // normales « en volume » pour un éclairage doux du feuillage
  const cy=(top+bot)/2,nf=(x,y,z)=>{const v=new THREE.Vector3(x,(y-cy)*.8,z).normalize();return[v.x,v.y+.25,v.z]};
  leaves.forEach(l=>l.nf=nf);wood.forEach(w=>{if(w.c!==bark)w.nf=nf});
  return{wood:merge(wood),leaves:leaves.length?merge(leaves):null}}
const TREE_KINDS=['oak','oak','pine','poplar','bush'],protos={};
for(const k of new Set(TREE_KINDS))protos[k]=treeProto(k);
const treeSpots={oak:[],pine:[],poplar:[],bush:[]};
// alignements le long du terrain, haies, puis parcs derrière les immeubles (coordonnées locales de la bande)
for(const sd of[-1,1])for(let z=-8;z>-SEG;z-=11+rnd()*4)treeSpots[rnd()<.75?'oak':'poplar'].push([sd*(9.3+rnd()*.6),z,.85+rnd()*.3]);
for(let i=0;i<70;i++){const sd=rnd()<.5?-1:1;treeSpots.bush.push([sd*(10.3+rnd()*.5),-rnd()*SEG,.7+rnd()*.5])}
for(let i=0;i<70;i++){const sd=rnd()<.5?-1:1,x=sd*(45+rnd()*80),z=-rnd()*SEG;treeSpots[pick(['oak','oak','pine','pine','poplar'])].push([x,z,.8+rnd()*.7])}
const launchSpots={oak:[],bush:[]};for(let i=0;i<22;i++){const sd=rnd()<.5?-1:1,x=sd*(4+rnd()*4),z=12-rnd()*16;if(Math.hypot(x,z)<4)continue;launchSpots[rnd()<.5?'bush':'oak'].push([x,z,.6+rnd()*.4])}
function plant(spots,parent,useH){for(const k in spots){const sp=spots[k],P=protos[k];if(!sp.length)continue;
  const w=new THREE.InstancedMesh(P.wood,barkMat,sp.length);w.castShadow=w.receiveShadow=true;
  const l=P.leaves?new THREE.InstancedMesh(P.leaves,leafMat,sp.length):null;if(l){l.castShadow=true;l.receiveShadow=true;l.customDepthMaterial=leafDepth}
  const o=new THREE.Object3D();sp.forEach(([x,z,s],i)=>{o.position.set(x,useH?groundH(x,z):0,z);o.rotation.set(0,rnd()*6.3,0);o.scale.setScalar(s);o.updateMatrix();w.setMatrixAt(i,o.matrix);if(l)l.setMatrixAt(i,o.matrix)});
  parent.add(w);if(l)parent.add(l)}}
plant(treeSpots,strip,false);plant(launchSpots,scene,true);
// ---------- Nuages ----------
const puff=(()=>{const[c,g]=cnv(128);const gr=g.createRadialGradient(60,50,6,64,64,62);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.55,'rgba(246,249,253,.9)');gr.addColorStop(.8,'rgba(220,229,240,.45)');gr.addColorStop(1,'rgba(210,222,238,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);return tex(c)})();
const clouds=[];for(let i=0;i<26;i++){const g=new THREE.Group();const n=6+Math.floor(rnd()*6);
  for(let j=0;j<n;j++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:puff,depthWrite:false,transparent:true,opacity:.92,fog:true,color:j<n/2?C('#ffffff'):C('#e3eaf3')}));const sz=10+rnd()*14;s.scale.set(sz,sz*.62,1);s.position.set((j-n/2)*5.5+rnd()*3,(j<n/2?2:0)+rnd()*2.5,rnd()*5);g.add(s)}
  g.position.set((rnd()-.5)*600,55+rnd()*45,80-rnd()*620);scene.add(g);clouds.push(g)}

// ---------- Plateforme de lancer ----------
{const y0=hill(0,0);
 const base=shadowed(new THREE.Mesh(new THREE.CylinderGeometry(1.05,1.2,.45,32),mat('#cfc8bb',{roughness:.85})));base.position.y=y0+.18;scene.add(base);
 const top=shadowed(new THREE.Mesh(new THREE.CylinderGeometry(.95,.95,.06,32),mat('#8a5a35',{roughness:.6})));top.position.y=y0+.43;scene.add(top);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.95,.035,8,48),mat('#ffd400',{roughness:.4,metalness:.3}));ring.rotation.x=Math.PI/2;ring.position.y=y0+.46;scene.add(ring)}

// ---------- Ville : façades texturées (avec fenêtres qui s'allument la nuit) ----------
function facadeBay(kind){const W=128,Hh=128;const[c,g]=cnv(W,Hh),[rc,rg]=cnv(W,Hh);const win=[];
  const glass=(x,y,w,h)=>{const gr=g.createLinearGradient(x,y,x+w,y+h);gr.addColorStop(0,'#5d7590');gr.addColorStop(.5,'#2c3d52');gr.addColorStop(1,'#46607a');g.fillStyle=gr;g.fillRect(x,y,w,h);
    g.fillStyle='rgba(255,255,255,.18)';g.beginPath();g.moveTo(x,y+h*.7);g.lineTo(x+w*.6,y);g.lineTo(x+w*.8,y);g.lineTo(x,y+h);g.fill();rg.fillStyle='#202020';rg.fillRect(x,y,w,h);win.push([x,y,w,h])};
  rg.fillStyle='#e6e6e6';rg.fillRect(0,0,W,Hh);
  if(kind==='brick'){g.fillStyle='#9a4f37';g.fillRect(0,0,W,Hh);for(let y=0;y<Hh;y+=6)for(let x=(y/6%2)*7-7;x<W;x+=14){const v=rnd()*30-15;g.fillStyle=`rgb(${150+v},${78+v*.6},${56+v*.5})`;g.fillRect(x+1,y+1,12,4)}}
  else if(kind==='stone'){g.fillStyle='#d8cfbf';g.fillRect(0,0,W,Hh);for(let y=0;y<Hh;y+=16){g.fillStyle='rgba(120,105,85,.35)';g.fillRect(0,y,W,1.5)}for(let i=0;i<1600;i++){g.fillStyle=`rgba(90,80,60,${rnd()*.08})`;g.fillRect(rnd()*W,rnd()*Hh,2,2)}}
  else if(kind==='plaster'){g.fillStyle='#ffffff';g.fillRect(0,0,W,Hh);for(let i=0;i<1800;i++){g.fillStyle=`rgba(0,0,0,${rnd()*.05})`;g.fillRect(rnd()*W,rnd()*Hh,2,2)}}
  if(kind==='glass'){g.fillStyle='#8aa0b4';g.fillRect(0,0,W,Hh);glass(4,4,W/2-6,Hh-14);glass(W/2+2,4,W/2-6,Hh-14);g.fillStyle='#cfd6dd';g.fillRect(0,Hh-10,W,10);g.fillRect(W/2-2,0,4,Hh);g.fillRect(0,0,4,Hh);rg.fillStyle='#d0d0d0';rg.fillRect(0,Hh-10,W,10)}
  else{const ww=40,wh=58,x0=(W-ww)/2,y0=30;
    if(kind==='plaster'){g.fillStyle='rgba(60,70,90,.55)';g.fillRect(x0-14,y0,12,wh);g.fillRect(x0+ww+2,y0,12,wh);g.fillStyle='rgba(0,0,0,.25)';for(let y=y0+4;y<y0+wh;y+=6){g.fillRect(x0-14,y,12,1);g.fillRect(x0+ww+2,y,12,1)}}
    g.fillStyle=kind==='brick'?'#e9e2d6':'#f3efe8';g.fillRect(x0-4,y0-4,ww+8,wh+8);glass(x0,y0,ww,wh);g.fillStyle='#f3efe8';g.fillRect(x0+ww/2-1.5,y0,3,wh);g.fillRect(x0,y0+wh*.38,ww,3);
    g.fillStyle='rgba(0,0,0,.25)';g.fillRect(x0-6,y0+wh+4,ww+12,3);g.fillStyle=kind==='brick'?'#cfc6b6':'#e6e1d8';g.fillRect(x0-6,y0+wh+2,ww+12,4);
    if(kind!=='brick'){g.fillStyle='rgba(0,0,0,.12)';g.fillRect(0,Hh-4,W,4)}}
  return{c,rc,win}}
// une tuile = 2 travées x 2 étages, avec des fenêtres allumées au hasard (carte d'émission)
function facade(kind){const B=facadeBay(kind);const[c,g]=cnv(256),[rc,rg]=cnv(256),[ec,eg]=cnv(256);eg.fillStyle='#000';eg.fillRect(0,0,256,256);
  for(const[ox,oy]of[[0,0],[128,0],[0,128],[128,128]]){g.drawImage(B.c,ox,oy);rg.drawImage(B.rc,ox,oy);
    for(const[x,y,w,h]of B.win)if(rnd()<.6){const gr=eg.createLinearGradient(0,oy+y,0,oy+y+h);const warm=rnd()<.8;gr.addColorStop(0,warm?'#ffcf7a':'#cfe4ff');gr.addColorStop(1,warm?'#e88a3a':'#7aa0d8');eg.fillStyle=gr;eg.globalAlpha=.55+rnd()*.45;eg.fillRect(ox+x+1,oy+y+1,w-2,h-2);eg.globalAlpha=1}}
  const r={map:tex(c),rough:tex(rc,{srgb:false}),emi:tex(ec)};for(const t of Object.values(r))t.wrapS=t.wrapT=THREE.RepeatWrapping;return r}
function shopTex(){const[c,g]=cnv(256,128),[ec,eg]=cnv(256,128);g.fillStyle='#3b3a40';g.fillRect(0,0,256,128);eg.fillStyle='#000';eg.fillRect(0,0,256,128);
  const gr=g.createLinearGradient(0,30,0,120);gr.addColorStop(0,'#f6e6c4');gr.addColorStop(1,'#a48a63');g.fillStyle=gr;g.fillRect(12,34,150,86);eg.fillStyle='#ffd9a0';eg.fillRect(12,34,150,86);
  for(let i=0;i<14;i++){g.fillStyle=`hsl(${rnd()*360},45%,${40+rnd()*25}%)`;g.fillRect(20+rnd()*130,70+rnd()*40,8+rnd()*14,10+rnd()*20)}
  g.fillStyle='rgba(255,255,255,.16)';g.beginPath();g.moveTo(12,110);g.lineTo(90,34);g.lineTo(120,34);g.lineTo(12,128);g.fill();
  g.fillStyle='#2a2930';g.fillRect(84,34,4,86);g.fillStyle='#4e3a2a';g.fillRect(180,40,56,88);g.fillStyle='#d4b16a';g.fillRect(226,82,4,8);
  g.fillStyle='#1f1e24';g.fillRect(0,0,256,26);const m=tex(c),e=tex(ec);m.wrapS=m.wrapT=e.wrapS=e.wrapT=THREE.RepeatWrapping;return{m,e}}
function awningTex(a){const[c,g]=cnv(64,8);for(let i=0;i<8;i++){g.fillStyle=i%2?a:'#f4f1ea';g.fillRect(i*8,0,8,8)}return tex(c)}
function roofTex(){const[c,g]=cnv(128);g.fillStyle='#5f6168';g.fillRect(0,0,128,128);for(let i=0;i<5000;i++){const v=70+rnd()*60;g.fillStyle=`rgba(${v},${v},${v},.6)`;g.fillRect(rnd()*128,rnd()*128,1.5,1.5)}const t=tex(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
const FAC={brick:facade('brick'),stone:facade('stone'),plaster:facade('plaster'),glass:facade('glass')};
const PLASTER=['#f1d7b8','#e9c4b5','#d7e3d1','#f3e6c6','#cbd7e4','#efd0c8','#f5efe4'];
const SHOP=shopTex(),roofMat=new THREE.MeshStandardMaterial({map:roofTex(),roughness:1});
const shopMat=new THREE.MeshStandardMaterial({map:SHOP.m,emissiveMap:SHOP.e,emissive:new THREE.Color(1,1,1),emissiveIntensity:0,roughness:.6,metalness:.1});
const AWN=['#c0392b','#1f7a4c','#1d4e89','#e0a21b','#7b2d6b'].map(a=>new THREE.MeshStandardMaterial({map:awningTex(a),roughness:.85,side:THREE.DoubleSide}));
const facadeMats={},emissiveMats=[shopMat];
function facadeMat(kind,col){const k=kind+col;if(facadeMats[k])return facadeMats[k];const F=FAC[kind];
  const m=new THREE.MeshStandardMaterial({map:F.map,roughnessMap:F.rough,emissiveMap:F.emi,emissive:new THREE.Color(1,1,1),emissiveIntensity:0,color:C(col),roughness:1,metalness:kind==='glass'?.35:0,envMapIntensity:kind==='glass'?1.4:1});
  emissiveMats.push(m);return facadeMats[k]=m}
// boîte dont les UV se répètent selon la taille (tuile de 2 travées de 3,2 m et 2 étages de 3,2 m)
function boxUV(w,h,d,bay,flo){const g=new THREE.BoxGeometry(w,h,d);const uv=g.attributes.uv;
  const faces=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];for(let f=0;f<6;f++){const[fw,fh]=faces[f];const su=fw/bay,sv=fh/flo;for(let k=0;k<4;k++){const i=f*4+k;uv.setXY(i,uv.getX(i)*su,uv.getY(i)*sv)}}return g}
// fusion par matériau, avec UV (une poignée d'appels de dessin par bande)
function bucketsAdd(B,mt,geo,m,grp){const key=mt.uuid;const b=B[key]||(B[key]={mt,p:[],n:[],u:[]});const nm=new THREE.Matrix3().getNormalMatrix(m);
  const P=geo.attributes.position,N=geo.attributes.normal,U=geo.attributes.uv,ix=geo.index?geo.index.array:null;
  const s=grp?grp.start:0,e=grp?grp.start+grp.count:(ix?ix.length:P.count);const v=new THREE.Vector3();
  for(let i=s;i<e;i++){const k=ix?ix[i]:i;v.fromBufferAttribute(P,k).applyMatrix4(m);b.p.push(v.x,v.y,v.z);v.fromBufferAttribute(N,k).applyMatrix3(nm).normalize();b.n.push(v.x,v.y,v.z);b.u.push(U.getX(k),U.getY(k))}}
function bucketsMesh(B,parent){for(const k in B){const b=B[k],g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(b.u,2));g.computeBoundingSphere();parent.add(shadowed(new THREE.Mesh(g,b.mt)))}}
const lampMat=new THREE.MeshStandardMaterial({color:C('#fff6d8'),emissive:C('#ffd28a'),emissiveIntensity:0,roughness:.4});
const lampGlowTex=(()=>{const[c,g]=cnv(128);const gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.18,'rgba(255,240,210,.85)');gr.addColorStop(.45,'rgba(255,200,120,.25)');gr.addColorStop(1,'rgba(255,180,90,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);const t=new THREE.CanvasTexture(c);return t})();
const lampGlowMat=new THREE.SpriteMaterial({map:lampGlowTex,color:C('#ffc070'),transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,fog:true});
const lampPoolMat=new THREE.MeshBasicMaterial({map:lampGlowTex,color:C('#ffb860'),transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,fog:true});
const lampConeMat=new THREE.MeshBasicMaterial({color:C('#ffd9a0'),transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:true});
const poolGeo=new THREE.PlaneGeometry(7,7);poolGeo.rotateX(-Math.PI/2);
const coneGeo=new THREE.ConeGeometry(1.6,4.2,20,1,true);coneGeo.translate(0,-2.1,0);
const glowSprites=[];
// remplit une bande avec sa propre ville (2 variantes qui alternent) ; renvoie les boîtes de collision locales
function cityInto(group,seed){sd=seed;const B={},hits=[],ledgeBits=[],roofBits=[];
  for(const side of[-1,1])for(let cur=-14;;){const w=6+rnd()*6;if(cur-w<-SEG+2)break;const z=cur-w/2,d=7+rnd()*7,far=rnd()<.45;
    const kind=far&&rnd()<.45?'glass':pick(['brick','plaster','plaster','stone']);const floors=kind==='glass'?6+Math.floor(rnd()*(far?12:6)):2+Math.floor(rnd()*(far?7:4));
    const h=3.6+floors*3.2,x=side*(ROAD_X+ROAD_W/2+WALK_W+d/2+.2),col=kind==='plaster'?pick(PLASTER):'#ffffff',fm=facadeMat(kind,col);
    const gf=boxUV(d,3.6,w,6.4,3.6);for(let f=0;f<6;f++)bucketsAdd(B,f===2||f===3?roofMat:shopMat,gf,M4(x,1.8,z),gf.groups[f]);
    const aw=new THREE.PlaneGeometry(w*.8,1.3),am=new THREE.Matrix4().makeTranslation(x-side*(d/2+.55),3.05,z).multiply(new THREE.Matrix4().makeRotationY(-side*Math.PI/2)).multiply(new THREE.Matrix4().makeRotationX(-.55));bucketsAdd(B,pick(AWN),aw,am);
    const up=boxUV(d,h-3.6,w,6.4,6.4);for(let f=0;f<6;f++)bucketsAdd(B,f===2||f===3?roofMat:fm,up,M4(x,3.6+(h-3.6)/2,z),up.groups[f]);
    ledgeBits.push({geo:new THREE.BoxGeometry(d+.35,.35,w+.35),m:M4(x,h+.17,z),c:kind==='glass'?'#9aa6b2':'#bdb5a8'},{geo:new THREE.BoxGeometry(d+.2,.22,w+.2),m:M4(x,3.65,z),c:'#a59c8f'});
    if(rnd()<.5)roofBits.push({geo:new THREE.BoxGeometry(1.4,.9,1.1),m:M4(x+(rnd()-.5)*d*.5,h+.8,z+(rnd()-.5)*w*.5),c:'#c9ccd1'});
    if(kind!=='glass'&&rnd()<.35){const tx=x+(rnd()-.5)*d*.4,tz=z+(rnd()-.5)*w*.4;roofBits.push({geo:new THREE.CylinderGeometry(.9,.9,1.8,14),m:M4(tx,h+2.4,tz),c:'#8b6646'},{geo:new THREE.ConeGeometry(1,.6,14),m:M4(tx,h+3.6,tz),c:'#6e5038'});for(const a of[0,1.57,3.14,4.71])roofBits.push({geo:new THREE.CylinderGeometry(.05,.05,1.5,5),m:M4(tx+Math.cos(a)*.7,h+.9,tz+Math.sin(a)*.7),c:'#55585e'})}
    if(kind==='glass'&&rnd()<.5)roofBits.push({geo:new THREE.CylinderGeometry(.04,.06,5,6),m:M4(x,h+2.6,z),c:'#d0d3d8'});
    hits.push({x,z,w:d/2,d:w/2,h:h+.4});
    // les façades ne se touchent jamais : 25 cm entre deux immeubles, parfois une ruelle
    cur-=w+.25+(rnd()<.15?6:0)}
  bucketsMesh(B,group);
  group.add(shadowed(new THREE.Mesh(merge(ledgeBits),vcMat({roughness:.85}))));group.add(shadowed(new THREE.Mesh(merge(roofBits),vcMat({roughness:.6,metalness:.2}))));
  // mobilier urbain : lampadaires (allumés le soir), bancs, poubelles
  const bits=[],LB={};for(const s of[-1,1])for(let z=-4;z>-SEG+4;z-=18){const x=s*(ROAD_X-ROAD_W/2-WALK_W+.35);
    bits.push({geo:new THREE.CylinderGeometry(.06,.09,4.6,8),m:M4(x,2.3,z),c:'#2f3338'},{geo:new THREE.CylinderGeometry(.035,.035,1.1,6),m:M4(x+s*.5,4.55,z,0,0,Math.PI/2),c:'#2f3338'},
      {geo:new THREE.BoxGeometry(.5,.14,.28),m:M4(x+s*1.0,4.5,z),c:'#2f3338'});
    const hg=new THREE.BoxGeometry(.42,.04,.22);bucketsAdd(LB,lampMat,hg,M4(x+s*1.0,4.42,z));
    const gl=new THREE.Sprite(lampGlowMat);gl.position.set(x+s*1.0,4.38,z);gl.scale.set(1.6,1.6,1);gl.visible=false;group.add(gl);glowSprites.push(gl);
    const pl=new THREE.Mesh(poolGeo,lampPoolMat);pl.position.set(x+s*1.0,.19,z);pl.visible=false;group.add(pl);glowSprites.push(pl);
    const cn=new THREE.Mesh(coneGeo,lampConeMat);cn.position.set(x+s*1.0,4.4,z);cn.visible=false;group.add(cn);glowSprites.push(cn);
    if(Math.round(z/18)%2===0){const bx=s*(ROAD_X-ROAD_W/2-WALK_W+.55),bz=z-9;bits.push({geo:new THREE.BoxGeometry(.5,.07,1.7),m:M4(bx,.62,bz),c:'#8a5a35'},{geo:new THREE.BoxGeometry(.07,.5,1.7),m:M4(bx-s*.24,.9,bz),c:'#8a5a35'});for(const e of[-.7,.7])bits.push({geo:new THREE.BoxGeometry(.5,.6,.06),m:M4(bx,.3,bz+e),c:'#2f3338'})}
    else bits.push({geo:new THREE.CylinderGeometry(.22,.2,.8,10),m:M4(s*(ROAD_X-ROAD_W/2-WALK_W+.5),.56,z-9),c:'#3d5a3a'})}
  group.add(shadowed(new THREE.Mesh(merge(bits),vcMat({roughness:.55,metalness:.35}))));bucketsMesh(LB,group);
  return hits}
function cloneStrip(src){const g=new THREE.Group();for(const c of src.children){let n;
  if(c.isInstancedMesh){n=new THREE.InstancedMesh(c.geometry,c.material,c.count);n.instanceMatrix=c.instanceMatrix;n.instanceColor=c.instanceColor;n.castShadow=c.castShadow;n.receiveShadow=c.receiveShadow;n.customDepthMaterial=c.customDepthMaterial;n.position.copy(c.position)}
  else n=c.clone();g.add(n)}return g}
// 2 variantes de ville x 2 copies : la bande k utilise la variante k%2
const VAR=[[],[]],HITS=[];const grassMeshes=[],flowerMeshes=[];
for(let v=0;v<2;v++){const proto=cloneStrip(strip);HITS[v]=cityInto(proto,777+v*4242);VAR[v].push(proto);
  const copy=new THREE.Group();proto.children.forEach(c=>{let n;if(c.isInstancedMesh){n=new THREE.InstancedMesh(c.geometry,c.material,c.count);n.instanceMatrix=c.instanceMatrix;n.instanceColor=c.instanceColor;n.castShadow=c.castShadow;n.receiveShadow=c.receiveShadow;n.customDepthMaterial=c.customDepthMaterial}else{n=c.clone();if(c.isSprite||c.material===lampPoolMat||c.material===lampConeMat)glowSprites.push(n)}copy.add(n)});VAR[v].push(copy)}
for(const v of VAR)for(const g of v){g.visible=false;scene.add(g);g.userData.small=[];g.traverse(o=>{if(o.isInstancedMesh){o.frustumCulled=false;if(o.geometry===grass.geometry){grassMeshes.push(o);g.userData.small.push(o)}if(o.geometry===flowers.geometry){flowerMeshes.push(o);g.userData.small.push(o)}}})}
let stripBase=-1;
function updateStrips(camZ){const base=Math.max(0,Math.floor(-(camZ+60)/SEG));if(base===stripBase)return;stripBase=base;
  const used=[0,0];for(const v of VAR)for(const g of v)g.visible=false;
  for(let k=base;k<base+NSEG;k++){const v=k%2,g=VAR[v][used[v]++];g.position.z=-k*SEG;g.visible=true;for(const o of g.userData.small)o.visible=k<base+2}}
updateStrips(0);
function hitBuilding(x,y,z){if(z>0)return false;const k=Math.floor(-z/SEG),lz=z+k*SEG;
  for(const b of HITS[k%2])if(Math.abs(x-b.x)<b.w+.1&&Math.abs(lz-b.z)<b.d+.1&&y<b.h)return true;return false}
// le haut d'un immeuble sous le joueur (pour le mode Toit, etc.)
// ---------- Voitures qui roulent ----------
function carGeo(paint){const P=[{geo:new THREE.BoxGeometry(1.8,.55,4.2),m:M4(0,.55,0),c:paint},{geo:new THREE.BoxGeometry(1.62,.5,2.2),m:M4(0,1.05,-.15),c:paint},
  {geo:new THREE.BoxGeometry(1.64,.4,2.05),m:M4(0,1.06,-.15),c:'#1c2430'},{geo:new THREE.BoxGeometry(1.84,.12,4.24),m:M4(0,.3,0),c:'#2a2c30'}];
  for(const x of[-.82,.82])for(const z of[-1.35,1.35])P.push({geo:new THREE.CylinderGeometry(.34,.34,.24,14),m:M4(x,.34,z,0,0,Math.PI/2),c:'#18191c'},{geo:new THREE.CylinderGeometry(.2,.2,.26,10),m:M4(x,.34,z,0,0,Math.PI/2),c:'#b8bcc4'});
  for(const x of[-.6,.6]){P.push({geo:new THREE.BoxGeometry(.36,.14,.05),m:M4(x,.66,-2.1),c:'#fff8e0'},{geo:new THREE.BoxGeometry(.36,.14,.05),m:M4(x,.66,2.1),c:'#c0262d'})}
  return merge(P)}
const carMat=vcMat({roughness:.3,metalness:.55,envMapIntensity:1.3});
const cars=[];['#c8ccd2','#1f2328','#f1f1ee','#a3242c','#2b4f8c','#6d7378','#e2b13c','#2f6b4f','#c8ccd2','#1f2328','#f1f1ee','#a3242c','#2b4f8c','#6d7378'].forEach((p,i)=>{
  const m=shadowed(new THREE.Mesh(carGeo(p),carMat));const s=i%2?1:-1,lane=i%4<2?1:-1;m.position.set(s*ROAD_X+lane*1.55,.0,-rnd()*540);m.rotation.y=lane>0?0:Math.PI;scene.add(m);cars.push({m,v:(lane>0?-1:1)*(6+rnd()*5)})});

// ---------- Montgolfières ----------
function gores(a,b){const[c,g]=cnv(256,8);for(let i=0;i<16;i++){g.fillStyle=i%2?a:b;g.fillRect(i*16,0,16,8)}return tex(c)}
const envProfile=[];for(let i=0;i<=20;i++){const t=i/20,a=t*Math.PI;envProfile.push(new THREE.Vector2(Math.max(.4,Math.sin(a*.92+.25)*3.1*(t<.75?1:1-(t-.75)*1.6)),-t*7.2+3.6))}
envProfile.reverse();
const balloons=[];[['#d63a3a','#f4d23c'],['#1f8fc4','#f4f1ea'],['#6b3fa0','#f39c4a'],['#2e8b57','#f4f1ea'],['#e5b000','#1f6fb5']].forEach(([a,b],i)=>{const g=new THREE.Group();
  const e=shadowed(new THREE.Mesh(new THREE.LatheGeometry(envProfile,24),new THREE.MeshStandardMaterial({map:gores(a,b),roughness:.65,side:THREE.DoubleSide})),true,false);g.add(e);
  const k=new THREE.Mesh(new THREE.CylinderGeometry(.55,.45,.7,10),mat('#8a6a42',{roughness:.95}));k.position.y=-5.6;g.add(k);
  const rope=mat('#3a3530');for(const q of[0,1.57,3.14,4.71]){const r=new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,2.2,4),rope);r.position.set(Math.cos(q)*.45,-4.4,Math.sin(q)*.45);r.rotation.set(Math.sin(q)*.18,0,-Math.cos(q)*.18);g.add(r)}
  g.position.set((i%2?1:-1)*(32+rnd()*50),26+rnd()*22,-40-i*80);scene.add(g);balloons.push(g)});

// ---------- Spectateurs (personnages en 3D, animés) ----------
const SKIN=['#f2d0b1','#e0b088','#c68c5e','#8d5a3b','#5e3a25','#f5d9c0'],HAIR=['#2a1c14','#5a3a22','#b8893f','#e2c06e','#151515','#8a4a2b','#c9c9c9'];
const TOPS=['#d94a4a','#2f6fb3','#f2c14e','#3f9b6b','#efefef','#7b4fa3','#ef7f3c','#2b2f3a','#e06e9b'],PANTS=['#2b3a55','#3a3a3a','#6b5a45','#1f2a44','#8a8f99','#4a5a3a'];
const NV=10,variants=[];
for(let v=0;v<NV;v++){const sk=pick(SKIN),hr=pick(HAIR),tp=TOPS[v%TOPS.length],pn=pick(PANTS),fem=v%2===1,P=[];
  for(const x of[-.11,.11]){P.push({geo:new THREE.CylinderGeometry(.075,.06,.82,8),m:M4(x,.47,0),c:pn},{geo:new THREE.BoxGeometry(.13,.09,.27),m:M4(x,.045,-.05),c:'#2a2624'})}
  if(fem&&v%4===1)P.push({geo:new THREE.CylinderGeometry(.17,.27,.45,12),m:M4(0,.82,0),c:tp});
  P.push({geo:new THREE.CylinderGeometry(.2,.16,.62,12),m:M4(0,1.18,0,0,0,0,1,1,.72),c:tp},{geo:new THREE.SphereGeometry(.2,12,8,0,Math.PI*2,0,Math.PI/2),m:M4(0,1.48,0,0,0,0,1,.45,.72),c:tp},
    {geo:new THREE.CylinderGeometry(.055,.06,.1,8),m:M4(0,1.57,0),c:sk},{geo:new THREE.SphereGeometry(.115,16,12),m:M4(0,1.71,0,0,0,0,.92,1.08,1),c:sk},
    {geo:new THREE.SphereGeometry(.125,16,10,0,Math.PI*2,0,Math.PI*.55),m:M4(0,1.735,.012,-.25,0,0,.95,1.05,1.02),c:hr});
  if(fem&&v%3!==0)P.push({geo:new THREE.CylinderGeometry(.11,.09,.3,10,1,true),m:M4(0,1.6,.04),c:hr});
  for(const x of[-.042,.042])P.push({geo:new THREE.SphereGeometry(.014,6,4),m:M4(x,1.73,-.103),c:'#1b1b1b'});
  P.push({geo:new THREE.SphereGeometry(.018,6,4),m:M4(0,1.69,-.112),c:sk});
  if(v%5===2)P.push({geo:new THREE.CylinderGeometry(.13,.13,.07,14),m:M4(0,1.83,0),c:pick(TOPS)},{geo:new THREE.BoxGeometry(.2,.02,.14),m:M4(0,1.8,-.14),c:'#22252b'});
  const arm=merge([{geo:new THREE.CylinderGeometry(.055,.045,.56,8),m:M4(0,-.28,0),c:tp},{geo:new THREE.SphereGeometry(.05,8,6),m:M4(0,-.6,0),c:sk}]);
  variants.push({body:merge(P),arm})}
const pMat=vcMat({roughness:.75});
const people=[];const PN=170,PSPAN=600;
for(let i=0;i<PN;i++){const s=rnd()<.5?-1:1,z=i<26?-3-rnd()*20:-12-rnd()*PSPAN;let x=s*(3.8+rnd()*4.6);if(z<-12&&rnd()<.45)x=s*(ROAD_X-ROAD_W/2-WALK_W*.5+(rnd()-.5)*1.6);
  people.push({v:i%NV,x,z,fixed:i<26,y:groundH(x,z)+(Math.abs(x)>ROAD_X-ROAD_W/2-WALK_W?.16:0),yaw:rnd()*6.3,ph:rnd()*6.3,shock:0,look:0,sc:.92+rnd()*.16})}
const pMesh=variants.map((V,vi)=>{const n=people.filter(p=>p.v===vi).length;const b=new THREE.InstancedMesh(V.body,pMat,n),l=new THREE.InstancedMesh(V.arm,pMat,n),r=new THREE.InstancedMesh(V.arm,pMat,n);
  for(const m of[b,l,r]){m.frustumCulled=false;m.castShadow=true;m.receiveShadow=true;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(m)}return{b,l,r}});
{const idx=new Array(NV).fill(0);people.forEach(p=>{p.k=idx[p.v]++})}
const shockTex=(()=>{const[c,g]=cnv(64);g.font='56px "Lilita One", sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=10;g.strokeStyle='#1d1442';g.strokeText('!',32,34);g.fillStyle='#ffd400';g.fillText('!',32,34);return new THREE.CanvasTexture(c)})();
const bangs=[];for(let i=0;i<6;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:shockTex,depthWrite:false}));s.scale.set(.55,.55,1);s.visible=false;scene.add(s);bangs.push(s)}
const _o=new THREE.Object3D(),_q=new THREE.Object3D();
function updPeople(dt,S,flying,t){let bi=0;const cz=camera.position.z;
  for(const p of people){if(!p.fixed){if(p.z>cz+25)p.z-=PSPAN;else if(p.z<cz-PSPAN+25)p.z+=PSPAN}const dx=S.x-p.x,dz=S.z-p.z,d=Math.hypot(dx,dz);
    if(d<70){const ty=Math.atan2(-dx,-dz);let da=ty-p.yaw;da=Math.atan2(Math.sin(da),Math.cos(da));p.yaw+=da*Math.min(1,dt*3)}
    if(flying&&d<7&&S.y-p.y<6&&p.shock<=0)p.shock=1.8;
    p.look+=((flying&&d<30?1:0)-p.look)*Math.min(1,dt*3);
    let jump=0,raise=.08+Math.sin(t*1.3+p.ph)*.04,raiseR=raise;
    if(p.shock>0){p.shock-=dt;jump=Math.abs(Math.sin(p.shock*8))*.28;raise=2.6+Math.sin(t*14+p.ph)*.25;raiseR=2.6+Math.cos(t*14+p.ph)*.25;if(bi<bangs.length){const b=bangs[bi++];b.visible=true;b.position.set(p.x,p.y+2.35*p.sc+jump,p.z)}}
    else if(p.look>.05){raiseR=raise+p.look*1.9}
    const M=pMesh[p.v];_o.position.set(p.x,p.y+jump,p.z);_o.rotation.set(0,p.yaw,0);_o.scale.setScalar(p.sc);_o.updateMatrix();M.b.setMatrixAt(p.k,_o.matrix);
    for(const[side,mesh,rz]of[[-1,M.l,raise],[1,M.r,raiseR]]){_q.position.set(side*.25,1.43,0);_q.rotation.set(-rz*.35,0,side*rz*.9);_q.updateMatrix();_q.matrix.premultiply(_o.matrix);mesh.setMatrixAt(p.k,_q.matrix)}}
  for(;bi<bangs.length;bi++)bangs[bi].visible=false;
  pMesh.forEach(M=>{M.b.instanceMatrix.needsUpdate=M.l.instanceMatrix.needsUpdate=M.r.instanceMatrix.needsUpdate=true});
  for(const c of cars){const p=c.m.position;p.z+=c.v*dt;if(p.z<cz-500)p.z+=540;if(p.z>cz+40)p.z-=540}
  balloons.forEach((b,i)=>{b.position.y+=Math.sin(t*.4+i)*.004;b.rotation.y+=dt*.03;if(b.position.z>cz+60)b.position.z-=400});
  clouds.forEach((c,i)=>{c.position.x+=dt*(.5+i%3*.25);if(c.position.x>320)c.position.x-=640;if(c.position.z>cz+120)c.position.z-=720})}

let Q=QUAL[Settings.get('quality')]||QUAL.med;
function applyQuality(){Q=QUAL[Settings.get('quality')]||QUAL.med;renderer.setPixelRatio(Math.min(devicePixelRatio,Q.pr));
  renderer.shadowMap.enabled=Q.shadow>0;sun.castShadow=Q.shadow>0;if(Q.shadow){sun.shadow.mapSize.set(Q.shadow,Q.shadow);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
  scene.traverse(o=>{if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.needsUpdate=true)}});
  grassMeshes.forEach(g=>g.count=Math.min(GR_MAX,Q.grass));flowerMeshes.forEach(f=>f.count=Q.grass?FL_N:0);resize()}
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
addEventListener('resize',resize);
Settings.on(k=>{if(k==='quality')applyQuality()});
applyQuality();
function render(focus){if(focus){sun.target.position.set(focus.x,0,focus.z);sun.position.copy(sun.target.position).addScaledVector(SUN_DIR,70)}
  const cz=camera.position.z;placeGround(cz);updateStrips(cz);updMarks(cz);sky.position.copy(camera.position);renderer.render(scene,camera)}
const glowTex=(()=>{const[c,g]=cnv(64);const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.35,'rgba(255,255,255,.45)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
return{glowTex,renderer,scene,camera,C,mat,shadowed,hill,groundH,label,arc,hitBuilding,setTime,get time(){return curTime},updPeople,render,resize,makeEnv}
})();
