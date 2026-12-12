const Trail=(()=>{
 const length=3600,interval=450;
 const names=['Kum Kapısı','Taş Omuz','Asma Geçit','Kızıl Dirsek','Rüzgâr Sırtı','Gölge Boğazı','Kartal Eşiği','Son Burun'];
 let night=false, snow=false;
 const center=s=>snow ? 7*Math.sin(s/34)+5*Math.sin(s/66+.5)-3*Math.sin(s/23) : night ? 8*Math.sin(s/50+1.4)-5*Math.sin(s/38)+3*Math.cos(s/30) : 6*Math.sin(s/47)+7*Math.sin(s/86+.7)+2.8*Math.sin(s/26);
 const bridge=s=>night ? s%450>175&&s%450<264 : s%450>210&&s%450<290;
 function half(s){
  const pos=s%450,start=night?175:210,end=night?264:290;
  const blend=Math.max(0,Math.min(1,Math.max(start-pos,pos-end)/15));
  return 2.05+blend*(1.6+.55*Math.sin(s/53));
 }
 const obstacles=[];
 function setNight(value){snow=value==='snow';night=value===true;obstacles.length=0;
 for(let i=0;i<8;i++){
  (snow?[38,76,115,149,182,318,362,412]:night?[42,87,134,163,286,327,364,413]:[46,89,125,151,193,316,354,402]).forEach((v,j)=>obstacles.push({s:i*450+v,type:['cone','rock','barrel','barrier','swing','cone','barrel','rock'][(i+j+(snow?3:0))%8],side:(i+j+Number(snow))%2?1:-1,phase:i*.71+j}));
 }
 }
 setNight(false);
 function offset(o,time){return o.type==='swing'?o.side*1.05+.85*Math.sin(time*1.22+o.phase):o.side*1.38;}
 function score(t){return Math.max(1,Math.round(1200000/Math.max(t,1)));}
 function medal(t){return t<=345?'Altın':t<=425?'Gümüş':'Bronz';}
 function tangent(s){return Math.atan((center(s+1)-center(s-1))/2);}
 // Half extents in road metres. Inset from the painted edges for forgiving grazes.
 const bounds={
  cone:[.32,.08], barrel:[.43,.10], barrier:[.83,.05],
  rock:[.72,.35], swing:[.59,.10]
 };
 function clearance(r,o){
  const [width,depth]=bounds[o.type];
  const dx=center(o.s)+offset(o,r.time)-r.x, dz=o.s-r.s;
  const yaw=r.heading*.88+r.wheel*.06;
  const lateral=Math.sin(yaw)*.28,forward=Math.cos(yaw)*.28;
  let gap=Infinity;
  // Three overlapping discs follow the nose, cabin and rear axle.
  for(let axle=-1;axle<=1;axle++){
   const x=Math.max(0,Math.abs(dx-axle*lateral)-width);
   const z=Math.max(0,Math.abs(dz-axle*forward)-depth);
   gap=Math.min(gap,Math.hypot(x,z)-.40);
  }
  return gap;
 }
 function create(start=0,practice=false){return {s:start,x:center(start),v:3,heading:tangent(start),practice,end:practice?start+interval:length,bonus:0,streak:0,near:0,awarded:new Set(),closest:Infinity,wheel:0,lateral:0,time:0,hits:0,checkpoint:start,lock:0,finished:false};}
 function challenge(mode,day,route){
  const stage=mode==='daily'?day%8:route;
  const r=create(stage*interval,true);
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
 function tick(r,dt,steer,brake){
  if(r.finished)return '';
  r.time+=dt;
  if(r.mode==='sprint'){
   r.remaining-=dt;
   if(r.remaining<=0){r.finished=true;return 'timeout';}
  }
  if(r.lock>0){r.lock=Math.max(0,r.lock-dt);return '';}
  r.brake=brake;
  // Progressive steering rack and lateral grip, integrated at a fixed 60 Hz.
  r.wheel+=(steer-r.wheel)*(1-Math.exp(-7*dt));
  const targetSpeed=brake?3.8:(r.practice&&!r.mode?9:12.2)-2.1*Math.abs(r.wheel);
  r.v+=(targetSpeed-r.v)*(1-Math.exp(-(brake?2.4:.34)*dt));
  const yawRate=r.v/3.1*Math.tan(.36*r.wheel);
  r.heading+=(yawRate-.68*(r.heading-tangent(r.s)))*dt;
  r.heading=Math.max(-1.0,Math.min(1.0,r.heading));
  r.lateral+=(r.v*Math.sin(r.heading)-r.lateral)*(1-Math.exp(-5.5*dt));
  r.x+=r.lateral*dt;r.s=Math.min(r.end,r.s+r.v*Math.cos(r.heading)*dt);
  const nearby=obstacles.find(o=>Math.abs(o.s-r.s)<2);
  const gap=nearby?clearance(r,nearby):Infinity;
  const obstacle=gap<0?nearby:null;
  if(nearby){
   r.closest=Math.min(r.closest,gap);
   if(r.s>nearby.s+1.1 && !r.awarded.has(nearby.s)){
    r.awarded.add(nearby.s);
    if(r.closest<.32){
     r.near++;r.streak++;
     r.bonus+=25*Math.min(4,r.streak);
    }else r.streak=0;
   }
  }else r.closest=Infinity;
  if(Math.abs(r.x-center(r.s))>half(r.s)-.30 || obstacle){
   r.streak=0;r.closest=Infinity;
   r.crash={time:r.time,s:r.s,x:r.x,fall:!obstacle,speed:r.v,heading:r.heading,wheel:r.wheel,dir:obstacle?(r.x>=center(obstacle.s)+offset(obstacle,r.time)?1:-1):(r.x>=center(r.s)?1:-1)};
   r.hits++;
   if(r.mode==='daily'){r.finished=true;return 'failed';}
   if(r.mode==='sprint')r.remaining-=3;
   r.time+=3;r.s=r.checkpoint;r.x=center(r.s);r.v=3;r.heading=tangent(r.s);r.wheel=0;r.lateral=0;r.lock=1;return obstacle?'Engele çarptın':'Yoldan çıktın';
  }
  if(r.mode==='sprint'){
   for(const gem of r.crystals){
    if(!gem.taken&&Math.hypot(r.x-gem.x,r.s-gem.s)<.86){
     gem.taken=true;
     r.collected++;
     r.remaining+=3;
    }
   }
  }
  if(r.s>=r.end){r.finished=true;return 'finish';}
  const at=Math.floor(r.s/interval)*interval;
  if(at>r.checkpoint){r.checkpoint=at;return 'checkpoint';}
  return '';
 }
 return {challenge,clearance,get snow(){return snow;},get night(){return night;},setNight,length,interval,names,center,bridge,half,obstacles,offset,score,medal,create,tick};
})();
