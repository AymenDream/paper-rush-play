// ---------- Collection, coffre gratuit, classement de la semaine, heure de pointe ----------
// Tout est gardé dans ce navigateur (prototype). Dans l'app, le classement viendra du serveur.
const Coll=(()=>{
  const KEY='zak.coll';let st=null;try{st=JSON.parse(localStorage.getItem(KEY))}catch(e){}
  st=Object.assign({trails:['white'],muts:[],badges:[],eq:{trail:'white',mut:null,title:null},chestAt:0,week:null,lastWeekReward:null,adN:0,stats:{portals:0,ghosts:0}},st||{});
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
  const RAR={c:{name:'Commun',col:'#cfd6e4',w:60},r:{name:'Rare',col:'#22d3ee',w:28},e:{name:'Épique',col:'#b46bff',w:10},l:{name:'Légendaire',col:'#ffb800',w:2}};
  const TRAILS=[
    {id:'white',name:'Classique',r:'c',col:'#ffffff'},{id:'neon',name:'Néon',r:'c',col:'#22d3ee'},{id:'candy',name:'Bonbon',r:'c',col:'#ff7ab8'},
    {id:'fire',name:'Feu',r:'r',col:'#ff7a1a',part:'#ffd400'},{id:'toxic',name:'Toxique',r:'r',col:'#7dff4d',part:'#c6ff9a'},
    {id:'gold',name:'Or massif',r:'e',col:'#ffd400',part:'#fff1a6'},{id:'galaxy',name:'Galaxie',r:'e',col:'#8b5cff',part:'#ff3d7f'},
    {id:'rainbow',name:'Arc-en-ciel',r:'l',rainbow:true,part:'#ffffff'}];
  const MUTS=[
    {id:'plume',name:'Plume',r:'r',desc:'+4 % de plané',fx:{glide:1.04}},{id:'nerveux',name:'Nerveux',r:'r',desc:'+12 % de virage',fx:{turn:1.12}},
    {id:'stable',name:'Stable',r:'e',desc:'Vol plus stable',fx:{eff:1.08}},{id:'dore',name:'Doré',r:'l',desc:'+6 % de plané',fx:{glide:1.06}}];
  const BADGES=[
    {id:'d100',name:'Centenaire',desc:'Vole à 100 m',r:'c'},{id:'d250',name:'Longue distance',desc:'Vole à 250 m',r:'r'},
    {id:'d500',name:'Demi-kilomètre',desc:'Vole à 500 m',r:'e'},{id:'d1000',name:'Kilométrique',desc:'Vole à 1 000 m',r:'l'},
    {id:'combo8',name:'Combo King',desc:'Fais un combo ×8',r:'r'},{id:'night',name:'Pilote de nuit',desc:'Vole à 120 m de nuit',r:'r'},
    {id:'ghost',name:'Chasseur de fantôme',desc:'Bats ton fantôme',r:'r'},{id:'portal5',name:'Voyageur',desc:'Traverse 5 portails',r:'e'},
    {id:'top10',name:'Top 10',desc:'Finis dans le top 10 de la semaine',r:'e'},{id:'champ',name:'Champion',desc:'Finis 1er de la semaine',r:'l'},
    {id:'streak7',name:'Fidèle',desc:'Récupère le cadeau du 7e jour',r:'r'}];
  const rarOfLg=lg=>lg>=9?'l':lg>=5?'e':lg>=2?'r':'c';
  // ----- coffre gratuit toutes les 6 heures -----
  const CHEST_MS=6*3600e3;
  const fmtLeft=ms=>{const s=Math.max(0,ms/1000|0),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60);return d?`${d} j ${h} h`:h?`${h} h ${String(m).padStart(2,'0')}`:`${m} min ${String(s%60).padStart(2,'0')}`};
  function chestLeft(){return Math.max(0,st.chestAt-Date.now())}
  function pool(){const P=[];
    TRAILS.forEach(t=>{if(!st.trails.includes(t.id))P.push({cat:'trail',id:t.id,name:'Traînée '+t.name,r:t.r})});
    MUTS.forEach(m=>{if(!st.muts.includes(m.id))P.push({cat:'mut',id:m.id,name:'Mutation '+m.name,r:m.r})});
    Plane3D.COLORS.forEach(c=>{if(!Meta.owns('c',c.id))P.push({cat:'c',id:c.id,name:'Couleur '+c.name,r:rarOfLg(c.lg)})});
    Plane3D.PATTERNS.forEach(p=>{if(!Meta.owns('p',p.id))P.push({cat:'p',id:p.id,name:'Papier '+p.name,r:rarOfLg(p.lg)})});return P}
  function giveItem(it){if(it.cat==='trail')st.trails.push(it.id);else if(it.cat==='mut')st.muts.push(it.id);else Meta.give(it.cat,it.id);save()}
  // minR : rareté minimale garantie (coffres de récompense)
  function roll(minR){const order='crel',P=pool().filter(p=>!minR||order.indexOf(p.r)>=order.indexOf(minR));if(!P.length)return null;
    let tot=0;P.forEach(p=>tot+=RAR[p.r].w);let x=Math.random()*tot;for(const p of P){x-=RAR[p.r].w;if(x<=0)return p}return P[P.length-1]}
  function openChest(kind='free'){if(kind==='free'){if(chestLeft()>0)return null;st.chestAt=Date.now()+CHEST_MS}
    const big=kind!=='free',coins=Math.round((big?150:40)+Math.random()*(big?150:80));Meta.add(coins);
    const it=(big||Math.random()<.55)?roll(kind==='legend'?'e':kind==='reward'?'r':null):null;if(it)giveItem(it);save();return{coins,item:it}}
  // ----- classement de la semaine (adversaires simulés pour le prototype) -----
  const NAMES=['Zoé_vole','MaxPlane','Ines.air','NoaJet','LucasBoom','Lina_zz','Tom2Paper','Sami_fly','Jade','Hugo747','Nina.ptit','Rayan_x','Emma_O','Adam.jet','Lou_pli','Ilyes','Mila_glide','Yanis','Chloé.v','Ethan_A','Sofia','Nolan','Léa_fly','Kenzo','Maëlys','Imran','Alice_P','Gabin','Inaya','Théo_air'];
  const monday=(d=new Date())=>{const x=new Date(d);x.setHours(0,0,0,0);x.setDate(x.getDate()-((x.getDay()+6)%7));return x};
  const weekId=()=>Math.round(monday().getTime()/6048e5);
  function weekEnd(){const m=monday();m.setDate(m.getDate()+7);return m.getTime()}
  function weekProg(){const m=monday().getTime();return Math.min(1,(Date.now()-m)/6048e5)}
  function bots(id,prog){let s=id*7919+17;const r=()=>{s=(s*16807)%2147483647;return s/2147483647};
    return NAMES.map((n,i)=>{const base=60+Math.pow(r(),1.6)*520,ph=r();const k=Math.min(1,.3+.7*Math.min(1,prog*(1.1+ph*.6)));return{name:n,best:Math.round(base*k),title:r()<.25?BADGES[Math.floor(r()*BADGES.length)].name:null}})}
  function week(){const id=weekId();if(!st.week||st.week.id!==id){if(st.week&&st.week.best>0){const rows=table(st.week.id,1,st.week.best);const rank=rows.findIndex(r=>r.me)+1;st.lastWeekReward={rank,best:st.week.best,claimed:false}}st.week={id,best:0};save()}return st.week}
  function table(id=week().id,prog=weekProg(),mine=week().best){const rows=bots(id,prog);rows.push({name:playerName(),best:Math.round(mine),me:true,title:title()});rows.sort((a,b)=>b.best-a.best);return rows}
  function weekReward(rank){return rank===1?{coins:500,chest:'legend',badge:'champ'}:rank<=3?{coins:300,chest:'reward',badge:'top10'}:rank<=10?{coins:150,chest:'reward',badge:'top10'}:{coins:50,chest:null}}
  function claimWeek(){const w=st.lastWeekReward;if(!w||w.claimed)return null;w.claimed=true;const R=weekReward(w.rank);Meta.add(R.coins);if(R.badge&&!st.badges.includes(R.badge))st.badges.push(R.badge);save();
    const ch=R.chest?openChest(R.chest):null;return{rank:w.rank,coins:R.coins,chest:ch,badge:R.badge}}
  // ----- heure de pointe : pièces ×2, trois fois par jour -----
  const RUSH=[12,18,21],RUSH_MIN=30;
  function rush(){const n=new Date();for(let k=0;k<2;k++)for(const h of RUSH){const a=new Date(n);a.setDate(a.getDate()+k);a.setHours(h,0,0,0);const b=a.getTime()+RUSH_MIN*6e4;
      if(n>=a&&n<b)return{on:true,left:b-n};if(a>n)return{on:false,in:a-n}}return{on:false,in:0}}
  // ----- succès / titres -----
  function check(r){const got=[];const add=id=>{if(!st.badges.includes(id)){st.badges.push(id);got.push(BADGES.find(b=>b.id===id))}};
    if(r.d>=100)add('d100');if(r.d>=250)add('d250');if(r.d>=500)add('d500');if(r.d>=1000)add('d1000');if(r.combo>=8)add('combo8');
    if(r.night&&r.d>=120)add('night');if(r.ghost)add('ghost');st.stats.portals+=r.portals||0;if(st.stats.portals>=5)add('portal5');if(r.streak7)add('streak7');
    const w=week();if(r.d>w.best)w.best=Math.round(r.d);save();return got}
  function title(){const b=BADGES.find(x=>x.id===st.eq.title);return b?b.name:null}
  function mutFx(){const m=MUTS.find(x=>x.id===st.eq.mut);return m?m.fx:null}
  function trail(){return TRAILS.find(t=>t.id===st.eq.trail)||TRAILS[0]}
  function equip(kind,id){if(kind==='trail'&&st.trails.includes(id))st.eq.trail=id;if(kind==='mut')st.eq.mut=st.eq.mut===id?null:(st.muts.includes(id)?id:st.eq.mut);if(kind==='title')st.eq.title=st.eq.title===id?null:(st.badges.includes(id)?id:st.eq.title);save()}
  // une pub récompensée (simulée dans le prototype) tous les 3 lancers
  function adTick(){st.adN=(st.adN||0)+1;save()}function adReady(){return st.adN>=3}function adUse(){st.adN=0;save()}
  return{RAR,TRAILS,MUTS,BADGES,rarOfLg,fmtLeft,chestLeft,openChest,week,table,weekEnd,weekReward,claimWeek,get lastWeek(){return st.lastWeekReward},rush,check,title,mutFx,trail,equip,
    has:(kind,id)=>kind==='trail'?st.trails.includes(id):kind==='mut'?st.muts.includes(id):kind==='title'?st.badges.includes(id):Meta.owns(kind,id),eq:()=>st.eq,adTick,adReady,adUse,
    total(){return TRAILS.length+MUTS.length+BADGES.length+Plane3D.COLORS.length+Plane3D.PATTERNS.length},
    count(){return st.trails.length+st.muts.length+st.badges.length+Plane3D.COLORS.filter(c=>Meta.owns('c',c.id)).length+Plane3D.PATTERNS.filter(p=>Meta.owns('p',p.id)).length}};
})();
