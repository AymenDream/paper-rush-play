{
const {renderer,scene,camera,C,mat,shadowed,groundH,hill,label,arc,glowTex}=World;
// ---------- Outils ----------
const G=9.81,LAUNCH_H=1.75,SC=1/380;
const $=i=>document.getElementById(i);
const fmt=n=>n.toFixed(1).replace('.',',');
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const store={get(k,d){try{const v=localStorage.getItem('zak.'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('zak.'+k,JSON.stringify(v))}catch(e){}}};
let best=store.get('bestFree',0),design=store.get('design',null),plane=null,gameMode=store.get('mode','career'),trainWind=store.get('trainWind','random');
if(design){design.layers=upgradeLayers(design.layers);design.style=design.style||{color:'white',pattern:'lines'}}
// ce que le joueur utilisait déjà avant la boutique lui reste acquis
if(design&&design.style){Meta.give('c',design.style.color);Meta.give('p',design.style.pattern)}
const buzz=ms=>{try{if(navigator.vibrate)navigator.vibrate(ms)}catch(e){}};
function pop(txt,c='y',y){const d=document.createElement('div');d.className='pop out '+c;d.textContent=txt;if(y)d.style.top=y;$('pops').appendChild(d);setTimeout(()=>d.remove(),1000)}
const fx=$('fx'),fg=fx.getContext('2d');let conf=[];
function confetti(n=140){const w=innerWidth;for(let i=0;i<n;i++)conf.push({x:w/2,y:innerHeight*.35,vx:(Math.random()-.5)*900,vy:-Math.random()*900-200,r:Math.random()*6,s:6+Math.random()*8,c:['#ffd400','#ff3d7f','#22d3ee','#7dff4d','#8b5cff'][i%5],life:2.2})}
function drawFx(dt){if(!conf.length){if(fx._d){fg.clearRect(0,0,fx.width,fx.height);fx._d=0}return}fx._d=1;
  if(fx.width!==innerWidth){fx.width=innerWidth;fx.height=innerHeight}fg.clearRect(0,0,fx.width,fx.height);
  conf=conf.filter(p=>(p.life-=dt)>0);for(const p of conf){p.vy+=1400*dt;p.vx*=.99;p.x+=p.vx*dt;p.y+=p.vy*dt;p.r+=dt*8;fg.save();fg.translate(p.x,p.y);fg.rotate(p.r);fg.fillStyle=p.c;fg.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);fg.restore()}}
let seed=1;const srand=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646};let R=Math.random;
const lockSvg='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3" fill="#ffd400" stroke="#1d1442" stroke-width="2.4"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="#1d1442" stroke-width="2.4"/></svg>';

// ---------- Matériaux, couleurs, motifs (plane3d.js) ----------
const {MATS,COLORS,PATTERNS,planeGroup}=Plane3D;
// matériau utilisé : celui de la ligue en Carrière, sinon le meilleur débloqué (ou celui choisi)
const maxLg=()=>Settings.get('unlockAll')?5:League.max;
function matLg(){if(gameMode==='career'&&!Settings.get('unlockAll'))return League.idx;const m=store.get('mat',null);return m==null||m>maxLg()?maxLg():m}
const paperCanvas=(st,lg=matLg())=>Plane3D.surface(st,lg);

// ---------- Atelier ----------
let FL=[HALF],hist=[],keelX=82,opts={},style={color:'white',pattern:'lines'},tab='fold',drag=null,cells=null,curStats=null,planId='free',planStep=0,anim=null;
// Techniques de pliage : une nouvelle par ligue (elles se voient sur la feuille et sur l'avion 3D)
const TUNES=[{k:'winglet',name:'Pli des bouts d’ailes',lg:1,min:0,max:1,desc:'Relève les bouts d’ailes (winglets) : plus stable, vire mieux'},
  {k:'flap',name:'Pli du bord de fuite',lg:2,min:-1,max:1,desc:'Ailerons : relevés, le nez monte · baissés, il pique'},
  {k:'nose',name:'Nez lesté',lg:3,min:0,max:1,desc:'Un clip au nez : plus rapide et plus stable'},
  {k:'dih',name:'Ailes en V',lg:4,min:0,max:1,desc:'Dièdre : très stable, mais vire moins'},
  {k:'engine',name:'Réacteur',lg:5,min:0,max:1,step:1,desc:'Poussée continue pendant tout le vol'}];
const maxF=()=>Math.min(10,5+maxLg());
const sheet=$('sheet');
const pstr=ps=>ps.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
function svgPt(e){const pt=sheet.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const p=pt.matrixTransform(sheet.getScreenCTM().inverse());return[p.x>SPINE?2*SPINE-p.x:p.x,p.y]}
function corners(L=FL){const out=[];for(const P of L)for(const v of P)if(!out.some(o=>Math.hypot(o[0]-v[0],o[1]-v[1])<2))out.push(v);return out}
function nearVert(p,r,skip){let b=null,bd=r;for(const v of corners()){if(skip&&Math.hypot(v[0]-skip[0],v[1]-skip[1])<1)continue;const d=Math.hypot(v[0]-p[0],v[1]-p[1]);if(d<bd){bd=d;b=v}}return b&&[b[0],b[1]]}
function nearEdge(p,r){let b=null,bd=r;for(const L of FL)for(let i=0;i<L.length;i++){const a=L[i],c=L[(i+1)%L.length],dx=c[0]-a[0],dy=c[1]-a[1],l2=dx*dx+dy*dy||1;
  const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l2)),q=[a[0]+t*dx,a[1]+t*dy],d=Math.hypot(q[0]-p[0],q[1]-p[1]);if(d<bd&&q[0]<SPINE-1){bd=d;b=q}}return b}
const plan=()=>PLANS.find(p=>p.id===planId)||PLANS[0];
const planNext=()=>plan().steps[planStep];
function snapTarget(p0,p){const st=planNext();
  if(st&&Math.hypot(p0[0]-st[0][0],p0[1]-st[0][1])<1&&Math.hypot(p[0]-st[1][0],p[1]-st[1][1])<45)return{p1:st[1].slice(),piv:null,plan:true};
  let piv=null;const v=nearVert(p,11,p0);if(v)return{p1:v,piv:null};
  const dx=p[0]-p0[0],dy=p[1]-p0[1],l=Math.hypot(dx,dy);if(l<6)return{p1:p,piv:null};
  const n=[dx/l,dy/l],m=[(p0[0]+p[0])/2,(p0[1]+p[1])/2];let bd=9;
  for(const c of corners()){if(Math.hypot(c[0]-p0[0],c[1]-p0[1])<2)continue;const d=Math.abs((c[0]-m[0])*n[0]+(c[1]-m[1])*n[1]);if(d<bd){bd=d;piv=c}}
  const nearSpine=Math.abs(p[0]-SPINE)<12;
  if(piv){const r=Math.hypot(p0[0]-piv[0],p0[1]-piv[1]);
    if(nearSpine&&Math.abs(SPINE-piv[0])<=r){const h=Math.sqrt(r*r-(SPINE-piv[0])**2),c1=[SPINE,piv[1]+h],c2=[SPINE,piv[1]-h];return{p1:Math.hypot(c1[0]-p[0],c1[1]-p[1])<Math.hypot(c2[0]-p[0],c2[1]-p[1])?c1:c2,piv}}
    const q=Math.hypot(p[0]-piv[0],p[1]-piv[1])||1;return{p1:[piv[0]+(p[0]-piv[0])*r/q,piv[1]+(p[1]-piv[1])*r/q],piv}}
  if(nearSpine)return{p1:[SPINE,p[1]],piv:null};return{p1:p,piv:null}}
function affine(P){const a=P[0];let b=null,c=null,bd=0;for(let i=1;i<P.length;i++)for(let j=i+1;j<P.length;j++){const d=Math.abs((P[i][2]-a[2])*(P[j][3]-a[3])-(P[j][2]-a[2])*(P[i][3]-a[3]));if(d>bd){bd=d;b=P[i];c=P[j]}}
  if(bd<1e-6)return null;const du1=b[2]-a[2],dv1=b[3]-a[3],du2=c[2]-a[2],dv2=c[3]-a[3],dx1=b[0]-a[0],dy1=b[1]-a[1],dx2=c[0]-a[0],dy2=c[1]-a[1],det=du1*dv2-du2*dv1;
  const A=(dx1*dv2-dx2*dv1)/det,Cc=(dx2*du1-dx1*du2)/det,B=(dy1*dv2-dy2*dv1)/det,D=(dy2*du1-dy1*du2)/det;return[A,B,Cc,D,a[0]-A*a[2]-Cc*a[3],a[1]-B*a[2]-D*a[3]].map(v=>v.toFixed(4)).join(' ')}
function drawSheet(pre){const L=pre&&pre.layers?pre.layers:FL,mv=pre?pre.moving||0:0,n=L.length,url=paperCanvas(style).url,img=n<=96;let defs='',g='';
  L.forEach((P,i)=>{const moving=i>=n-mv,id='k'+i;
    if(img){const M=affine(P);defs+=`<clipPath id="${id}"><polygon points="${pstr(P)}"/></clipPath>`;if(M)g+=`<g clip-path="url(#${id})"><image href="${url}" width="200" height="280" preserveAspectRatio="none" transform="matrix(${M})"/></g>`}
    g+=`<polygon points="${pstr(P)}" fill="${moving?(pre.ok?'rgba(255,61,127,.35)':'rgba(230,30,30,.45)'):img?(i?'rgba(29,20,66,.06)':'none'):i?'#eef2ff':'#fff'}" stroke="#1d1442" stroke-opacity=".75" stroke-width="${moving?2.6:1.8}" stroke-linejoin="round"/>`});
  if(tab==='tune'){g+=`<rect x="${keelX}" y="-20" width="${SPINE-keelX}" height="320" fill="#ff3d7f" opacity=".25"/><line x1="${keelX}" y1="-20" x2="${keelX}" y2="300" stroke="#ff3d7f" stroke-width="3" stroke-dasharray="8 6"/>`;
    const cs=curStats;if(cs){if(opts.winglet>0){const x=keelX-cs.span*(1-.32*opts.winglet);g+=`<rect x="-20" y="-20" width="${x+20}" height="320" fill="#22d3ee" opacity=".22"/><line x1="${x}" y1="-20" x2="${x}" y2="300" stroke="#0aa9c9" stroke-width="3" stroke-dasharray="6 5"/>`}
      if(opts.flap){const y=cs.tail-30;g+=`<rect x="-20" y="${y}" width="${keelX+20}" height="60" fill="${opts.flap>0?'#ffb000':'#8b5cff'}" opacity=".25"/><line x1="-20" y1="${y}" x2="${keelX}" y2="${y}" stroke="${opts.flap>0?'#e08a00':'#6a3fe0'}" stroke-width="3" stroke-dasharray="6 5"/>`}
      if(opts.nose>0)g+=`<rect x="${SPINE-14}" y="${cs.nose+4}" width="10" height="${16+opts.nose*14}" rx="4" fill="#c9d1e3" stroke="#1d1442" stroke-width="2"/>`}}
  let over='';const st=planNext();
  if(tab==='fold'&&!drag&&!anim){
    if(st){const[a,b]=st,m=[(a[0]+b[0])/2,(a[1]+b[1])/2],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;let t=[-dy/l,dx/l];if(Math.abs(dx/l)<.12)t=[1,0];
      g+=`<line x1="${m[0]-t[0]*400}" y1="${m[1]-t[1]*400}" x2="${m[0]+t[0]*400}" y2="${m[1]+t[1]*400}" stroke="#22d3ee" stroke-width="4" stroke-dasharray="10 7" class="glow"/>`;
      const cx=(a[0]+b[0])/2-dy*.25,cy=(a[1]+b[1])/2+dx*.25;
      over=`<path d="M${a[0]} ${a[1]} Q${cx} ${cy} ${b[0]} ${b[1]}" fill="none" stroke="#1d1442" stroke-width="7" stroke-linecap="round"/><path d="M${a[0]} ${a[1]} Q${cx} ${cy} ${b[0]} ${b[1]}" fill="none" stroke="#ffd400" stroke-width="4" stroke-dasharray="7 6" stroke-linecap="round" class="flow"/><circle cx="${a[0]}" cy="${a[1]}" r="9" fill="#ffd400" stroke="#1d1442" stroke-width="3" class="pulse"/><circle cx="${b[0]}" cy="${b[1]}" r="6" fill="#fff" stroke="#1d1442" stroke-width="3"/>`}
    else over=corners().filter(c=>c[0]<SPINE-1).map(c=>`<circle cx="${c[0]}" cy="${c[1]}" r="5.5" fill="#ff3d7f" stroke="#1d1442" stroke-width="2.2"/>`).join('')}
  if(pre&&drag&&pre.layers){const[a,b]=[drag.p0,drag.p1],m=[(a[0]+b[0])/2,(a[1]+b[1])/2],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;let t=[-dy/l,dx/l];if(Math.abs(dx/l)<.12)t=[1,0];
    g+=`<line x1="${m[0]-t[0]*400}" y1="${m[1]-t[1]*400}" x2="${m[0]+t[0]*400}" y2="${m[1]+t[1]*400}" stroke="${pre.ok?'#ff3d7f':'#e00'}" stroke-width="3" stroke-dasharray="9 7"/>`;
    over=`<circle cx="${a[0]}" cy="${a[1]}" r="6" fill="#fff" stroke="#1d1442" stroke-width="3"/><circle cx="${b[0]}" cy="${b[1]}" r="9" fill="${drag.plan?'#7dff4d':'#ffd400'}" stroke="#1d1442" stroke-width="3"/>`+(drag.piv?`<circle cx="${drag.piv[0]}" cy="${drag.piv[1]}" r="10" fill="none" stroke="#22d3ee" stroke-width="4"/>`:'')}
  sheet.innerHTML=`<defs>${defs}<clipPath id="cl"><rect x="-60" y="-60" width="${SPINE+60}" height="420"/></clipPath></defs>
    <g clip-path="url(#cl)">${g}</g><g transform="matrix(-1 0 0 1 ${2*SPINE} 0)" clip-path="url(#cl)">${g}</g>
    <line x1="${SPINE}" y1="-25" x2="${SPINE}" y2="305" stroke="#1d1442" stroke-width="1.5" stroke-dasharray="3 6" opacity=".45"/>${over}<g transform="matrix(-1 0 0 1 ${2*SPINE} 0)">${over}</g>`;
  $('fcount').textContent='Plis '+hist.length+' / '+maxF();
  const p=plan();$('planInfo').textContent=p.steps.length?(planStep<p.steps.length?`Plan ${p.name} · étape ${planStep+1}/${p.steps.length} : attrape le point jaune et suis la flèche`:`Plan ${p.name} terminé ! Règle la quille dans « Réglages »`):'Pliage libre : attrape un coin ou un bord (points roses) et glisse'}
function animFold(res,done){const{n,m}=res,mv=res.moving,L=res.layers,N=L.length,t0=performance.now();
  const f=p=>(p[0]-m[0])*n[0]+(p[1]-m[1])*n[1],orig=L.map((P,i)=>i>=N-mv?P.map(q=>{const d=f(q);const r=q.slice();r[0]=q[0]-2*d*n[0];r[1]=q[1]-2*d*n[1];return r}):P);
  anim=true;const step=now=>{const k=Math.min(1,(now-t0)/320),c=(1-Math.cos(Math.PI*k))/2;
    const cur=orig.map((P,i)=>i>=N-mv?P.map(q=>{const d=f(q);const r=q.slice();r[0]=q[0]-2*d*n[0]*c;r[1]=q[1]-2*d*n[1]*c;return r}):P);
    drawSheet({layers:cur,moving:mv,ok:true});if(k<1)requestAnimationFrame(step);else{anim=null;done()}};requestAnimationFrame(step)}
sheet.addEventListener('pointerdown',e=>{if(drag||anim||tab!=='fold')return;sheet.setPointerCapture(e.pointerId);const p=svgPt(e);
  if(hist.length>=maxF()){pop('MAX '+maxF()+' PLIS','p','16%');Snd.err();return}
  const st=planNext();let p0=null;if(st&&Math.hypot(p[0]-st[0][0],p[1]-st[0][1])<34)p0=st[0].slice();
  p0=p0||nearVert(p,26)||nearEdge(p,18);if(!p0){pop('ATTRAPE UN COIN','p','16%');Snd.err();return}
  drag={id:e.pointerId,p0,p1:p0,piv:null};Snd.grab();drawSheet()});
sheet.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const p=svgPt(e);
  const sn=snapTarget(drag.p0,p);if((sn.piv&&(!drag.piv||sn.piv[0]!==drag.piv[0]||sn.piv[1]!==drag.piv[1]))||(sn.plan&&!drag.plan))Snd.tick();
  drag.p1=sn.p1;drag.piv=sn.piv;drag.plan=sn.plan;drag.pre=foldPaper(FL,drag.p0,sn.p1);drawSheet(drag.pre);
  if(drag.pre.why)$('planInfo').textContent=drag.pre.why});
const fUp=e=>{if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;
  if(d.pre&&d.pre.ok){hist.push({FL,planStep});const st=planNext(),onPlan=st&&Math.hypot(d.p0[0]-st[0][0],d.p0[1]-st[0][1])<1&&Math.hypot(d.p1[0]-st[1][0],d.p1[1]-st[1][1])<1;
    if(st&&!onPlan){planId='free';planStep=0;renderPlans();pop('PLI LIBRE','c','16%')}else if(onPlan)planStep++;
    Snd.fold();animFold(d.pre,()=>{FL=d.pre.layers;afterChange();if(onPlan&&planStep>=plan().steps.length){const mx=Math.min(...FL.flat().map(q=>q[0]));keelX=Math.max(55,Math.min(94,Math.round(SPINE-(SPINE-mx)*.2)));afterChange();pop('PLAN RÉUSSI !','l','16%');Snd.boost()}else pop(['PLI !','NICE !','PROPRE !'][hist.length%3],'l','16%')})}
  else{if(d.pre&&d.pre.why){pop(d.pre.why.toUpperCase(),'p','16%');Snd.err()}drawSheet()}};
sheet.addEventListener('pointerup',fUp);sheet.addEventListener('pointercancel',fUp);
$('undo').onclick=()=>{if(hist.length){const h=hist.pop();FL=h.FL;planStep=h.planStep;afterChange()}};
$('reset').onclick=()=>{FL=[HALF];hist=[];planStep=0;afterChange()};
function renderPlans(){$('plans').innerHTML=PLANS.map(p=>{const lk=maxLg()<p.lg;return`<button class="chip${p.id===planId?' on':''}" data-p="${p.id}" ${lk?'disabled':''}>${lk?lockSvg:''}${esc(p.name)}${lk?`<small>${esc(LEAGUES[p.lg].name)}</small>`:''}</button>`}).join('')}
$('plans').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;planId=b.dataset.p;planStep=0;FL=[HALF];hist=[];renderPlans();afterChange();if(planId!=='free')pop('PLAN '+plan().name.toUpperCase(),'c','16%')});
function renderTune(){$('tune').innerHTML=`<label class="tn"><span><b>Quille</b><small>Partie pliée sous l’avion : tient le cap</small></span><input type="range" id="t_keel" min="55" max="94" step="1" value="${keelX}"></label>`+
  TUNES.map(t=>maxLg()>=t.lg?`<label class="tn"><span><b>${t.name}</b><small>${t.desc}</small></span><input type="range" id="t_${t.k}" min="${t.min}" max="${t.max}" step="${t.step||.05}" value="${opts[t.k]||0}"></label>`
  :`<div class="tn lock"><span><b>${t.name}</b><small>Débloqué en ligue ${LEAGUES[t.lg].name}</small></span><i>${lockSvg}</i></div>`).join('')}
$('tune').addEventListener('input',e=>{const k=e.target.id.slice(2);if(k==='keel'){keelX=+e.target.value;drawSheet()}else{opts[k]=+e.target.value;drawSheet()}updStats();schedulePrev()});
// Boutique de style : couleurs et motifs s'achètent avec les pièces gagnées en jouant
const cPrice=c=>c.lg*100,pPrice=p=>p.excl?0:p.lg*120+(p.lg?60:0);
const ownC=c=>!cPrice(c)||Meta.owns('c',c.id),ownP=p=>p.excl?Meta.owns('p',p.id):(!pPrice(p)||Meta.owns('p',p.id));
const coinSvg='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#ffd400" stroke="#1d1442" stroke-width="2.4"/><circle cx="12" cy="12" r="5.5" fill="none" stroke="#e0a800" stroke-width="2"/></svg>';
function renderStyle(){$('shopCoins').innerHTML=coinSvg+' '+Meta.coins;
  $('colors').innerHTML=COLORS.map(c=>{const o=ownC(c);return`<button class="sw${style.color===c.id?' on':''}${o?'':' buy'}" data-c="${c.id}" title="${c.name}" aria-label="${c.name}${o?'':' : '+cPrice(c)+' pièces'}" style="background:${c.c}">${o?'':`<i>${cPrice(c)}</i>`}</button>`}).join('');
  $('patterns').innerHTML=PATTERNS.filter(p=>!p.excl||ownP(p)||true).map(p=>{const o=ownP(p);const u=o?paperCanvas({color:style.color,pattern:p.id}).url:'';
    return`<button class="pt${style.pattern===p.id?' on':''}" data-p="${p.id}" ${p.excl&&!o?'disabled':''}><span style="${u?`background-image:url(${u})`:''}">${o?'':p.excl?lockSvg:coinSvg}</span>${esc(p.name)}${o?'':`<small>${p.excl?'Cadeau du jour 7':pPrice(p)+' pièces'}</small>`}</button>`}).join('')}
function tryBuy(price,kind,id,name){if(Meta.spend(price)){Meta.give(kind,id);pop('ACHETÉ : '+name.toUpperCase(),'l','16%');Snd.record();return true}pop('IL TE MANQUE '+(price-Meta.coins)+' PIÈCES','p','16%');Snd.err();return false}
$('colors').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const c=COLORS.find(x=>x.id===b.dataset.c);if(!ownC(c)&&!tryBuy(cPrice(c),'c',c.id,c.name))return;style.color=c.id;renderStyle();drawSheet();schedulePrev()});
$('patterns').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const p=PATTERNS.find(x=>x.id===b.dataset.p);if(!ownP(p)&&!tryBuy(pPrice(p),'p',p.id,p.name))return;style.pattern=p.id;renderStyle();drawSheet();schedulePrev()});
function setTab(t){tab=t;document.querySelectorAll('#tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===t));['fold','tune','style'].forEach(k=>$('p_'+k).hidden=k!==t);
  if(t==='tune')renderTune();if(t==='style')renderStyle();drawSheet()}
$('tabs').addEventListener('click',e=>{const b=e.target.closest('button');if(b){setTab(b.dataset.tab);Snd.wing()}});
const bar=(l,v)=>`<div class="srow"><span>${l}</span><div class="sbar"><i style="width:${Math.round(Math.max(.05,Math.min(1,v))*100)}%"></i></div></div>`;
function updStats(){curStats=stats(FL,cells,keelX,opts);const s=curStats;$('statStrip').innerHTML=`<div class="sname big">${esc(s.name)}</div><div class="sgrid">`+bar('Vitesse',(s.vt-3.5)/5)+bar('Planée',(s.glide-2)/5.5)+bar('Stabilité',s.eff)+bar('Virage',(s.turn-.8)/.65)+'</div>'}
function afterChange(){cells=coverage(FL);updStats();drawSheet();schedulePrev();renderMat()}
function renderMat(){const i=matLg(),fixed=gameMode==='career'&&!Settings.get('unlockAll');$('matPill').innerHTML=`<i style="background-image:url(${Plane3D.surface(style,i).url})"></i>${esc(MATS[i].short)}${fixed||maxLg()===0?'':' ▾'}`;$('matPill').title=MATS[i].name+' : '+MATS[i].desc}
$('matPill').onclick=()=>{if(gameMode==='career'&&!Settings.get('unlockAll')){pop('EN CARRIÈRE : MATÉRIAU DE TA LIGUE','c','16%');return}if(!maxLg()){pop('MONTE DE LIGUE POUR D’AUTRES MATÉRIAUX','c','16%');return}
  store.set('mat',(matLg()+1)%(maxLg()+1));pop(MATS[matLg()].name.toUpperCase(),'y','16%');Snd.wing();renderMat();drawSheet();schedulePrev();if(tab==='style')renderStyle()};
// aperçu 3D en direct
const prevR=new THREE.WebGLRenderer({canvas:$('prev'),antialias:true,alpha:true});prevR.outputEncoding=THREE.sRGBEncoding;prevR.toneMapping=THREE.ACESFilmicToneMapping;
const prevS=new THREE.Scene(),prevC=new THREE.PerspectiveCamera(35,1,.01,10);prevC.position.set(0,.55,.95);prevC.lookAt(0,0,0);
prevS.add(new THREE.HemisphereLight(C('#ffffff'),C('#8a7fc0'),1.2));{const d=new THREE.DirectionalLight(C('#fff3dc'),2.2);d.position.set(1,2,1.5);prevS.add(d)}
let prevObj=null,prevT=0,prevPending=false;
function schedulePrev(){if(!prevPending){prevPending=true;requestAnimationFrame(()=>{prevPending=false;buildPrev()})}}
function buildPrev(){if(prevObj)prevS.remove(prevObj);if(!curStats)return;prevObj=planeGroup(FL,keelX,Object.assign({},curStats,{opts}),style,matLg());prevObj.rotation.order='YXZ';prevS.add(prevObj)}
function prevLoop(dt){if($('fold').hidden||!prevObj)return;const c=$('prev'),w=c.clientWidth,h=c.clientHeight;if(c.width!==Math.round(w*Math.min(2,devicePixelRatio))){prevR.setPixelRatio(Math.min(2,devicePixelRatio));prevR.setSize(w,h,false);prevC.aspect=w/h;prevC.updateProjectionMatrix()}
  prevT+=dt;prevObj.rotation.y=prevT*.6;prevObj.rotation.z=Math.sin(prevT*.9)*.12;prevR.render(prevS,prevC)}
function openWorkshop(fresh){Snd.setHype(false);show('fold');
  if(fresh||!design){FL=[HALF];keelX=82;opts={};style=design&&design.style?Object.assign({},design.style):{color:'white',pattern:'lines'};planId=design?'free':'classic'}
  else{FL=design.layers;keelX=design.keelX;opts=Object.assign({},design.opts||{});style=Object.assign({},design.style);planId='free'}
  planStep=0;hist=[];renderPlans();setTab('fold');afterChange()}
$('fly').onclick=()=>{design={layers:FL,keelX,opts,style};store.set('design',design);makePlane();startGame()};
$('fMenu').onclick=()=>{design={layers:FL,keelX,opts,style};store.set('design',design);makePlane();goHome()};
function makePlane(){const c=coverage(design.layers);const s=stats(design.layers,c,design.keelX,design.opts||{});plane=Object.assign(s,{layers:design.layers,keelX:design.keelX,style:design.style})}

// ---------- Objets du terrain ----------
const thermTex=(()=>{const c=document.createElement('canvas');c.width=64;c.height=256;const g=c.getContext('2d');
  for(let i=0;i<14;i++){const x=Math.random()*64,w=2+Math.random()*6,gr=g.createLinearGradient(0,0,0,256);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(.5,`rgba(255,255,255,${.3+Math.random()*.5})`);gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(x,Math.random()*80,w,120+Math.random()*100)}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,1);return t})();
const thermFade=(()=>{const c=document.createElement('canvas');c.width=4;c.height=128;const g=c.getContext('2d'),gr=g.createLinearGradient(0,0,0,128);gr.addColorStop(0,'#000');gr.addColorStop(.25,'#fff');gr.addColorStop(.8,'#fff');gr.addColorStop(1,'#000');g.fillStyle=gr;g.fillRect(0,0,4,128);return new THREE.CanvasTexture(c)})();
const thermM=new THREE.MeshBasicMaterial({color:C('#ffb84d'),map:thermTex,alphaMap:thermFade,transparent:true,opacity:.28,side:THREE.DoubleSide,depthWrite:false});
const ringM=mat('#ffcc33',{metalness:.75,roughness:.25,emissive:C('#ff9d00'),emissiveIntensity:.45}),ringDone=mat('#7dff4d',{metalness:.4,roughness:.3,emissive:C('#2fbf3a'),emissiveIntensity:.5});
const thermals=[],rings=[],pickups=[];
const glow=(col,s)=>{const g=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:C(col),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.8}));g.scale.set(s,s,1);return g};
function placeObjects(ev){[...thermals,...rings,...pickups,...extras].forEach(o=>scene.remove(o.mesh));thermals.length=rings.length=pickups.length=extras.length=0;
  const nT=ev==='thermals'?8:3;for(let i=0;i<nT;i++){const z=-(14+i*(nT>3?12:30)+R()*10),x=(R()-.5)*16,r=2.2+R()*1.2;const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,20,28,1,true),thermM);m.position.set(x,10,z);scene.add(m);thermals.push({x,z,r,mesh:m,up:1.4+R()*.6,hit:false})}
  if(gameMode==='slalom'){const ph=R()*6;for(let i=0;i<16;i++){const z=-(8+i*6.5),x=Math.sin(i*.65+ph)*4.2,y=2.4+Math.sin(i*.4)*1.4+(gameMode==='slalom'?0:0);rings.push(mkRing(x,y,z))}}
  else{const nR=ev==='rings'?11:4;for(let i=0;i<nR;i++){const z=-(10+i*(nR>4?9:22)+R()*6),x=(R()-.5)*8,y=2+R()*3.5;rings.push(mkRing(x,y,z))}}
  const n=Math.min(7,3+matLg());for(let i=0;i<n;i++){const type=PU_POOL[Math.floor(R()*PU_POOL.length)],z=-(8+i*(80+matLg()*14)/n+R()*8),x=(R()-.5)*10,y=2.2+R()*3.5;mkPU(type,x,y,z)}
  addEvent(ev)}
// ---------- Parcours sans fin : du contenu est créé devant l'avion pendant tout le vol ----------
const BAL_COLS=['#ff3d7f','#ffd400','#22d3ee','#7dff4d','#8b5cff','#ff7a1a'];
function mkBalloon(x,y,z){const g=new THREE.Group();const b=shadowed(new THREE.Mesh(balGeo,mat(BAL_COLS[Math.floor(R()*6)],{roughness:.25,metalness:.1})),true,false);g.add(b);
  const st=new THREE.Mesh(new THREE.CylinderGeometry(.01,.01,1.2,4),mat('#ffffff'));st.position.y=-1.2;g.add(st);g.position.set(x,y,z);scene.add(g);extras.push({kind:'balloon',x,y,z,mesh:g,hit:false,ph:R()*6})}
function mkCoin(x,y,z){const m=shadowed(new THREE.Mesh(coinGeo,coinMat),true,false);m.position.set(x,y,z);scene.add(m);extras.push({kind:'coin',x,y,z,mesh:m,hit:false})}
function spawnChunk(z0){const ev=run.ev.id,far=Math.min(1,-z0/600),n=2+Math.floor(R()*2+far);
  const F=[()=>{const x=(R()-.5)*8,y=2.5+R()*4;for(let k=0;k<3;k++)rings.push(mkRing(x+(R()-.5)*1.5,y+(R()-.5),z0-k*6))},
    ()=>{const x=(R()-.5)*8,y=2.4+R()*4;for(let k=0;k<9;k++)mkCoin(x+Math.sin(k*.5)*2,y+Math.sin(k*.35),z0-k*2)},
    ()=>mkPU(PU_POOL[Math.floor(R()*PU_POOL.length)],(R()-.5)*9,2.4+R()*4,z0-R()*20),
    ()=>mkPU(PU_POOL[Math.floor(R()*PU_POOL.length)],(R()-.5)*9,2.4+R()*4,z0-R()*20),
    ()=>{for(let k=0;k<3;k++)mkBalloon((R()-.5)*12,2.2+R()*5,z0-k*7-R()*4)},
    ()=>{for(let k=0;k<2;k++){const z=z0-k*12-R()*6,y=2.2+R()*4,x=(R()-.5)*14,m=birdMesh();m.position.set(x,y,z);scene.add(m);extras.push({kind:'bird',x,y,z,mesh:m,hit:false,vx:(R()<.5?-1:1)*(1.5+R()*1.5),ph:R()*6,near:false})}},
    ()=>{const z=z0-R()*20,x=(R()-.5)*14,r=2.2+R()*1.2;const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,20,28,1,true),thermM);m.position.set(x,10,z);scene.add(m);thermals.push({x,z,r,mesh:m,up:1.2+R()*.5,hit:false})}];
  for(let i=0;i<n;i++)F[Math.floor(R()*F.length)]();if(gameMode==='endless')F[0]();
  if(R()<.07)rings.push(mkRing((R()-.5)*6,6+R()*3,z0-20,true));
  if(ev==='mystery'&&R()<.5)mkPU('mystery',(R()-.5)*9,2.4+R()*3,z0-10);
  if(ev==='pads'&&R()<.6){const z=z0-R()*30,x=(R()-.5)*8,g=new THREE.Group();const b=shadowed(new THREE.Mesh(new THREE.CylinderGeometry(1.7,1.8,.35,28),mat('#1d1442',{roughness:.6})));b.position.y=.18;g.add(b);
    const top=new THREE.Mesh(new THREE.CylinderGeometry(1.45,1.45,.05,28),mat('#ff3d7f',{roughness:.4}));top.position.y=.38;g.add(top);g.position.set(x,groundH(x,z),z);scene.add(g);extras.push({kind:'pad',x,y:0,z,mesh:g,hit:false})}}
// ---------- Portes à choisir : gauche ou droite, chaque vol prend un chemin différent ----------
const GATES=[
  {id:'speed',t:'VITESSE +',col:'#ff7a1a',f:()=>{S.v+=3}},{id:'lift',t:'ENVOL !',col:'#22d3ee',f:()=>{S.gam=Math.max(S.gam,.35);S.v+=1}},
  {id:'glide',t:'PLANÉ +15 %',col:'#7dff4d',f:()=>{P.glide*=1.15;PW.glide*=1.15}},{id:'coins',t:'PIÈCES ×2',col:'#ffd400',f:()=>{run.cmul=Math.min(8,(run.cmul||1)*2)}},
  {id:'magnet',t:'AIMANT',col:'#e5484d',f:()=>{fxT.magnet=8}},{id:'shield',t:'BOUCLIER',col:'#f2b705',f:()=>{fxT.shield=12}},
  {id:'wings',t:'MÉGA-AILES',col:'#3fcf5a',f:()=>{fxT.wings=5}},{id:'calm',t:'STOP VENT',col:'#22d3ee',f:()=>{fxT.calm=6}},
  {id:'risk',t:'PIÈCES ×3\nmais LOURD',col:'#b46bff',f:()=>{run.cmul=Math.min(8,(run.cmul||1)*3);P.glide*=.88;PW.glide*=.88}},
  {id:'gamble',t:'??? SURPRISE',col:'#ff3d7f',f:()=>{const g=GATES.filter(x=>x.id!=='gamble'&&x.id!=='risk');const x=g[Math.floor(Math.random()*g.length)];x.f();pop(x.t.replace('\n',' '),'p','34%')}}];
function gateTex(txt,col){const c=document.createElement('canvas');c.width=256;c.height=160;const g=c.getContext('2d');g.fillStyle=col;g.globalAlpha=.85;g.beginPath();(g.roundRect?g.roundRect(6,6,244,148,24):g.rect(6,6,244,148));g.fill();g.globalAlpha=1;
  g.lineWidth=8;g.strokeStyle='#1d1442';g.stroke();g.font='40px "Lilita One",sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=7;const L=txt.split('\n');
  L.forEach((l,i)=>{const y=80+(i-(L.length-1)/2)*44;g.strokeText(l,128,y);g.fillStyle='#fff';g.fillText(l,128,y)});const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t}
function spawnGate(z){const pool=GATES.slice(),pick=()=>pool.splice(Math.floor(R()*pool.length),1)[0];const A=pick(),B=pick(),gx=(R()-.5)*3,grp=new THREE.Group();
  [[A,-1],[B,1]].forEach(([G,sd])=>{const x=gx+sd*2.4;
    const cur=new THREE.Mesh(new THREE.PlaneGeometry(4.4,16),new THREE.MeshBasicMaterial({color:C(G.col),transparent:true,opacity:.16,side:THREE.DoubleSide,depthWrite:false}));cur.position.set(x,8,0);grp.add(cur);
    for(const y of[3.2,8.6]){const p=new THREE.Mesh(new THREE.PlaneGeometry(4,2.5),new THREE.MeshBasicMaterial({map:gateTex(G.t,G.col),transparent:true,side:THREE.DoubleSide,depthWrite:false}));p.position.set(x,y,0);grp.add(p)}
    const post=shadowed(new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,16,10),mat('#ffffff',{roughness:.4})),true,false);post.position.set(x+sd*2.2,8,0);grp.add(post)});
  const mid=shadowed(new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,16,10),mat('#ffffff',{roughness:.4})),true,false);mid.position.set(gx,8,0);grp.add(mid);
  grp.position.z=z;scene.add(grp);extras.push({kind:'gate',x:gx,y:0,z,mesh:grp,hit:false,A,B})}
function streamFill(){if(!run||!S)return;while(S.z-230<run.nextZ){spawnChunk(run.nextZ);run.nextZ-=38}while(S.z-200<run.nextGate){spawnGate(run.nextGate);run.nextGate-=70}
  // on retire ce qui est loin derrière
  const behind=o=>o.z>S.z+70&&o.kind!=='target'&&o.kind!=='ghost';
  for(const L of[rings,pickups,thermals,extras])for(let i=L.length-1;i>=0;i--)if(behind(L[i])){scene.remove(L[i].mesh);L.splice(i,1)}}
const PU={flame:{name:'FLAMME',col:'#ff7a1a',dur:3},rocket:{name:'FUSÉE',col:'#ff3d7f',dur:1.3},calm:{name:'CALME',col:'#22d3ee',dur:5},
  shield:{name:'BOUCLIER',col:'#f2b705',dur:10},magnet:{name:'AIMANT',col:'#e5484d',dur:7},slow:{name:'RALENTI',col:'#8b5cff',dur:4},
  wings:{name:'MÉGA-AILES',col:'#3fcf5a',dur:5},blink:{name:'TÉLÉPORT',col:'#ff3d7f',dur:.6},mystery:{name:'???',col:'#ffd400',dur:0}};
const PU_POOL=['flame','shield','calm','magnet','slow','wings','blink'];
const fx0=()=>Object.fromEntries(Object.keys(PU).map(k=>[k,0]));
function puTex(type){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.lineJoin='round';g.lineCap='round';
  g.fillStyle='#1d1442';g.beginPath();g.arc(64,68,56,0,7);g.fill();g.fillStyle=PU[type].col;g.beginPath();g.arc(64,62,54,0,7);g.fill();
  g.fillStyle='rgba(255,255,255,.35)';g.beginPath();g.ellipse(46,40,16,9,-.6,0,7);g.fill();g.strokeStyle='#1d1442';g.lineWidth=6;
  if(type==='flame'){g.fillStyle='#ffd400';g.beginPath();g.moveTo(64,18);g.bezierCurveTo(92,48,96,70,84,90);g.bezierCurveTo(74,104,54,104,44,90);g.bezierCurveTo(34,74,40,56,52,44);g.bezierCurveTo(52,58,58,64,62,62);g.bezierCurveTo(56,46,60,30,64,18);g.closePath();g.fill();g.stroke();g.fillStyle='#fff';g.beginPath();g.moveTo(64,62);g.bezierCurveTo(78,74,76,92,64,94);g.bezierCurveTo(52,92,52,78,64,62);g.fill()}
  if(type==='rocket'){g.save();g.translate(64,62);g.rotate(.75);g.fillStyle='#fff';g.beginPath();g.moveTo(0,-40);g.bezierCurveTo(18,-24,16,10,12,22);g.lineTo(-12,22);g.bezierCurveTo(-16,10,-18,-24,0,-40);g.closePath();g.fill();g.stroke();g.fillStyle='#22d3ee';g.beginPath();g.arc(0,-12,8,0,7);g.fill();g.stroke();
    g.fillStyle='#ffd400';g.beginPath();g.moveTo(-12,8);g.lineTo(-24,28);g.lineTo(-10,22);g.closePath();g.fill();g.stroke();g.beginPath();g.moveTo(12,8);g.lineTo(24,28);g.lineTo(10,22);g.closePath();g.fill();g.stroke();g.fillStyle='#ff7a1a';g.beginPath();g.moveTo(-8,24);g.lineTo(0,42);g.lineTo(8,24);g.closePath();g.fill();g.stroke();g.restore()}
  const W=(f)=>{g.fillStyle='#fff';g.strokeStyle='#1d1442';g.lineWidth=6;f();g.fill();g.stroke()};
  if(type==='shield')W(()=>{g.beginPath();g.moveTo(64,22);g.lineTo(96,34);g.bezierCurveTo(96,70,84,90,64,102);g.bezierCurveTo(44,90,32,70,32,34);g.closePath()});
  if(type==='magnet'){g.lineCap='butt';g.strokeStyle='#1d1442';g.lineWidth=30;g.beginPath();g.arc(64,56,24,Math.PI,0,true);g.lineTo(88,88);g.moveTo(40,56);g.lineTo(40,88);g.stroke();
    g.strokeStyle='#fff';g.lineWidth=20;g.stroke();g.fillStyle='#c9ccd1';g.fillRect(30,76,20,16);g.fillRect(78,76,20,16);g.strokeStyle='#1d1442';g.lineWidth=5;g.strokeRect(30,76,20,16);g.strokeRect(78,76,20,16)}
  if(type==='slow'){W(()=>{g.beginPath();g.arc(64,62,34,0,7)});g.strokeStyle='#1d1442';g.lineWidth=7;g.beginPath();g.moveTo(64,62);g.lineTo(64,38);g.moveTo(64,62);g.lineTo(80,70);g.stroke()}
  if(type==='wings')for(const sx of[-1,1])W(()=>{g.beginPath();g.moveTo(64+sx*6,70);g.bezierCurveTo(64+sx*30,30,64+sx*50,34,64+sx*52,40);g.lineTo(64+sx*40,52);g.lineTo(64+sx*46,60);g.lineTo(64+sx*30,68);g.lineTo(64+sx*34,78);g.closePath()});
  if(type==='blink'){g.strokeStyle='#1d1442';g.lineWidth=18;for(const x of[44,70]){g.beginPath();g.moveTo(x,36);g.lineTo(x+20,62);g.lineTo(x,88);g.stroke()}g.strokeStyle='#fff';g.lineWidth=9;for(const x of[44,70]){g.beginPath();g.moveTo(x,36);g.lineTo(x+20,62);g.lineTo(x,88);g.stroke()}}
  if(type==='mystery'){g.fillStyle='#fff';g.strokeStyle='#1d1442';g.lineWidth=6;g.fillRect(36,48,56,46);g.strokeRect(36,48,56,46);g.fillStyle='#ff3d7f';g.fillRect(58,48,12,46);g.fillRect(30,40,68,14);g.strokeRect(30,40,68,14);
    g.font='38px "Lilita One",sans-serif';g.textAlign='center';g.fillStyle='#1d1442';g.fillText('?',64,88)}
  if(type==='calm'){g.strokeStyle='#fff';g.lineWidth=9;[[40,90,46],[50,80,64],[36,84,82]].forEach(([a,b,y])=>{g.beginPath();g.moveTo(a,y);g.lineTo(b,y);g.arcTo(b+12,y,b+12,y-10,10);g.stroke()});g.strokeStyle='#1d1442';g.lineWidth=14;g.beginPath();g.moveTo(32,98);g.lineTo(96,28);g.stroke();g.strokeStyle='#ff3d7f';g.lineWidth=8;g.stroke()}
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t}
const PUTEX=Object.fromEntries(Object.keys(PU).map(k=>[k,puTex(k)]));
let fxT=fx0();
function grabPU(type){buzz(25);if(type==='mystery')type=PU_POOL[Math.floor(Math.random()*PU_POOL.length)];
  fxT[type]=PU[type].dur;if(run)run.bubbles++;score(15,PU[type].name+' !',type==='calm'||type==='slow'?'c':type==='flame'||type==='shield'?'y':type==='wings'?'l':'p');shake=.15;
  if(type==='rocket'){S.v+=4;S.gam=Math.max(S.gam,.12);Snd.rocket()}else if(type==='flame')Snd.flame();
  else if(type==='blink'){const fx=Math.sin(S.psi),fz=-Math.cos(S.psi);S.x+=fx*22;S.z+=fz*22;S.y=Math.max(S.y,2.5);trailN=0;confetti(40);Snd.warp();shake=.3}
  else if(type==='magnet'||type==='wings')Snd.thermal();else Snd.calm()}
function mkPU(type,x,y,z){const m=new THREE.Group();m.add(glow(PU[type].col,2.6));const s=new THREE.Sprite(new THREE.SpriteMaterial({map:PUTEX[type],depthWrite:false}));s.scale.set(1.3,1.3,1);m.add(s);m.position.set(x,y,z);scene.add(m);pickups.push({type,x,y,z,mesh:m,hit:false})}
const PARTS=[];for(let i=0;i<70;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xffaa00,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));s.visible=false;scene.add(s);PARTS.push({s,life:0,v:new THREE.Vector3()})}
let partI=0;
function emit(col,size,add){const p=PARTS[partI++%PARTS.length];const fx=Math.sin(S.psi),fz=-Math.cos(S.psi);
  p.s.position.set(S.x-fx*.4+(Math.random()-.5)*.08,S.y+(Math.random()-.5)*.08,S.z-fz*.4);p.v.set(-fx*1.5+(Math.random()-.5),(Math.random()-.2)*.8,-fz*1.5+(Math.random()-.5));
  p.s.material.color.set(C(col));p.s.material.blending=add?THREE.AdditiveBlending:THREE.NormalBlending;p.size=size;p.life=p.max=.45;p.s.visible=true}
function updParts(dt){for(const p of PARTS){if(p.life<=0)continue;p.life-=dt;if(p.life<=0){p.s.visible=false;continue}const k=p.life/p.max;p.s.position.addScaledVector(p.v,dt);p.s.scale.setScalar(p.size*(1.8-k));p.s.material.opacity=k}}
const calmBubble=new THREE.Mesh(new THREE.SphereGeometry(.7,24,16),new THREE.MeshStandardMaterial({color:C('#22d3ee'),transparent:true,opacity:.2,roughness:.1,depthWrite:false}));calmBubble.visible=false;scene.add(calmBubble);
const TRAIL=90,trailPos=new Float32Array(TRAIL*3),trailGeo=new THREE.BufferGeometry();trailGeo.setAttribute('position',new THREE.BufferAttribute(trailPos,3));
const trail=new THREE.Line(trailGeo,new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.55}));scene.add(trail);let trailN=0;
const WN=180,wPos=new Float32Array(WN*3);for(let i=0;i<WN*3;i++)wPos[i]=(Math.random()-.5)*40;
const wGeo=new THREE.BufferGeometry();wGeo.setAttribute('position',new THREE.BufferAttribute(wPos,3));
const windPts=new THREE.Points(wGeo,new THREE.PointsMaterial({color:0xffffff,size:.06,transparent:true,opacity:.6}));scene.add(windPts);
let bestArc=null,bestLbl=null;
function drawBest(){if(bestArc){scene.remove(bestArc);scene.remove(bestLbl);bestArc=null}const b=gameMode==='daily'?daily().best:best;if(!b)return;
  bestArc=arc(b,'#ff3d7f',.16);scene.add(bestArc);bestLbl=label(gameMode==='daily'?'DU JOUR':'RECORD','#ff3d7f','#ffffff');bestLbl.position.set(4.5,1.4,-b);scene.add(bestLbl)}

// ---------- Événements surprise, missions et combos : chaque lancer est différent ----------
const EVENTS=[
 {id:'gold',name:'Anneau d’or',desc:'Un anneau doré géant flotte en hauteur. Traverse-le !',col:'#f2b705'},
 {id:'rings',name:'Pluie d’anneaux',desc:'Plein d’anneaux boost sur ta route.',col:'#ff9d00'},
 {id:'thermals',name:'Courants chauds',desc:'Des colonnes d’air chaud partout pour remonter.',col:'#ff6a1a'},
 {id:'moon',name:'Gravité lunaire',desc:'Tout est plus léger : ça plane beaucoup plus loin.',col:'#8b5cff'},
 {id:'storm',name:'Tempête',desc:'Vent violent et grosses rafales. Pièces ×2 !',col:'#3b5bff'},
 {id:'birds',name:'Vol de pigeons',desc:'Des pigeons traversent le ciel : esquive-les !',col:'#6b7480'},
 {id:'balloons',name:'Ballons',desc:'Éclate un maximum de ballons.',col:'#ff3d7f'},
 {id:'coins',name:'Pluie de pièces',desc:'Une traînée de pièces à suivre.',col:'#e0a800'},
 {id:'turbo',name:'Départ turbo',desc:'Ton avion décolle avec la flamme allumée.',col:'#ff4d00'},
 {id:'target',name:'Cible',desc:'Atterris dans la cible : pièces ×2.',col:'#0ab3d6'},
 {id:'portals',name:'Portails',desc:'Traverse un portail violet : il te téléporte 24 m plus loin.',col:'#8b5cff'},
 {id:'jet',name:'Courant-jet',desc:'Un tunnel de vent en hauteur : monte dedans pour filer à toute vitesse.',col:'#22d3ee'},
 {id:'pads',name:'Trampolines',desc:'Touche un trampoline au sol pour rebondir et repartir.',col:'#ff3d7f'},
 {id:'ghost',name:'Ton fantôme',desc:'Ton meilleur vol rejoue devant toi. Dépasse-le !',col:'#9fb4ff'},
 {id:'mystery',name:'Boîtes mystère',desc:'Des cadeaux flottent : chacun donne un super-pouvoir au hasard.',col:'#ffd400'}];
const MISSIONS=[
 {id:'dist',make:lg=>{const n=Math.round(LEAGUES[lg].med*(.75+R()*.4)/5)*5;return{n,txt:`Vole à plus de ${n} m`}},ok:(r,d)=>d>=r.m.n},
 {id:'rings',make:()=>{const n=2+Math.floor(R()*2);return{n,txt:`Passe dans ${n} anneaux`}},ok:r=>r.rings>=r.m.n},
 {id:'combo',make:()=>{const n=3+Math.floor(R()*2);return{n,txt:`Fais un combo ×${n}`}},ok:r=>r.maxCombo>=r.m.n},
 {id:'time',make:()=>{const n=6+Math.floor(R()*5);return{n,txt:`Reste ${n} s en l’air`}},ok:r=>r.time>=r.m.n},
 {id:'bubble',make:()=>({n:1,txt:'Attrape un super-pouvoir'}),ok:r=>r.bubbles>=1},
 {id:'low',make:()=>({n:2,txt:'Fais 2 rase-mottes'}),ok:r=>r.low>=2},
 {id:'flyc',make:()=>{const n=[40,60,80][Math.floor(R()*3)];return{n,txt:`Gagne ${n} pièces en vol`}},ok:r=>r.flyCoins>=r.m.n},
 {id:'pu2',make:()=>({n:2,txt:'Attrape 2 super-pouvoirs'}),ok:r=>r.bubbles>=2},
 {id:'high',make:()=>{const n=7+Math.floor(R()*4);return{n,txt:`Monte à plus de ${n} m de haut`}},ok:r=>(r.maxY||0)>=r.m.n}];
let run=null,gustAmp=1;const extras=[];
function score(base,label,cls='y',quiet){if(!run||mode!=='fly')return;run.combo=run.comboT>0?run.combo+1:1;run.comboT=2.6;run.maxCombo=Math.max(run.maxCombo,run.combo);
  const g=Math.round(base*Math.min(run.combo,10));run.flyCoins+=g;if(!quiet)pop(label+(run.combo>1?' ×'+run.combo:'')+'  +'+g,cls);updCombo()}
function updCombo(){const c=$('combo');if(run&&run.combo>1&&run.comboT>0&&mode==='fly'){c.hidden=false;c.textContent='COMBO ×'+run.combo}else c.hidden=true}
function updMission(){const m=$('mpill');if(!run||!run.m||mode==='menu'){m.hidden=true;return}m.hidden=false;const ok=run.m.def.ok(run,distOf());m.className=ok?'ok':'';m.textContent=(ok?'✓ ':'🎯 ')+run.m.txt}
// objets des événements
const coinGeo=new THREE.CylinderGeometry(.32,.32,.07,20),coinMat=mat('#ffcc22',{metalness:.85,roughness:.25,emissive:C('#ff9d00'),emissiveIntensity:.25});coinGeo.rotateX(Math.PI/2);
const balGeo=new THREE.SphereGeometry(.55,18,14);balGeo.scale(1,1.2,1);
function birdMesh(){const g=new THREE.Group(),m=mat('#8a929c',{roughness:.7}),w=mat('#6b7480',{roughness:.7,side:THREE.DoubleSide});
  const b=new THREE.Mesh(new THREE.SphereGeometry(.22,12,8),m);b.scale.set(.8,.75,1.5);g.add(b);const h=new THREE.Mesh(new THREE.SphereGeometry(.13,10,8),m);h.position.set(0,.12,-.3);g.add(h);
  const bk=new THREE.Mesh(new THREE.ConeGeometry(.04,.12,6),mat('#e0a030'));bk.rotation.x=-Math.PI/2;bk.position.set(0,.1,-.44);g.add(bk);
  const wl=new THREE.Group(),wr=new THREE.Group();for(const[wg,sd]of[[wl,-1],[wr,1]]){const p=new THREE.Mesh(new THREE.PlaneGeometry(.55,.3),w);p.rotation.x=-Math.PI/2;p.position.x=sd*.3;wg.add(p);g.add(wg)}
  g.userData.w=[wl,wr];g.traverse(o=>{if(o.isMesh)o.castShadow=true});return g}
function targetMesh(){const g=new THREE.Group();[[5,'#ffffff'],[3,'#22d3ee'],[1.5,'#ff3d7f']].forEach(([r,c],i)=>{const m=new THREE.Mesh(new THREE.CircleGeometry(r,48),new THREE.MeshStandardMaterial({color:C(c),roughness:.8,polygonOffset:true,polygonOffsetFactor:-1-i}));m.rotation.x=-Math.PI/2;m.position.y=.05+i*.01;m.receiveShadow=true;g.add(m)});
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,2.6,8),mat('#ffffff'));pole.position.set(5.4,1.3,0);g.add(pole);const fl=new THREE.Mesh(new THREE.PlaneGeometry(.9,.6),mat('#ff3d7f',{side:THREE.DoubleSide}));fl.position.set(5.85,2.3,0);g.add(fl);return g}
function mkRing(x,y,z,big){const m=new THREE.Group();const tor=shadowed(new THREE.Mesh(new THREE.TorusGeometry(big?2:1.25,big?.2:.13,14,44),big?goldM:ringM),true,false);m.add(tor,glow(big?'#ffe066':'#ffb000',big?7:4));m.position.set(x,y,z);scene.add(m);return{x,y,z,mesh:m,tor,hit:false,big,r:big?2:1.25}}
const goldM=mat('#ffd400',{metalness:1,roughness:.15,emissive:C('#ffb000'),emissiveIntensity:.8});
function addEvent(ev){const lg=matLg();
  if(ev==='gold')rings.push(mkRing((R()-.5)*6,7+R()*3,-(26+R()*18),true));
  if(ev==='balloons'){const cols=['#ff3d7f','#ffd400','#22d3ee','#7dff4d','#8b5cff','#ff7a1a'];for(let i=0;i<12;i++){const x=(R()-.5)*14,y=2+R()*5,z=-(8+i*5.5+R()*4);const g=new THREE.Group();
    const b=shadowed(new THREE.Mesh(balGeo,mat(cols[i%6],{roughness:.25,metalness:.1})),true,false);g.add(b);const st=new THREE.Mesh(new THREE.CylinderGeometry(.01,.01,1.2,4),mat('#ffffff'));st.position.y=-1.2;g.add(st);g.position.set(x,y,z);scene.add(g);extras.push({kind:'balloon',x,y,z,mesh:g,hit:false,ph:R()*6})}}
  if(ev==='coins'){const x0=(R()-.5)*4;for(let i=0;i<34;i++){const z=-(7+i*2),x=x0+Math.sin(i*.35)*3.2,y=2.6+Math.sin(i*.22)*1.6+i*.02;const m=shadowed(new THREE.Mesh(coinGeo,coinMat),true,false);m.position.set(x,y,z);scene.add(m);extras.push({kind:'coin',x,y,z,mesh:m,hit:false})}}
  if(ev==='birds')for(let i=0;i<7;i++){const z=-(14+i*9+R()*5),y=2.2+R()*4,x=(R()-.5)*16,m=birdMesh();m.position.set(x,y,z);scene.add(m);extras.push({kind:'bird',x,y,z,mesh:m,hit:false,vx:(R()<.5?-1:1)*(1.5+R()*1.5),ph:R()*6,near:false})}
  // quelques pièces toujours semées sur le parcours (l'aimant sert à quelque chose)
  for(let i=0;i<6;i++){const z0=-(16+i*22+R()*10),x0=(R()-.5)*10,y0=2+R()*4;for(let k=0;k<3;k++){const z=z0-k*1.6,m=shadowed(new THREE.Mesh(coinGeo,coinMat),true,false);m.position.set(x0,y0,z);scene.add(m);extras.push({kind:'coin',x:x0,y:y0,z,mesh:m,hit:false})}}
  if(ev==='portals')for(let i=0;i<3;i++){const z=-(18+i*36+R()*8),x=(R()-.5)*8,y=2.6+R()*3;
    for(const[zz,col,exit]of[[z,'#8b5cff',false],[z-24,'#ff9d00',true]]){const g=new THREE.Group();g.add(new THREE.Mesh(new THREE.TorusGeometry(1.5,.17,12,40),mat(col,{emissive:C(col),emissiveIntensity:.8,roughness:.3})));
      const d=new THREE.Mesh(new THREE.CircleGeometry(1.4,32),new THREE.MeshBasicMaterial({color:C(col),transparent:true,opacity:.35,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));g.add(d);g.position.set(x,y,zz);scene.add(g);
      extras.push({kind:exit?'deco':'portal',x,y,z:zz,mesh:g,hit:exit})}}
  if(ev==='jet'){const x=(R()-.5)*4,y=6.5+R()*1.5,z0=-12,z1=-92,L=z0-z1;const[c,g]=(()=>{const c=document.createElement('canvas');c.width=64;c.height=64;return[c,c.getContext('2d')]})();
    g.fillStyle='rgba(255,255,255,0)';g.fillRect(0,0,64,64);g.strokeStyle='rgba(255,255,255,.9)';g.lineWidth=6;g.beginPath();g.moveTo(14,44);g.lineTo(32,22);g.lineTo(50,44);g.stroke();
    const tx=new THREE.CanvasTexture(c);tx.wrapS=tx.wrapT=THREE.RepeatWrapping;tx.repeat.set(6,L/4);
    const m=new THREE.Mesh(new THREE.CylinderGeometry(1.9,1.9,L,24,1,true),new THREE.MeshBasicMaterial({map:tx,color:C('#5ee7ff'),transparent:true,opacity:.45,side:THREE.DoubleSide,depthWrite:false}));
    m.rotation.x=-Math.PI/2;m.position.set(x,y,(z0+z1)/2);scene.add(m);extras.push({kind:'jet',x,y,z:(z0+z1)/2,z0,z1,r:1.9,mesh:m,tx,hit:false})}
  if(ev==='pads')for(let i=0;i<6;i++){const z=-(16+i*15+R()*6),x=(R()-.5)*8,g=new THREE.Group();
    const b=shadowed(new THREE.Mesh(new THREE.CylinderGeometry(1.7,1.8,.35,28),mat('#1d1442',{roughness:.6})));b.position.y=.18;g.add(b);
    const top=new THREE.Mesh(new THREE.CylinderGeometry(1.45,1.45,.05,28),mat('#ff3d7f',{roughness:.4}));top.position.y=.38;g.add(top);
    const rim=new THREE.Mesh(new THREE.TorusGeometry(1.58,.1,8,32),mat('#ffd400',{roughness:.4}));rim.rotation.x=Math.PI/2;rim.position.y=.38;g.add(rim);
    g.position.set(x,groundH(x,z),z);scene.add(g);extras.push({kind:'pad',x,y:0,z,mesh:g,hit:false})}
  if(ev==='ghost'){const gh=store.get('ghost',null);if(gh&&gh.p){const g=new THREE.Group();g.add(glow('#9fb4ff',2.2));const l=label('FANTÔME','#9fb4ff','#1d1442');l.scale.multiplyScalar(.5);l.position.y=.9;g.add(l);
    const p0=gh.p[0];g.position.set(p0[0],p0[1],p0[2]);scene.add(g);extras.push({kind:'ghost',x:p0[0],y:p0[1],z:p0[2],p:gh.p,d:gh.d,mesh:g,hit:false})}}
  if(ev==='mystery')for(let i=0;i<5;i++)mkPU('mystery',(R()-.5)*9,2.4+R()*3,-(12+i*17+R()*6));
  if(ev==='target'||gameMode==='target'){const z=-(22+R()*(gameMode==='target'?40:28))*(1+.12*lg),x=(R()-.5)*8,m=targetMesh();m.position.set(x,groundH(x,z),z);scene.add(m);extras.push({kind:'target',x,y:0,z,mesh:m,hit:true})}}
// tour de lancement pour le mode « Toit »
const tower=new THREE.Group();{const h=24,b=shadowed(new THREE.Mesh(new THREE.BoxGeometry(7,h,7),mat('#b9c3cf',{roughness:.5,metalness:.4})));b.position.y=h/2;tower.add(b);
  for(let y=2;y<h;y+=3){const w=new THREE.Mesh(new THREE.BoxGeometry(7.05,1.4,7.05),mat('#3a5470',{roughness:.15,metalness:.6}));w.position.y=y;tower.add(w)}
  const top=shadowed(new THREE.Mesh(new THREE.BoxGeometry(7.6,.5,7.6),mat('#8a5a35')));top.position.y=h+.25;tower.add(top)}
tower.position.set(0,0,12);tower.visible=false;scene.add(tower);
const TOWER_Y=24.5,TOWER_Z=8.8;

// ---------- Physique ----------
let GG=G;
function physStep(s,p,wind,dt,steer){const G=GG;
  const D=G/(p.glide*p.vt*p.vt);s.t=(s.t||0)+dt;s.gam+=(1-(p.eff==null?1:p.eff))*1.4*Math.sin(s.t*5.5)*dt;
  const phiT=steer*0.65;s.gam+=(s.pitch||0)*.9*dt*Math.min(1,s.v/5);s.phi+=(phiT-s.phi)*Math.min(1,dt*4);
  let lift=G*(1+1.5*(s.v/p.vt-1));if(s.v<p.vt*.55)lift*=s.v/(p.vt*.55);lift=Math.max(0,lift);
  const drag=D*s.v*s.v*(1+Math.abs(s.phi)*.4+Math.abs(s.pitch||0)*.15);
  s.v+=(-G*Math.sin(s.gam)-drag*(s.dragMul||1)+(s.thrust||0))*dt;s.v=Math.max(.5,s.v);
  s.gam+=((lift*Math.cos(s.phi)-G*Math.cos(s.gam))/Math.max(s.v,1.5))*dt;s.gam=Math.max(-1.35,Math.min(1.1,s.gam));
  s.psi+=G*Math.tan(s.phi)/Math.max(s.v,2)*p.turn*dt;
  let up=0;for(const t of thermals){const d=Math.hypot(s.x-t.x,s.z-t.z);if(d<t.r)up+=t.up*(1-(d/t.r)**2)*Math.max(0,1-s.y/14)}
  const cg=Math.cos(s.gam);s.x+=(s.v*Math.sin(s.psi)*cg+wind.x)*dt;s.z+=(-s.v*Math.cos(s.psi)*cg+wind.z)*dt;s.y+=(s.v*Math.sin(s.gam)+up)*dt}

// ---------- Modes de jeu ----------
const MODES=[{id:'career',name:'Carrière',desc:'Ligues et saisons de 5 lancers contre 9 adversaires. Monte de ligue pour débloquer matériaux, techniques et plans.'},
  {id:'target',name:'Cible',desc:'Vise le centre de la cible au sol. Plus tu es près, plus tu marques.',unit:'pts'},
  {id:'slalom',name:'Slalom d’anneaux',desc:'Un parcours de 16 anneaux : enchaîne-les sans en rater.',unit:'anneaux'},
  {id:'roof',name:'Toit de la ville',desc:'Lance depuis le toit d’une tour de 25 m et reste le plus longtemps en l’air.',unit:'s'},
  {id:'endless',name:'Vol sans fin',desc:'Ton avion a un petit moteur. Chaque anneau remplit le carburant : enchaîne-les pour ne jamais retomber.',unit:'m'},
  {id:'night',name:'Vol de nuit',desc:'Toujours la nuit, la ville illuminée et pièces ×1,5.'},
  {id:'daily',name:'Défi du jour',desc:'Même événement, même mission et même vent pour tout le monde aujourd’hui.'},
  {id:'train',name:'Entraînement',desc:'Lancers libres sans classement. Tu choisis le vent.'},
  {id:'online',name:'En ligne',desc:'Affronte de vrais joueurs.',soon:true}];
const modeRec=m=>{const v=Meta.rec(m.id);return v?(m.unit==='s'?fmt(v)+' s':m.unit==='pts'?v+' pts':m.unit==='anneaux'?v+' anneaux':fmt(v)+' m'):'—'};
const today=()=>{const d=new Date();return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate()};
function daily(){const d=store.get('daily',{});return d.day===today()?d:{day:today(),best:0,tries:0}}
const WINDS=[{id:'none',name:'Aucun'},{id:'light',name:'Léger'},{id:'strong',name:'Fort'},{id:'random',name:'Au hasard'}];
function renderModes(){$('modeList').innerHTML=MODES.map(m=>`<button class="mode${m.id===gameMode?' on':''}" data-m="${m.id}" ${m.soon?'disabled':''}><b>${m.name}${m.soon?' <em>Bientôt</em>':''}</b><span>${m.desc}</span>${m.id==='career'?`<small>Ligue ${esc(League.L.name)} · lancer ${League.throwN}/${SEASON}</small>`:m.id==='daily'?`<small>Meilleur aujourd’hui : ${daily().best?fmt(daily().best)+' m':'—'}</small>`:m.unit?`<small>Record : ${modeRec(m)}</small>`:''}</button>`).join('')+
  `<div class="windpick"${gameMode==='train'?'':' hidden'}><span>Vent :</span>${WINDS.map(w=>`<button class="chip${w.id===trainWind?' on':''}" data-w="${w.id}">${w.name}</button>`).join('')}</div>`}
$('modeList').addEventListener('click',e=>{const w=e.target.closest('[data-w]');if(w){trainWind=w.dataset.w;store.set('trainWind',trainWind);renderModes();return}
  const b=e.target.closest('[data-m]');if(!b||b.disabled)return;if(gameMode===b.dataset.m&&b.dataset.m!=='train'){startGame();return}gameMode=b.dataset.m;store.set('mode',gameMode);renderModes();if(gameMode!=='train')startGame()});
$('modeGo').onclick=()=>startGame();
function startGame(){if(!design){openWorkshop(true);return}if(!plane)makePlane();show(null);ready()}

// ---------- Partie ----------
let PW=null,steerS=0,snapCam=true,mode='menu',paused=false,S=null,P=null,wind={x:0,z:0},baseWind={x:0,z:0},windKmh=0,t=0,flightT=0,steer=0,landT=0,shake=0,nextMile=10,aim=null,seasonOut=null;
const planeObj=new THREE.Group();planeObj.rotation.order='YXZ';scene.add(planeObj);let planeMesh=null;
function buildPlane(){if(planeMesh)planeObj.remove(planeMesh);if(!plane)return;planeMesh=planeGroup(plane.layers,plane.keelX,plane,plane.style||{color:'white',pattern:'lines'},matLg());planeObj.add(planeMesh)}
function newWind(){let sp,a=R()*Math.PI*2;gustAmp=1;if(run&&run.ev.id==='storm'){sp=5.5+R()*2;gustAmp=2.2;baseWind={x:Math.sin(a)*sp,z:-Math.cos(a)*sp};windKmh=Math.round(sp*3.6);return}if(gameMode==='train'){sp=trainWind==='none'?0:trainWind==='light'?1+R()*1.5:trainWind==='strong'?3.5+R()*1.5:(R()<.15?0:R()*4.5)}else sp=R()<.15?0:R()*4.5;
  baseWind={x:Math.sin(a)*sp,z:-Math.cos(a)*sp};windKmh=Math.round(sp*3.6)}
let S0z=0;
function pickEvent(){if(gameMode==='target')return EVENTS.find(e=>e.id==='target');if(gameMode==='slalom')return EVENTS.find(e=>e.id===['coins','moon','storm','birds'][Math.floor(R()*4)]);
  const pool=EVENTS.filter(e=>(e.id!=='target'||gameMode!=='roof')&&e.id!==lastEv&&(e.id!=='ghost'||(store.get('ghost',null)||{}).p));const e=pool[Math.floor(R()*pool.length)];lastEv=e.id;return e}
let lastEv=null;
function pickMission(ev){if(gameMode==='target')return{def:{ok:r=>r.tgt>=60},txt:'Atterris près du centre (60 pts)'};if(gameMode==='slalom')return{def:{ok:r=>r.rings>=10},txt:'Passe dans 10 anneaux'};
  if(ev.id==='target')return{def:{ok:r=>r.tgt>=30},txt:'Atterris dans la cible'};
  const EM={portals:{ok:r=>r.portals>=2,txt:'Traverse 2 portails'},pads:{ok:r=>r.bounces>=2,txt:'Rebondis sur 2 trampolines'},jet:{ok:r=>r.jet,txt:'Entre dans le courant-jet'},
    ghost:{ok:r=>r.ghost,txt:'Dépasse ton fantôme'},mystery:{ok:r=>r.bubbles>=2,txt:'Ouvre 2 boîtes mystère'}};
  if(EM[ev.id]&&R()<.7)return{def:EM[ev.id],txt:EM[ev.id].txt};
  const ms=MISSIONS.filter(m=>gameMode!=='roof'||m.id!=='low'),d=ms[Math.floor(R()*ms.length)],m=d.make(matLg());return Object.assign(m,{def:d})}
function ready(){mode='ready';paused=false;if(gameMode==='daily'){seed=(today()+daily().tries*7919)%2147483646+1;R=srand}else R=Math.random;
  const ev=pickEvent();run={ev,m:null,gp:[],maxY:0,portals:0,bounces:0,jet:false,ghost:false,flyCoins:0,combo:0,comboT:0,maxCombo:0,rings:0,bubbles:0,balloons:0,dodges:0,low:0,lowT:0,time:0,tgt:0};run.m=pickMission(ev);GG=ev.id==='moon'?G*.7:G;
  Snd.setHype(true);newWind();placeObjects(ev.id);run.nextZ=-150;run.nextGate=-48;run.cmul=1;if(gameMode==='career'||gameMode==='train'||gameMode==='daily'||gameMode==='endless'||gameMode==='night')streamFill();else{run.nextZ=-1e9;run.nextGate=-1e9}{const tr=R();World.setTime(gameMode==='night'?'night':tr<.5?'day':tr<.75?'sunset':'night')}tower.visible=gameMode==='roof';showEvent();R=Math.random;fxT=fx0();$('pw').hidden=true;calmBubble.visible=false;drawBest();buildPlane();trailN=0;trailGeo.setDrawRange(0,0);nextMile=10;
  const mult=LEAGUES[matLg()].mult;P=Object.assign({},plane,{glide:plane.glide*mult,vt:plane.vt*Math.sqrt(mult)});{const mf=Coll.mutFx();if(mf){if(mf.glide)P.glide*=mf.glide;if(mf.turn)P.turn*=mf.turn;if(mf.eff)P.eff=Math.min(1,(P.eff==null?1:P.eff)*mf.eff)}}PW=Object.assign({},P,{glide:P.glide*1.8});steerS=0;
  S0z=gameMode==='roof'?TOWER_Z:0;S={x:0,y:gameMode==='roof'?TOWER_Y+LAUNCH_H:hill(0,0)+LAUNCH_H,z:S0z,v:0,gam:.12,psi:0,phi:0};$('hint').textContent='TIRE VERS LE BAS !';$('hint').style.display='';$('power').style.display='none';
  document.body.classList.add('ingame');snapCam=true;updHud(0);updMission();updCombo()}
// carte « événement surprise » : les noms défilent comme une machine à sous puis s'arrêtent
let evtTimer=null;
function showEvent(){const e=$('evt'),ev=run.ev;clearInterval(evtTimer);e.hidden=false;let k=0;const n=9+Math.floor(Math.random()*4);$('evtDesc').textContent='';$('evtMis').textContent='';
  evtTimer=setInterval(()=>{k++;const x=k<n?EVENTS[Math.floor(Math.random()*EVENTS.length)]:ev;$('evtName').textContent=x.name;e.style.setProperty('--ec',x.col);Snd.tick();
    if(k>=n){clearInterval(evtTimer);$('evtDesc').textContent=ev.desc;$('evtMis').textContent='Mission : '+run.m.txt;Snd.boost()}},70)}
function launch(power,yaw){S.fuel=3.5;S.efuel=gameMode==='endless'?4:0;S.v=4+12*power;S.t=0;S.psi=yaw;S.gam=.12+power*.2;mode='fly';flightT=0;$('hint').style.display='none';clearInterval(evtTimer);$('evt').hidden=true;if(run.ev.id==='turbo'){fxT.flame=4;Snd.flame()}if(power>.9)pop('MAX POWER !','p')}
const distOf=()=>Math.hypot(S.x,S.z-S0z);
function finishRun(d){const r=run;if(!r)return null;{const gh=store.get('ghost',null);if(r.gp&&r.gp.length>3&&(!gh||d>gh.d))store.set('ghost',{d:Math.round(d),p:r.gp})}const tg=extras.find(e=>e.kind==='target');if(tg){const dd=Math.hypot(S.x-tg.x,S.z-tg.z);r.tgtD=dd;r.tgt=dd<1.5?100:dd<3?60:dd<5?30:dd<9?10:0;
    if(r.tgt>=30){pop(r.tgt===100?'DANS LE MILLE !':'DANS LA CIBLE !','l');confetti(r.tgt===100?160:60)}}
  r.time=flightT;const ok=r.m.def.ok(r,d);const rushOn=Coll.rush().on;let mult=(r.cmul||1)*(r.ev.id==='storm'?2:1)*(r.ev.id==='target'&&r.tgt>=30?2:1)*(rushOn?2:1)*(gameMode==='night'?1.5:1);
  const distC=Math.round(d/2),missC=ok?25:0,total=Math.round((r.flyCoins+distC)*mult)+missC;Meta.add(total);
  const q=[].concat(Meta.track('throws',1),Meta.track('rings',r.rings),Meta.track('coins',total),Meta.track('dist',d),Meta.track('combo',r.maxCombo),Meta.track('mission',ok?1:0),Meta.track('bubbles',r.bubbles),Meta.track('modes',1,gameMode),Meta.track('balloons',r.balloons));
  let val=null,mrec=false;const md=MODES.find(m=>m.id===gameMode);if(md&&md.unit){val=gameMode==='target'?r.tgt:gameMode==='slalom'?r.rings:gameMode==='endless'?Math.round(d):Math.round(flightT*10)/10;mrec=Meta.setRec(gameMode,val)}
  const badges=gameMode==='train'?[]:Coll.check({d,combo:r.maxCombo,night:World.time==='night',ghost:r.ghost,portals:r.portals});Coll.adTick();
  return{ok,mult,distC,missC,total,q,val,mrec,badges,rushOn}}
function land(){mode='landed';Snd.land();buzz(35);landT=0;shake=.35;steerOff();$('pw').hidden=true;calmBubble.visible=false;fxT=fx0();$('combo').hidden=true;
  const d=distOf(),fin=finishRun(d),prev=best||0,rec=d>prev;if(rec){best=d;store.set('bestFree',best)}
  if(rec&&prev){confetti();pop('RECORD !','y');Snd.record()}
  let res=null,dRec=false;if(gameMode==='career'){res=League.play(d);seasonOut=res.end?res.out:null}
  if(gameMode==='daily'){const dd=daily();dd.tries++;if(d>dd.best){dd.best=d;dRec=true}store.set('daily',dd)}
  setTimeout(()=>showResult(d,rec,res,dRec,fin),1000)}
function showResult(d,rec,res,dRec,fin){const Lg=League.L;$('rdist').textContent=fmt(d)+' m';$('stamp').hidden=!(rec||dRec);$('stamp').textContent=rec?'NOUVEAU RECORD !':'MEILLEUR DU JOUR !';
  const n=League.stars(d);$('stars').innerHTML=[0,1,2].map(i=>`<i class="${i<n?'on':''}">★</i>`).join('');
  $('rplane').textContent=plane.name+' · vent '+windKmh+' km/h';
  if(fin){const md=MODES.find(m=>m.id===gameMode);$('rinfo').innerHTML=`<div class="rrow"><span>Événement</span><b style="color:${run.ev.col}">${esc(run.ev.name)}</b></div>`+
    (md&&md.unit?`<div class="rrow${fin.mrec?' ok':''}"><span>${md.name}${fin.mrec?' · NOUVEAU RECORD':''}</span><b>${gameMode==='roof'?fmt(fin.val)+' s':fin.val+' '+md.unit}</b></div>`:'')+
    `<div class="rrow ${fin.ok?'ok':'ko'}"><span>Mission : ${esc(run.m.txt)}</span><b>${fin.ok?'✓ +25':'✗'}</b></div>`+
    `<div class="rrow"><span>Pièces : vol ${run.flyCoins} + distance ${fin.distC}${fin.mult>1?' · ×'+fin.mult:''}${run.maxCombo>1?' · combo max ×'+run.maxCombo:''}</span><b>${coinSvg} +${fin.total}</b></div>`+
    fin.q.map(q=>`<div class="rrow ok"><span>Quête réussie : ${esc(Meta.qText(q))}</span><b>+${q.reward}</b></div>`).join('')+(fin.rushOn?'<div class="rrow ok"><span>Heure de pointe</span><b>pièces ×2</b></div>':'')+fin.badges.map(b=>`<div class="rrow ok"><span>Nouveau titre : ${esc(b.name)}</span><b>🏅</b></div>`).join('');if(fin.badges.length)setTimeout(()=>{pop('NOUVEAU TITRE !','p');Snd.record();buzz(60)},900);if(fin.q.length)setTimeout(()=>{pop('QUÊTE RÉUSSIE !','l');Snd.record()},600)}else $('rinfo').innerHTML='';$('table').hidden=gameMode!=='career';$('season').hidden=true;
  if(gameMode==='career'){$('rfold').textContent='Ligue '+Lg.name;$('rbest').textContent=res.end?'Saison terminée':'Lancer '+League.throwN+' / '+SEASON;
    const rows=League.standings();$('table').innerHTML=rows.map((r,i)=>`<div class="${r.me?'me ':''}${i<UP&&League.idx<LEAGUES.length-1?'up':i>=10-DOWN&&League.idx>0?'dn':''}"><span>${i+1}</span><span>${esc(r.name)}</span><span>${r.best?fmt(r.best)+' m':'—'}</span></div>`).join('');
    requestAnimationFrame(()=>{const tb=$('table'),me=tb.querySelector('.me');if(me)tb.scrollTop=me.offsetTop-tb.clientHeight/2});
    if(res.end){const se=$('season'),nx=LEAGUES[League.idx+(res.out==='up'?1:res.out==='down'?-1:0)];se.hidden=false;se.className=res.out==='up'?'up':res.out==='down'?'dn':'';
      const nl=League.idx+1,un=nl<6?[MATS[nl].name,...TUNES.filter(t=>t.lg===nl).map(t=>t.name),...PLANS.filter(p=>p.lg===nl).map(p=>'plan '+p.name)]:[];
      se.textContent=res.out==='up'?'MONTÉE ! → '+nx.name+(League.max<nl&&un.length?' · À débloquer : '+un.join(', '):''):res.out==='down'?'Descente → '+nx.name:'Maintien en '+Lg.name+' ('+res.rank+'e)';
      $('again').textContent='SAISON SUIVANTE';if(res.out==='up'){confetti(200);Snd.record()}else if(res.out==='down')Snd.err()}else $('again').textContent='RELANCER'}
  else{$('again').textContent='RELANCER';$('rfold').textContent=(MODES.find(m=>m.id===gameMode)||MODES[0]).name;$('rbest').textContent=gameMode==='daily'?'Meilleur du jour '+fmt(daily().best)+' m':'Record '+fmt(best)+' m'}
  const ad=$('adRow');ad.innerHTML='';if(fin&&fin.total>0&&Coll.adReady()){ad.innerHTML=`<button class="go alt yl" id="adX2">×2 PIÈCES : +${fin.total} <small>(pub)</small></button>`;$('adX2').onclick=()=>{Coll.adUse();Meta.add(fin.total);ad.innerHTML='<small>Pièces doublées ! (Dans l’app, ce bouton lancera une courte pub.)</small>';Snd.record();confetti(60);buzz(40)}}
  if(!store.get('onboarded',false)){store.set('onboarded',true);setTimeout(()=>pop('ENSUITE : PLIE TON PROPRE AVION !','c','20%'),1400)}
  show('result');Snd.setHype(false);for(let i=0;i<n;i++)setTimeout(()=>Snd.star(i),250+i*220);if(rec)confetti(90);$('again').focus()}
$('again').onclick=()=>{if(seasonOut){const before=League.max;League.next(seasonOut);const o=seasonOut;seasonOut=null;if(o==='up'){plane=null;if(design)makePlane();if(League.idx>before){showUnlock(League.idx);return}}pop(o==='up'?'LIGUE '+League.L.name.toUpperCase()+' !':'NOUVELLE SAISON','y')}show(null);ready()};
$('refold').onclick=()=>openWorkshop(false);$('toMenu').onclick=()=>goHome();
function updHud(d){$('dist').innerHTML=fmt(d)+'<small>m</small>';$('best').textContent=best?fmt(best)+' m':'—';
  $('wtxt').textContent=windKmh?windKmh+' km/h':'Calme';$('arrow').style.transform=`rotate(${Math.atan2(baseWind.x,-baseWind.z)*180/Math.PI}deg)`;$('arrow').style.opacity=windKmh?1:.25;
  $('alt').textContent='Altitude '+fmt(Math.max(0,S?S.y-groundH(S.x,S.z):0))+' m';
  if(gameMode==='career'){const rows=League.standings(),third=rows[UP-1].me?rows[UP]:rows[UP-1],me=Math.max(League.me,d);
    $('lname').textContent='LIGUE '+League.L.name.toUpperCase();$('linfo').textContent='Lancer '+Math.min(SEASON,League.throwN+(mode==='landed'?0:1))+'/'+SEASON+' · Top 3 = montée ('+(third.best?fmt(third.best)+' m':'—')+')';$('lbar').style.width=Math.min(100,third.best?me/third.best*100:0)+'%'}
  else if(['target','slalom','roof'].includes(gameMode)){const md=MODES.find(m=>m.id===gameMode),tg=extras.find(e=>e.kind==='target');$('lname').textContent=md.name.toUpperCase();
    $('linfo').textContent=gameMode==='target'?(tg?'Cible à '+Math.round(Math.hypot(tg.x,tg.z))+' m':''):gameMode==='slalom'?'Anneaux '+(run?run.rings:0)+' / '+rings.length:'Temps en l’air '+fmt(flightT)+' s';
    $('linfo').textContent+=' · record '+modeRec(md);$('lbar').style.width=gameMode==='slalom'&&rings.length?(run?run.rings:0)/rings.length*100+'%':'0%'}
  else{const b=gameMode==='daily'?daily().best:best;$('lname').textContent=gameMode==='daily'?'DÉFI DU JOUR':'ENTRAÎNEMENT';$('linfo').textContent=gameMode==='daily'?'Meilleur du jour : '+(b?fmt(b)+' m':'—'):'Vent '+WINDS.find(w=>w.id===trainWind).name.toLowerCase();$('lbar').style.width=Math.min(100,b?d/b*100:0)+'%'}}

// ---------- Contrôles ----------
const cv=$('gl');let ptr=null;
const PRED=40,predPos=new Float32Array(PRED*3),predGeo=new THREE.BufferGeometry();predGeo.setAttribute('position',new THREE.BufferAttribute(predPos,3));
// trajectoire prévue : de petites billes stables (les points en pixels scintillaient)
const predPts=new THREE.InstancedMesh(new THREE.SphereGeometry(.05,10,8),new THREE.MeshBasicMaterial({color:C('#ffd400'),transparent:true,opacity:.85,depthWrite:false}),PRED);predPts.visible=false;predPts.frustumCulled=false;scene.add(predPts);const _pm=new THREE.Object3D();
function predict(power,yaw){if(!Settings.get('traj')){predPts.visible=false;return}const s={x:S.x,y:S.y,z:S.z,v:4+12*power,gam:.12+power*.2,psi:yaw,phi:0,t:0,thrust:P.opts&&P.opts.engine?2.2:0};
  let n=0;for(let i=0;i<PRED*8&&n<PRED;i++){physStep(s,P,baseWind,1/128,0);if(s.y<=groundH(s.x,s.z))break;if(i%8===0){predPos.set([s.x,s.y,s.z],n*3);n++}}
  for(let i=0;i<n;i++){_pm.position.set(predPos[i*3],predPos[i*3+1],predPos[i*3+2]);_pm.scale.setScalar(1-i/PRED*.6);_pm.updateMatrix();predPts.setMatrixAt(i,_pm.matrix)}predPts.count=n;predPts.instanceMatrix.needsUpdate=true;predPts.visible=true}
function aimVals(){const dx=aim.x0-aim.x1,dy=aim.y1-aim.y0,m=Math.min(innerWidth,innerHeight);const power=Math.min(1,Math.hypot(dx,Math.max(dy,0))/(m*.45));
  const yaw=Math.max(-.6,Math.min(.6,Math.atan2(dx,Math.max(dy,1))*.8));return{power,yaw}}
function drawAim(){const svg=$('aim');if(!aim){svg.innerHTML='';predPts.visible=false;return}const{power,yaw}=aimVals();
  svg.innerHTML=`<line x1="${aim.x0}" y1="${aim.y0}" x2="${aim.x1}" y2="${aim.y1}" stroke="#1d1442" stroke-width="12" stroke-linecap="round"/><line x1="${aim.x0}" y1="${aim.y0}" x2="${aim.x1}" y2="${aim.y1}" stroke="#ffd400" stroke-width="6" stroke-dasharray="10 10" stroke-linecap="round"/><circle cx="${aim.x0}" cy="${aim.y0}" r="12" fill="#fff" stroke="#1d1442" stroke-width="4"/><circle cx="${aim.x1}" cy="${aim.y1}" r="${16+power*14}" fill="#ff3d7f" stroke="#1d1442" stroke-width="4"/><text x="${aim.x1}" y="${aim.y1+58}" text-anchor="middle" font-family="Lilita One" font-size="22" fill="#fff" stroke="#1d1442" stroke-width="5" paint-order="stroke">${Math.round(power*100)} %</text>`;
  $('power').style.display='block';$('power').firstElementChild.style.height=power*100+'%';Snd.aim(power);if(power>.05)predict(power,yaw);else predPts.visible=false}
let joy=null,pitchIn=0;
function updJoy(){const R0=42/Settings.get('sens');let dx=(joy.x-joy.x0)/R0,dy=(joy.y-joy.y0)/R0;const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l}
  const dz=v=>Math.abs(v)<.12?0:Math.sign(v)*(Math.abs(v)-.12)/.88;steer=dz(dx);pitchIn=dz(dy)*.7*(Settings.get('invert')?-1:1);const Rv=42;
  $('aim').innerHTML=`<circle cx="${joy.x0}" cy="${joy.y0}" r="${Rv}" fill="rgba(255,255,255,.12)" stroke="rgba(255,255,255,.7)" stroke-width="2.5"/><circle cx="${joy.x0+dx*Rv}" cy="${joy.y0+dy*Rv}" r="15" fill="#ffd400" stroke="#1d1442" stroke-width="3"/>`}
function steerOff(){steer=0;pitchIn=0;if(joy){joy=null;$('aim').innerHTML=''}}
cv.addEventListener('pointerdown',e=>{if(ptr!==null||paused)return;ptr=e.pointerId;cv.setPointerCapture(e.pointerId);
  if(mode==='ready'){aim={x0:e.clientX,y0:e.clientY,x1:e.clientX,y1:e.clientY};drawAim()}else if(mode==='fly'){joy={x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY};updJoy()}});
cv.addEventListener('pointermove',e=>{if(e.pointerId!==ptr)return;if(mode==='ready'&&aim){aim.x1=e.clientX;aim.y1=e.clientY;drawAim()}else if(mode==='fly'&&joy){joy.x=e.clientX;joy.y=e.clientY;updJoy()}});
const upH=e=>{if(e.pointerId!==ptr)return;ptr=null;
  if(mode==='ready'&&aim){const{power,yaw}=aimVals();aim=null;drawAim();if(power>.08){launch(power,yaw);Snd.launch(power);pop('GLISSE POUR PILOTER','c','62%')}else{$('power').style.display='none';Snd.aimStop()}}steerOff()};
cv.addEventListener('pointerup',upH);cv.addEventListener('pointercancel',upH);
const keys={};const kUpd=()=>{steer=(keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0);pitchIn=((keys.ArrowDown?1:0)-(keys.ArrowUp?1:0))*(Settings.get('invert')?-1:1)};
addEventListener('keydown',e=>{keys[e.key]=1;if(e.key==='Escape'&&document.body.classList.contains('ingame'))togglePause();if(mode==='fly')kUpd()});addEventListener('keyup',e=>{keys[e.key]=0;if(mode==='fly')kUpd()});

// ---------- Menus ----------
const PANELS=['home','modes','settings','pause','fold','result','leagues','unlock','coll','week','chest','hello'];
function show(id){PANELS.forEach(p=>$(p).hidden=p!==id);if(id&&id!=='pause'&&id!=='result')document.body.classList.remove('ingame')}
function goHome(){mode='menu';paused=false;Snd.setHype(false);steerOff();aim=null;drawAim();$('hint').style.display='none';
  renderHome();show('home');
  if(!plane&&design)makePlane();if(plane){buildPlane();S={x:0,y:hill(0,0)+LAUNCH_H,z:0,v:0,gam:.12,psi:0,phi:0}}snapCam=true}
// ---------- Accueil : pièces, cadeau du jour, quêtes ----------
function renderHome(){$('homeInfo').innerHTML=`<span class="badge" style="background:${League.L.css}">Ligue ${esc(League.L.name)}</span> <span class="badge" style="background:#fff6c2">${coinSvg} ${Meta.coins}</span>`+(best?` <span class="badge">Record ${fmt(best)} m</span>`:'');
  const d=Meta.dailyState(),cur=d.claimable?d.day:0,doneUpTo=d.claimable?d.day-1:d.day;
  $('dailyBox').innerHTML=`<div class="dhead"><span>Cadeau du jour</span>${d.claimable?`<button class="go sm" id="claim">RÉCUPÉRER</button>`:`<small>Prochain dans ${Meta.untilMidnight()}</small>`}</div>
    <div class="dl">${Meta.LADDER.map((g,i)=>`<div class="${i+1===cur?'now':i<doneUpTo?'done':''}${i===6?' big':''}">J${i+1}<br>${i===6?g+' + Holo':g}</div>`).join('')}</div>`+(d.lost?'<small>Série perdue : on repart du jour 1.</small>':d.forgiven?'<small>Jour raté pardonné, ta série continue !</small>':'');
  const qs=Meta.quests();$('questBox').innerHTML=`<div class="dhead"><span>Quêtes du jour</span><small>Nouvelles dans ${Meta.untilMidnight()}</small></div>`+qs.map(q=>`<div class="q${q.done?' done':''}"><span>${q.done?'✓ ':''}${esc(Meta.qText(q))}</span><b>${q.v}/${q.n} · +${q.reward}</b><div class="bar"><i style="width:${q.v/q.n*100}%"></i></div></div>`).join('');
  const cb=$('claim');if(cb)cb.onclick=()=>{const r=Meta.claimDaily();if(!r)return;if(r.day===7)Coll.check({d:0,streak7:true});confetti(r.day===7?200:80);Snd.record();buzz(40);pop('JOUR '+r.day+' : +'+r.gain+' PIÈCES'+(r.item?' + PAPIER HOLO !':''),'y');renderHome()}
  renderHomeExtras()}
function renderHomeExtras(){const tt=Coll.title();if(tt)$('homeInfo').innerHTML+=` <span class="badge" style="background:#e9d7ff">🏅 ${esc(tt)}</span>`;
  const r=Coll.rush();$('rushBox').innerHTML=r.on?`<div class="strip on"><span>⚡ HEURE DE POINTE : pièces ×2</span><small>encore ${Coll.fmtLeft(r.left)}</small></div>`:`<div class="strip"><span>⚡ Heure de pointe (pièces ×2)</span><small>dans ${Coll.fmtLeft(r.in)}</small></div>`;
  const lw=Coll.lastWeek,cl=Coll.chestLeft();Coll.week();
  $('chestBox').innerHTML=(lw&&!lw.claimed?`<div class="strip on"><span>🏆 Semaine finie : ${lw.rank}e !</span><button class="go sm" id="wClaim">RÉCOMPENSE</button></div>`:'')+
    (cl<=0?`<div class="strip on"><span>🎁 Coffre gratuit prêt !</span><button class="go sm" id="cOpen">OUVRIR</button></div>`:`<div class="strip"><span>🎁 Coffre gratuit</span><small>dans ${Coll.fmtLeft(cl)}</small></div>`);
  const co=$('cOpen');if(co)co.onclick=()=>{const res=Coll.openChest('free');if(res)showChest(res,'COFFRE GRATUIT')};
  const wc=$('wClaim');if(wc)wc.onclick=()=>{const res=Coll.claimWeek();if(res)showChest(res.chest||{coins:0,item:null},`${res.rank}e DE LA SEMAINE`,res.coins)}}
function itemCard(it){if(!it)return'';const R=Coll.RAR[it.r];let sw='';
  if(it.cat==='c'){const c=Plane3D.COLORS.find(x=>x.id===it.id);sw=`style="background:${c.c}"`}
  else if(it.cat==='p')sw=`style="background-image:url(${Plane3D.surface({color:'white',pattern:it.id},0).url})"`;
  else if(it.cat==='trail'){const t=Coll.TRAILS.find(x=>x.id===it.id);sw=`style="background:${t.rainbow?'linear-gradient(90deg,#ff3d7f,#ffd400,#7dff4d,#22d3ee,#8b5cff)':t.col}"`}
  return`<div class="card"><span class="rar" style="background:${R.col}">${R.name}</span><div class="sw" ${sw}>${it.cat==='mut'?'🧬':''}</div><span>${esc(it.name)}</span></div>`}
function showChest(res,title,extraCoins=0){show('chest');$('chestTitle').textContent=title;$('chestBoxArt').textContent='🎁';$('chestOut').innerHTML='';Snd.tick();buzz(30);
  setTimeout(()=>{$('chestBoxArt').textContent='✨';const coins=res.coins+extraCoins;$('chestOut').innerHTML=`<p class="out" style="font-size:28px">${coinSvg} +${coins}</p>`+(res.item?itemCard(res.item)+'<small>Ajouté à ta collection</small>':'');
    Snd.record();buzz(60);confetti(res.item&&(res.item.r==='e'||res.item.r==='l')?220:90)},900)}
$('chestOk').onclick=()=>{goHome()};
// ----- Collection : tout ce qu'on peut obtenir, en silhouette tant que ce n'est pas débloqué -----
let collTab='trail';
const COLL_TABS=[['trail','Traînées'],['p','Papiers'],['c','Couleurs'],['mut','Mutations'],['title','Titres']];
function collItems(tab){if(tab==='trail')return Coll.TRAILS.map(t=>({cat:'trail',id:t.id,name:t.name,r:t.r,how:'Coffres'}));
  if(tab==='mut')return Coll.MUTS.map(m=>({cat:'mut',id:m.id,name:m.name,r:m.r,how:m.desc}));
  if(tab==='title')return Coll.BADGES.map(b=>({cat:'title',id:b.id,name:b.name,r:b.r,how:b.desc}));
  if(tab==='c')return Plane3D.COLORS.map(c=>({cat:'c',id:c.id,name:c.name,r:Coll.rarOfLg(c.lg),how:'Boutique ou coffre'}));
  return Plane3D.PATTERNS.map(p=>({cat:'p',id:p.id,name:p.name,r:Coll.rarOfLg(p.lg),how:p.excl?'Cadeau du 7e jour':'Boutique ou coffre'}))}
function renderColl(){$('collInfo').innerHTML=`<span class="badge">${Coll.count()} / ${Coll.total()} objets</span> <span class="badge" style="background:#fff6c2">${coinSvg} ${Meta.coins}</span>`;
  $('collTabs').innerHTML=COLL_TABS.map(([id,n])=>`<button class="go alt${id===collTab?' on':''}" data-t="${id}">${n}</button>`).join('');
  const eq=Coll.eq(),st=(design&&design.style)||style||{};
  $('collGrid').innerHTML=collItems(collTab).map(it=>{const own=Coll.has(it.cat,it.id),R=Coll.RAR[it.r];
    const on=(it.cat==='trail'&&eq.trail===it.id)||(it.cat==='mut'&&eq.mut===it.id)||(it.cat==='title'&&eq.title===it.id)||(it.cat==='c'&&st.color===it.id)||(it.cat==='p'&&st.pattern===it.id);
    if(!own)return`<div class="card lock"><span class="rar" style="background:${R.col}">${R.name}</span><div class="sw">?</div><span>???</span><small>${esc(it.how)}</small></div>`;
    const c=itemCard(it).replace('<div class="card">',`<div class="card${on?' eq':''}" data-c="${it.cat}" data-i="${it.id}">`);return c.replace('</div></div>',`</div>`).replace(/<\/span><\/div>$/,`</span><small>${on?'Équipé':it.cat==='title'||it.cat==='mut'?esc(it.how):'Toucher pour équiper'}</small></div>`)}).join('')}
$('collTabs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;collTab=b.dataset.t;renderColl();Snd.tick()});
$('collGrid').addEventListener('click',e=>{const c=e.target.closest('.card[data-c]');if(!c)return;const k=c.dataset.c,id=c.dataset.i;
  if(k==='c'||k==='p'){style=Object.assign({color:'white',pattern:'lines'},(design&&design.style)||style||{},k==='c'?{color:id}:{pattern:id});if(design){design.style=style;store.set('design',design);plane=null;makePlane()}}else Coll.equip(k,id);Snd.tick();buzz(10);renderColl()});
$('bColl').onclick=()=>{show('coll');renderColl()};$('collBack').onclick=()=>goHome();
// ----- Classement de la semaine -----
function renderWeek(){const rows=Coll.table(),me=rows.findIndex(r=>r.me)+1;
  $('weekInfo').innerHTML=`<span class="badge">Ton rang : ${Coll.week().best?me+'e':'—'}</span> <span class="badge" style="background:#fff6c2">Fin dans ${Coll.fmtLeft(Coll.weekEnd()-Date.now())}</span>`;
  $('weekList').innerHTML=rows.map((r,i)=>`<div class="wk${r.me?' me':''}${i===0?' t1':''}"><span>${i+1}</span><span>${esc(r.name)}${r.title?`<small>🏅 ${esc(r.title)}</small>`:''}</span><b>${r.best?fmt(r.best)+' m':'—'}</b></div>`).join('');
  $('weekRew').innerHTML='<small>Récompenses le lundi : 1er = 500 pièces + coffre légendaire · top 3 = 300 + coffre · top 10 = 150 + coffre · sinon 50. Ton meilleur vol de la semaine compte (hors Entraînement).</small>';
  requestAnimationFrame(()=>{const L=$('weekList'),m=L.querySelector('.me');if(m)L.scrollTop=m.offsetTop-L.clientHeight/2})}
$('bWeek').onclick=()=>{show('week');renderWeek()};$('weekBack').onclick=()=>goHome();
setInterval(()=>{if(!$('home').hidden)renderHome()},30000);
// ---------- Ligues : parcours et récompenses ----------
function leagueUnlocks(i){return{mat:MATS[i],tech:TUNES.filter(t=>t.lg===i),plans:PLANS.filter(p=>p.lg===i&&p.id!=='free')}}
const matUrl=i=>Plane3D.surface({color:'white',pattern:i<2?'lines':'plain'},i).url;
function renderLeagues(){const mx=maxLg();$('leagueList').innerHTML=LEAGUES.map((L,i)=>{const u=leagueUnlocks(i),lk=i>mx,cur=i===League.idx;
  return`<div class="lg${lk?' lock':''}${cur?' cur':''}"><div class="sw2" style="background-image:url(${matUrl(i)})"></div><div><b>${i+1}. ${esc(L.name)}</b>${cur?'<em>Ta ligue</em>':lk?'<em>'+'Verrouillée'+'</em>':''}
    <small><b style="font-size:13px">Matériau :</b> ${lk?'???':esc(u.mat.name)+' · '+esc(u.mat.fly)}</small>
    <small><b style="font-size:13px">Technique :</b> ${u.tech.length?(lk?'???':u.tech.map(t=>esc(t.name)).join(', ')):'Pliage de base'}</small>
    <small><b style="font-size:13px">Plans :</b> ${u.plans.length?(lk?'???':u.plans.map(p=>esc(p.name)).join(', ')):'—'} · ${Math.min(10,5+i)} plis max</small></div></div>`}).join('')}
$('bLeagues').onclick=()=>{renderLeagues();show('leagues')};$('leaguesBack').onclick=goHome;
// révélation quand on monte de ligue
function showUnlock(i){const u=leagueUnlocks(i);$('uName').textContent='Ligue '+LEAGUES[i].name;
  $('uList').innerHTML=`<div class="un"><i style="background-image:url(${matUrl(i)})"></i><div><small>NOUVEAU MATÉRIAU</small><b>${esc(u.mat.name)}</b><small>${esc(u.mat.desc)} ${esc(u.mat.fly)}</small></div></div>`+
    u.tech.map(t=>`<div class="un"><i>✂</i><div><small>NOUVELLE TECHNIQUE</small><b>${esc(t.name)}</b><small>${esc(t.desc)}</small></div></div>`).join('')+
    u.plans.map(p=>`<div class="un"><i>✈</i><div><small>NOUVEAU PLAN</small><b>${esc(p.name)}</b></div></div>`).join('')+`<div class="un"><i>+1</i><div><small>PLIS</small><b>${Math.min(10,5+i)} plis maximum</b></div></div>`;
  show('unlock');confetti(220);Snd.record()}
$('uTry').onclick=()=>{openWorkshop(false);setTab(TUNES.some(t=>t.lg===League.idx)?'tune':'fold')};$('uLater').onclick=()=>{show(null);ready()};
$('bPlay').onclick=()=>{renderModes();show('modes')};$('bHangar').onclick=()=>openWorkshop(false);$('bSettings').onclick=()=>{setBack='home';renderSettings();show('settings')};
$('modesBack').onclick=goHome;
let setBack='home';$('setBack').onclick=()=>show(setBack);
function togglePause(){if(!$('pause').hidden){paused=false;show(null)}else if(mode!=='menu'){paused=true;steerOff();show('pause')}}
$('pauseBtn').onclick=togglePause;$('bResume').onclick=togglePause;$('bPauseSet').onclick=()=>{setBack='pause';renderSettings();show('settings')};$('bQuit').onclick=goHome;
const SETS=[{k:'music',name:'Volume de la musique',type:'range',min:0,max:1,step:.05},{k:'sfx',name:'Volume des effets',type:'range',min:0,max:1,step:.05},
  {k:'quality',name:'Qualité graphique',type:'seg',opts:[['low','Basse'],['med','Moyenne'],['high','Haute']]},{k:'sens',name:'Sensibilité du pilotage',type:'range',min:.5,max:1.6,step:.05},
  {k:'invert',name:'Inverser haut et bas en vol',type:'toggle'},{k:'traj',name:'Afficher la trajectoire au lancer',type:'toggle'},{k:'unlockAll',name:'Mode test du prototype : tout débloquer',type:'toggle'}];
function renderSettings(){$('setList').innerHTML=SETS.map(s=>{const v=Settings.get(s.k);
  if(s.type==='range')return`<label class="set"><span>${s.name}</span><input type="range" id="s_${s.k}" min="${s.min}" max="${s.max}" step="${s.step}" value="${v}"></label>`;
  if(s.type==='seg')return`<div class="set"><span>${s.name}</span><div class="seg">${s.opts.map(([id,n])=>`<button data-k="${s.k}" data-v="${id}" aria-pressed="${v===id}">${n}</button>`).join('')}</div></div>`;
  return`<label class="set"><span>${s.name}</span><input type="checkbox" class="tog" id="s_${s.k}" ${v?'checked':''}></label>`}).join('')}
$('setList').addEventListener('input',e=>{const k=e.target.id.slice(2);Settings.set(k,e.target.type==='checkbox'?e.target.checked:+e.target.value);if(k==='unlockAll'){plane=null;if(design)makePlane();if(S&&plane)buildPlane()}});
$('setList').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b){Settings.set(b.dataset.k,b.dataset.v);renderSettings()}});
Settings.on(k=>{if(k==='music'||k==='sfx')Snd.setVolumes(Settings.get('music'),Settings.get('sfx'))});Snd.setVolumes(Settings.get('music'),Settings.get('sfx'));
['pointerdown','pointerup','touchend','click','keydown'].forEach(e=>addEventListener(e,()=>Snd.unlock(),true));
document.addEventListener('click',e=>{if(e.target.closest('button'))Snd.click()});

// ---------- Boucle ----------
const camPos=new THREE.Vector3(5,4,6),camLook=new THREE.Vector3(0,2,0),V=(x,y,z)=>new THREE.Vector3(x,y,z);
const baseFov=()=>innerWidth<innerHeight?70:55;
let last=performance.now();
function frame(now){requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000);last=now;t+=dt;
  const gust=1+gustAmp*(.25*Math.sin(t*.7)+.15*Math.sin(t*1.9+1)),wk=fxT.calm>0?0:1;wind={x:baseWind.x*gust*wk,z:baseWind.z*gust*wk};
  if(S&&!paused){
    if(mode==='fly'){const eng=P.opts&&P.opts.engine;if(eng)S.fuel=Math.max(0,(S.fuel==null?3.5:S.fuel)-dt);if(gameMode==='endless')S.efuel=Math.max(0,S.efuel-dt);S.thrust=(fxT.flame>0?3:0)+(fxT.rocket>0?9:0)+(eng&&S.fuel>0?1.6:0)+(S.efuel>0?2.4:0);if(S.efuel>0&&Math.random()<.5)emit('#7dff4d',.2,true);S.pitch=pitchIn;S.dragMul=fxT.calm>0?.65:1;if(eng&&S.fuel>0&&Math.random()<.6)emit('#22d3ee',.2,true);
      // pilotage assisté : virage lissé, et l'avion revient tout seul à son meilleur angle de plané quand on ne tire pas
      steerS+=(steer-steerS)*Math.min(1,dt*6);if(Math.abs(pitchIn)<.1&&S.v>3)S.gam+=(-.07-S.gam)*Math.min(1,dt*1.1);
      const dS=fxT.slow>0?dt*.45:dt,PP=fxT.wings>0?PW:P;for(let i=0;i<4;i++)physStep(S,PP,wind,dS/4,steerS);flightT+=dS;
      run.maxY=Math.max(run.maxY,S.y-groundH(S.x,S.z));if(flightT>=run.gp.length*.1&&run.gp.length<900)run.gp.push([+S.x.toFixed(2),+S.y.toFixed(2),+S.z.toFixed(2)]);
      if(fxT.wings>0&&Math.random()<.5)emit('#7dff4d',.25,true);if(fxT.slow>0&&Math.random()<.4)emit('#b49bff',.3,true);
      if(fxT.magnet>0)for(const e of extras)if(!e.hit&&(e.kind==='coin'||e.kind==='balloon')){const dx=S.x-e.x,dy=S.y-e.y,dz=S.z-e.z,dd=Math.hypot(dx,dy,dz);if(dd<9){const k=Math.min(1,dt*5);e.x+=dx*k;e.y+=dy*k;e.z+=dz*k;e.mesh.position.set(e.x,e.y,e.z)}}
      for(const p of pickups)if(!p.hit&&Math.hypot(S.x-p.x,S.y-p.y,S.z-p.z)<1.3){p.hit=true;p.mesh.visible=false;grabPU(p.type)}
      let act=null;for(const k in fxT)if(fxT[k]>0){fxT[k]-=dt;act=k}
      if(fxT.flame>0){emit(Math.random()<.5?'#ff7a1a':'#ffd400',.4,true);emit('#ff3d00',.3,true)}
      if(fxT.rocket>0){emit('#ffd400',.55,true);emit('#bbbbbb',.7,false);if(Math.random()<.3)shake=Math.max(shake,.06)}
      calmBubble.visible=fxT.calm>0||fxT.shield>0;calmBubble.material.color.copy(C(fxT.shield>0?'#ffd400':'#22d3ee'));calmBubble.position.set(S.x,S.y,S.z);
      if(!act&&gameMode==='endless'){$('pw').hidden=false;$('pwn').textContent='CARBURANT';$('pw').style.setProperty('--pwc','#7dff4d');$('pwb').style.width=Math.min(100,S.efuel/6*100)+'%'}else if(act){$('pw').hidden=false;$('pwn').textContent=PU[act].name;$('pw').style.setProperty('--pwc',PU[act].col);$('pwb').style.width=Math.max(0,fxT[act]/PU[act].dur*100)+'%'}else $('pw').hidden=true;
      for(const r of rings)if(!r.hit&&Math.abs(S.z-r.z)<.5&&Math.hypot(S.x-r.x,S.y-r.y)<r.r+.1){r.hit=true;S.v+=r.big?3:1.5;if(gameMode==='endless'){S.efuel=Math.min(6,S.efuel+(r.big?3:1.6));pop('+ CARBURANT','l','30%')}S.gam=Math.max(S.gam,.05);r.tor.material=ringDone;run.rings++;score(r.big?60:10,r.big?'ANNEAU D’OR !':'BOOST !',r.big?'y':'c');Snd.boost();buzz(15);shake=.12;if(r.big)confetti(60)}
      for(const th of thermals)if(!th.hit&&Math.hypot(S.x-th.x,S.z-th.z)<th.r){th.hit=true;score(5,'ÇA MONTE !','y');Snd.thermal()}
      if((flightT*4|0)!==(run.sf|0)){run.sf=flightT*4;if(run.nextZ>-1e8)streamFill()}
      for(const e of extras){if(e.hit)continue;if(e.kind==='gate'){if(S.z<e.z){e.hit=true;if(Math.abs(S.x-e.x)<7){const G=S.x<e.x?e.A:e.B;G.f();score(15,G.t.replace('\n',' '),'l');Snd.boost();buzz(25);confetti(25);e.mesh.children.forEach(c=>{if(c.material&&c.material.opacity!==undefined)c.material.opacity*=.4})}}continue}
        const ey=e.mesh.position.y,dd=Math.hypot(S.x-e.x,S.y-ey,S.z-e.z);
        if(e.kind==='coin'&&dd<1.05){e.hit=true;e.mesh.visible=false;score(3,'','y',true);Snd.tick()}
        else if(e.kind==='balloon'&&dd<1.05){e.hit=true;e.mesh.visible=false;run.balloons++;score(12,'POP !','p');Snd.star(2)}
        else if(e.kind==='portal'&&dd<1.6){e.hit=true;S.z-=24;trailN=0;run.portals++;score(25,'TÉLÉPORTÉ !','p');Snd.warp();confetti(30);shake=.2}
        else if(e.kind==='jet'){e.tx.offset.y-=dt*3;if(S.z<e.z0&&S.z>e.z1&&Math.hypot(S.x-e.x,S.y-e.y)<e.r){S.v=Math.min(S.v+7*dt,22);S.gam+=(0-S.gam)*Math.min(1,dt*2);if(Math.random()<.5)emit('#5ee7ff',.3,true);if(!e.in){e.in=true;run.jet=true;score(15,'COURANT-JET !','c');Snd.boost()}}}
        else if(e.kind==='ghost'){const f=flightT/.1,i=Math.floor(f);if(i>=e.p.length-1){e.mesh.visible=false;if(!e.passed&&distOf()>e.d){e.passed=true;run.ghost=true;score(30,'FANTÔME BATTU !','l');confetti(50)}}else{const a=e.p[i],b=e.p[i+1],u=f-i;e.mesh.position.set(a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u)}}
        else if(e.kind==='bird'&&!e.done){if(dd<.8){e.done=true;S.v*=.55;run.combo=0;run.comboT=0;updCombo();pop('PIGEON !','p');shake=.3;Snd.err();e.vx*=3}else if(dd<2.8)e.near=true;else if(e.near&&S.z<e.z-1){e.done=true;run.dodges++;score(8,'ESQUIVE !','l')}}}
      {const alt=S.y-groundH(S.x,S.z);if(alt<1.3&&S.v>5.5&&flightT>.6){run.lowT+=dt;if(run.lowT>.8&&!run.lowOn){run.lowOn=true;run.low++;score(8,'RASE-MOTTES !','l')}}else if(alt>2.2){run.lowT=0;run.lowOn=false}}
      if(run.comboT>0){run.comboT-=dt;if(run.comboT<=0){run.combo=0;updCombo()}}run.time=flightT;if((t*4|0)!==(run.mt|0)){run.mt=t*4;updMission()}
      const d=distOf();if(d>=nextMile){if(nextMile%50===0)pop(nextMile+' m !','l');Snd.mile(nextMile);nextMile+=10}
      Snd.wind(S.v+Math.hypot(wind.x,wind.z));
      const g=groundH(S.x,S.z);if(S.y<=g+.04){const pad=extras.find(e=>e.kind==='pad'&&Math.hypot(S.x-e.x,S.z-e.z)<1.9);
        if(pad||fxT.shield>0){S.y=g+.15;S.gam=pad?.6:.4;S.v=Math.max(S.v,pad?9:7);if(!pad)fxT.shield=0;else run.bounces++;score(pad?20:10,pad?'BOING !':'REBOND !','l');Snd.boing();buzz(30);shake=.2}else{S.y=g+.04;land()}}
      else if(World.hitBuilding(S.x,S.y,S.z)){if(fxT.shield>0){fxT.shield=0;S.x-=Math.sign(S.x)*1.6;S.psi=-S.psi;S.v*=.8;score(10,'REBOND !','l');Snd.boing();shake=.3}else{pop('BOUM !','p');shake=.5;buzz(90);land()}}
      {const tr=Coll.trail();if(tr.rainbow)trail.material.color.setHSL((t*.35)%1,.9,.6);else trail.material.color.copy(C(tr.col));trail.material.opacity=tr.id==='white'?.55:.9;if(tr.part&&Math.random()<.45)emit(tr.rainbow?`hsl(${(t*120)%360},90%,65%)`:tr.part,.22,true)}
      if(trailN>=TRAIL){trailPos.copyWithin(0,3);trailN=TRAIL-1}trailPos.set([S.x,S.y,S.z],trailN*3);trailN++;trailGeo.attributes.position.needsUpdate=true;trailGeo.setDrawRange(0,trailN);updHud(d)}
    else if(mode==='landed')landT+=dt;
    else if(mode==='ready'){S.psi=aim?aimVals().yaw:0;S.phi=0;S.gam=.12}
    else if(mode==='menu'){S.psi=0;S.phi=Math.sin(t*.8)*.1;S.gam=.05}}
  if(S){const bob=mode==='ready'||mode==='menu'?Math.sin(t*2.5)*.04:0;planeObj.visible=!!plane;planeObj.position.set(S.x,S.y+bob,S.z);
    planeObj.rotation.set(mode==='landed'?-.05:S.gam,-S.psi,mode==='landed'?0:-S.phi+(mode==='ready'?Math.sin(t*1.7)*.08:0));
    let tp,tl;
    if(mode==='menu'){const a=t*.15;tp=V(S.x+Math.sin(a)*2.4,S.y-.2,S.z+Math.cos(a)*2.4);tl=V(S.x,S.y-1.15,S.z)}
    else if(mode==='ready'){tp=V(S.x-Math.sin(S.psi)*1.35,S.y+.42,S.z+Math.cos(S.psi)*1.35);tl=V(S.x+Math.sin(S.psi)*12,S.y,S.z-Math.cos(S.psi)*12)}
    else{const fx=Math.sin(S.psi),fz=-Math.cos(S.psi),k=mode==='landed'?Math.min(1,landT):0;
      tp=V(S.x-fx*(2.3+k*2)+k*2,Math.max(S.y+.75+k*1.5,groundH(S.x,S.z)+.6),S.z-fz*(2.3+k*2));tl=V(S.x+fx*4*(1-k),S.y,S.z+fz*4*(1-k))}
    if(snapCam){camPos.copy(tp);camLook.copy(tl);snapCam=false}if(!paused){camPos.lerp(tp,Math.min(1,dt*(mode==='fly'?5:mode==='menu'?1.5:3)));camLook.lerp(tl,Math.min(1,dt*6))}camera.position.copy(camPos);
    if(shake>0){shake-=dt;camera.position.x+=(Math.random()-.5)*shake*.8;camera.position.y+=(Math.random()-.5)*shake*.8}
    camera.lookAt(camLook);const tf=baseFov()+(mode==='fly'?Math.min(1,S.v/12)*10:0);camera.fov+=(tf-camera.fov)*Math.min(1,dt*3);camera.updateProjectionMatrix()}
  const p=wGeo.attributes.position.array,c=camera.position;
  for(let i=0;i<WN;i++){let x=p[i*3]+wind.x*dt*1.5,z=p[i*3+2]+wind.z*dt*1.5;if(x<-20)x+=40;if(x>20)x-=40;if(z<-20)z+=40;if(z>20)z-=40;p[i*3]=x;p[i*3+2]=z}
  windPts.position.copy(c);wGeo.attributes.position.needsUpdate=true;windPts.material.opacity=windKmh&&mode!=='menu'?.6:0;
  thermTex.offset.y-=dt*.25;rings.forEach((r,i)=>{r.tor.rotation.y=Math.sin(t*1.5+i)*.4;r.tor.scale.setScalar(1+Math.sin(t*4+i)*.04)});
  pickups.forEach((p,i)=>{p.mesh.position.y=p.y+Math.sin(t*3+i)*.15});
  for(const e of extras){if(e.kind==='coin'&&!e.hit)e.mesh.rotation.y=t*3+e.z;else if(e.kind==='balloon')e.mesh.position.y=e.y+Math.sin(t*1.5+e.ph)*.25;
    else if(e.kind==='bird'){e.x+=e.vx*dt;if(Math.abs(e.x)>13)e.vx=-e.vx;e.mesh.position.set(e.x,e.y+Math.sin(t*2+e.ph)*.3,e.z);e.mesh.rotation.y=e.vx>0?-Math.PI/2:Math.PI/2;const f=Math.sin(t*14+e.ph)*.7;e.mesh.userData.w[0].rotation.z=f;e.mesh.userData.w[1].rotation.z=-f}}
  drawFx(dt);updParts(dt);if(S)World.updPeople(dt,S,mode==='fly',t);prevLoop(dt);
  World.render(S)}
// démarrage
if(design){try{makePlane()}catch(e){design=null}}
if(window.claude&&window.claude.hot){const h=window.claude.hot;h.snapshot&&h.snapshot(()=>({}));h.ready&&h.ready(()=>{})}
function firstRun(){let L=[HALF];const pl=PLANS.find(p=>p.id==='classic')||PLANS[1];for(const[a,b]of pl.steps){const r=foldPaper(L,a,b);if(r.ok)L=r.layers}
  design={layers:L,keelX:80,opts:{},style:{color:'sky',pattern:'stripes'}};store.set('design',design);gameMode='career';store.set('mode','career');makePlane();startGame()}
function askName(then){show('hello');const i=$('nameIn');i.value='';setTimeout(()=>i.focus(),100);
  $('nameGo').onclick=()=>{const v=i.value.trim().replace(/\s+/g,' ');if(v.length<3){$('nameErr').textContent='3 caractères minimum';Snd.err();return}if(!/^[\p{L}\p{N} _.\-]+$/u.test(v)){$('nameErr').textContent='Lettres, chiffres, espace, _ . - seulement';Snd.err();return}
    store.set('name',v);Snd.unlock&&Snd.unlock();Snd.record();then()};i.onkeydown=e=>{if(e.key==='Enter')$('nameGo').click()}}
$('setReset').onclick=()=>{if(confirm('Tout effacer et repartir de zéro ?')){localStorage.removeItem('zak.ver');location.reload()}};
World.resize();if(!store.get('name',null))askName(()=>{if(!store.get('onboarded',false)&&!design)firstRun();else goHome()});else if(!store.get('onboarded',false)&&!design)firstRun();else goHome();requestAnimationFrame(frame);
}
