// ---------- Matériaux par ligue et avion 3D construit à partir du pliage ----------
const Plane3D=(()=>{
const {C,mat,shadowed}=World;
const SC=1/380;
// Un matériau par ligue : il change le look, l'épaisseur, et le comportement en vol (voir MATS[].fly)
const MATS=[
 {id:'paper',name:'Feuille A4',short:'Papier',desc:'Légère et facile à plier.',thick:.0012,rough:.86,metal:0,cc:0,bump:.6,rim:'#f2efe6',fly:'Base'},
 {id:'glossy',name:'Papier glacé 160 g',short:'Papier glacé',desc:'Plus rigide et lisse : il glisse mieux dans l’air.',thick:.0018,rough:.38,metal:0,cc:.8,bump:.25,rim:'#ffffff',fly:'Planée +15 %'},
 {id:'card',name:'Carton ondulé',short:'Carton',desc:'Épais et solide : il garde sa forme dans le vent.',thick:.0065,rough:.95,metal:0,cc:0,bump:1.2,rim:'#c49660',fly:'Planée +32 %, moins secoué par le vent'},
 {id:'canvas',name:'Toile sur cadre alu',short:'Toile & Alu',desc:'Toile tendue sur un cadre en aluminium.',thick:.0024,rough:.9,metal:0,cc:0,bump:1,rim:'#cfd6e2',frame:true,fly:'Planée +52 %'},
 {id:'alu',name:'Tôle d’aluminium rivetée',short:'Aluminium',desc:'Du vrai métal d’avion, rapide et stable.',thick:.0028,rough:.3,metal:.9,cc:0,bump:.5,rim:'#dfe4ec',fly:'Planée +78 %'},
 {id:'carbon',name:'Fibre de carbone',short:'Carbone',desc:'Ultra léger, ultra rigide, avec réacteur.',thick:.0024,rough:.32,metal:.3,cc:1,bump:.4,rim:'#2a2d36',fly:'Planée ×2,15'}];
const COLORS=[{id:'white',name:'Blanc',c:'#fbfaf6',lg:0},{id:'cream',name:'Crème',c:'#fff0cc',lg:0},{id:'sky',name:'Ciel',c:'#bfe6ff',lg:0},{id:'pink',name:'Rose',c:'#ffc9de',lg:1},{id:'mint',name:'Menthe',c:'#c6f3d6',lg:1},
  {id:'lemon',name:'Citron',c:'#fff29b',lg:2},{id:'lilac',name:'Lilas',c:'#ddd0ff',lg:3},{id:'night',name:'Nuit',c:'#2b3163',lg:4},{id:'gold',name:'Or',c:'#f2c94c',lg:5}];
const PATTERNS=[{id:'plain',name:'Uni',lg:0},{id:'lines',name:'Cahier',lg:0},{id:'stripes',name:'Rayures',lg:1},{id:'dots',name:'Pois',lg:2},{id:'checks',name:'Damier',lg:3},{id:'flames',name:'Flammes',lg:4},{id:'bolt',name:'Éclair',lg:5},{id:'stars',name:'Étoiles',lg:5},{id:'holo',name:'Holographique',lg:9,excl:true}];
const W=400,H=560,HW=W/2;
function pattern(g,st,dark){const P=st.pattern,acc=dark?'#ffd400':st.color==='pink'?'#ff3d7f':'#ff4f8b',acc2=dark?'#22d3ee':'#2bb7d6';let sd=7;const r=()=>{sd=(sd*16807)%2147483647;return sd/2147483647};
  g.lineCap='round';g.lineJoin='round';
  if(P==='lines'){g.strokeStyle=dark?'rgba(150,180,255,.5)':'rgba(90,140,220,.45)';g.lineWidth=2;for(let y=40;y<H;y+=24){g.beginPath();g.moveTo(0,y);g.lineTo(HW,y);g.stroke()}g.strokeStyle='rgba(230,60,90,.55)';g.beginPath();g.moveTo(34,0);g.lineTo(34,H);g.stroke()}
  if(P==='stripes'){g.fillStyle=acc;for(let i=-H;i<W;i+=56){g.beginPath();g.moveTo(i,H);g.lineTo(i+22,H);g.lineTo(i+22+H*.6,0);g.lineTo(i+H*.6,0);g.fill()}}
  if(P==='dots'){g.fillStyle=acc2;for(let y=20;y<H;y+=40)for(let x=(y/40%2)*20+10;x<HW;x+=40){g.beginPath();g.arc(x,y,8,0,7);g.fill()}}
  if(P==='checks'){g.fillStyle=dark?'rgba(255,255,255,.14)':'rgba(29,20,66,.12)';for(let y=0;y<H;y+=40)for(let x=0;x<HW;x+=40)if((x+y)/40%2===0)g.fillRect(x,y,40,40)}
  if(P==='flames'){for(const[cl,s]of[['#ff3d00',1],['#ff9a1a',.72],['#ffd400',.45]]){g.fillStyle=cl;g.beginPath();g.moveTo(0,H);for(let x=0;x<=HW;x+=25){const top=H-(150+((x/25)%2?60:140)*s+r()*30)*s;g.quadraticCurveTo(x+6,H-60*s,x+12,top);g.quadraticCurveTo(x+18,H-80*s,x+25,H-40*s)}g.lineTo(HW,H);g.fill()}}
  if(P==='bolt'){g.fillStyle=acc;g.strokeStyle='#1d1442';g.lineWidth=4;g.beginPath();g.moveTo(10,200);g.lineTo(120,240);g.lineTo(90,270);g.lineTo(200,320);g.lineTo(200,350);g.lineTo(70,300);g.lineTo(100,272);g.lineTo(10,232);g.closePath();g.fill();g.stroke()}
  if(P==='holo'){const gr=g.createLinearGradient(0,0,HW,H);['#ff7ad9','#ffd36e','#8dffb0','#79d7ff','#b48bff','#ff7ad9'].forEach((c,i)=>gr.addColorStop(i/5,c));g.globalAlpha=.6;g.fillStyle=gr;g.fillRect(0,0,HW,H);g.globalAlpha=1;g.fillStyle='rgba(255,255,255,.9)';for(let i=0;i<60;i++){const x=r()*HW,y=r()*H,s=2+r()*5;g.beginPath();g.moveTo(x,y-s);g.lineTo(x+s*.3,y);g.lineTo(x,y+s);g.lineTo(x-s*.3,y);g.fill();g.beginPath();g.moveTo(x-s,y);g.lineTo(x,y+s*.3);g.lineTo(x+s,y);g.lineTo(x,y-s*.3);g.fill()}}
  if(P==='stars'){g.fillStyle=dark?'#ffd400':'#f2b705';for(let i=0;i<26;i++){const x=r()*HW,y=r()*H,s=6+r()*12;g.beginPath();for(let k=0;k<10;k++){const a=k*Math.PI/5-Math.PI/2,rr=k%2?s*.45:s;g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}g.fill()}}}
// texture de surface (couleur) + relief (bump) pour un matériau donné ; la moitié est dessinée puis miroir
const cache={};
function surface(st,lg){lg=Math.max(0,Math.min(5,lg|0));const key=st.color+'/'+st.pattern+'/'+lg;if(cache[key])return cache[key];
  const m=MATS[lg],col=(COLORS.find(c=>c.id===st.color)||COLORS[0]).c,dark=st.color==='night';
  const h=document.createElement('canvas');h.width=HW;h.height=H;const g=h.getContext('2d');
  const b=document.createElement('canvas');b.width=HW;b.height=H;const bg=b.getContext('2d');bg.fillStyle='#808080';bg.fillRect(0,0,HW,H);
  let sd=11;const r=()=>{sd=(sd*16807)%2147483647;return sd/2147483647};
  const grain=(n,a,dk)=>{for(let i=0;i<n;i++){g.fillStyle=`rgba(${dk?'255,255,255':'60,50,30'},${a*(.4+r())})`;g.fillRect(r()*HW,r()*H,1+r()*2,1)}};
  if(m.id==='paper'||m.id==='glossy'){g.fillStyle=col;g.fillRect(0,0,HW,H);pattern(g,st,dark);grain(m.id==='paper'?2600:900,.04,dark);
    for(let i=0;i<5000;i++){const v=110+r()*36;bg.fillStyle=`rgb(${v},${v},${v})`;bg.fillRect(r()*HW,r()*H,1+r()*2,1)}}
  if(m.id==='card'){g.fillStyle='#c79b66';g.fillRect(0,0,HW,H);for(let i=0;i<6000;i++){const v=r();g.fillStyle=v<.5?'rgba(120,80,40,.12)':'rgba(240,210,160,.12)';g.fillRect(r()*HW,r()*H,1+r()*3,1)}
    if(st.color!=='white'){g.globalAlpha=.78;g.fillStyle=col;g.fillRect(0,0,HW,H);g.globalAlpha=1}
    g.globalAlpha=.85;pattern(g,st,dark);g.globalAlpha=1;
    for(let x=0;x<HW;x+=6){g.fillStyle='rgba(70,40,10,.07)';g.fillRect(x,0,2,H)}
    for(let x=0;x<HW;x+=6){const gr=bg.createLinearGradient(x,0,x+6,0);gr.addColorStop(0,'#5a5a5a');gr.addColorStop(.5,'#b0b0b0');gr.addColorStop(1,'#5a5a5a');bg.fillStyle=gr;bg.fillRect(x,0,6,H)}}
  if(m.id==='canvas'){g.fillStyle=col;g.fillRect(0,0,HW,H);g.globalAlpha=.9;pattern(g,st,dark);g.globalAlpha=1;
    for(let y=0;y<H;y+=3){g.fillStyle='rgba(0,0,0,.05)';g.fillRect(0,y,HW,1)}for(let x=0;x<HW;x+=3){g.fillStyle='rgba(255,255,255,.06)';g.fillRect(x,0,1,H)}
    for(let y=0;y<H;y+=3)for(let x=(y/3%2)*3;x<HW;x+=6){bg.fillStyle='#b4b4b4';bg.fillRect(x,y,3,2)}
    g.strokeStyle='rgba(60,60,70,.45)';g.lineWidth=2;g.setLineDash([3,5]);for(const y of[60,200,340,480]){g.beginPath();g.moveTo(0,y);g.lineTo(HW,y);g.stroke()}g.setLineDash([])}
  if(m.id==='alu'){const gr=g.createLinearGradient(0,0,HW,H);gr.addColorStop(0,'#c9ced6');gr.addColorStop(.5,'#eef1f5');gr.addColorStop(1,'#b8bec8');g.fillStyle=gr;g.fillRect(0,0,HW,H);
    for(let i=0;i<3000;i++){g.fillStyle=`rgba(${r()<.5?'255,255,255':'90,95,105'},.08)`;g.fillRect(r()*HW,r()*H,8+r()*30,1)}
    if(st.color!=='white'){g.globalAlpha=.72;g.fillStyle=col;g.fillRect(0,0,HW,H);g.globalAlpha=1}
    g.globalAlpha=.9;pattern(g,st,dark);g.globalAlpha=1;
    for(let i=0;i<3000;i++){const v=118+r()*20;bg.fillStyle=`rgb(${v},${v},${v})`;bg.fillRect(r()*HW,r()*H,10+r()*30,1)}
    const panels=[0,140,280,420,560],cols=[0,100,200];
    g.strokeStyle='rgba(40,45,55,.55)';g.lineWidth=1.6;bg.strokeStyle='#3a3a3a';bg.lineWidth=2;
    for(const y of panels){g.beginPath();g.moveTo(0,y);g.lineTo(HW,y);g.stroke();bg.beginPath();bg.moveTo(0,y);bg.lineTo(HW,y);bg.stroke()}
    for(const x of cols){g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke();bg.beginPath();bg.moveTo(x,0);bg.lineTo(x,H);bg.stroke()}
    for(const y of panels)for(let x=6;x<HW;x+=12){for(const dy of[-5,5]){g.fillStyle='rgba(60,65,75,.6)';g.beginPath();g.arc(x,y+dy,1.6,0,7);g.fill();bg.fillStyle='#e0e0e0';bg.beginPath();bg.arc(x,y+dy,1.8,0,7);bg.fill()}}}
  if(m.id==='carbon'){g.fillStyle='#1b1d23';g.fillRect(0,0,HW,H);for(let y=0;y<H;y+=8)for(let x=0;x<HW;x+=8){const o=((x+y)/8)%2;const gr=o?g.createLinearGradient(x,y,x+8,y):g.createLinearGradient(x,y,x,y+8);gr.addColorStop(0,'#15171c');gr.addColorStop(.5,'#3a3f4a');gr.addColorStop(1,'#15171c');g.fillStyle=gr;g.fillRect(x,y,8,8);bg.fillStyle=o?'#9a9a9a':'#6a6a6a';bg.fillRect(x,y,8,8)}
    if(st.color!=='white'&&st.color!=='night'){g.fillStyle=col;g.globalAlpha=.9;g.fillRect(0,H-60,HW,14);g.fillRect(0,40,HW,6);g.globalAlpha=1}
    g.globalAlpha=.75;pattern(g,{color:'night',pattern:st.pattern},true);g.globalAlpha=1}
  const mk=(src,srgb)=>{const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.drawImage(src,0,0);x.save();x.translate(W,0);x.scale(-1,1);x.drawImage(src,0,0);x.restore();const t=new THREE.CanvasTexture(c);if(srgb)t.encoding=THREE.sRGBEncoding;t.anisotropy=8;return[c,t]};
  const[c,tex]=mk(h,true),[,bump]=mk(b,false);
  return cache[key]={canvas:c,tex,bump,url:c.toDataURL('image/jpeg',.88)}}
// ---------- Géométrie de l'avion ----------
const area2=P=>{let a=0,u=0;for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length];a+=p[0]*q[1]-q[0]*p[1];u+=p[2]*q[3]-q[2]*p[3]}return[a,u]};
function inside(P,x,y){let s=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];const c=(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);if(Math.abs(c)<1e-6)continue;const sg=Math.sign(c);if(!s)s=sg;else if(s!==sg)return false}return true}
const lerp4=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
// découpe un triangle en petits triangles pour que les courbures se voient
function subdiv(a,b,c,out,max){const d=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);const ab=d(a,b),bc=d(b,c),ca=d(c,a),m=Math.max(ab,bc,ca);
  if(m<=max){out.push(a,b,c);return}
  if(m===ab){const n=lerp4(a,b,.5);subdiv(a,n,c,out,max);subdiv(n,b,c,out,max)}else if(m===bc){const n=lerp4(b,c,.5);subdiv(a,b,n,out,max);subdiv(a,n,c,out,max)}else{const n=lerp4(c,a,.5);subdiv(a,b,n,out,max);subdiv(n,b,c,out,max)}}
function build(layers,K,p,lg,opts){
  // nettoie les couches : points en double et couches sans surface (elles créent des scintillements)
  layers=layers.map(P=>P.filter((q,i)=>{const r=P[(i+P.length-1)%P.length];return Math.hypot(q[0]-r[0],q[1]-r[1])>.05})).filter(P=>P.length>2&&Math.abs(area2(P)[0])>1);const m=MATS[lg],o=opts||{},w=o.winglet||0,fl=o.flap||0,dh=.12+.35*(o.dih||0);
  const r0=w>0?p.span*(1-.32*w):1e9,trail=p.tail-30,GAP=.006,th=m.thick,sep=Math.max(.003,Math.min(th,.004)),stiff=m.id==='paper'?1:m.id==='glossy'?.6:m.id==='card'?.2:0;
  let maxD=1;for(const L of layers)for(const q of L)maxD=Math.max(maxD,q[0]-K);
  // niveau d'empilement : combien de couches dessous se trouvent sous cette couche
  // deux couches se chevauchent-elles ? (intersection de polygones convexes)
  const overlap=(A,Bp)=>{const sg=Math.sign(area2(Bp)[0])||1;let P=A;for(let k=0;k<Bp.length&&P.length>2;k++){const p=Bp[k],q=Bp[(k+1)%Bp.length];P=clip(P,v=>sg*((q[0]-p[0])*(v[1]-p[1])-(q[1]-p[1])*(v[0]-p[0])))}return P.length>2&&Math.abs(area2(P)[0])>4};
  const lvl=[];layers.forEach((L,i)=>{let v=0;for(let j=0;j<i;j++)if(lvl[j]+1>v&&overlap(L,layers[j]))v=lvl[j]+1;lvl.push(v)});
  const pt=(q,sd,lv)=>{const x=q[0],y=q[1],Z=(y-p.ycm)*SC;
    if(x>=K){const dep=(x-K)*SC,f=1-(x-K)/maxD;return[sd*(GAP*f+.0005+lv*sep),-dep,Z]}
    const r=K-x;let X,Y;const rr=Math.min(r,r0)*SC;X=GAP+rr;Y=rr*dh-.06*stiff*rr*rr/(.3);if(r>r0){const e=(r-r0)*SC;X+=e*.12;Y+=e*.95}
    Y+=lv*sep+Math.max(0,y-trail)*SC*fl*.5;
    // le papier se tord un peu vers l'arrière des ailes
    Y+=stiff*.012*Math.max(0,(y-p.ycm)/280)*rr/.26;
    return[sd*X,Y,Z]};
  const pos=[],uv=[],col=[],rim=[],rimN=[],lines=[];
  const UV=(q,sd)=>[(sd<0?q[2]:200-q[2])/200,1-q[3]/280];
  layers.forEach((L0,i)=>{const lv=lvl[i],[a,u]=area2(L0),flip=Math.sign(a)!==Math.sign(u),shade=flip?.9:1,top=1-Math.min(.12,lv*.03);
    // découpe en aile / quille, et en bout d'aile relevé (winglet)
    const wing=clip(L0,q=>K-q[0]),keel=clip(L0,q=>q[0]-K);
    const parts=[];if(r0<1e8){const a1=clip(wing,q=>q[0]-(K-r0)),a2=clip(wing,q=>(K-r0)-q[0]);if(a1.length>2)parts.push(a1);if(a2.length>2)parts.push(a2)}else if(wing.length>2)parts.push(wing);
    if(keel.length>2)parts.push(keel);
    for(const sd of[-1,1]){for(const P of parts){const tri=[];for(let j=1;j<P.length-1;j++)subdiv(P[0],P[j],P[j+1],tri,22);
        for(const q of tri){pos.push(...pt(q,sd,lv));uv.push(...UV(q,sd));const k=shade*top;col.push(k,k,k)}}
      // tranche du papier (épaisseur) et lignes de pli, sauf le long de la quille et de l'arête du bas
      for(let j=0;j<L0.length;j++){const A=L0[j],B=L0[(j+1)%L0.length];const onSpine=A[0]>99.5&&B[0]>99.5;if(onSpine)continue;
        const n=Math.max(1,Math.ceil(Math.hypot(B[0]-A[0],B[1]-A[1])/18));
        for(let s=0;s<n;s++){const q0=lerp4(A,B,s/n),q1=lerp4(A,B,(s+1)/n);const t0=pt(q0,sd,lv),t1=pt(q1,sd,lv),b0=pt(q0,sd,lv-th/sep),b1=pt(q1,sd,lv-th/sep);
          rim.push(...t0,...b0,...t1,...t1,...b0,...b1);lines.push(...t0,...t1)}}}});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();
  const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.Float32BufferAttribute(rim,3));rg.computeVertexNormals();
  const lgm=new THREE.BufferGeometry();lgm.setAttribute('position',new THREE.Float32BufferAttribute(lines,3));
  return{g,rg,lgm,pt,lvl}}
const matCache={};
function surfMat(st,lg){const k=st.color+'/'+st.pattern+'/'+lg;if(matCache[k])return matCache[k];const m=MATS[lg],s=surface(st,lg);
  const P={map:s.tex,bumpMap:s.bump,bumpScale:m.bump*.004,roughness:m.rough,metalness:m.metal,side:THREE.DoubleSide,vertexColors:true,envMapIntensity:m.metal>.5?1.2:.8};
  return matCache[k]=m.cc?new THREE.MeshPhysicalMaterial(Object.assign(P,{clearcoat:m.cc,clearcoatRoughness:.12})):new THREE.MeshStandardMaterial(P)}
function planeGroup(layers,K,p,st,lg){lg=Math.max(0,Math.min(5,lg|0));const grp=new THREE.Group(),m=MATS[lg],o=p.opts||{};
  const B=build(layers,K,p,lg,o);
  grp.add(shadowed(new THREE.Mesh(B.g,surfMat(st,lg)),true,false));
  grp.add(shadowed(new THREE.Mesh(B.rg,mat(m.rim,{side:THREE.DoubleSide,roughness:m.metal?.35:.9,metalness:m.metal})),false,false));
  grp.add(new THREE.LineSegments(B.lgm,new THREE.LineBasicMaterial({color:m.metal?0x3a3f4a:0x5a5040,transparent:true,opacity:m.id==='paper'||m.id==='glossy'?.35:.5})));
  // cadre en tubes d'alu pour la toile : bord d'attaque et bout des ailes
  if(m.frame){const tm=mat('#d5dbe4',{metalness:.9,roughness:.3});const L=layers[0];
    for(const sd of[-1,1])for(let j=0;j<L.length;j++){const A=L[j],Bq=L[(j+1)%L.length];if(A[0]>K-1&&Bq[0]>K-1)continue;
      const pts=[];for(let s=0;s<=6;s++)pts.push(new THREE.Vector3(...B.pt(lerp4(A,Bq,s/6),sd,-.5)));
      grp.add(shadowed(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),10,.0045,6),tm),true,false))}}
  if(o.nose>0){const c=new THREE.Mesh(new THREE.TorusGeometry(.025+.02*o.nose,.0045,8,20),mat('#c9d1e3',{metalness:.95,roughness:.2}));c.position.set(0,-.012,(p.nose-p.ycm)*SC+.035);c.rotation.y=Math.PI/2;grp.add(c)}
  if(o.engine||lg===5){const en=new THREE.Group();const body=shadowed(new THREE.Mesh(new THREE.CylinderGeometry(.026,.036,.2,20),mat('#3b3f55',{metalness:.8,roughness:.3})));body.rotation.x=Math.PI/2;en.add(body);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.03,.006,8,20),mat('#c9d1e3',{metalness:.95,roughness:.2}));ring.position.z=-.1;en.add(ring);
    const glow=new THREE.Mesh(new THREE.CircleGeometry(.024,20),new THREE.MeshBasicMaterial({color:C('#7fe0ff')}));glow.position.z=.101;en.add(glow);
    en.position.set(0,-.045,(p.tail-p.ycm)*SC-.13);grp.add(en)}
  return grp}
return{MATS,COLORS,PATTERNS,surface,planeGroup,SC}
})();
