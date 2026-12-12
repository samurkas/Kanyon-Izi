const fs=require('fs'),vm=require('vm');const sim=vm.runInNewContext(fs.readFileSync('app/src/main/assets/track.js','utf8')+';Trail');
for(const night of [false,true,'snow']){
 sim.setNight(night);const r=sim.challenge('sprint',0,night==='snow'?6:night?3:0);
 for(let i=0;i<120000&&!r.finished;i++){
  const aim=r.s+.1;let lane=0;const o=sim.obstacles.find(o=>Math.abs(aim-o.s)<18);
  if(o){const sign=-o.side;lane=sign*(o.type==='swing'?1.42:.8)*Math.min(1,(18-Math.abs(aim-o.s))/13);}
  const slope=(sim.center(aim+1)-sim.center(aim-1))/2;
  const desired=Math.atan(slope)+Math.max(-.52,Math.min(.52,(sim.center(aim)+lane-r.x)*.21));
  const bend=(sim.center(aim+2)-2*sim.center(aim)+sim.center(aim-2))/4;const steer=Math.min(1,Math.max(-1,(desired-r.heading)*2.8+bend*8));
  sim.tick(r,1/60,steer,false);

 }
 console.log(night,r.finished,r.hits,r.time,r.s,r.remaining,r.collected);if(!r.finished)process.exitCode=1;
}
