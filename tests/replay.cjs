const assert=require('assert'),fs=require('fs'),vm=require('vm');
const T=vm.runInNewContext(fs.readFileSync('app/src/main/assets/track.js','utf8')+';Trail');
const R=vm.runInNewContext(fs.readFileSync('app/src/main/assets/replay.js','utf8')+';Replay');

// 1. Record a clean 450m run, verify zero desync on raw replay and tight fidelity after encode/decode
T.setNight(false);
const r=T.create(0,true,'buggy');
const log=R.create({route:'sun',car:'buggy',tier:'personal'});
R.sample(log,r,'');
const snapshots=[];
for(let i=0;i<6000&&!r.finished;i++){
 const aim=r.s+.1;let lane=0;const o=T.obstacles.find(ob=>Math.abs(aim-ob.s)<18);
 if(o){lane=-o.side*(o.type==='swing'?1.42:.8)*Math.min(1,(18-Math.abs(aim-o.s))/13);}
 const slope=(T.center(aim+1)-T.center(aim-1))/2;
 const desired=Math.atan(slope)+Math.max(-.52,Math.min(.52,(T.center(aim)+lane-r.x)*.21));
 const bend=(T.center(aim+2)-2*T.center(aim)+T.center(aim-2))/4;
 const steer=Math.min(1,Math.max(-1,(desired-r.heading)*2.8+bend*8));
 const ev=T.tick(r,1/60,steer,Boolean(o&&o.type==='swing'));
 R.sample(log,r,ev);
 if(i%120===0)snapshots.push({t:r.time,s:r.s,x:r.x});
}
assert(r.finished,'Practice replay run did not finish');
log.time=r.time;

// Raw playback accuracy (< 0.15m)
for(const snap of snapshots){
 const got=R.at(log,snap.t);
 assert(got,'Missing replay sample at t='+snap.t);
 assert(Math.abs(got.s-snap.s)<0.2,'Raw replay s desync: '+Math.abs(got.s-snap.s));
 assert(Math.abs(got.x-snap.x)<0.15,'Raw replay x desync: '+Math.abs(got.x-snap.x));
}

// 2. Delta + Base64 shareable code roundtrip & compactness
const code=R.encode(log);
assert(code.startsWith('KI2.'),'Code prefix invalid');
assert(code.length>=40&&code.length<=280,'Unexpected compact code length: '+code.length);
const decoded=R.decode(code);
assert(decoded,'Failed to decode valid replay code');
assert.strictEqual(decoded.route,'sun');
assert.strictEqual(decoded.car,'buggy');
assert.strictEqual(decoded.tier,'friend');
assert(Math.abs(decoded.time-log.time)<0.05,'Decoded total time drift');
for(const snap of snapshots){
 const got=R.at(decoded,snap.t);
 assert(got,'Missing decoded sample at t='+snap.t);
 assert(Math.abs(got.s-snap.s)<1.2,'Compressed replay s drift too high: '+Math.abs(got.s-snap.s));
 assert(Math.abs(got.x-snap.x)<0.8,'Compressed replay x drift too high: '+Math.abs(got.x-snap.x));
}

// 3. Corrupted checksum must be rejected
const bad=code.slice(0,10)+(code[10]==='A'?'B':'A')+code.slice(11);
assert.strictEqual(R.decode(bad),null,'Corrupted code was accepted');

// 4. Target ghosts (Gold < Silver < Bronze)
const gold=R.targetGhost(T,'gold',0,3600);
const silver=R.targetGhost(T,'silver',0,3600);
const bronze=R.targetGhost(T,'bronze',0,3600);
assert(gold.time<silver.time&&silver.time<bronze.time,'Target ghost ordering invalid');
assert.strictEqual(gold.splits.length,8);
const midGold=R.at(gold,gold.time/2);
assert(midGold&&midGold.s>1700&&midGold.s<1900,'Target ghost midpoint out of bounds');

console.log('PASS replay: raw accuracy, compact KI2 code ('+code.length+' chars), CRC rejection, gold/silver/bronze ghosts');
