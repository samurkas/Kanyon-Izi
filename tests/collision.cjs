const assert=require('assert'),vm=require('vm'),fs=require('fs');
const t=vm.runInNewContext(fs.readFileSync('app/src/main/assets/track.js','utf8')+';Trail');
for(const route of [false,true,'snow']){
 t.setNight(route);
 for(const o of t.obstacles){
  const r=t.create(),x=t.center(o.s)+t.offset(o,0);
  r.heading=0;r.x=x;r.s=o.s-1.4;assert(t.clearance(r,o)>0);
  r.s=o.s;assert(t.clearance(r,o)<0);
  for(const dir of [-1,1]){
   const width={cone:.46,barrel:.51,rock:.9,swing:.77,barrier:1.02}[o.type];
   r.x=x+dir*(width+.55);assert(t.clearance(r,o)>0);
   r.heading=dir*.45;assert(t.clearance(r,o)>0);
  }
 }
}
t.setNight(false);
const r=t.create(),o=t.obstacles[0];r.s=o.s-1.55;r.x=t.center(o.s)+t.offset(o,0);r.heading=0;
assert.equal(t.tick(r,1/60,0,false),'');r.s=o.s-.4;assert.equal(t.tick(r,1/60,0,false),'Engele çarptın');
console.log('PASS 192 objects, direct, near-side, angle, early approach, impact');
