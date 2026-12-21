// ---------- Progression du joueur : pièces, récompenses quotidiennes, quêtes du jour, records par mode ----------
const Meta=(()=>{
  const KEY='zak.meta';let st=null;try{st=JSON.parse(localStorage.getItem(KEY))}catch(e){}
  st=Object.assign({coins:0,own:{c:['white','cream','sky'],p:['plain','lines']},streak:{day:0,last:null,forgive:false},quests:null,recs:{}},st||{});
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
  const dayNum=(d=new Date())=>Math.floor((d.getTime()-d.getTimezoneOffset()*60000)/864e5);
  const subs=[];const changed=()=>{save();subs.forEach(f=>f())};
  // durée avant minuit (heure locale), en texte « 3 h 12 »
  function untilMidnight(){const n=new Date(),m=new Date(n);m.setHours(24,0,0,0);const s=Math.max(0,(m-n)/1000),h=Math.floor(s/3600),mn=Math.floor(s%3600/60);return h?`${h} h ${String(mn).padStart(2,'0')}`:`${mn} min`}
  // ----- Récompenses quotidiennes : 7 jours, un jour raté est pardonné une fois par semaine -----
  const LADDER=[50,75,100,150,200,300,500];
  function dailyState(){const t=dayNum(),s=st.streak;
    if(s.last===t)return{claimable:false,day:s.day,next:s.day%7+1};
    if(s.last==null)return{claimable:true,day:1,lost:false};
    const gap=t-s.last;
    if(gap===1)return{claimable:true,day:s.day%7+1};
    if(gap===2&&!s.forgive)return{claimable:true,day:s.day%7+1,forgiven:true};
    return{claimable:true,day:1,lost:s.day>1}}
  function claimDaily(){const d=dailyState();if(!d.claimable)return null;const s=st.streak;
    if(d.day===1)s.forgive=false;if(d.forgiven)s.forgive=true;s.day=d.day;s.last=dayNum();
    const gain=LADDER[d.day-1];st.coins+=gain;let item=null;if(d.day===7&&!st.own.p.includes('holo')){st.own.p.push('holo');item='holo'}
    changed();return{day:d.day,gain,item,forgiven:d.forgiven}}
  // ----- Quêtes du jour : 3 par jour, mêmes pour tout le monde ce jour-là -----
  const QDEF=[{id:'throws',t:n=>`Fais ${n} lancers`,n:[5,8]},{id:'rings',t:n=>`Passe dans ${n} anneaux`,n:[6,12]},{id:'coins',t:n=>`Gagne ${n} pièces`,n:[150,300]},
    {id:'dist',t:n=>`Vole à plus de ${n} m`,n:[30,45,60]},{id:'combo',t:n=>`Fais un combo ×${n}`,n:[3,5]},{id:'mission',t:n=>`Réussis ${n} missions`,n:[2,4]},
    {id:'bubbles',t:n=>`Attrape ${n} super-pouvoirs`,n:[3,5]},{id:'modes',t:n=>`Joue à ${n} modes différents`,n:[2,3]},{id:'balloons',t:n=>`Éclate ${n} ballons`,n:[5,10]}];
  function quests(){const t=dayNum();if(!st.quests||st.quests.day!==t){let s=t*9301+49297;const r=()=>{s=(s*16807)%2147483647;return s/2147483647};
      const pool=QDEF.slice();const list=[];for(let i=0;i<3;i++){const q=pool.splice(Math.floor(r()*pool.length),1)[0];list.push({id:q.id,n:q.n[Math.floor(r()*q.n.length)],v:0,done:false,reward:[60,90,130][i],seen:[]})}
      st.quests={day:t,list};save()}return st.quests.list}
  const qText=q=>(QDEF.find(d=>d.id===q.id)||QDEF[0]).t(q.n);
  // avance les quêtes ; renvoie celles qui viennent d'être réussies
  function track(id,val,extra){const done=[];for(const q of quests()){if(q.done||q.id!==id)continue;
      if(id==='dist'||id==='combo')q.v=Math.max(q.v,val);else if(id==='modes'){if(!q.seen.includes(extra))q.seen.push(extra);q.v=q.seen.length}else q.v+=val;
      if(q.v>=q.n){q.v=q.n;q.done=true;st.coins+=q.reward;done.push(q)}}
    changed();return done}
  return{
    get coins(){return st.coins},add(n){st.coins+=Math.round(n);changed()},spend(n){if(st.coins<n)return false;st.coins-=n;changed();return true},
    owns(kind,id){return st.own[kind].includes(id)},give(kind,id){if(!st.own[kind].includes(id)){st.own[kind].push(id);changed()}},
    rec(mode){return st.recs[mode]||0},setRec(mode,v){if(v>(st.recs[mode]||0)){st.recs[mode]=v;changed();return true}return false},
    LADDER,dailyState,claimDaily,quests,qText,track,untilMidnight,on(f){subs.push(f)}}
})();
