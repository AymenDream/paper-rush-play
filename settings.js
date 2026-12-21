// pseudo du joueur (choisi au premier lancement)
const playerName=()=>{try{return JSON.parse(localStorage.getItem('zak.name'))||'Toi'}catch(e){return'Toi'}};
// ---------- Paramètres du joueur (gardés dans ce navigateur) ----------
const Settings=(()=>{
  const mobile=matchMedia('(pointer:coarse)').matches;
  const def={music:.35,sfx:.8,quality:mobile?'med':'high',sens:1,invert:false,traj:true};
  let s=Object.assign({},def);
  try{Object.assign(s,JSON.parse(localStorage.getItem('zak.settings'))||{})}catch(e){}
  const subs=[];
  return{get:k=>s[k],set(k,v){s[k]=v;try{localStorage.setItem('zak.settings',JSON.stringify(s))}catch(e){}subs.forEach(f=>f(k,v))},on(f){subs.push(f)},all:()=>Object.assign({},s)};
})();
