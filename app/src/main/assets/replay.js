// Replay coordinates use centimetres and centiseconds. A cut marks a checkpoint reset.
const Replay=(()=>{
 function create(){return {points:[],splits:[],spacing:25,time:0};}
 function sample(log,r,event){
  const t=Math.round(r.time*100),last=log.points[log.points.length-1];
  if(event==='checkpoint'||event==='finish')log.splits.push(r.time);
  if(last && !event && t-last[0]<log.spacing)return;
  const cut=event&&event!=='finish'&&event!=='checkpoint'?1:0;
  log.points.push([t,Math.round(r.s*100),Math.round(r.x*100),cut]);
  if(log.points.length>=10000){
   log.spacing*=2;
   log.points=log.points.filter((p,i)=>i%2===0||p[3]||i===log.points.length-1);
  }
 }
 function at(log,seconds){
  if(!log||!log.points.length||seconds>log.time)return null;
  const points=log.points,t=seconds*100;
  let lo=0,hi=points.length-1;
  while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(points[mid][0]<=t)lo=mid;else hi=mid-1;}
  const a=points[lo],b=points[Math.min(lo+1,points.length-1)];
  const f=b[3]?0:Math.max(0,Math.min(1,(t-a[0])/Math.max(1,b[0]-a[0])));
  return {s:(a[1]+(b[1]-a[1])*f)/100,x:(a[2]+(b[2]-a[2])*f)/100};
 }
 return {create,sample,at};
})();
