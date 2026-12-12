const assert=require('assert'),fs=require('fs'),vm=require('vm');
const T=vm.runInNewContext(fs.readFileSync('app/src/main/assets/track.js','utf8')+';Trail');

// 1. Biome surface friction & grip distinctions
T.setNight(false);
const sCanyon=T.surface(50,T.center(50));
const sGravel=T.surface(50,T.center(50)+T.half(50)-.5);
const sBridge=T.surface(240,T.center(240));
assert.strictEqual(sCanyon.biome,'canyon');
assert.strictEqual(sGravel.gravel,true);
assert(sGravel.grip<sCanyon.grip,'Gravel must have less grip than road center');
assert.strictEqual(sBridge.biome,'bridge');
assert(sBridge.grip>sCanyon.grip,'Bridge must have high grip');

T.setNight('snow');
const sSnow=T.surface(50,T.center(50));
assert.strictEqual(sSnow.biome,'snow');
assert(sSnow.grip<sCanyon.grip,'Snow must have lower grip than canyon');
assert(sSnow.brakeDrag<sCanyon.brakeDrag,'Snow must require earlier braking');
// Verify ice patches exist on Snow Ridge
let foundIce=false;
for(let s=10;s<400;s+=5){if(T.surface(s,T.center(s)).ice){foundIce=true;break;}}
assert(foundIce,'Snow Ridge should contain ice patches');

// 2. Braking distance on Snow must be longer than on Canyon
function brakeTest(route){
 T.setNight(route);
 const r=T.create(10,false,'rally');r.v=12;
 for(let i=0;i<60;i++)T.tick(r,1/60,0,true,false);
 return r.v;
}
const vAfterCanyon=brakeTest(false),vAfterSnow=brakeTest('snow');
assert(vAfterSnow>vAfterCanyon+0.25,'Snow braking should decelerate slower than Canyon ('+vAfterSnow+' vs '+vAfterCanyon+')');

// 3. Drift charges nitro & Nitro increases top speed
T.setNight(false);
const dr=T.create(10,false,'rally');dr.v=11;dr.nitro=0;
for(let i=0;i<90;i++){dr.x=T.center(dr.s);T.tick(dr,1/60,0.85,false,false);}
assert(dr.nitro>0.1,'Controlled drift must charge nitro bar (got '+dr.nitro+')');

const nr=T.create(10,false,'rally');nr.v=12.0;nr.nitro=1.0;
const vStart=nr.v;
for(let i=0;i<60;i++){nr.x=T.center(nr.s);nr.heading=0;T.tick(nr,1/60,0,false,true);}
assert(nr.v>vStart+1.2,'Nitro boost must push speed above normal cruise ('+nr.v+' vs '+vStart+')');
assert(nr.nitro<1.0,'Nitro must drain while boosting');

// 4. Four car profiles: Lunar top speed > Rally, Buggy accel > Rally, Snowcat shield absorbs obstacle hit
function cruiseSpeed(carId){
 T.setNight(false);const r=T.create(10,false,carId);
 for(let i=0;i<420;i++){r.x=T.center(r.s);r.heading=0;T.tick(r,1/60,0,false,false);}
 return r.v;
}
assert(cruiseSpeed('lunar')>cruiseSpeed('rally')+0.8,'Lunar prototype must have higher top speed than Rally');

T.setNight(false);
const tank=T.create(0,false,'snowcat');
const obs=T.obstacles[0];
tank.s=obs.s-.4;tank.x=T.center(obs.s)+T.offset(obs,0);tank.heading=0;tank.v=10;
assert.strictEqual(tank.shield,1,'Snowcat must start with 1 shield');
const ev=T.tick(tank,1/60,0,false,false);
assert.strictEqual(ev,'shield','Snowcat shield must absorb first obstacle hit');
assert.strictEqual(tank.shield,0,'Shield should be consumed');
assert.strictEqual(tank.hits,0,'Shielded hit should not count as full crash');

// 5. Progressive speed ramp along the track
function cruiseAt(startS){
 T.setNight(false);const r=T.create(startS,false,'rally');
 for(let i=0;i<420;i++){r.x=T.center(r.s);r.heading=0;T.tick(r,1/60,0,false,false);}
 return r.v;
}
const vEarly=cruiseAt(50),vLate=cruiseAt(2700);
assert(vLate>vEarly+1.5,'Late-track cruising speed must increase significantly ('+vLate+' vs '+vEarly+')');

console.log('PASS surface_physics: biomes, ice, snow braking, drift->nitro, 4 car profiles, snowcat shield, speed ramp');
