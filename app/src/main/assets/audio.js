// Zero-asset procedural Web Audio synthesizer for Kanyon İzi.
const Sound=(()=>{
 let ctx=null,master=null,enabled=false,ready=false;
 let eng1=null,eng2=null,engFilter=null,engGain=null;
 let skidSrc=null,skidFilter=null,skidGain=null;
 let nitroSrc=null,nitroFilter=null,nitroGain=null;
 let noiseBuf=null,lastGear=1,bridgeStep=0;

 function createNoise(ac){
  const len=ac.sampleRate;
  const buf=ac.createBuffer(1,len,ac.sampleRate);
  const data=buf.getChannelData(0);
  for(let i=0;i<len;i++)data[i]=Math.random()*2-1;
  return buf;
 }

 async function init(){
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)return false;
  try{
   if(!ctx){
    ctx=new AC();
    master=ctx.createGain();master.gain.value=.55;master.connect(ctx.destination);
    noiseBuf=createNoise(ctx);

    // Dual-oscillator rally engine + warm lowpass filter
    eng1=ctx.createOscillator();eng1.type='sawtooth';
    eng2=ctx.createOscillator();eng2.type='triangle';
    engFilter=ctx.createBiquadFilter();engFilter.type='lowpass';engFilter.frequency.value=260;engFilter.Q.value=2.1;
    engGain=ctx.createGain();engGain.gain.value=0;
    const g2=ctx.createGain();g2.gain.value=.55;
    eng1.connect(engFilter);eng2.connect(g2);g2.connect(engFilter);
    engFilter.connect(engGain);engGain.connect(master);
    eng1.start();eng2.start();

    // Tire skid / gravel / snow noise channel (bandpass white noise)
    skidSrc=ctx.createBufferSource();skidSrc.buffer=noiseBuf;skidSrc.loop=true;
    skidFilter=ctx.createBiquadFilter();skidFilter.type='bandpass';skidFilter.frequency.value=950;skidFilter.Q.value=2.4;
    skidGain=ctx.createGain();skidGain.gain.value=0;
    skidSrc.connect(skidFilter);skidFilter.connect(skidGain);skidGain.connect(master);
    skidSrc.start();

    // Nitro turbine whoosh channel
    nitroSrc=ctx.createBufferSource();nitroSrc.buffer=noiseBuf;nitroSrc.loop=true;
    nitroFilter=ctx.createBiquadFilter();nitroFilter.type='bandpass';nitroFilter.frequency.value=1600;nitroFilter.Q.value=1.2;
    nitroGain=ctx.createGain();nitroGain.gain.value=0;
    nitroSrc.connect(nitroFilter);nitroFilter.connect(nitroGain);nitroGain.connect(master);
    nitroSrc.start();
    ready=true;
   }
   if(ctx.state==='suspended')await ctx.resume();
   return true;
  }catch{return false;}
 }

 async function toggle(force){
  const ok=await init();
  if(!ok)return false;
  enabled=typeof force==='boolean'?force:!enabled;
  if(!enabled)silence();
  return enabled;
 }

 function silence(){
  if(!ready||!ctx)return;
  const t=ctx.currentTime;
  engGain.gain.setTargetAtTime(0,t,.04);
  skidGain.gain.setTargetAtTime(0,t,.04);
  nitroGain.gain.setTargetAtTime(0,t,.04);
 }
 function suspend(){silence();if(ctx&&ctx.state==='running')ctx.suspend().catch(()=>{});}
 function resume(){if(enabled&&ctx&&ctx.state==='suspended')ctx.resume().catch(()=>{});}

 function update(r,active){
  if(!ready||!ctx)return;
  const t=ctx.currentTime;
  if(!enabled||!active||r.lock>0){silence();return;}

  // Car-specific engine timbre
  const car=r.car||'rally';
  const baseHz=car==='lunar'?68:car==='buggy'?56:car==='snowcat'?36:44;
  const rpm=r.rpm||.3;
  const gearFactor=1+(r.gear-1)*.11;
  const freq=baseHz*gearFactor*(.75+rpm*1.45)+(r.boosting?34:0);
  eng1.type=car==='lunar'?'triangle':'sawtooth';
  eng2.type=car==='snowcat'?'sawtooth':'triangle';
  eng1.frequency.setTargetAtTime(freq,t,.04);
  eng2.frequency.setTargetAtTime(freq*(car==='lunar'?1.5:.5),t,.04);
  engFilter.frequency.setTargetAtTime(190+rpm*560+(r.boosting?420:0),t,.05);
  engGain.gain.setTargetAtTime(r.air>0?.048:.068,t,.05);

  // Subtle shift pop when upshifting
  if(r.gear>lastGear&&r.v>6){shiftPop();}
  lastGear=r.gear;

  // Drift / brake / gravel / rail scrape noise
  const driftAmt=Math.abs(r.drift||0);
  const scrapeAmt=r.scrape||0;
  const gravelAmt=r.gravel?.45:0;
  const brakeAmt=r.brake&&r.v>5?.35:0;
  const noiseLvl=Math.min(1,Math.max(driftAmt*.75,scrapeAmt*.95,gravelAmt,brakeAmt));
  const targetFreq=scrapeAmt>.1?2100:r.ice?1550:r.biome==='snow'?620:r.gravel?480:1080+driftAmt*340;
  skidFilter.frequency.setTargetAtTime(targetFreq,t,.04);
  skidFilter.Q.setTargetAtTime(scrapeAmt>.1?4.2:r.gravel?1.1:2.6,t,.05);
  skidGain.gain.setTargetAtTime(noiseLvl*.075,t,.03);

  // Nitro jet stream
  nitroFilter.frequency.setTargetAtTime(1250+rpm*900,t,.05);
  nitroGain.gain.setTargetAtTime(r.boosting?.085:0,t,.04);

  // Rhythmic wooden/steel bridge plank clatter
  if(r.biome==='bridge'&&r.v>3){
   const step=Math.floor(r.s/3.2);
   if(step!==bridgeStep){bridgeStep=step;bridgeClack(r.v);}
  }
 }

 function tone(freq,dur,vol=.09,type='triangle',endFreq=null,delay=0){
  if(!ready||!ctx||!enabled)return;
  const t=ctx.currentTime+delay;
  const osc=ctx.createOscillator(),g=ctx.createGain();
  osc.type=type;osc.frequency.setValueAtTime(freq,t);
  if(endFreq)osc.frequency.exponentialRampToValueAtTime(Math.max(20,endFreq),t+dur);
  g.gain.setValueAtTime(.0008,t);
  g.gain.exponentialRampToValueAtTime(vol,t+Math.min(.02,dur*.25));
  g.gain.exponentialRampToValueAtTime(.0008,t+dur);
  osc.connect(g);g.connect(master);
  osc.start(t);osc.stop(t+dur+.02);
  osc.onended=()=>{g.disconnect();osc.disconnect();};
 }

 function burst(dur,freq,vol=.12,q=1.5){
  if(!ready||!ctx||!enabled||!noiseBuf)return;
  const t=ctx.currentTime;
  const src=ctx.createBufferSource();src.buffer=noiseBuf;
  const flt=ctx.createBiquadFilter();flt.type='bandpass';flt.frequency.value=freq;flt.Q.value=q;
  const g=ctx.createGain();
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
  src.connect(flt);flt.connect(g);g.connect(master);
  src.start(t);src.stop(t+dur+.02);
  src.onended=()=>{g.disconnect();flt.disconnect();src.disconnect();};
 }

 function shiftPop(){tone(120,.055,.04,'triangle',62);}
 function bridgeClack(v){
  if(!ready||!ctx||!enabled)return;
  const vol=Math.min(.045,.014+v*.002);
  tone(145+Math.random()*25,.032,vol,'triangle',78);
 }
 function nearMiss(streak=1){
  const notes=[523.25,587.33,659.25,783.99,880];
  const f=notes[Math.min(notes.length-1,Math.max(0,streak-1))];
  burst(.11,1800,.06,1.8);
  tone(f,.16,.10,'triangle',f*1.25);
 }
 function apex(){
  tone(659.25,.12,.08,'sine',783.99);
  tone(987.77,.16,.07,'triangle',null,.06);
 }
 function crystal(){
  tone(783.99,.10,.09,'sine');
  tone(1046.5,.12,.09,'sine',null,.055);
  tone(1318.5,.18,.08,'triangle',null,.11);
 }
 function checkpoint(){
  tone(440,.18,.09,'triangle');
  tone(554.37,.20,.08,'triangle',null,.06);
  tone(659.25,.28,.09,'triangle',null,.12);
 }
 function shield(){
  burst(.18,650,.14,1.2);
  tone(260,.22,.11,'sawtooth',110);
 }
 function crash(){
  burst(.34,320,.24,.9);
  tone(115,.36,.22,'sawtooth',34);
  tone(68,.40,.20,'sine',24);
 }
 function nitroStart(){
  tone(240,.22,.08,'sawtooth',620);
  burst(.16,2200,.07,1.4);
 }
 function finish(record=false){
  const seq=record?[523.25,659.25,783.99,1046.5]:[440,554.37,659.25,880];
  seq.forEach((f,i)=>tone(f,.26,.10,'triangle',null,i*.09));
 }
 function achievement(){
  tone(587.33,.14,.08,'sine');
  tone(880,.18,.09,'triangle',null,.08);
  tone(1174.66,.26,.09,'sine',null,.16);
 }
 async function horn(){
  const ok=await init();
  if(!ok||!ctx)return;
  const t=ctx.currentTime;
  for(const hz of [349,440]){
   const osc=ctx.createOscillator(),g=ctx.createGain();
   osc.type='triangle';osc.frequency.value=hz;
   g.gain.setValueAtTime(.001,t);
   g.gain.exponentialRampToValueAtTime(.14,t+.025);
   g.gain.exponentialRampToValueAtTime(.001,t+.34);
   osc.connect(g);g.connect(master);
   osc.start(t);osc.stop(t+.36);
   osc.onended=()=>{g.disconnect();osc.disconnect();};
  }
 }

 return {
  init,toggle,silence,suspend,resume,update,nearMiss,apex,crystal,checkpoint,shield,crash,nitroStart,finish,achievement,horn,
  get enabled(){return enabled;}
 };
})();
