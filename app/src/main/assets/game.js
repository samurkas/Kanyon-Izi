'use strict';
const $=id=>document.getElementById(id),keys={left:false,right:false,brake:false};
let race=Trail.create(),phase='menu',last=0,noticeUntil=0,clockRemainder=0,frame=0;
let book,trace,reference,previousBest;
let wheelInput=0,wheelPointer=null,previousAngle=0,headlights=false;
let inside=false,wiper=false;
try{inside=localStorage.getItem("kanyon.camera")==="cockpit";}catch{}
function bookKey(){return Trail.snow?'kanyon.snow.1':Trail.night?'kanyon.moon.2':'kanyon.2';}
function loadBook(){
 book={best:null,recent:[]};previousBest=null;
 if(!Trail.snow)try{previousBest=JSON.parse(localStorage.getItem(Trail.night?'kanyon.moon.1':'kanyon.1'))?.best;}catch{}
try{const data=JSON.parse(localStorage.getItem(bookKey()));if(data&&Array.isArray(data.recent))book=data;}catch(e){}
}
function route(night){
 Trail.setNight(night);loadBook();race=Trail.create();
 $('sun').setAttribute('aria-pressed',String(!night));$('moon').setAttribute('aria-pressed',String(Trail.night));$('snow').setAttribute('aria-pressed',String(Trail.snow));
 $('courseTitle').textContent=Trail.snow?'KAR SIRTI':night?'AY GEÇİDİ':'KIZIL VADİ';$('best').textContent=recordLabel();
 $('ghostSwitch').hidden=!book.ghost||$('mode').value!=='-1';
}
function time(t){return Math.floor(t/60)+':'+String(Math.floor(t)%60).padStart(2,'0')+'.'+String(Math.floor(t*100)%100).padStart(2,'0');}
function recordLabel(){return book.best?'Kişisel rekor · '+time(book.best.time)+' · '+book.best.score+' puan':previousBest?'Önceki parkur rekorun · '+time(previousBest.time):'İlk finişinde kişisel rekorun kaydedilir.';}
function controlsOff(){wheelInput=0;wheelPointer=null;Object.keys(keys).forEach(k=>keys[k]=false);document.querySelectorAll('[data-key]').forEach(b=>b.classList.remove('on'));}
function scene(name){
 phase=name;controlsOff();$('restart').hidden=name!=='paused';if(engineGain)engineGain.gain.value=0;$('menu').hidden=name!=='menu';$('hud').hidden=name==='menu';$('overlay').hidden=name!=='paused'&&name!=='done';
 document.querySelector('.controls').hidden=name!=='run';$('pause').hidden=name!=='run';$('best').textContent=recordLabel();last=performance.now();clockRemainder=0;
}
function notify(msg,span){$('notice').textContent=msg;noticeUntil=performance.now()+span;}
function status(shadow=null){
 $('mission').textContent=race.mode==='sprint'?Math.max(0,race.remaining).toFixed(1)+' sn · '+race.collected+'/10':race.mode==='daily'?'TEK CAN':'';
 $('mission').classList.toggle('urgent',race.mode==='sprint'&&race.remaining<8);
 const marker=$('ghostMarker');marker.hidden=!shadow;
 if(shadow)marker.style.left=(100*shadow.s/Trail.length)+'%';
 const metres=shadow?Math.round(race.s-shadow.s):0;
 $('chase').textContent=shadow?(metres===0?'Hayaletle yan yana':Math.abs(metres)+' m '+(metres>0?'öndesin':'geridesin')):'';
 const m=Math.floor(race.s),k=Math.min(7,Math.floor(m/450));
 $('zone').textContent=(k+1)+'/8 · '+Trail.names[k];$('clock').textContent=time(race.time);
 const start=race.practice?race.end-450:0;
 $('bonus').textContent=race.bonus?'+'+race.bonus+' puan · '+race.near+' yakın geçiş'+(race.streak?' ×'+Math.min(4,race.streak):''):'';
 $('dist').textContent=(m-start)+' / '+(race.end-start)+' m';$('speed').textContent=Math.round(race.v*3.6)+' km/sa';
 document.querySelector('#bar i').style.width=(100*(m-start)/(race.end-start))+'%';
}
function localDay(){
 const now=new Date();
 return Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000);
}
function updateMode(){
 const mode=$('mode').value;
 const daily=mode==='daily', sprint=mode==='sprint';
 const day=localDay();
 if(daily)route([false,true,'snow'][day%3]);
 for(const id of ['sun','moon','snow'])$(id).disabled=daily;
 $('brief').textContent=daily?Trail.names[day%8]+' · Tek canla 450 m bitir. Her gün yeni bir rota.':sprint?
 '38 saniyede 450 m git. Her turkuaz kristal +3 saniye verir.':'Engellere yakın geçerek seri yap. Her geçişte 25–100 puan kazan.';
 $('start').textContent=daily?'Günlük mücadeleye başla':sprint?'Sprinti başlat':mode==='-1'?'Yarışa başla':'Antrenmana başla';
 $('ghostSwitch').hidden=mode!=='-1'||!book.ghost;
 $('best').hidden=mode!=='-1';
}
function challengeResult(result){
 const won=result==='finish';
 const daily=race.mode==='daily';
 const score=daily?race.time:race.remaining;
 const key=daily?'kanyon.daily':'kanyon.sprint.'+bookKey();
 let record=null,saved=true;
 try{
  record=JSON.parse(localStorage.getItem(key));
  if(daily&&record?.day!==race.day)record=null;
  if(won&&(!record||(daily?score<record.score:score>record.score))){
   record={day:race.day,score};
   localStorage.setItem(key,JSON.stringify(record));
  }
 }catch{saved=false;}
 scene('done');
 $('notice').textContent='';
 $('kind').textContent=daily?'GÜNLÜK MÜCADELE':'KRİSTAL SPRINTİ';
 $('heading').textContent=won?'Etap tamam!':daily?'Canın bitti':'Süre doldu';
 $('detail').textContent=Math.floor(race.s-race.checkpoint)+' m · '+time(race.time)+(daily?'':' · '+race.collected+'/10 kristal · '+Math.max(0,score).toFixed(1)+' sn kaldı');
 $('history').textContent=saved?(record?(daily?'Bugünün en iyi süresi · '+time(record.score):'En fazla kalan süre · '+record.score.toFixed(1)+' sn'):''):'Kayıt alanı kullanılamıyor.';
 $('primary').textContent='Tekrar dene';
}
function begin(){
 updateMode();
 const stage=Number($('mode').value);
 const day=localDay();
 const sprintStage=Trail.snow?6:Trail.night?3:0;
 race=Number.isNaN(stage)?Trail.challenge($('mode').value,day,sprintStage):stage<0?Trail.create():Trail.create(stage*450,true);
 race.day=day;
 reference=race.practice?null:book.ghost||null;trace=Replay.create();Replay.sample(trace,race,'');$('split').hidden=true;$('analysis').hidden=true;scene('run');status();notify(race.mode?$('brief').textContent:'Direksiyonu çevir · Viraja girmeden fren yap',2300);}
function pauseRace(){
 if(phase!=='run')return;
 scene('paused');$('kind').textContent='MOLA';$('heading').textContent='Parkur bekliyor.';$('detail').textContent=Math.floor(race.s)+' m · '+time(race.time);$('history').textContent='';$('primary').textContent='Devam et';
}
window.pauseRace=pauseRace;
function finish(){
 if(race.practice){
  scene('done');$('notice').textContent='';$('kind').textContent='ANTRENMAN';
  $('heading').textContent=Trail.names[race.end/450-1];
  $('detail').textContent=time(race.time)+' · '+race.hits+' hata · '+race.near+' yakın geçiş';
  $('history').textContent='450 m tamamlandı';$('primary').textContent='Etap tekrarı';return;
 }
 const value={time:race.time,score:Trail.score(race.time)+race.bonus},improved=!book.best||value.time<book.best.time;
 if(trace && trace.splits.length===8 && (!book.ghost||value.time<book.ghost.time)){trace.time=value.time;book.ghost=trace;}
 if(improved)book.best=value;book.recent.unshift(value);book.recent=book.recent.slice(0,5);
 let saved=true;try{localStorage.setItem(bookKey(),JSON.stringify(book));}catch(e){saved=false;}
 scene('done');$('notice').textContent='';$('kind').textContent=Trail.medal(value.time)+' madalya · '+value.score+' puan';$('heading').textContent=improved?'Yeni rekor!':'Finiş!';
 $('detail').textContent=time(value.time)+' · '+race.hits+' hata. '+recordLabel()+(saved?'':' Kayıt alanı kullanılamıyor.');
 $('ghostSwitch').hidden=!book.ghost||$('mode').value!=='-1';
 if(trace&&trace.splits.length===8){
  $('analysis').hidden=false;$('analysis').open=false;$('times').textContent='';
  trace.splits.forEach((end,i)=>{
   const row=document.createElement('div'),part=end-(trace.splits[i-1]||0);
   const old=reference?reference.splits[i]-(reference.splits[i-1]||0):null;
   row.textContent=(i+1)+'. '+Trail.names[i]+' · '+time(part)+(old===null?'':' · '+gap(part-old));$('times').append(row);
  });
 }
 $('history').textContent='Son finişler · '+book.recent.map(v=>time(v.time)).join(' / ');$('primary').textContent='Tekrar yarış';
}
function gap(delta){return Math.abs(delta)<.005?'Başa baş':Math.abs(delta).toFixed(2).replace('.',',')+' sn '+(delta<0?'önde':'geride');}
function splitResult(){
 const i=trace.splits.length-1;
 $('split').hidden=false;$('split').textContent=(i+1)+'. geçiş · '+(reference?gap(race.time-reference.splits[i]):time(race.time));
}
function loop(now){
 const dt=Math.max(0,(now-last)/1000);last=now;
 if(phase==='run'){
  const steer=wheelPointer===null?Number(keys.right)-Number(keys.left):wheelInput;
  const playable=Math.min(dt,.18);
  if(race.mode==='sprint')race.remaining-=dt-playable;
  race.time+=dt-playable;clockRemainder+=playable;
  while(clockRemainder>=1/60 && !race.finished){clockRemainder-=1/60;
   const lastBonus=race.bonus, lastGems=race.collected;
   const event=Trail.tick(race,1/60,steer,keys.brake);
   if(race.mode&&race.finished){status();challengeResult(event);break;}
   if(race.collected>lastGems)notify('Kristal +3 sn',600);
   else if(race.bonus>lastBonus)notify('Yakın geçiş  +'+(race.bonus-lastBonus),750);
   Replay.sample(trace,race,event);
   if(event==='checkpoint')splitResult();
   if(event==='finish'){status();finish();break;}
   if(event==='checkpoint')notify(Trail.names[race.checkpoint/450]+' · Kontrol noktası',1500);
   else if(event)notify(event+' · +3 sn',1700);
  }
  if(now>noticeUntil)$('notice').textContent='';
  const shadow=$('ghostOn').checked?Replay.at(reference,race.time):null;
  if(engineGain){
   engine.frequency.value=37+race.v*5;
   engineGain.gain.value=soundOn&&phase==='run'&&!race.lock?.035:0;
  }
  race.lights=headlights;Scene.draw(race,race.wheel,shadow,inside,wiper);$('wheel').style.setProperty('--turn',(race.wheel*120)+'deg');status(shadow);
 }else if(phase==='menu'&&(frame%3===0)){const s=96+4*Math.sin(now/6200);Scene.draw({s,x:Trail.center(s),time:now/1000},0);}
 frame++;requestAnimationFrame(loop);
}
function input(k,on){if(phase!=='run')return;keys[k]=on;document.querySelector('[data-key="'+k+'"]')?.classList.toggle('on',on);}
document.querySelectorAll('[data-key]').forEach(b=>{
 const k=b.dataset.key;b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);input(k,true);};
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>input(k,false);
});
const wheel=$('wheel');
function angle(e){const box=wheel.getBoundingClientRect();return Math.atan2(e.clientY-box.top-box.height/2,e.clientX-box.left-box.width/2);}
wheel.onpointerdown=e=>{if(wheelPointer!==null)return;e.preventDefault();wheelPointer=e.pointerId;previousAngle=angle(e);wheelInput=race.wheel;wheel.setPointerCapture(e.pointerId);};
wheel.onpointermove=e=>{if(e.pointerId!==wheelPointer)return;const next=angle(e),delta=next-previousAngle;previousAngle=next;wheelInput=Math.max(-1,Math.min(1,wheelInput+Math.atan2(Math.sin(delta),Math.cos(delta))/(2*Math.PI/3)));};
wheel.onpointerup=wheel.onpointercancel=wheel.onlostpointercapture=e=>{if(e.pointerId===wheelPointer){wheelPointer=null;wheelInput=0;}};
function cameraLabels(){
 $('camera').setAttribute('aria-pressed',String(inside));
 $('camera').textContent=inside?'Kokpit':'Kamera';
 $('camera').setAttribute('aria-label',inside?'Takip kamerasına geç':'Kokpit kamerasına geç');
 $('wiper').hidden=!inside;
}
$('camera').onclick=()=>{
 inside=!inside;cameraLabels();
 try{localStorage.setItem('kanyon.camera',inside?'cockpit':'chase');}catch{}
};
$('wiper').onclick=()=>{wiper=!wiper;$('wiper').setAttribute('aria-pressed',String(wiper));};
cameraLabels();
$('light').onclick=()=>{headlights=!headlights;$('light').setAttribute('aria-pressed',String(headlights));};
let audioContext,engine,engineGain,soundOn=false;
$('sound').onclick=async()=>{
 try{
  const Audio=window.AudioContext||window.webkitAudioContext;
  audioContext??=new Audio();await audioContext.resume();
  if(!engine){
   engine=audioContext.createOscillator();engine.type='triangle';
   engineGain=audioContext.createGain();engineGain.gain.value=0;
   engine.connect(engineGain);engineGain.connect(audioContext.destination);engine.start();
  }
  soundOn=!soundOn;$('sound').setAttribute('aria-pressed',String(soundOn));
  $('sound').textContent=soundOn?'Motor açık':'Motor kapalı';
 }catch{$('sound').textContent='Ses yok';}
};
async function horn(){try{
 const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
 audioContext??=new Audio();await audioContext.resume();const t=audioContext.currentTime;
 for(const hz of [349,440]){const osc=audioContext.createOscillator(),gain=audioContext.createGain();osc.type='triangle';osc.frequency.value=hz;gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.14,t+.025);gain.gain.exponentialRampToValueAtTime(.001,t+.32);osc.connect(gain);gain.connect(audioContext.destination);osc.start(t);osc.stop(t+.33);osc.onended=()=>{gain.disconnect();osc.disconnect();};}
 }catch{}}
$('horn').onclick=horn;
const mapping={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'brake',ArrowDown:'brake'};
document.addEventListener('keydown',e=>{if(mapping[e.code]&&phase==='run'){e.preventDefault();input(mapping[e.code],true);}if(phase==='run'&&!e.repeat&&e.code==='KeyC')$('camera').click();if(phase==='run'&&!e.repeat&&inside&&e.code==='KeyV')$('wiper').click();if(e.key==='Escape'&&!e.repeat)goBack();});
document.addEventListener('keyup',e=>{if(mapping[e.code])input(mapping[e.code],false);});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseRace();});
window.addEventListener('blur',pauseRace);
$('start').onclick=()=>{if(window.matchMedia('(pointer: coarse)').matches&&location.protocol!=='file:'&&document.documentElement.requestFullscreen){document.documentElement.requestFullscreen().then(()=>screen.orientation?.lock?.('landscape')).catch(()=>{});}begin();};$('pause').onclick=pauseRace;
$('primary').onclick=()=>{if(phase==='done')begin();else scene('run');};
$('secondary').onclick=()=>scene('menu');
window.goBack=()=>{if(phase==='run'){pauseRace();return true;}if(phase==='paused'){scene('run');return true;}if(phase==='done'){scene('menu');return true;}return false;};
Trail.names.forEach((name,i)=>$('mode').add(new Option('Çalış · '+(i+1)+' '+name,String(i))));
$('mode').onchange=updateMode;
$('paint').onchange=()=>{
 Scene.setColor($('paint').value);
 try{localStorage.setItem('kanyon.color',$('paint').value);}catch{}
};
try{
 const saved=localStorage.getItem('kanyon.color');
 if([...$('paint').options].some(o=>o.value===saved)){$('paint').value=saved;Scene.setColor(saved);}
}catch{}
$('restart').onclick=begin;
$('snow').onclick=()=>route('snow');
$('sun').onclick=()=>route(false);$('moon').onclick=()=>route(true);route(false);scene('menu');Scene.draw(race,0);requestAnimationFrame(loop);
