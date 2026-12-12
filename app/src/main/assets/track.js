const Trail=(()=>{
 const length=3600,interval=450;
 const names=['Kum Kapısı','Taş Omuz','Asma Geçit','Kızıl Dirsek','Rüzgâr Sırtı','Gölge Boğazı','Kartal Eşiği','Son Burun'];
 const cars={
  rally:{id:'rally',name:'Kanyon Ralli',tag:'Dengeli',top:12.2,accel:1.00,turn:1.00,grip:1.00,brake:1.00,nitro:1.00,snowGrip:0.00,offroad:0.00,armor:0,unlock:0,desc:'Tüm zeminlerde dengeli klasik ralli şasisi.'},
  buggy:{id:'buggy',name:'Kaya Buggy',tag:'Çevik',top:11.6,accel:1.35,turn:1.22,grip:1.12,brake:1.18,nitro:1.18,snowGrip:0.12,offroad:0.45,armor:0,unlock:0,desc:'Hızlı ivmelenme ve yüksek viraj kabiliyeti.'},
  snowcat:{id:'snowcat',name:'Kar 4x4',tag:'Sağlam',top:11.8,accel:0.98,turn:0.95,grip:1.24,brake:1.16,nitro:0.95,snowGrip:0.55,offroad:0.65,armor:1,unlock:0,desc:'Buzda üstün tutuş, etap başı 1 çarpışma kalkanı.'},
  lunar:{id:'lunar',name:'Ay Prototipi',tag:'Hız Odaklı',top:13.4,accel:1.16,turn:1.08,grip:0.96,brake:1.08,nitro:1.32,snowGrip:0.05,offroad:0.10,armor:0,unlock:1,desc:'Yüksek son hız ve güçlü nitro. İlk finişle açılır.'}
 };
 let night=false,snow=false,bridgeHeavy=false,seedConfig=null,routeName='sun';
 const obstacles=[];

 function mulberry32(a){
  return function(){
   a|=0;a=a+0x6D2B79F5|0;
   let t=Math.imul(a^a>>>15,1|a);
   t=t+Math.imul(t^t>>>7,61|t)^t;
   return ((t^t>>>14)>>>0)/4294967296;
  };
 }
 function hashSeed(val){
  if(typeof val==='number'&&Number.isFinite(val))return (val*2654435761)>>>0;
  const str=String(val||'0');let h=2166136261;
  for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}
  return h>>>0;
 }
 function buildSeedConfig(seed){
  const rng=mulberry32(hashSeed(seed));
  return {
   seed:hashSeed(seed),
   a1:5.5+rng()*3.0, f1:34+rng()*20, p1:rng()*6.28,
   a2:4.5+rng()*3.2, f2:58+rng()*32, p2:rng()*6.28,
   a3:2.0+rng()*1.8, f3:22+rng()*14, p3:rng()*6.28,
   bStart:165+Math.floor(rng()*55),
   bLen:75+Math.floor(rng()*35)
  };
 }

 function center(s){
  if(seedConfig){
   const c=seedConfig;
   return c.a1*Math.sin(s/c.f1+c.p1)+c.a2*Math.sin(s/c.f2+c.p2)+c.a3*Math.cos(s/c.f3+c.p3);
  }
  return snow
   ? 7*Math.sin(s/34)+5*Math.sin(s/66+.5)-3*Math.sin(s/23)
   : night
    ? 8*Math.sin(s/50+1.4)-5*Math.sin(s/38)+3*Math.cos(s/30)
    : 6*Math.sin(s/47)+7*Math.sin(s/86+.7)+2.8*Math.sin(s/26);
 }
 function bridgeSpan(){
  if(seedConfig)return [seedConfig.bStart,seedConfig.bStart+seedConfig.bLen];
  if(bridgeHeavy)return [145,315];
  return night?[175,264]:[210,290];
 }
 function bridge(s){
  const pos=((s%450)+450)%450;
  const [start,end]=bridgeSpan();
  return pos>start&&pos<end;
 }
 function half(s){
  const pos=((s%450)+450)%450;
  const [start,end]=bridgeSpan();
  const blend=Math.max(0,Math.min(1,Math.max(start-pos,pos-end)/15));
  return 2.05+blend*(1.6+.55*Math.sin(s/53));
 }
 function elevation(s){
  if(bridge(s))return 0;
  if(night)return .58*Math.sin(s/22)+.28*Math.cos(s/11.5);
  return .16*Math.sin(s/29);
 }
 function surface(s,x){
  const isBridge=bridge(s);
  const edgeDist=x!==undefined?Math.abs(x-center(s)):0;
  const h=half(s);
  const ice=snow&&!isBridge&&Math.sin(s/19+.7)>.55;
  const gravel=!isBridge&&!snow&&!night&&edgeDist>h-.74;
  const scrape=isBridge&&edgeDist>h-.54&&edgeDist<=h-.30;
  const biome=isBridge?'bridge':snow?'snow':night?'moon':'canyon';
  return {
   biome,isBridge,ice,gravel,scrape,
   grip:isBridge?1.18:ice?.54:snow?.68:gravel?.78:night?.94:1.0,
   steerRate:isBridge?7.6:ice?5.1:snow?5.7:7.0,
   brakeDrag:ice?1.52:snow?1.82:gravel?2.85:2.4,
   drag:gravel?.86:1.0
  };
 }
 function generateStageObstacles(stageIdx,rng){
  const types=['cone','rock','barrel','barrier','swing','cone','barrel','rock'];
  const [bStart,bEnd]=bridgeSpan();
  const slots=[];
  let cur=36+Math.floor(rng()*12);
  while(cur<bStart-20){slots.push(cur);cur+=38+Math.floor(rng()*14);}
  cur=bEnd+22+Math.floor(rng()*12);
  while(cur<422){slots.push(cur);cur+=38+Math.floor(rng()*14);}
  return slots.map((pos,j)=>({
   s:stageIdx*450+pos,
   type:types[Math.floor(rng()*types.length)],
   side:(j+Math.floor(rng()*2))%2?1:-1,
   phase:stageIdx*.71+j+rng()*2
  }));
 }
 function setRoute(value,seed=null){
  snow=value==='snow';
  night=value===true||value==='moon';
  bridgeHeavy=value==='bridge';
  routeName=snow?'snow':night?'moon':bridgeHeavy?'bridge':'sun';
  seedConfig=seed!==null&&seed!==undefined?buildSeedConfig(seed):null;
  obstacles.length=0;
  if(seedConfig){
   const rng=mulberry32(seedConfig.seed^0xA5A5A5A5);
   for(let i=0;i<8;i++)obstacles.push(...generateStageObstacles(i,rng));
   return;
  }
  const baseOffsets=snow?[38,76,115,149,182,318,362,412]
   :night?[42,87,134,163,286,327,364,413]
   :bridgeHeavy?[38,76,114,342,380,418]
   :[46,89,125,151,193,316,354,402];
  for(let i=0;i<8;i++){
   baseOffsets.forEach((v,j)=>obstacles.push({
    s:i*450+v,
    type:['cone','rock','barrel','barrier','swing','cone','barrel','rock'][(i+j+(snow?3:0))%8],
    side:(i+j+Number(snow))%2?1:-1,
    phase:i*.71+j
   }));
  }
 }
 function setNight(value){setRoute(value,null);}
 setNight(false);

 function offset(o,time){return o.type==='swing'?o.side*1.05+.85*Math.sin(time*1.22+o.phase):o.side*1.38;}
 function score(t){return Math.max(1,Math.round(1200000/Math.max(t,1)));}
 function medal(t){return t<=345?'Altın':t<=425?'Gümüş':'Bronz';}
 function tangent(s){return Math.atan((center(s+1)-center(s-1))/2);}
 const bounds={
  cone:[.32,.08],barrel:[.43,.10],barrier:[.83,.05],
  rock:[.72,.35],swing:[.59,.10]
 };
 function clearance(r,o){
  const [width,depth]=bounds[o.type];
  const dx=center(o.s)+offset(o,r.time)-r.x,dz=o.s-r.s;
  const yaw=r.heading*.88+r.wheel*.06;
  const lateral=Math.sin(yaw)*.28,forward=Math.cos(yaw)*.28;
  let gap=Infinity;
  for(let axle=-1;axle<=1;axle++){
   const x=Math.max(0,Math.abs(dx-axle*lateral)-width);
   const z=Math.max(0,Math.abs(dz-axle*forward)-depth);
   gap=Math.min(gap,Math.hypot(x,z)-.40);
  }
  return gap;
 }
 function create(start=0,practice=false,carId='rally'){
  const spec=cars[carId]||cars.rally;
  return {
   s:start,x:center(start),v:3,heading:tangent(start),practice,end:practice?start+interval:length,
   bonus:0,streak:0,near:0,awarded:new Set(),apexAwarded:new Set(),closest:Infinity,
   wheel:0,lateral:0,time:0,hits:0,checkpoint:start,lock:0,finished:false,
   car:spec.id,nitro:.25,boosting:false,drift:0,driftTime:0,maxDrift:0,driftPts:0,
   cleanMult:1.0,cleanSector:true,surge:0,air:0,vz:0,scrape:0,gravel:false,ice:false,
   gear:1,rpm:.2,shield:spec.armor||0,gLat:0,gLon:0,maxSpeed:0,stageIdx:0,
   biome:routeName,prevS:start,prevX:center(start),prevHeading:tangent(start)
  };
 }
 function ensureEndlessStage(r,stageIdx){
  if(r._genStage>=stageIdx)return;
  const rng=mulberry32(hashSeed('endless-'+(r.seed||1)+'-'+stageIdx));
  const stageObs=generateStageObstacles(stageIdx,rng);
  obstacles.push(...stageObs);
  for(const d of [60,210,365]){
   const s=stageIdx*interval+d;
   const nearO=stageObs.find(o=>Math.abs(o.s-s)<14);
   const side=nearO?-nearO.side:(rng()>.5?1:-1);
   r.crystals.push({s,x:center(s)+side*(bridge(s)?.36:1.02),taken:false});
  }
  r._genStage=stageIdx;
  // Prune far-behind objects to keep memory constant in endless mode.
  const cutoff=Math.max(0,r.s-120);
  while(obstacles.length&&obstacles[0].s<cutoff)obstacles.shift();
  while(r.crystals.length&&r.crystals[0].s<cutoff)r.crystals.shift();
 }
 function challenge(mode,day,route,carId='rally'){
  if(mode==='endless'){
   const seed=hashSeed('endless-'+day);
   setRoute('sun',seed);
   const r=create(0,false,carId);
   r.mode='endless';r.seed=seed;r.end=Infinity;r.remaining=46;r.collected=0;r.crystals=[];
   r._genStage=-1;obstacles.length=0;
   ensureEndlessStage(r,0);ensureEndlessStage(r,1);
   return r;
  }
  if(mode==='tour'){
   const stages=['sun','bridge','snow','moon'];
   const idx=Math.max(0,Math.min(3,route||0));
   setRoute(stages[idx],null);
   const r=create(0,false,carId);
   r.end=900;r.mode='tour';r.tourStage=idx;r.tourTotal=4;
   return r;
  }
  const stage=mode==='daily'?day%8:route;
  const r=create(stage*interval,true,carId);
  r.mode=mode;
  r.remaining=38;
  r.collected=0;
  r.crystals=[];
  if(mode==='sprint'){
   for(const [i,distance] of [22,63,105,173,231,272,302,342,384,430].entries()){
    const s=r.checkpoint+distance;
    const obstacle=obstacles.find(o=>Math.abs(o.s-s)<12);
    const side=obstacle?-obstacle.side:(i%2?1:-1);
    r.crystals.push({s,x:center(s)+side*(bridge(s)?.38:1.05),taken:false});
   }
  }
  return r;
 }
 function paceNote(s){
  const curBridge=bridge(s);
  if(!curBridge&&(bridge(s+24)||bridge(s+48)))return {icon:'⫴',text:'DAR KÖPRÜ',level:2};
  const swing=obstacles.find(o=>o.type==='swing'&&o.s>s+12&&o.s<s+62);
  if(swing)return {icon:'⚠',text:'SARKAÇ',level:2};
  const c0=center(s+10),c1=center(s+32),c2=center(s+54);
  const bend=(c2-2*c1+c0);
  if(Math.abs(bend)>2.35){
   const dir=bend>0?1:-1,sharp=Math.abs(bend)>4.4;
   return {icon:dir>0?'↱':'↰',text:(dir>0?'SAĞ ':'SOL ')+(sharp?'KESKİN':'VİRAJ'),level:sharp?2:1};
  }
  if(snow&&!curBridge&&Math.sin((s+28)/19+.7)>.55)return {icon:'❄',text:'BUZLU ZEMİN',level:1};
  return null;
 }
 function tick(r,dt,steer,brake,boost=false){
  if(r.finished)return '';
  r.prevS=r.s;r.prevX=r.x;r.prevHeading=r.heading;
  r.time+=dt;
  if(r.mode==='sprint'||r.mode==='endless'){
   r.remaining-=dt;
   if(r.remaining<=0){r.finished=true;return 'timeout';}
  }
  if(r.lock>0){r.lock=Math.max(0,r.lock-dt);r.boosting=false;r.drift=0;r.scrape=0;return '';}
  const spec=cars[r.car]||cars.rally;
  const surf=surface(r.s,r.x);
  r.brake=brake;
  r.gravel=surf.gravel;
  r.ice=surf.ice;
  r.scrape=surf.scrape?Math.min(1,(Math.abs(r.x-center(r.s))-(half(r.s)-.54))/.24):0;
  r.biome=surf.biome;

  // Nitro activation & drain
  const canBoost=boost&&!brake&&(r.boosting?r.nitro>0:r.nitro>.08);
  r.boosting=Boolean(canBoost);
  if(r.boosting)r.nitro=Math.max(0,r.nitro-dt*.38);

  // Near-miss micro surge decay
  if(r.surge>0)r.surge=Math.max(0,r.surge-dt);

  // Asymmetric steering rack: responsive turn-in, fast self-centering & counter-steer
  const snowComp=snow?spec.snowGrip:0;
  const effGrip=Math.min(1.35,(surf.grip+snowComp)*spec.grip);
  const steerIn=surf.steerRate*1.9*(.88+.12*spec.turn);
  let effSteerRate=Math.abs(steer)<.05?steerIn*1.4:(steer*r.wheel<0?steerIn*1.75:steerIn);
  if(r.air>0)effSteerRate*=.35;
  r.wheel+=(steer-r.wheel)*(1-Math.exp(-effSteerRate*dt));

  let speedRamp=0;
  if(r.mode==='endless'){
   speedRamp=Math.min(5.5,(r.s/interval)*.55);
  }else if(r.mode==='tour'){
   speedRamp=(r.tourStage||0)*.75+1.5*Math.max(0,Math.min(1,r.s/Math.max(1,r.end)));
  }else if(r.practice){
   const stageStart=r.end-interval;
   const prog=Math.max(0,Math.min(1,(r.s-stageStart)/interval));
   speedRamp=(r.mode?2.2:1.4)*prog;
  }else{
   speedRamp=3.4*Math.max(0,Math.min(1,r.s/length));
  }
  const baseTop=(r.practice&&!r.mode?9:spec.top)+speedRamp;
  const offDrag=surf.gravel?(1-(1-surf.drag)*(1-spec.offroad)):1;
  const scrapeDrag=r.scrape>0?(1-.22*r.scrape):1;
  const boostAdd=r.boosting?3.4*spec.nitro:0;
  const surgeAdd=r.surge>0?1.35:0;
  const targetSpeed=(brake?3.8:(baseTop-2.1*Math.abs(r.wheel))*offDrag*scrapeDrag)+boostAdd+surgeAdd;
  const prevV=r.v;
  const accelRate=brake?surf.brakeDrag*spec.brake:(r.boosting?1.55:.34*spec.accel);
  r.v+=(targetSpeed-r.v)*(1-Math.exp(-accelRate*dt));
  r.maxSpeed=Math.max(r.maxSpeed,r.v);
  r.gLon=Math.max(-1,Math.min(1,(r.v-prevV)/(dt*9)));

  const roadTan=tangent(r.s);
  const turning=Math.abs(steer)>.04;
  const alignRate=(turning?2.9:5.4)*(surf.ice?.62:snow?.78:1.0);
  const yawRate=r.v/2.15*Math.tan(.44*r.wheel*spec.turn)*(r.air>0?.25:1);
  r.heading+=(yawRate-alignRate*(r.heading-roadTan))*dt;
  r.heading=Math.max(-.95,Math.min(.95,r.heading));

  const latRate=Math.max(4.5,11.5*effGrip);
  const prevLat=r.lateral;
  r.lateral+=(r.v*Math.sin(r.heading)-r.lateral)*(1-Math.exp(-latRate*dt));
  r.gLat=Math.max(-1,Math.min(1,(r.lateral-prevLat)/(dt*8)+r.wheel*.35));
  r.x+=r.lateral*dt;
  r.s=Math.min(r.end,r.s+r.v*Math.cos(r.heading)*dt);

  // Moon-pass crest airtime physics
  if(night&&!surf.isBridge){
   const e0=elevation(r.s-1),e1=elevation(r.s),e2=elevation(r.s+1);
   const crest=(e1-e0)-(e2-e1);
   if(r.air<=0&&crest>.024&&r.v>10.4)r.vz=Math.min(2.6,(r.v-9.5)*.45);
  }
  if(r.air>0||r.vz>0){
   r.vz-=6.8*dt;r.air+=r.vz*dt;
   if(r.air<=0){r.air=0;r.vz=0;}
  }

  // Controlled drift detection & nitro charging
  const slip=r.heading-roadTan;
  const drifting=!r.lock&&r.air<=0&&r.v>7.2&&(Math.abs(r.wheel)>.52||Math.abs(slip)>.16);
  if(drifting){
   const dir=Math.sign(r.wheel||slip)||1;
   const intensity=Math.min(1,(Math.abs(r.wheel)*.7+Math.abs(slip)*1.6)*(snow?1.25:1));
   r.drift=dir*intensity;
   r.driftTime+=dt;
   r.maxDrift=Math.max(r.maxDrift,r.driftTime);
   if(!r.boosting)r.nitro=Math.min(1,r.nitro+dt*.16*intensity);
   if(r.driftTime>.45){
    const pts=Math.round(dt*35*intensity*r.cleanMult);
    if(pts>0){r.bonus+=pts;r.driftPts+=pts;}
   }
  }else{
   r.drift*=.75;if(Math.abs(r.drift)<.05)r.drift=0;
   r.driftTime=0;
  }

  // Virtual 6-speed gearbox & RPM for procedural audio + cockpit tachometer
  const normV=Math.max(0,r.v/19.2);
  r.gear=Math.max(1,Math.min(6,1+Math.floor(normV*6)));
  const gearLo=(r.gear-1)/6,gearHi=r.gear/6;
  r.rpm=Math.max(.18,Math.min(1,.22+.78*(normV-gearLo)/Math.max(.08,gearHi-gearLo)));

  // Apex bonus on sharp curves
  const curveBucket=Math.floor(r.s/45);
  if(!r.apexAwarded.has(curveBucket)&&r.v>9.4&&!surf.isBridge){
   const bend=center(r.s+12)-2*center(r.s)+center(r.s-12);
   if(Math.abs(bend)>1.5){
    const insideDir=Math.sign(bend);
    const rel=r.x-center(r.s);
    if(rel*insideDir>.65&&Math.abs(rel)<half(r.s)-.45){
     r.apexAwarded.add(curveBucket);
     const pts=Math.round(40*r.cleanMult);
     r.bonus+=pts;
     r.nitro=Math.min(1,r.nitro+.10);
     r.apexEvent=pts;
    }
   }
  }

  const nearby=obstacles.find(o=>Math.abs(o.s-r.s)<2);
  const gap=nearby?clearance(r,nearby):Infinity;
  const obstacle=gap<0?nearby:null;
  if(nearby){
   r.closest=Math.min(r.closest,gap);
   if(r.s>nearby.s+1.1&&!r.awarded.has(nearby.s)){
    r.awarded.add(nearby.s);
    if(r.closest<.32){
     r.near++;r.streak++;
     r.bonus+=Math.round(25*Math.min(4,r.streak)*r.cleanMult);
     r.nitro=Math.min(1,r.nitro+.22);
     r.surge=.55;
    }else r.streak=0;
   }
  }else r.closest=Infinity;

  const offRoad=Math.abs(r.x-center(r.s))>half(r.s)-.30;
  if(offRoad||obstacle){
   // Kar 4x4 armor shield absorbs one obstacle hit per sector
   if(obstacle&&!offRoad&&r.shield>0){
    r.shield--;r.awarded.add(obstacle.s);r.v=Math.max(4.5,r.v*.52);r.streak=0;r.cleanSector=false;
    r.x+=r.x>=center(obstacle.s)+offset(obstacle,r.time)?.55:-.55;
    r.x=Math.max(center(r.s)-half(r.s)+.45,Math.min(center(r.s)+half(r.s)-.45,r.x));
    return 'shield';
   }
   r.streak=0;r.closest=Infinity;r.cleanSector=false;r.cleanMult=1.0;r.boosting=false;r.drift=0;r.driftTime=0;
   r.crash={time:r.time,s:r.s,x:r.x,fall:!obstacle,speed:r.v,heading:r.heading,wheel:r.wheel,dir:obstacle?(r.x>=center(obstacle.s)+offset(obstacle,r.time)?1:-1):(r.x>=center(r.s)?1:-1)};
   r.hits++;
   if(r.mode==='daily'){r.finished=true;return 'failed';}
   if(r.mode==='sprint'||r.mode==='endless')r.remaining-=3;
   r.time+=3;r.s=r.checkpoint;r.x=center(r.s);r.v=3;r.heading=tangent(r.s);r.wheel=0;r.lateral=0;r.air=0;r.vz=0;r.lock=1;
   return obstacle?'Engele çarptın':'Yoldan çıktın';
  }

  if(r.crystals&&r.crystals.length){
   for(const gem of r.crystals){
    if(!gem.taken&&Math.hypot(r.x-gem.x,r.s-gem.s)<.86){
     gem.taken=true;
     r.collected++;
     r.remaining+=3;
     r.nitro=Math.min(1,r.nitro+.18);
     r.bonus+=Math.round(50*r.cleanMult);
    }
   }
  }
  if(r.s>=r.end){
   if(r.cleanSector)r.cleanMult=Math.min(2.5,+(r.cleanMult+.25).toFixed(2));
   r.finished=true;return 'finish';
  }
  const at=Math.floor(r.s/interval)*interval;
  if(at>r.checkpoint){
   r.checkpoint=at;r.stageIdx=Math.floor(at/interval);
   if(r.cleanSector)r.cleanMult=Math.min(2.5,+(r.cleanMult+.25).toFixed(2));
   r.cleanSector=true;
   r.shield=spec.armor||0;
   if(r.mode==='endless'){
    const add=Math.max(29,42-r.stageIdx*1.1);
    r.remaining+=add;
    r.bonus+=Math.round(150*r.cleanMult);
    const cycle=['sun','moon','snow'];
    const nextBiome=cycle[Math.floor(r.stageIdx/2)%3];
    snow=nextBiome==='snow';night=nextBiome==='moon';routeName=nextBiome;
    ensureEndlessStage(r,r.stageIdx+1);
    ensureEndlessStage(r,r.stageIdx+2);
   }
   return 'checkpoint';
  }
  return '';
 }
 return {
  cars,mulberry32,hashSeed,challenge,clearance,surface,elevation,paceNote,setRoute,
  get snow(){return snow;},get night(){return night;},get routeName(){return routeName;},
  setNight,length,interval,names,center,bridge,half,obstacles,offset,score,medal,create,tick
 };
})();
