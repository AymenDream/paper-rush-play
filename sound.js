// ---------- Son : tout est synthétisé (Web Audio), aucun fichier ----------
const Snd=(()=>{
  let ac=null,master,musicG,sfxG,noiseBuf,mode=0;  // mode 0 tout, 1 effets seuls, 2 muet
  // le mode muet de l'ancien bouton est abandonné : ce sont les réglages de volume qui décident
  let hype=false,aimO=null,windN=null,volM=.35,volS=.8;
  function init(){if(ac)return true;const C=window.AudioContext||window.webkitAudioContext;if(!C)return false;
    try{ac=new C()}catch(e){return false}
    const comp=ac.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;comp.connect(ac.destination);
    master=ac.createGain();master.gain.value=.9;master.connect(comp);
    musicG=ac.createGain();sfxG=ac.createGain();musicG.connect(master);sfxG.connect(master);applyMode();
    noiseBuf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    startMusic();return true}
  function applyMode(){if(!ac)return;const t=ac.currentTime;musicG.gain.setTargetAtTime(mode===0?.6*volM:0,t,.05);sfxG.gain.setTargetAtTime(mode<2?volS:0,t,.05)}
  const now=()=>ac.currentTime;
  let brown=null;function brownBuf(){if(brown)return brown;brown=ac.createBuffer(1,ac.sampleRate*4,ac.sampleRate);const d=brown.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){l=(l+.02*(Math.random()*2-1))/1.02;d[i]=l*3.2}return brown}
  const mtof=m=>440*2**((m-69)/12);
  function env(g,t,a,peak,dec){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+dec)}
  function tone(dest,type,f,t,dur,vol,f2){const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+dur);
    env(g,t,.005,vol,dur);o.connect(g);g.connect(dest);o.start(t);o.stop(t+dur+.05);return o}
  function noise(dest,t,dur,vol,ftype,f,f2,q=1){const s=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noiseBuf;s.loop=true;
    fl.type=ftype;fl.frequency.setValueAtTime(f,t);if(f2)fl.frequency.exponentialRampToValueAtTime(f2,t+dur);fl.Q.value=q;
    env(g,t,.004,vol,dur);s.connect(fl);fl.connect(g);g.connect(dest);s.start(t,Math.random());s.stop(t+dur+.05)}

  // ----- Musique : lo-fi calme, 74 BPM, accords jazzy, piano électrique, vinyle qui crépite -----
  // A (8 mesures) → A (8) → B (8) → A (8), avec des variations de mélodie à chaque tour
  const BPM=74,STEP=60/BPM/4,SWING=.17;
  const CH={F:[[53,57,60,64,67],41],Em:[[52,55,59,62],40],Dm:[[50,53,57,60,64],38],C:[[48,52,55,59,62],36],G:[[50,53,55,60,62],43],
            Am:[[52,55,57,60,64],45],Bb:[[50,53,57,60,64],46],G6:[[50,52,55,59],43]};
  const A=['F','Em','Dm','C','F','Em','Dm','G'],B=['Am','F','C','G6','Am','Bb','F','G'];
  const FORM=[...A,...A,...B,...A].map((c,i)=>({c,sec:i<8?'A1':i<16?'A2':i<24?'B':'A3'}));
  const PENTA=[64,67,69,72,74,76,79,81];
  let step=0,nextT=0,timer=null,lofi,rev,dly,drumG,cycle=0,phrase=null,crackle=null;
  let seed=1;const rnd=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646};
  function startMusic(){
    lofi=ac.createBiquadFilter();lofi.type='lowpass';lofi.frequency.value=2000;lofi.Q.value=.5;const warm=ac.createBiquadFilter();warm.type='lowshelf';warm.frequency.value=200;warm.gain.value=3;lofi.connect(warm);warm.connect(musicG);
    rev=ac.createConvolver();const L=ac.sampleRate*2.6,ir=ac.createBuffer(2,L,ac.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<L;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/L,2.6)}
    rev.buffer=ir;const rg=ac.createGain();rg.gain.value=.4;rev.connect(rg);rg.connect(lofi);
    dly=ac.createDelay(1.5);dly.delayTime.value=STEP*3;const fb=ac.createGain();fb.gain.value=.35;const df=ac.createBiquadFilter();df.type='lowpass';df.frequency.value=1600;
    dly.connect(df);df.connect(fb);fb.connect(dly);const dg=ac.createGain();dg.gain.value=.45;df.connect(dg);dg.connect(lofi);
    drumG=ac.createGain();drumG.gain.value=.7;drumG.connect(lofi);
    // crépitement de vinyle, en continu et très doux
    const cb=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate),cd=cb.getChannelData(0);for(let i=0;i<cd.length;i++){cd[i]=(Math.random()*2-1)*.04;if(Math.random()<.0007)cd[i]=(Math.random()<.5?-1:1)*(.4+Math.random()*.5)}
    crackle=ac.createBufferSource();crackle.buffer=cb;crackle.loop=true;const ch=ac.createBiquadFilter();ch.type='bandpass';ch.frequency.value=2500;ch.Q.value=.6;const cg=ac.createGain();cg.gain.value=.12;crackle.connect(ch);ch.connect(cg);cg.connect(musicG);crackle.start();
    nextT=now()+.1;timer=setInterval(sched,25)}
  function sched(){while(nextT<now()+.2){const sw=(step%2)?STEP*SWING:0;try{playStep(step,nextT+sw)}catch(e){}step++;if(step>=FORM.length*16){step=0;cycle++}nextT+=STEP}}
  const out=(n,send)=>{n.connect(lofi);if(send){const s=ac.createGain();s.gain.value=send;n.connect(s);s.connect(rev)}};
  // piano électrique (Rhodes) : sinus + petite cloche FM, léger trémolo, notes un peu désaccordées comme une cassette
  function ep(n,t,dur,vol){const f=mtof(n)*(1+(Math.random()-.5)*.006),c=ac.createOscillator(),m=ac.createOscillator(),mg=ac.createGain(),g=ac.createGain(),tr=ac.createOscillator(),tg=ac.createGain();
    c.type='sine';c.frequency.value=f;m.type='sine';m.frequency.value=f*7;mg.gain.setValueAtTime(f*1.4,t);mg.gain.exponentialRampToValueAtTime(f*.05,t+.35);m.connect(mg);mg.connect(c.frequency);
    tr.frequency.value=4.5;tg.gain.value=vol*.18;tr.connect(tg);tg.connect(g.gain);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.012);g.gain.setTargetAtTime(vol*.45,t+.05,.4);g.gain.setTargetAtTime(0,t+dur,.25);
    c.connect(g);out(g,.5);for(const o of[c,m,tr]){o.start(t);o.stop(t+dur+1.2)}}
  function pad(notes,t,dur,vol){const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=900;const g=ac.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+1.2);g.gain.setTargetAtTime(0,t+dur-.6,.5);f.connect(g);out(g,.7);
    notes.forEach(n=>{for(const d of[-5,5]){const o=ac.createOscillator();o.type='triangle';o.frequency.value=mtof(n+12);o.detune.value=d;o.connect(f);o.start(t);o.stop(t+dur+2)}})}
  function bass(n,t,dur,vol){const o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=mtof(n);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.02);g.gain.setTargetAtTime(0,t+dur,.12);o.connect(g);g.connect(lofi);o.start(t);o.stop(t+dur+.8)}
  function lead(n,t,dur,vol){const o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.value=mtof(n);const v=ac.createOscillator(),vg=ac.createGain();v.frequency.value=5;vg.gain.value=3;v.connect(vg);vg.connect(o.detune);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.03);g.gain.setTargetAtTime(0,t+dur,.18);o.connect(g);out(g,.4);g.connect(dly);for(const x of[o,v]){x.start(t);x.stop(t+dur+1)}}
  function kick(t,v){const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(110,t);o.frequency.exponentialRampToValueAtTime(42,t+.12);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+.35);o.connect(g);g.connect(drumG);o.start(t);o.stop(t+.4)}
  function snare(t,v){const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noiseBuf;f.type='bandpass';f.frequency.value=1800;f.Q.value=.7;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+.22);s.connect(f);f.connect(g);g.connect(drumG);
    const s2=ac.createGain();s2.gain.value=.25;g.connect(s2);s2.connect(rev);s.start(t,Math.random());s.stop(t+.25);const o=ac.createOscillator(),og=ac.createGain();o.frequency.value=190;og.gain.setValueAtTime(v*.4,t);og.gain.exponentialRampToValueAtTime(.001,t+.08);o.connect(og);og.connect(drumG);o.start(t);o.stop(t+.1)}
  function hat(t,v){const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noiseBuf;f.type='highpass';f.frequency.value=7000;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+.05);s.connect(f);f.connect(g);g.connect(drumG);s.start(t,Math.random());s.stop(t+.06)}
  function newPhrase(){const p={};let k=Math.floor(rnd()*4)+2;for(let i=0;i<32;i++)if(rnd()<(i%4===0?.32:.12)){k=Math.max(0,Math.min(PENTA.length-1,k+Math.floor(rnd()*5)-2));p[i]=PENTA[k]}return p}
  function playStep(s,t){const bar=s>>4,i=s&15,F=FORM[bar],[notes,root]=CH[F.c],sec=F.sec;
    if(i===0&&bar===0)seed=cycle*7919+13;const vel=.8+Math.random()*.3;
    if(i===0)pad(notes,t,STEP*16+.4,.03);
    // accords « traînés » comme au piano, sur le 1 et en syncope
    if(i===0)notes.forEach((n,k)=>ep(n,t+k*.025,STEP*9,.1*vel));
    if(i===10&&bar%2===1)notes.slice(1).forEach((n,k)=>ep(n,t+k*.02,STEP*5,.06*vel));
    // basse ronde
    if(i===0)bass(root,t,STEP*6,.32*vel);if(i===7)bass(root+(bar%2?7:0),t,STEP*3,.22*vel);if(i===12&&bar%4===3)bass(root+12,t,STEP*2,.18);
    // mélodie clairsemée, différente à chaque tour
    if(i===0&&bar%2===0)phrase=sec==='A1'&&cycle===0?null:newPhrase();
    if(phrase){const n=phrase[(bar%2)*16+i];if(n)lead(n,t,STEP*3,.06*vel)}
    // batterie douce (plus présente en vol)
    const dv=hype?1:.75;
    if(i===0||(i===10&&bar%2===0)||(i===7&&bar%4===3))kick(t,.55*dv*vel);
    if(i===4||i===12)snare(t,.16*dv*vel);
    if(i%2===0)hat(t,(i%4===2?.05:.028)*dv*vel);else if(Math.random()<.25)hat(t,.015*dv)}

  // ----- Effets -----
  const S={
    unlock(){if(!init())return;if(ac.state!=='running')ac.resume().catch(()=>{})},
    cycle(){mode=(mode+1)%3;try{localStorage.setItem('zak.sound',mode)}catch(e){}applyMode();return mode},
    get mode(){return mode},
    setVolumes(m,s){volM=m;volS=s;applyMode()},
    setHype(v){hype=v;if(lofi)lofi.frequency.setTargetAtTime(v?2800:1900,now(),.8)},
    click(){if(!ac)return;const t=now();tone(sfxG,'square',880,t,.05,.12,1320)},
    grab(){if(!ac)return;const t=now();noise(sfxG,t,.06,.25,'bandpass',3000,1800,2)},
    fold(){if(!ac)return;const t=now();noise(sfxG,t,.12,.5,'bandpass',1200,5000,1.5);noise(sfxG,t+.1,.05,.4,'highpass',4000);tone(sfxG,'triangle',520,t+.1,.12,.25,780)},
    err(){if(!ac)return;const t=now();tone(sfxG,'sawtooth',180,t,.12,.15,120);tone(sfxG,'sawtooth',150,t+.12,.16,.15,100)},
    tick(){if(!ac)return;tone(sfxG,'triangle',1500,now(),.03,.08)},
    wing(){if(!ac)return;const t=now();noise(sfxG,t,.25,.3,'bandpass',600,2400,2)},
    // élastique de dessin animé : petits grincements doux pendant qu'on tire, puis « twang » au lâcher
    aim(p){if(!ac)return;const st=Math.floor(p*9);if(aimO==null)aimO=-1;if(st>aimO){aimO=st;const t=now(),o=ac.createOscillator(),g=ac.createGain(),f=ac.createBiquadFilter();
        o.type='sine';o.frequency.setValueAtTime(260+p*260,t);o.frequency.exponentialRampToValueAtTime(330+p*300,t+.07);f.type='lowpass';f.frequency.value=1400;
        g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.05,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+.09);o.connect(f);f.connect(g);g.connect(sfxG);o.start(t);o.stop(t+.12)}},
    aimStop(){aimO=null},
    launch(p){if(!ac)return;const t=now();S.aimStop();
      // twang : une note qui vibre et retombe, filtrée pour rester ronde
      const o=ac.createOscillator(),lfo=ac.createOscillator(),ld=ac.createGain(),g=ac.createGain(),f=ac.createBiquadFilter();o.type='triangle';
      o.frequency.setValueAtTime(180+p*120,t);o.frequency.exponentialRampToValueAtTime(90+p*40,t+.35);lfo.frequency.value=22;ld.gain.value=18+p*20;lfo.connect(ld);ld.connect(o.frequency);
      f.type='lowpass';f.frequency.value=900;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.22,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+.4);
      o.connect(f);f.connect(g);g.connect(sfxG);o.start(t);lfo.start(t);o.stop(t+.45);lfo.stop(t+.45);
      // petit souffle doux du papier qui part
      noise(sfxG,t+.02,.35,.12+p*.08,'lowpass',900,250,.5)},
    // vent : bruit brun très filtré, doux, avec de lentes rafales
    wind(v){if(!ac)return;if(!windN){const s=ac.createBufferSource(),f=ac.createBiquadFilter(),f2=ac.createBiquadFilter(),g=ac.createGain(),lfo=ac.createOscillator(),lg=ac.createGain();
        s.buffer=brownBuf();s.loop=true;f.type='lowpass';f.frequency.value=300;f.Q.value=.2;f2.type='highpass';f2.frequency.value=60;g.gain.value=0;
        lfo.frequency.value=.35;lg.gain.value=.02;lfo.connect(lg);lg.connect(g.gain);s.connect(f);f.connect(f2);f2.connect(g);g.connect(sfxG);s.start();lfo.start();windN={s,f,g,lfo}}
      windN.f.frequency.setTargetAtTime(220+Math.min(v,20)*28,now(),.3);windN.g.gain.setTargetAtTime(Math.min(.16,.03+v*.007),now(),.3)},
    windStop(){if(windN){const w=windN;windN=null;w.g.gain.setTargetAtTime(0,now(),.25);w.s.stop(now()+1.2);w.lfo.stop(now()+1.2)}},
    boost(){if(!ac)return;const t=now();[72,76,79,84].forEach((n,i)=>tone(sfxG,'square',mtof(n),t+i*.05,.12,.16));noise(sfxG,t,.3,.25,'highpass',2000,8000)},
    thermal(){if(!ac)return;const t=now();for(let i=0;i<6;i++)tone(sfxG,'sine',mtof(79+i*2),t+i*.06,.25,.1)},
    mile(n){if(!ac)return;const t=now(),b=Math.min(24,n/10*2);tone(sfxG,'triangle',mtof(84+b),t,.1,.13);if(n%50===0){tone(sfxG,'square',mtof(88+b),t+.08,.25,.12)}},
    land(){if(!ac)return;const t=now();S.windStop();tone(sfxG,'sine',120,t,.25,.6,45);noise(sfxG,t,.25,.4,'lowpass',800,150)},
    record(){if(!ac)return;const t=now();[72,76,79,84,79,84,88].forEach((n,i)=>{tone(sfxG,'square',mtof(n),t+i*.09,i===6?.5:.12,.14);tone(sfxG,'triangle',mtof(n-12),t+i*.09,.15,.1)});noise(sfxG,t+.55,.6,.2,'highpass',6000)},
    flame(){if(!ac)return;const t=now();noise(sfxG,t,.9,.45,'lowpass',600,2400,.7);noise(sfxG,t,.25,.3,'bandpass',300,1200,2);tone(sfxG,'sawtooth',110,t,.4,.12,220)},
    rocket(){if(!ac)return;const t=now();noise(sfxG,t,1.3,.6,'bandpass',200,4000,.8);tone(sfxG,'square',160,t,.9,.14,1200);[60,64,67,72].forEach((n,i)=>tone(sfxG,'triangle',mtof(n+12),t+.15+i*.07,.15,.12))},
    boing(){if(!ac)return;const t=now();tone(sfxG,'sine',140,t,.35,.22,520);tone(sfxG,'triangle',280,t+.02,.25,.06,900)},
    warp(){if(!ac)return;const t=now();tone(sfxG,'sine',300,t,.45,.12,1600);tone(sfxG,'sine',1600,t+.2,.35,.08,400);noise(sfxG,t,.5,.08,'bandpass',800,3000,2)},
    calm(){if(!ac)return;const t=now();[79,83,86,91].forEach((n,i)=>tone(sfxG,'sine',mtof(n),t+i*.09,.9,.1));noise(sfxG,t,.6,.12,'highpass',3000,800)},
    star(i){if(!ac)return;tone(sfxG,'triangle',mtof(81+i*4),now(),.2,.18);tone(sfxG,'sine',mtof(93+i*4),now(),.25,.08)}
  };
  return S})();
