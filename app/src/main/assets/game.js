'use strict';
const $=id=>document.getElementById(id);
const keys={left:false,right:false,brake:false,boost:false};
let race=Trail.create(),phase='menu',last=0,noticeUntil=0,toastUntil=0,clockRemainder=0,frame=0;
let book,trace,reference,previousBest,friendGhost=null;
let wheelInput=0,wheelPointer=null,previousAngle=0,sliderInput=0,sliderPointer=null;
let tiltInput=0,tiltZero=0,tiltActive=false,headlights=false;
let inside=false,wiper=false,selectedCar='rally',controlMode='wheel',ghostMode='personal';
let tourState=null,lastHapticAt=0,wasBoosting=false;
let padConnected=false,padSteer=0,padBrake=false,padBoost=false,padPrevButtons=[];

// Achievements catalog (12 milestones, stored locally)
const ACHIEVEMENTS=[
 {id:'first_finish',icon:'🏁',name:'İlk İz',desc:'İlk tam yarışı tamamla.'},
 {id:'gold_medal',icon:'🥇',name:'Altın Sürücü',desc:'Herhangi bir parkurda Altın madalya kazan.'},
 {id:'near_10',icon:'⚡',name:'Kıl Payı Ustası',desc:'Tek yarışta 10 yakın geçiş yap.'},
 {id:'drift_3s',icon:'🔥',name:'Yanlama Kralı',desc:'Tek seferde 2,5 saniye kesintisiz drift yap.'},
 {id:'no_hits',icon:'💎',name:'Sıfır Hata',desc:'Hiç çarpmadan tam yarış bitir.'},
 {id:'moon_clear',icon:'🌙',name:'Gece Kuşu',desc:'Ay Geçidi tam yarışını tamamla.'},
 {id:'snow_clear',icon:'❄️',name:'Buz Kıran',desc:'Kar Sırtı tam yarışını tamamla.'},
 {id:'sprint_all',icon:'💠',name:'Kristal Avcısı',desc:'Kristal Sprintinde 10/10 kristal topla.'},
 {id:'tour_win',icon:'🏆',name:'Büyük Tur Şampiyonu',desc:'4 etaplı Kanyon Şampiyonasını tamamla.'},
 {id:'endless_2k',icon:'♾️',name:'Sonsuz Gezgin',desc:'Sonsuz İz modunda 2000 metreyi aş.'},
 {id:'daily_streak3',icon:'📅',name:'Günlük Seri',desc:'3 gün üst üste Günlük Kanyonu tamamla.'},
 {id:'speed_demon',icon:'🚀',name:'Hız Şeytanı',desc:'Nitro ile 55 km/sa hızını geç.'}
];

let profile={achievements:{},finishes:0,dailyStreak:0,lastDailyDay:-1};
function loadProfile(){
 try{
  const p=JSON.parse(localStorage.getItem('kanyon.profile.2'));
  if(p&&typeof p==='object')profile={...profile,...p,achievements:p.achievements||{}};
 }catch{}
 try{
  const fg=localStorage.getItem('kanyon.friendGhost');
  if(fg)friendGhost=Replay.decode(fg);
 }catch{}
 try{
  inside=localStorage.getItem('kanyon.camera')==='cockpit';
  const cm=localStorage.getItem('kanyon.control');
  if(['wheel','buttons','slider','tilt'].includes(cm))controlMode=cm;
  const gm=localStorage.getItem('kanyon.ghostMode');
  if(['personal','gold','silver','bronze','friend','off'].includes(gm))ghostMode=gm;
  const sc=localStorage.getItem('kanyon.car');
  if(sc&&Trail.cars[sc])selectedCar=sc;
 }catch{}
}
function saveProfile(){
 try{localStorage.setItem('kanyon.profile.2',JSON.stringify(profile));}catch{}
 updateHeroBadges();
 updateCarButtons();
}

function activeGamepad(){
 try{
  const pads=navigator.getGamepads?.();
  if(!pads)return null;
  for(let i=0;i<pads.length;i++){if(pads[i]&&pads[i].connected)return pads[i];}
 }catch{}
 return null;
}

// Haptics bridge: gamepad rumble + native Android @JavascriptInterface + Web Vibration fallback
function haptic(kind){
 const now=performance.now();
 if((kind==='gravel'||kind==='drift'||kind==='scrape')&&now-lastHapticAt<160)return;
 lastHapticAt=now;
 try{
  const gp=activeGamepad();
  if(gp?.vibrationActuator?.playEffect){
   const fx={
    crash:[160,.9,.7],shield:[90,.6,.5],nitro:[60,.25,.4],
    near:[45,.2,.35],gem:[45,.2,.35],scrape:[35,.12,.22],
    gravel:[35,.12,.22],drift:[30,.08,.16],finish:[120,.3,.5]
   }[kind]||[30,.15,.2];
   gp.vibrationActuator.playEffect('dual-rumble',{duration:fx[0],strongMagnitude:fx[1],weakMagnitude:fx[2]}).catch?.(()=>{});
  }
 }catch{}
 try{
  if(window.Android&&typeof window.Android.vibrate==='function'){window.Android.vibrate(kind);return;}
  if(navigator.vibrate){
   const ms={gravel:14,drift:10,scrape:22,near:18,gem:18,nitro:24,shield:45,crash:85,finish:[30,40,60]}[kind]||15;
   navigator.vibrate(ms);
  }
 }catch{}
}
function keepScreen(on){
 try{if(window.Android&&typeof window.Android.keepScreenOn==='function')window.Android.keepScreenOn(Boolean(on));}catch{}
}

function unlockAchievement(id){
 if(profile.achievements[id])return;
 const item=ACHIEVEMENTS.find(a=>a.id===id);
 if(!item)return;
 profile.achievements[id]=Date.now();
 saveProfile();
 Sound.achievement();
 haptic('gem');
 $('toast').textContent=item.icon+' Başarım: '+item.name;
 $('toast').hidden=false;
 toastUntil=performance.now()+3200;
}

function updateHeroBadges(){
 const got=Object.keys(profile.achievements).length;
 $('achCount').textContent=got+'/'+ACHIEVEMENTS.length;
 if(profile.dailyStreak>0){
  $('streakBadge').hidden=false;
  $('streakBadge').textContent='🔥 '+profile.dailyStreak+' Gün Seri';
 }else $('streakBadge').hidden=true;
}

function isCarUnlocked(id){
 const spec=Trail.cars[id];
 return !spec||!spec.unlock||profile.finishes>=spec.unlock;
}
function updateCarButtons(){
 document.querySelectorAll('#cars button').forEach(b=>{
  const id=b.dataset.car,ok=isCarUnlocked(id);
  b.classList.toggle('locked',!ok);
  b.setAttribute('aria-pressed',String(selectedCar===id));
  const label={rally:'Ralli',buggy:'Buggy',snowcat:'Kar 4x4',lunar:'Ay Prot.'}[id];
  b.textContent=(ok?'':'🔒 ')+label;
 });
 const spec=Trail.cars[selectedCar]||Trail.cars.rally;
 const lockNote=isCarUnlocked(selectedCar)?'':' · 🔒 İlk finişle açılır (Antrenmanda açık!)';
 $('carSpec').textContent=spec.name+' ('+spec.tag+') · '+spec.desc+lockNote;
}

function bookKey(){return Trail.snow?'kanyon.snow.1':Trail.night?'kanyon.moon.2':'kanyon.2';}
function loadBook(){
 book={best:null,recent:[]};previousBest=null;
 if(!Trail.snow)try{previousBest=JSON.parse(localStorage.getItem(Trail.night?'kanyon.moon.1':'kanyon.1'))?.best;}catch{}
 try{const data=JSON.parse(localStorage.getItem(bookKey()));if(data&&Array.isArray(data.recent))book=data;}catch{}
}
function route(val){
 Trail.setRoute(val,null);loadBook();
 race=Trail.create(0,false,selectedCar);
 $('sun').setAttribute('aria-pressed',String(val===false||val==='sun'));
 $('moon').setAttribute('aria-pressed',String(Trail.night));
 $('snow').setAttribute('aria-pressed',String(Trail.snow));
 $('courseTitle').textContent=Trail.snow?'KAR SIRTI':Trail.night?'AY GEÇİDİ':'KIZIL VADİ';
 $('best').textContent=recordLabel();
}
function time(t){
 const safe=Math.max(0,t||0);
 return Math.floor(safe/60)+':'+String(Math.floor(safe)%60).padStart(2,'0')+'.'+String(Math.floor(safe*100)%100).padStart(2,'0');
}
function recordLabel(){
 const m=$('mode').value;
 if(m==='endless'){
  try{const rec=JSON.parse(localStorage.getItem('kanyon.endless'));if(rec)return 'Sonsuz rekor · '+rec.dist+' m · '+rec.score+' puan';}catch{}
  return 'Checkpoint kapılarından geç, hız arttıkça hayatta kal.';
 }
 if(m==='tour'){
  try{const rec=JSON.parse(localStorage.getItem('kanyon.tour'));if(rec)return 'Şampiyona rekoru · '+time(rec.time)+' · '+rec.score+' puan';}catch{}
  return '4 farklı biyomda art arda yarış ve kupayı kazan.';
 }
 return book.best
  ?'Kişisel rekor · '+time(book.best.time)+' · '+book.best.score+' puan'
  :previousBest?'Önceki parkur rekorun · '+time(previousBest.time)
  :'İlk finişinde kişisel rekorun kaydedilir.';
}

function controlsOff(){
 wheelInput=0;wheelPointer=null;sliderInput=0;sliderPointer=null;
 Object.keys(keys).forEach(k=>keys[k]=false);
 document.querySelectorAll('[data-key]').forEach(b=>b.classList.remove('on'));
 if($('sliderKnob'))$('sliderKnob').style.left='50%';
}
function applyControlScheme(){
 const c=document.querySelector('.controls');
 c.dataset.scheme=controlMode;
 $('wheel').hidden=controlMode!=='wheel';
 $('btnSteer').hidden=controlMode!=='buttons';
 $('sliderSteer').hidden=controlMode!=='slider';
 $('tiltSteer').hidden=controlMode!=='tilt';
 if(controlMode==='tilt')enableTilt();
}
function enableTilt(){
 if(tiltActive)return;
 const attach=()=>{
  window.addEventListener('deviceorientation',e=>{
   if(e.gamma===null&&e.beta===null)return;
   const land=window.innerWidth>window.innerHeight;
   const raw=land?(e.beta||0):(e.gamma||0);
   const rel=raw-tiltZero;
   const dead=3.5;
   const adj=Math.abs(rel)<dead?0:(rel-Math.sign(rel)*dead)/26;
   tiltInput=Math.max(-1,Math.min(1,adj));
  });
  tiltActive=true;
 };
 if(typeof DeviceOrientationEvent!=='undefined'&&typeof DeviceOrientationEvent.requestPermission==='function'){
  DeviceOrientationEvent.requestPermission().then(res=>{if(res==='granted')attach();}).catch(()=>{});
 }else attach();
}

function scene(name){
 phase=name;controlsOff();
 $('restart').hidden=name!=='paused';
 $('shareGhost').hidden=true;
 $('extraBox').hidden=true;
 $('telemetry').hidden=true;
 if(name!=='run'){Sound.silence();keepScreen(false);}else keepScreen(true);
 $('menu').hidden=name!=='menu';
 $('hud').hidden=name==='menu';
 $('overlay').hidden=name!=='paused'&&name!=='done'&&name!=='modal';
 document.querySelector('.controls').hidden=name!=='run';
 $('pause').hidden=name!=='run';
 $('best').textContent=recordLabel();
 last=performance.now();clockRemainder=0;
}
function notify(msg,span=1400){$('notice').textContent=msg;noticeUntil=performance.now()+span;}

function status(shadow=null){
 const mode=race.mode;
 $('mission').textContent=mode==='sprint'?Math.max(0,race.remaining).toFixed(1)+' sn · '+race.collected+'/10'
  :mode==='endless'?Math.max(0,race.remaining).toFixed(1)+' sn · KAPILAR '+race.stageIdx
  :mode==='daily'?'GÜNLÜK · TEK CAN'
  :mode==='tour'?'ŞAMPİYONA · ETAP '+(race.tourStage+1)+'/4':'';
 $('mission').classList.toggle('urgent',(mode==='sprint'||mode==='endless')&&race.remaining<8);

 const marker=$('ghostMarker');marker.hidden=!shadow||mode==='endless';
 const start=race.practice?race.end-450:0;
 const span=mode==='endless'?450:Math.max(1,race.end-start);
 if(shadow&&mode!=='endless'){
  marker.style.left=Math.max(0,Math.min(100,100*(shadow.s-start)/span))+'%';
  const gCol={gold:'#ffd45e',silver:'#c9e4f5',bronze:'#e39a68',friend:'#e59bff',personal:'#b8ffe8'}[shadow.tier]||'#b8ffe8';
  marker.style.background=gCol;
 }
 const metres=shadow?Math.round(race.s-shadow.s):0;
 $('chase').textContent=shadow?(metres===0?'Hayaletle yan yana':Math.abs(metres)+' m '+(metres>0?'öndesin':'geridesin')):'';

 const m=Math.floor(race.s),k=Math.min(7,Math.floor((m%3600)/450));
 $('zone').textContent=mode==='endless'?('SEKTÖR '+(race.stageIdx+1)+' · '+Trail.names[k])
  :mode==='tour'?('ETAP '+(race.tourStage+1)+'/4 · '+['Kızıl Vadi','Asma Geçit','Kar Sırtı','Ay Geçidi'][race.tourStage])
  :((k+1)+'/8 · '+Trail.names[k]);
 $('clock').textContent=time(race.time);

 const driftTag=Math.abs(race.drift||0)>.25?' · 🔥 DRİFT':'';
 $('bonus').textContent=(race.bonus||driftTag)?('+'+race.bonus+' puan · '+race.near+' yakın'+(race.streak?' ×'+Math.min(4,race.streak):'')+driftTag):'';
 $('dist').textContent=mode==='endless'?(m+' m'):((m-start)+' / '+(race.end-start)+' m');
 $('speed').textContent='V'+race.gear+' · '+Math.round(race.v*3.6)+' km/sa';
 const barPct=mode==='endless'?(100*(m%450)/450):(100*(m-start)/span);
 document.querySelector('#bar i').style.width=Math.max(0,Math.min(100,barPct))+'%';

 // Nitro & Clean Sector Multiplier & Shield HUD
 $('nitroFill').style.width=Math.round((race.nitro||0)*100)+'%';
 $('nitroWrap').classList.toggle('hot',race.boosting||race.nitro>.85);
 $('nitroBtn').classList.toggle('ready',race.nitro>.12);
 $('multBadge').textContent='×'+(race.cleanMult||1).toFixed(2).replace(/\.00$/,'.0');
 $('shieldBadge').hidden=!(race.shield>0);

 // Co-Driver Pace Note
 const note=Trail.paceNote(race.s);
 const pEl=$('pace');
 if(note){
  pEl.hidden=false;
  pEl.textContent=note.icon+' '+note.text;
  pEl.classList.toggle('warn',note.level>=2);
 }else pEl.hidden=true;

 if(controlMode==='tilt')$('tiltDot').style.left=(50+tiltInput*46)+'%';
}

function localDay(){
 const now=new Date();
 return Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000);
}
function localDateIso(){
 const d=new Date();
 return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}

function updateMode(){
 const mode=$('mode').value;
 const daily=mode==='daily',sprint=mode==='sprint',tour=mode==='tour',endless=mode==='endless';
 const day=localDay();
 if(daily){
  const rType=['sun','moon','snow'][day%3];
  route(rType==='sun'?false:rType==='moon'?true:'snow');
 }
 for(const id of ['sun','moon','snow'])$(id).disabled=daily||tour||endless;

 const stripSpans=$('strip').children;
 if(tour){
  stripSpans[0].textContent='3,6 KM';stripSpans[1].textContent='4 BİYOM';stripSpans[2].textContent='ŞAMPİYONA';
  $('modeEyebrow').textContent='GRAND TOUR';
  $('brief').textContent='Kızıl Vadi → Asma Geçit → Kar Sırtı → Ay Geçidi. 4 etaplık kesintisiz turnuva!';
  $('start').textContent='Şampiyonaya başla';
 }else if(endless){
  stripSpans[0].textContent='SONSUZ';stripSpans[1].textContent='KAPILAR';stripSpans[2].textContent='ARTAN HIZ';
  $('modeEyebrow').textContent='HAYATTA KALMA';
  $('brief').textContent='Her 450 m süre kapısı ekstra saniye verir. Hız ve biyomlar sürekli değişir!';
  $('start').textContent='Sonsuz İze başla';
 }else if(daily){
  stripSpans[0].textContent=localDateIso();stripSpans[1].textContent='SEED PİST';stripSpans[2].textContent='TEK CAN';
  $('modeEyebrow').textContent='GÜNLÜK KANYON';
  $('brief').textContent='Bugüne özel tohumla üretilmiş 450 m kanyon. Tek canla bitir, serini koru!';
  $('start').textContent='Günlük Kanyona başla';
 }else if(sprint){
  stripSpans[0].textContent='450 M';stripSpans[1].textContent='38 SANİYE';stripSpans[2].textContent='10 KRİSTAL';
  $('modeEyebrow').textContent='KRİSTAL SPRİNTİ';
  $('brief').textContent='38 saniyede 450 m git. Her kristal +3 saniye ve +18% Nitro verir!';
  $('start').textContent='Sprinti başlat';
 }else if(mode==='-1'){
  stripSpans[0].textContent='3,6 KM';stripSpans[1].textContent='8 ETAP';stripSpans[2].textContent='64 ENGEL';
  $('modeEyebrow').textContent='ZAMANA KARŞI';
  $('brief').textContent='Drift ile Nitro doldur, yakın geçişlerle seri yap, temiz sektörle ×2,5 çarpan kazan.';
  $('start').textContent='Yarışa başla';
 }else{
  stripSpans[0].textContent='450 M';stripSpans[1].textContent='ANTRENMAN';stripSpans[2].textContent='SERBEST';
  $('modeEyebrow').textContent='ANTRENMAN';
  $('brief').textContent='Seçili 450 m etabı düşük hızda çalış, viraj çizgilerini ve drift açısını öğren.';
  $('start').textContent='Antrenmana başla';
 }
 $('best').textContent=recordLabel();
}

function resolveGhost(){
 if(ghostMode==='off'||race.mode==='endless')return null;
 if(ghostMode==='personal')return race.practice?null:book.ghost||null;
 if(ghostMode==='friend'){
  if(friendGhost&&friendGhost.route===Trail.routeName)return friendGhost;
  return friendGhost||null;
 }
 if(['gold','silver','bronze'].includes(ghostMode)){
  const start=race.practice?race.end-450:0;
  return Replay.targetGhost(Trail,ghostMode,start,race.end);
 }
 return null;
}

function startRun(continueTour=false){
 if(!continueTour){
  updateMode();
  tourState=null;
 }
 const mode=$('mode').value;
 const stage=Number(mode);
 const day=localDay();
 const carId=isCarUnlocked(selectedCar)||(!Number.isNaN(stage)&&stage>=0)?selectedCar:'rally';

 if(mode==='tour'){
  if(!tourState)tourState={stage:0,totalTime:0,totalBonus:0,totalHits:0,stageTimes:[]};
  race=Trail.challenge('tour',day,tourState.stage,carId);
 }else if(mode==='endless'){
  race=Trail.challenge('endless',day,0,carId);
 }else if(mode==='daily'){
  const rType=['sun','moon','snow'][day%3];
  Trail.setRoute(rType,localDateIso());
  race=Trail.challenge('daily',day,0,carId);
  race.day=day;
 }else if(mode==='sprint'){
  const sprintStage=Trail.snow?6:Trail.night?3:0;
  race=Trail.challenge('sprint',day,sprintStage,carId);
 }else if(stage<0){
  race=Trail.create(0,false,carId);
 }else{
  race=Trail.create(stage*450,true,carId);
 }

 // Automatically switch headlights ON in Ay Geçidi for instant atmospheric punch
 headlights=Trail.night;
 $('light').setAttribute('aria-pressed',String(headlights));
 Scene.resetEffects();

 reference=resolveGhost();
 trace=Replay.create({route:Trail.routeName,car:race.car,tier:'personal'});
 Replay.sample(trace,race,'');
 $('split').hidden=true;$('analysis').hidden=true;
 applyControlScheme();
 if($('sound').getAttribute('aria-pressed')==='true'){
  if(!Sound.enabled)Sound.toggle(true); else Sound.resume();
 }
 scene('run');status(null);
 notify(race.mode==='tour'?('ETAP '+(race.tourStage+1)+'/4 · '+['Kızıl Vadi','Asma Geçit','Kar Sırtı','Ay Geçidi'][race.tourStage])
  :race.mode==='endless'?'Kapılardan geç · Drift ile Nitro doldur!'
  :race.mode?$('brief').textContent:'Drift ile Nitro doldur · Viraja girmeden fren yap',2400);
}

function pauseRace(){
 Sound.suspend();
 if(phase!=='run')return;
 scene('paused');
 $('kind').textContent='MOLA';
 $('heading').textContent='Parkur bekliyor.';
 $('detail').textContent=Math.floor(race.s)+' m · '+time(race.time)+' · '+Trail.cars[race.car].name;
 $('history').textContent='';
 $('primary').textContent='Devam et';
}
window.pauseRace=pauseRace;
window.resumeAudio=()=>Sound.resume();

function renderTelemetry(){
 const t=$('telemetry');
 t.hidden=false;
 t.innerHTML='';
 const cells=[
  [Math.round(race.maxSpeed*3.6)+' km/sa','EN YÜKSEK HIZ'],
  [race.maxDrift.toFixed(1)+' sn','EN UZUN DRİFT'],
  ['×'+race.cleanMult.toFixed(1),'TEMİZ ÇARPAN']
 ];
 for(const [val,lbl] of cells){
  const d=document.createElement('div');
  const b=document.createElement('b');b.textContent=val;
  const s=document.createElement('span');s.textContent=lbl;
  d.append(b,s);t.append(d);
 }
}

function setupShareButton(log){
 const btn=$('shareGhost');
 if(!log||!log.points||log.points.length<3){btn.hidden=true;return;}
 btn.hidden=false;
 btn.textContent='📋 Hayalet Kodunu Kopyala';
 btn.onclick=async()=>{
  const code=Replay.encode(log);
  let copied=false;
  try{
   if(window.Android&&typeof window.Android.copyText==='function'){window.Android.copyText(code);copied=true;}
   else if(navigator.clipboard){await navigator.clipboard.writeText(code);copied=true;}
  }catch{}
  if(!copied){
   const ta=document.createElement('textarea');ta.value=code;document.body.append(ta);ta.select();
   try{document.execCommand('copy');copied=true;}catch{}ta.remove();
  }
  btn.textContent=copied?'✓ Kopyalandı ('+code.length+' kar.)':'Kod hazır';
  if(window.Android&&typeof window.Android.shareText==='function'){
   window.Android.shareText('Kanyon İzi Hayalet Kodu','Kanyon İzi hayaletime karşı yarış! Kodu oyuna yapıştır:\n'+code);
  }
 };
}

function challengeResult(result){
 const won=result==='finish';
 const mode=race.mode;
 Sound.finish(won);haptic(won?'finish':'crash');

 if(mode==='tour'){
  tourState.totalTime+=race.time;
  tourState.totalBonus+=race.bonus;
  tourState.totalHits+=race.hits;
  tourState.stageTimes.push(race.time);
  const doneAll=tourState.stage>=3;
  if(doneAll){
   const totalScore=Trail.score(tourState.totalTime)+tourState.totalBonus;
   let rec=null;
   try{
    rec=JSON.parse(localStorage.getItem('kanyon.tour'));
    if(!rec||tourState.totalTime<rec.time){rec={time:tourState.totalTime,score:totalScore};localStorage.setItem('kanyon.tour',JSON.stringify(rec));}
   }catch{}
   profile.finishes++;saveProfile();
   unlockAchievement('tour_win');
   scene('done');$('notice').textContent='';
   $('kind').textContent='KANYON ŞAMPİYONASI · '+totalScore+' PUAN';
   $('heading').textContent='🏆 Şampiyon!';
   $('detail').textContent='4 etap toplamı: '+time(tourState.totalTime)+' · '+tourState.totalHits+' hata';
   renderTelemetry();
   $('history').textContent='Etaplar: '+tourState.stageTimes.map((t,i)=>(i+1)+'. '+time(t)).join(' / ');
   $('primary').textContent='Yeni Şampiyona';
   tourState=null;
   return;
  }
  tourState.stage++;
  scene('done');$('notice').textContent='';
  $('kind').textContent='ETAP '+tourState.stage+'/4 TAMAMLANDI';
  $('heading').textContent=['Kızıl Vadi','Asma Geçit','Kar Sırtı','Ay Geçidi'][tourState.stage-1];
  $('detail').textContent='Etap: '+time(race.time)+' · Toplam: '+time(tourState.totalTime)+' · Sıradaki: '+['Kızıl Vadi','Asma Geçit','Kar Sırtı','Ay Geçidi'][tourState.stage];
  renderTelemetry();
  $('history').textContent='';
  $('primary').textContent='Sonraki Etap →';
  return;
 }

 if(mode==='endless'){
  const dist=Math.floor(race.s),pts=dist*2+race.bonus;
  if(dist>=2000)unlockAchievement('endless_2k');
  let rec=null,improved=false;
  try{
   rec=JSON.parse(localStorage.getItem('kanyon.endless'));
   if(!rec||dist>rec.dist){rec={dist,score:pts};localStorage.setItem('kanyon.endless',JSON.stringify(rec));improved=true;}
  }catch{}
  scene('done');$('notice').textContent='';
  $('kind').textContent='SONSUZ İZ · '+pts+' PUAN';
  $('heading').textContent=improved?'Yeni Mesafe Rekoru!':'Süre Doldu';
  $('detail').textContent=dist+' metre · '+race.stageIdx+' kapı · '+time(race.time);
  renderTelemetry();
  $('history').textContent=rec?'En uzun mesafe · '+rec.dist+' m · '+rec.score+' puan':'';
  $('primary').textContent='Tekrar dene';
  return;
 }

 const daily=mode==='daily';
 const scoreVal=daily?race.time:race.remaining;
 const key=daily?'kanyon.daily':'kanyon.sprint.'+bookKey();
 let record=null,saved=true;
 try{
  record=JSON.parse(localStorage.getItem(key));
  if(daily&&record?.day!==race.day)record=null;
  if(won&&(!record||(daily?scoreVal<record.score:scoreVal>record.score))){
   record={day:race.day,score:scoreVal};
   localStorage.setItem(key,JSON.stringify(record));
  }
 }catch{saved=false;}

 if(won&&daily){
  if(profile.lastDailyDay!==race.day){
   profile.dailyStreak=(profile.lastDailyDay===race.day-1)?profile.dailyStreak+1:1;
   profile.lastDailyDay=race.day;
   saveProfile();
  }
  if(profile.dailyStreak>=3)unlockAchievement('daily_streak3');
 }
 if(won&&mode==='sprint'&&race.collected>=10)unlockAchievement('sprint_all');

 if(trace){trace.time=race.time;}
 scene('done');$('notice').textContent='';
 $('kind').textContent=daily?'GÜNLÜK KANYON · SERİ '+profile.dailyStreak:'KRİSTAL SPRİNTİ';
 $('heading').textContent=won?'Etap tamam!':daily?'Canın bitti':'Süre doldu';
 $('detail').textContent=Math.floor(race.s-race.checkpoint)+' m · '+time(race.time)+(daily?'':' · '+race.collected+'/10 kristal · '+Math.max(0,scoreVal).toFixed(1)+' sn kaldı');
 renderTelemetry();
 if(won)setupShareButton(trace);
 $('history').textContent=saved?(record?(daily?'Bugünün en iyi süresi · '+time(record.score):'En fazla kalan süre · '+record.score.toFixed(1)+' sn'):''):'Kayıt alanı kullanılamıyor.';
 $('primary').textContent='Tekrar dene';
}

function finish(){
 if(race.practice){
  Sound.finish(false);haptic('finish');
  scene('done');$('notice').textContent='';$('kind').textContent='ANTRENMAN';
  $('heading').textContent=Trail.names[Math.round(race.end/450)-1];
  $('detail').textContent=time(race.time)+' · '+race.hits+' hata · '+race.near+' yakın geçiş';
  renderTelemetry();
  $('history').textContent='450 m tamamlandı';$('primary').textContent='Etap tekrarı';return;
 }
 const value={time:race.time,score:Trail.score(race.time)+race.bonus,car:race.car};
 const improved=!book.best||value.time<book.best.time;
 if(trace&&trace.splits.length===8&&(!book.ghost||value.time<book.ghost.time)){trace.time=value.time;book.ghost=trace;}
 if(improved)book.best=value;
 book.recent.unshift(value);book.recent=book.recent.slice(0,5);
 let saved=true;try{localStorage.setItem(bookKey(),JSON.stringify(book));}catch{saved=false;}

 profile.finishes++;saveProfile();
 unlockAchievement('first_finish');
 if(Trail.medal(value.time)==='Altın')unlockAchievement('gold_medal');
 if(race.hits===0)unlockAchievement('no_hits');
 if(race.near>=10)unlockAchievement('near_10');
 if(Trail.night)unlockAchievement('moon_clear');
 if(Trail.snow)unlockAchievement('snow_clear');

 Sound.finish(improved);haptic('finish');
 scene('done');$('notice').textContent='';
 $('kind').textContent=Trail.medal(value.time)+' madalya · '+value.score+' puan';
 $('heading').textContent=improved?'Yeni rekor!':'Finiş!';
 $('detail').textContent=time(value.time)+' · '+race.hits+' hata. '+recordLabel()+(saved?'':' Kayıt alanı kullanılamıyor.');
 renderTelemetry();
 if(trace){trace.time=value.time;setupShareButton(trace);}
 if(trace&&trace.splits.length===8){
  $('analysis').hidden=false;$('analysis').open=false;$('times').textContent='';
  trace.splits.forEach((end,i)=>{
   const row=document.createElement('div'),part=end-(trace.splits[i-1]||0);
   const old=reference&&reference.splits&&reference.splits[i]!==undefined?reference.splits[i]-(reference.splits[i-1]||0):null;
   row.textContent=(i+1)+'. '+Trail.names[i]+' · '+time(part)+(old===null?'':' · '+gap(part-old));
   $('times').append(row);
  });
 }
 $('history').textContent='Son finişler · '+book.recent.map(v=>time(v.time)).join(' / ');
 $('primary').textContent='Tekrar yarış';
}

function gap(delta){return Math.abs(delta)<.005?'Başa baş':Math.abs(delta).toFixed(2).replace('.',',')+' sn '+(delta<0?'önde':'geride');}
function splitResult(){
 const i=trace.splits.length-1;
 $('split').hidden=false;
 const refSplit=reference&&reference.splits&&reference.splits[i]!==undefined?reference.splits[i]:null;
 $('split').textContent=(i+1)+'. geçiş · '+(refSplit!==null?gap(race.time-refSplit):time(race.time));
}

function currentSteer(){
 const kb=Number(keys.right)-Number(keys.left);
 if(kb!==0)return kb;
 if(Math.abs(padSteer)>0)return padSteer;
 if(controlMode==='wheel'&&wheelPointer!==null)return wheelInput;
 if(controlMode==='slider'&&sliderPointer!==null)return sliderInput;
 if(controlMode==='tilt')return tiltInput;
 return 0;
}

function justPressed(gp,idx){
 return Boolean(gp.buttons[idx]?.pressed)&&!padPrevButtons[idx];
}

function pollGamepad(){
 const gp=activeGamepad();
 const conn=Boolean(gp);
 if(conn!==padConnected){
  padConnected=conn;
  if($('padBadge'))$('padBadge').hidden=!conn;
  if(!conn){padSteer=0;padBrake=false;padBoost=false;padPrevButtons=[];}
 }
 if(!gp)return;
 const btns=gp.buttons||[];
 const ax=gp.axes&&gp.axes.length?gp.axes[0]:0;
 if(Math.abs(ax)>0.12){
  padSteer=Math.sign(ax)*Math.pow(Math.min(1,(Math.abs(ax)-0.12)/0.88),1.3);
 }else padSteer=0;
 if(btns[14]?.pressed)padSteer=-1;
 else if(btns[15]?.pressed)padSteer=1;

 padBrake=Boolean((btns[6]?.value||0)>0.12||btns[1]?.pressed||btns[13]?.pressed);
 padBoost=Boolean((btns[7]?.value||0)>0.15||btns[0]?.pressed||btns[2]?.pressed||btns[12]?.pressed);

 if(phase==='run'){
  if(justPressed(gp,3)||justPressed(gp,5))$('camera').click();
  if(justPressed(gp,4))$('light').click();
  if((justPressed(gp,8)||justPressed(gp,10))&&inside)$('wiper').click();
  if(justPressed(gp,11))Sound.horn();
  if(justPressed(gp,9))pauseRace();
 }else if(phase==='menu'){
  if(justPressed(gp,0)||justPressed(gp,9))$('start').click();
  else if((justPressed(gp,14)||justPressed(gp,15))&&!$('sun').disabled){
   const rIds=['sun','moon','snow'];
   const cur=rIds.findIndex(id=>$(id).getAttribute('aria-pressed')==='true');
   const next=(cur+(justPressed(gp,15)?1:rIds.length-1))%rIds.length;
   $(rIds[next]).click();
  }else if(justPressed(gp,4)||justPressed(gp,5)){
   const cIds=['rally','buggy','snowcat','lunar'];
   const cur=Math.max(0,cIds.indexOf(selectedCar));
   const next=cIds[(cur+(justPressed(gp,5)?1:cIds.length-1))%cIds.length];
   const cBtns=[...document.querySelectorAll('#cars button')];
   cBtns.find(b=>b.dataset.car===next)?.click();
  }
 }else if(phase==='paused'||phase==='done'||phase==='modal'){
  if(justPressed(gp,0)||justPressed(gp,9))$('primary').click();
  else if(justPressed(gp,1))window.goBack();
  else if(justPressed(gp,3)&&phase==='paused')$('restart').click();
 }
 padPrevButtons=Array.from(btns,b=>Boolean(b?.pressed));
}

// Fixed 60 Hz physics timestep with sub-frame render interpolation for 90/120/144 Hz fluidity.
const FIXED_DT=1/60;
function loop(now){
 const dt=Math.max(0,(now-last)/1000);last=now;
 pollGamepad();
 if(phase==='run'){
  const steer=currentSteer();
  const playable=Math.min(dt,.15);
  clockRemainder+=playable;
  while(clockRemainder>=FIXED_DT&&!race.finished){
   clockRemainder-=FIXED_DT;
   const lastBonus=race.bonus,lastGems=race.collected,lastNear=race.near;
   race.apexEvent=0;
   const event=Trail.tick(race,FIXED_DT,steer,keys.brake||padBrake,keys.boost||padBoost);

   if(race.boosting&&!wasBoosting){Sound.nitroStart();haptic('nitro');}
   wasBoosting=race.boosting;

   // Live runtime achievements & feedback
   if(race.maxDrift>=2.5)unlockAchievement('drift_3s');
   if(race.v*3.6>=55)unlockAchievement('speed_demon');
   if(race.near>=10)unlockAchievement('near_10');
   if(race.gravel)haptic('gravel');
   else if(race.scrape>.15)haptic('scrape');
   else if(Math.abs(race.drift)>.45)haptic('drift');

   if(race.mode&&race.finished){status();challengeResult(event);break;}
   if(race.collected>lastGems){Sound.crystal();haptic('gem');Scene.emit('gem',race.x,race.s,14);notify('💎 Kristal +3 sn · +N2O',680);}
   else if(race.near>lastNear){Sound.nearMiss(race.streak);haptic('near');Scene.emit('near',race.x,race.s,10);notify('⚡ Yakın geçiş +'+(race.bonus-lastBonus)+' · +N2O',750);}
   else if(race.apexEvent){Sound.apex();notify('🎯 Temiz Apex +'+race.apexEvent,700);}

   Replay.sample(trace,race,event);
   if(event==='checkpoint'){
    Sound.checkpoint();haptic('gem');
    if(race.mode!=='endless')splitResult();
    const label=race.mode==='endless'?('KAPI '+race.stageIdx+' · +SÜRE! · ×'+race.cleanMult.toFixed(1)):(Trail.names[(race.checkpoint/450)%8]+' · ×'+race.cleanMult.toFixed(1));
    notify(label,1500);
   }else if(event==='shield'){
    Sound.shield();haptic('shield');Scene.emit('shield',race.x,race.s,16);
    notify('🛡 Kalkan darbeyi emdi!',1300);
   }else if(event==='finish'){
    status();finish();break;
   }else if(event){
    Sound.crash();haptic('crash');Scene.emit('crash',race.x,race.s,18);
    notify(event+' · +3 sn',1600);
   }
  }
  if(now>noticeUntil)$('notice').textContent='';
  if(now>toastUntil)$('toast').hidden=true;
  const shadow=Replay.at(reference,race.time);
  Sound.update(race,phase==='run');
  race.lights=headlights;
  const alpha=Math.max(0,Math.min(1,clockRemainder/FIXED_DT));
  Scene.draw(race,race.wheel,shadow,inside,wiper,alpha);
  $('wheel').style.setProperty('--turn',(race.wheel*120)+'deg');
  status(shadow);
 }else if(phase==='menu'&&(frame%2===0)){
  const s=96+8*Math.sin(now/5500);
  Scene.draw({s,x:Trail.center(s),time:now/1000,car:selectedCar,lights:Trail.night,v:0,lock:0},Math.sin(now/2400)*.25);
 }
 frame++;
 requestAnimationFrame(loop);
}

// Modals: Achievements & Friend Ghost Code Import
function openAchievements(){
 scene('modal');
 $('kind').textContent='BAŞARIMLAR · '+Object.keys(profile.achievements).length+'/'+ACHIEVEMENTS.length;
 $('heading').textContent='Kanyon Madalyaları';
 $('detail').textContent='Her başarım cihazında saklanır. İlk finişinle Ay Prototipi aracı açılır!';
 const box=$('extraBox');box.hidden=false;box.innerHTML='';
 const list=document.createElement('div');list.className='ach-list';
 for(const a of ACHIEVEMENTS){
  const got=Boolean(profile.achievements[a.id]);
  const el=document.createElement('div');el.className='ach-item'+(got?' got':'');
  el.innerHTML='<span style="font-size:22px">'+a.icon+'</span><div><b>'+a.name+(got?' ✓':'')+'</b><span>'+a.desc+'</span></div>';
  list.append(el);
 }
 box.append(list);
 $('history').textContent='';$('analysis').hidden=true;
 $('primary').textContent='Kapat';
}

function openGhostModal(){
 scene('modal');
 $('kind').textContent='ARKADAŞ HAYALETİ · SIFIR SUNUCU';
 $('heading').textContent='Hayalet Kodu';
 $('detail').textContent=friendGhost
  ?('Yüklü hayalet: '+time(friendGhost.time)+' · '+friendGhost.route.toUpperCase()+' ('+(Trail.cars[friendGhost.car]?.name||friendGhost.car)+')')
  :'Arkadaşının finiş ekranından kopyaladığı KI2... kodunu yapıştır ve onun hayaletine karşı yarış!';
 const box=$('extraBox');box.hidden=false;box.innerHTML='';
 const wrap=document.createElement('div');wrap.className='ghost-io';
 const ta=document.createElement('textarea');ta.placeholder='KI2.Ag... kodunu buraya yapıştır';
 const msg=document.createElement('small');msg.style.display='block';msg.style.margin='4px 0';
 const loadBtn=document.createElement('button');loadBtn.type='button';loadBtn.textContent='Hayaleti Yükle ve Seç';
 loadBtn.onclick=()=>{
  const parsed=Replay.decode(ta.value);
  if(!parsed){msg.textContent='Geçersiz hayalet kodu. KI2. ile başlayan tam kodu yapıştır.';msg.style.color='#ff9c82';return;}
  friendGhost=parsed;
  try{localStorage.setItem('kanyon.friendGhost',ta.value.trim());}catch{}
  ghostMode='friend';$('ghostMode').value='friend';
  try{localStorage.setItem('kanyon.ghostMode','friend');}catch{}
  if(parsed.route==='moon')route(true);else if(parsed.route==='snow')route('snow');else route(false);
  msg.textContent='✓ Yüklendi! Süre: '+time(parsed.time)+' — Yarışa hazırsın.';msg.style.color='#92f5ce';
 };
 wrap.append(ta,msg,loadBtn);box.append(wrap);
 $('history').textContent='';$('analysis').hidden=true;
 $('primary').textContent='Menüye dön';
}

// Input handlers: pedals, buttons, wheel, thumb slider, tilt calibration, keyboard
function input(k,on){
 if(phase!=='run')return;
 keys[k]=on;
 document.querySelectorAll('[data-key="'+k+'"]').forEach(b=>b.classList.toggle('on',on));
}
document.querySelectorAll('[data-key]').forEach(b=>{
 const k=b.dataset.key;
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);input(k,true);};
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>input(k,false);
});

const wheel=$('wheel');
function angle(e){const box=wheel.getBoundingClientRect();return Math.atan2(e.clientY-box.top-box.height/2,e.clientX-box.left-box.width/2);}
wheel.onpointerdown=e=>{if(wheelPointer!==null)return;e.preventDefault();wheelPointer=e.pointerId;previousAngle=angle(e);wheelInput=race.wheel;wheel.setPointerCapture(e.pointerId);};
wheel.onpointermove=e=>{if(e.pointerId!==wheelPointer)return;const next=angle(e),delta=next-previousAngle;previousAngle=next;wheelInput=Math.max(-1,Math.min(1,wheelInput+Math.atan2(Math.sin(delta),Math.cos(delta))/(2*Math.PI/3)));};
wheel.onpointerup=wheel.onpointercancel=wheel.onlostpointercapture=e=>{if(e.pointerId===wheelPointer){wheelPointer=null;wheelInput=0;}};

const sTrack=$('sliderTrack'),sKnob=$('sliderKnob');
function setSliderFromEvent(e){
 const box=sTrack.getBoundingClientRect();
 const rel=Math.max(-1,Math.min(1,((e.clientX-box.left)/box.width)*2-1));
 sliderInput=rel;
 sKnob.style.left=(50+rel*40)+'%';
}
sTrack.onpointerdown=e=>{e.preventDefault();sliderPointer=e.pointerId;sTrack.setPointerCapture(e.pointerId);setSliderFromEvent(e);};
sTrack.onpointermove=e=>{if(e.pointerId===sliderPointer)setSliderFromEvent(e);};
sTrack.onpointerup=sTrack.onpointercancel=sTrack.onlostpointercapture=e=>{if(e.pointerId===sliderPointer){sliderPointer=null;sliderInput=0;sKnob.style.left='50%';}};
$('tiltZero').onclick=()=>{tiltZero+=tiltInput*26;tiltInput=0;notify('Eğim merkezi sıfırlandı',900);};

function cameraLabels(){
 $('camera').setAttribute('aria-pressed',String(inside));
 $('camera').textContent=inside?'Kokpit':'Kamera';
 $('camera').setAttribute('aria-label',inside?'Takip kamerasına geç':'Kokpit kamerasına geç');
 $('wiper').hidden=!inside;
}
$('camera').onclick=()=>{inside=!inside;cameraLabels();try{localStorage.setItem('kanyon.camera',inside?'cockpit':'chase');}catch{}};
$('wiper').onclick=()=>{wiper=!wiper;$('wiper').setAttribute('aria-pressed',String(wiper));};
$('light').onclick=()=>{headlights=!headlights;$('light').setAttribute('aria-pressed',String(headlights));};
$('horn').onclick=()=>Sound.horn();
$('sound').onclick=async()=>{
 const on=await Sound.toggle();
 $('sound').setAttribute('aria-pressed',String(on));
 $('sound').textContent=on?'🔊 Ses':'🔇 Sessiz';
};

const keyMap={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'brake',ArrowDown:'brake',KeyS:'brake',ShiftLeft:'boost',ShiftRight:'boost',ArrowUp:'boost',KeyW:'boost'};
document.addEventListener('keydown',e=>{
 if(e.target&&(e.target.tagName==='TEXTAREA'||e.target.tagName==='INPUT'))return;
 if(keyMap[e.code]&&phase==='run'){e.preventDefault();input(keyMap[e.code],true);}
 if(phase==='run'&&!e.repeat&&e.code==='KeyC')$('camera').click();
 if(phase==='run'&&!e.repeat&&inside&&e.code==='KeyV')$('wiper').click();
 if(phase==='run'&&!e.repeat&&(e.code==='KeyF'||e.code==='KeyL'))$('light').click();
 if(phase==='run'&&!e.repeat&&e.code==='KeyH')Sound.horn();
 if((phase==='run'||phase==='paused'||phase==='done')&&!e.repeat&&e.code==='KeyR'){e.preventDefault();startRun(false);}
 if((e.key==='Escape'||(e.code==='KeyP'&&phase==='run'))&&!e.repeat)window.goBack();
});
document.addEventListener('keyup',e=>{if(keyMap[e.code])input(keyMap[e.code],false);});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseRace();});
window.addEventListener('blur',pauseRace);
window.addEventListener('gamepadconnected',()=>{
 padConnected=true;
 if($('padBadge'))$('padBadge').hidden=false;
 if(phase==='run')notify('🎮 Kontrolcü bağlandı',1800);
});
window.addEventListener('gamepaddisconnected',()=>{
 const still=Boolean(activeGamepad());
 padConnected=still;
 if(!still){padSteer=0;padBrake=false;padBoost=false;padPrevButtons=[];}
 if($('padBadge'))$('padBadge').hidden=!still;
 if(!still&&phase==='run')notify('🎮 Kontrolcü ayrıldı',1500);
});

$('start').onclick=()=>{
 if(window.matchMedia('(pointer: coarse)').matches&&location.protocol!=='file:'&&document.documentElement.requestFullscreen){
  document.documentElement.requestFullscreen().then(()=>screen.orientation?.lock?.('landscape')).catch(()=>{});
 }
 startRun(false);
};
$('pause').onclick=pauseRace;
$('primary').onclick=()=>{
 if(phase==='modal')scene('menu');
 else if(phase==='done')startRun(Boolean(tourState));
 else {Sound.resume();scene('run');}
};
$('secondary').onclick=()=>{tourState=null;scene('menu');};
$('restart').onclick=()=>startRun(false);
$('achBtn').onclick=openAchievements;
$('ghostImportBtn').onclick=openGhostModal;

window.goBack=()=>{
 if(phase==='run'){pauseRace();return true;}
 if(phase==='paused'){Sound.resume();scene('run');return true;}
 if(phase==='done'||phase==='modal'){tourState=null;scene('menu');return true;}
 return false;
};

// Populate practice stages, car selector, paint, ghost & control persistence
Trail.names.forEach((name,i)=>$('mode').add(new Option('Çalış · '+(i+1)+' '+name,String(i))));
$('mode').onchange=updateMode;
document.querySelectorAll('#cars button').forEach(b=>{
 b.onclick=()=>{
  const id=b.dataset.car;
  if(!isCarUnlocked(id)){notify('🔒 Ay Prototipi ilk finişinle açılır! (Antrenmanda deneyebilirsin)',2200);}
  selectedCar=id;
  try{localStorage.setItem('kanyon.car',id);}catch{}
  updateCarButtons();
 };
});
$('paint').onchange=()=>{Scene.setColor($('paint').value);try{localStorage.setItem('kanyon.color',$('paint').value);}catch{}};
$('ghostMode').onchange=()=>{ghostMode=$('ghostMode').value;try{localStorage.setItem('kanyon.ghostMode',ghostMode);}catch{}};
$('controlMode').onchange=()=>{controlMode=$('controlMode').value;try{localStorage.setItem('kanyon.control',controlMode);}catch{};applyControlScheme();};
$('snow').onclick=()=>route('snow');
$('sun').onclick=()=>route(false);
$('moon').onclick=()=>route(true);

// PWA Service Worker registration (when served over HTTP/HTTPS)
if('serviceWorker' in navigator&&location.protocol.startsWith('http')){
 navigator.serviceWorker.register('sw.js').catch(()=>{});
}

// Initialize
loadProfile();
try{
 const savedCol=localStorage.getItem('kanyon.color');
 if([...$('paint').options].some(o=>o.value===savedCol)){$('paint').value=savedCol;Scene.setColor(savedCol);}
}catch{}
$('ghostMode').value=ghostMode;
$('controlMode').value=controlMode;
cameraLabels();
updateHeroBadges();
updateCarButtons();
applyControlScheme();
route(false);
updateMode();
scene('menu');
Scene.draw(race,0);
requestAnimationFrame(loop);
