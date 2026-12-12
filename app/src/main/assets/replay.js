// Replay coordinates use centimetres and centiseconds. A cut marks a checkpoint reset.
const Replay=(()=>{
 const ROUTES=['sun','moon','snow','bridge'];
 const CARS=['rally','buggy','snowcat','lunar'];

 function create(meta={}){
  return {points:[],splits:[],spacing:25,time:0,route:meta.route||'sun',car:meta.car||'rally',tier:meta.tier||'personal'};
 }
 function sample(log,r,event){
  const t=Math.round(r.time*100),last=log.points[log.points.length-1];
  if(event==='checkpoint'||event==='finish')log.splits.push(r.time);
  if(last&&!event&&t-last[0]<log.spacing)return;
  const cut=event&&event!=='finish'&&event!=='checkpoint'&&event!=='shield'?1:0;
  log.points.push([t,Math.round(r.s*100),Math.round(r.x*100),cut]);
  if(log.points.length>=10000){
   log.spacing*=2;
   log.points=log.points.filter((p,i)=>i%2===0||p[3]||i===log.points.length-1);
  }
 }
 function at(log,seconds){
  if(!log||!log.points||!log.points.length||seconds>log.time)return null;
  const points=log.points,t=seconds*100;
  let lo=0,hi=points.length-1;
  while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(points[mid][0]<=t)lo=mid;else hi=mid-1;}
  const a=points[lo],b=points[Math.min(lo+1,points.length-1)];
  const f=b[3]?0:Math.max(0,Math.min(1,(t-a[0])/Math.max(1,b[0]-a[0])));
  return {s:(a[1]+(b[1]-a[1])*f)/100,x:(a[2]+(b[2]-a[2])*f)/100,tier:log.tier||'personal',car:log.car||'rally'};
 }

 // ZigZag + Varint compact codec for shareable ~100-220 char ghost codes (zero backend).
 function writeVar(buf,n){
  let v=n>>>0;
  while(v>=0x80){buf.push((v&0x7F)|0x80);v>>>=7;}
  buf.push(v);
 }
 function readVar(bytes,state){
  let res=0,shift=0;
  while(state.i<bytes.length){
   const b=bytes[state.i++];
   res|=(b&0x7F)<<shift;
   if((b&0x80)===0)return res>>>0;
   shift+=7;if(shift>35)throw new Error('varint');
  }
  throw new Error('eof');
 }
 function zzEnc(n){return ((n<<1)^(n>>31))>>>0;}
 function zzDec(n){return (n>>>1)^-(n&1);}

 const B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
 function toB64Url(bytes){
  let out='';
  for(let i=0;i<bytes.length;i+=3){
   const a=bytes[i],b=i+1<bytes.length?bytes[i+1]:0,c=i+2<bytes.length?bytes[i+2]:0;
   const n=(a<<16)|(b<<8)|c;
   out+=B64[(n>>>18)&63]+B64[(n>>>12)&63];
   if(i+1<bytes.length)out+=B64[(n>>>6)&63];
   if(i+2<bytes.length)out+=B64[n&63];
  }
  return out;
 }
 function fromB64Url(str){
  const out=[];
  for(let i=0;i<str.length;i+=4){
   const v0=B64.indexOf(str[i]),v1=B64.indexOf(str[i+1]);
   const v2=i+2<str.length?B64.indexOf(str[i+2]):-1,v3=i+3<str.length?B64.indexOf(str[i+3]):-1;
   if(v0<0||v1<0)throw new Error('b64');
   out.push((v0<<2)|(v1>>>4));
   if(v2>=0)out.push(((v1&15)<<4)|(v2>>>2));
   if(v3>=0)out.push(((v2&3)<<6)|v3);
  }
  return new Uint8Array(out);
 }

 function encode(log,maxPoints=54){
  if(!log||!log.points||!log.points.length)return '';
  const src=log.points;
  const chosen=[];
  if(src.length<=maxPoints){
   for(let i=0;i<src.length;i++)chosen.push(src[i]);
  }else{
   const stride=(src.length-1)/(maxPoints-1);
   for(let k=0;k<maxPoints;k++){
    const idx=k===maxPoints-1?src.length-1:Math.round(k*stride);
    chosen.push(src[idx]);
   }
  }
  const routeIdx=Math.max(0,ROUTES.indexOf(log.route||'sun'));
  const carIdx=Math.max(0,CARS.indexOf(log.car||'rally'));
  const totalT=Math.round((log.time||(src[src.length-1][0]/100))*100);
  const bytes=[];
  bytes.push(2); // codec version 2
  bytes.push((routeIdx&0x0F)|((carIdx&0x0F)<<4));
  writeVar(bytes,totalT);
  writeVar(bytes,chosen.length);

  // Quantize to 0.1s (10cs), 0.25m (25cm), 0.05m (5cm) with delta coding
  let pt=0,ps=0,px=0;
  for(let i=0;i<chosen.length;i++){
   const p=chosen[i];
   const qt=Math.round(p[0]/10),qs=Math.round(p[1]/25),qx=Math.round(p[2]/5);
   const cut=p[3]?1:0;
   writeVar(bytes,((Math.max(0,qt-pt))<<1)|cut);
   writeVar(bytes,zzEnc(qs-ps));
   writeVar(bytes,zzEnc(qx-px));
   pt=qt;ps=qs;px=qx;
  }
  let crc=0;
  for(let i=0;i<bytes.length;i++)crc=(crc*31+bytes[i])&0xFF;
  bytes.push(crc);
  return 'KI2.'+toB64Url(bytes);
 }

 function decode(code){
  if(!code||typeof code!=='string')return null;
  const clean=code.trim().replace(/\s+/g,'');
  if(!clean.startsWith('KI2.'))return null;
  try{
   const bytes=fromB64Url(clean.slice(4));
   if(bytes.length<6)return null;
   let crc=0;
   for(let i=0;i<bytes.length-1;i++)crc=(crc*31+bytes[i])&0xFF;
   if(crc!==bytes[bytes.length-1])return null;
   const st={i:0};
   const ver=bytes[st.i++];if(ver!==2)return null;
   const flags=bytes[st.i++];
   const route=ROUTES[flags&0x0F]||'sun';
   const car=CARS[(flags>>4)&0x0F]||'rally';
   const totalT=readVar(bytes,st);
   const count=readVar(bytes,st);
   if(count<2||count>500)return null;
   const points=[];
   let pt=0,ps=0,px=0;
   for(let k=0;k<count;k++){
    const dtCut=readVar(bytes,st);
    const cut=dtCut&1,dt=dtCut>>>1;
    const ds=zzDec(readVar(bytes,st));
    const dx=zzDec(readVar(bytes,st));
    pt+=dt;ps+=ds;px+=dx;
    points.push([pt*10,ps*25,px*5,cut]);
   }
   const time=totalT/100;
   // Reconstruct approximate 450m splits for HUD comparison
   const splits=[];
   for(let m=450;m<=3600;m+=450){
    const hit=points.find(p=>p[1]>=m*100);
    if(hit)splits.push(hit[0]/100);
   }
   return {points,splits,spacing:25,time,route,car,tier:'friend'};
  }catch{return null;}
 }

 // Deterministic target ghost generator (Gold / Silver / Bronze) avoiding actual obstacles.
 function targetGhost(trail,tier='gold',start=0,end=null){
  const finish=end||trail.length;
  const dist=Math.max(100,finish-start);
  const scale=dist/trail.length;
  const fullTimes={gold:334,silver:396,bronze:448};
  const totalTime=(fullTimes[tier]||396)*scale;
  const log=create({route:trail.routeName||'sun',car:tier==='gold'?'lunar':tier==='silver'?'rally':'buggy',tier});
  log.time=totalTime;
  const steps=Math.max(40,Math.round(dist/12));
  for(let i=0;i<=steps;i++){
   const f=i/steps;
   const s=start+dist*f;
   const t=totalTime*f;
   let lane=0;
   const o=trail.obstacles.find(ob=>Math.abs(ob.s-s)<16);
   if(o){
    const w=Math.max(0,1-Math.abs(o.s-s)/16);
    lane=-o.side*(o.type==='swing'?1.15:.82)*w;
   }
   const maxOff=Math.max(.3,trail.half(s)-.65);
   const x=trail.center(s)+Math.max(-maxOff,Math.min(maxOff,lane));
   log.points.push([Math.round(t*100),Math.round(s*100),Math.round(x*100),0]);
  }
  const splitCount=Math.floor(dist/trail.interval);
  for(let k=1;k<=splitCount;k++)log.splits.push(totalTime*(k*trail.interval/dist));
  return log;
 }

 return {create,sample,at,encode,decode,targetGhost};
})();
