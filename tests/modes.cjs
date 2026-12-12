const assert=require('assert'),fs=require('fs'),vm=require('vm');
const T=vm.runInNewContext(fs.readFileSync('app/src/main/assets/track.js','utf8')+';Trail');

function driveBot(r,maxSteps=60000){
 let checkpoints=0;
 for(let i=0;i<maxSteps&&!r.finished;i++){
  const aim=r.s+.1;let lane=0;const o=T.obstacles.find(ob=>Math.abs(aim-ob.s)<18);
  if(o){lane=-o.side*(o.type==='swing'?1.42:.8)*Math.min(1,(18-Math.abs(aim-o.s))/13);}
  const slope=(T.center(aim+1)-T.center(aim-1))/2;
  const desired=Math.atan(slope)+Math.max(-.52,Math.min(.52,(T.center(aim)+lane-r.x)*.21));
  const bend=(T.center(aim+2)-2*T.center(aim)+T.center(aim-2))/4;
  const steer=Math.min(1,Math.max(-1,(desired-r.heading)*2.8+bend*8));
  const ev=T.tick(r,1/60,steer,Boolean(o&&o.type==='swing'),r.nitro>.8);
  if(ev==='checkpoint')checkpoints++;
 }
 return checkpoints;
}

// 1. Grand Tour: 4 stages across sun, bridge, snow, moon
const expectedRoutes=['sun','bridge','snow','moon'];
for(let st=0;st<4;st++){
 const r=T.challenge('tour',0,st,'rally');
 assert.strictEqual(T.routeName,expectedRoutes[st],'Tour stage '+st+' route mismatch');
 assert.strictEqual(r.end,900);
 const cps=driveBot(r,20000);
 assert(r.finished,'Tour stage '+st+' did not finish');
 assert(cps>=1,'Tour stage '+st+' missed checkpoint');
 assert(r.cleanMult>1.0,'Clean sector multiplier should rise');
}

// 2. Endless Trail: passes multiple gates, generates new obstacles, cycles biomes
const er=T.challenge('endless',20261212,0,'rally');
const eCps=driveBot(er,12000); // ~200s simulated
assert(er.s>1100,'Endless bot did not progress far enough: '+er.s);
assert(eCps>=2,'Endless mode did not award checkpoint gates: '+eCps);

// 3. Daily Seed Challenge: one-life rule
T.setRoute('sun','2026-12-12');
const dr=T.challenge('daily',100,0,'rally');
dr.x=T.center(dr.s)+T.half(dr.s)+2; // Force off-road
const failEv=T.tick(dr,1/60,0,false,false);
assert.strictEqual(failEv,'failed','Daily challenge must end on first mistake');
assert.strictEqual(dr.finished,true);

// 4. Co-driver paceNote returns valid warning ahead of bridge
T.setNight(false);
const note=T.paceNote(185);
assert(note&&note.text==='DAR KÖPRÜ','Expected bridge pace note before s=210');

console.log('PASS modes: Grand Tour (4 biomes), Endless Trail ('+Math.floor(er.s)+'m, '+eCps+' gates), Daily one-life, Pace Notes');
