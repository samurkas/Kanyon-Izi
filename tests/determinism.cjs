const assert=require('assert'),fs=require('fs'),vm=require('vm');
const src=fs.readFileSync('app/src/main/assets/track.js','utf8')+';Trail';

function runSeed(seed,car='rally'){
 const T=vm.runInNewContext(src);
 T.setRoute('sun',seed);
 const r=T.create(0,false,car);
 for(let i=0;i<1800&&!r.finished;i++){
  const steer=Math.sin(i/37)*.45;
  const brake=i%240>215;
  const boost=i%180>150;
  T.tick(r,1/60,steer,brake,boost);
 }
 return {s:r.s,x:r.x,v:r.v,time:r.time,bonus:r.bonus,nitro:r.nitro,hits:r.hits,cleanMult:r.cleanMult,obs:T.obstacles.map(o=>o.s+':'+o.type+':'+o.side).join(',')};
}

// 1. Same seed + same inputs must be bit-for-bit identical across fresh VMs
const a=runSeed('2026-12-12','rally');
const b=runSeed('2026-12-12','rally');
assert.deepStrictEqual(a,b,'Determinism failed for identical seed & inputs');

// 2. Different daily dates must produce distinct canyon layouts
const c=runSeed('2026-12-13','rally');
assert.notStrictEqual(a.obs,c.obs,'Different daily dates produced identical obstacles');
assert(Math.abs(a.x-c.x)>0.01||Math.abs(a.s-c.s)>0.01,'Different daily dates produced identical physics');

// 3. Determinism also holds across car profiles
const d1=runSeed('2026-12-12','lunar');
const d2=runSeed('2026-12-12','lunar');
assert.deepStrictEqual(d1,d2,'Determinism failed for Lunar car');

console.log('PASS determinism: identical bit-for-bit runs & distinct daily seeds');
