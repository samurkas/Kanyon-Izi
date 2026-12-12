const Scene=(()=>{
 const canvas=document.querySelector('#world'),g=canvas.getContext('2d',{alpha:false});
 let carColor="#db5934";
 let W,H,fx,fy,horizon,eye,origin,cameraDepth=6.8,cameraHeight=4.8,cameraAim=0;
 function resize(){const box=canvas.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1);
 W=box.width;H=box.height;canvas.width=Math.round(W*d);canvas.height=Math.round(H*d);g.setTransform(d,0,0,d,0,0);}
 function point(x,s,elevation){const z=Math.max(1,s-origin+cameraDepth);return [W*.5+((x-eye)/z-cameraAim)*fx,horizon+(cameraHeight-elevation)*fy/z];}
 function shape(color,points){g.fillStyle=color;g.beginPath();g.moveTo(...points[0]);for(let i=1;i<points.length;i++)g.lineTo(...points[i]);g.closePath();g.fill();}
 function between(s,t,left,right,y,color){shape(color,[point(left(s),s,y),point(right(s),s,y),point(right(t),t,y),point(left(t),t,y)]);}
 const left=s=>Trail.center(s)-Trail.half(s),right=s=>Trail.center(s)+Trail.half(s);
 function edge(s,side){return Trail.center(s)+side*(13+2*Math.sin(s/13+side)+2*Math.cos(s/31));}
 function cliff(s,t,side){
  const heights=[1.7,.6,-1.8,-2.4,-4.1,-6.6,-7.4,-11.5,-17,-26];
  const light=['#efb78b','#d28f65','#935e51','#d19470','#a76d57','#c58d67','#905f54','#75524f','#56434a'];
  const shade=['#cd927a','#a26960','#80535a','#b58370','#966457','#a77a69','#82585c','#674c56','#503e4a'];
  const palette=Trail.snow?['#c0dce6','#8ca6b6','#637d96','#a9c3d4','#61819c','#768ba0','#536677','#48576a','#35485b']:side===1?shade:light;
  const corner=(z,j)=>point(edge(z,side)+side*(j*.46+Math.sin(z/12)*.55),z,heights[j]+.9*Math.sin(z/27+side));
  shape(Trail.snow?'#eaf7ff':side>0?'#e1a181':'#f3bd87',[corner(s,0),corner(t,0),point(edge(t,side)+side*95,t,2),point(edge(s,side)+side*95,s,2)]);
  for(let j=0;j<palette.length;j++)shape(palette[j],[corner(s,j),corner(t,j),corner(t,j+1),corner(s,j+1)]);
 }
 function backdrop(){
  const sky=g.createLinearGradient(0,0,0,H*.52);sky.addColorStop(0,Trail.night?'#101a38':'#63999d');sky.addColorStop(.54,Trail.night?'#495677':Trail.snow?'#d3f1ff':'#f9c991');sky.addColorStop(1,Trail.night?'#798a9d':'#e3a376');g.fillStyle=sky;g.fillRect(0,0,W,H);
  if(Trail.night){
   g.fillStyle='#e0ecff';for(let i=0;i<80;i++){const xx=((i*.61803399)%1)*W,yy=((i*i*.37291)%1)*H*.2;g.fillRect(xx,yy,i%4===0?2:1,1.4);}
  }
  g.fillStyle=Trail.night?'#e9f4fa':'#ffe4a0';g.beginPath();g.arc(.76*W,.125*H,Math.min(W,H)*.068,0,7);g.fill();
  for(let layer=0;layer<3;layer++){const p=[[0,H*.65]];for(let x=-4;x<=W+6;x+=4){
   const u=x/W*10+eye*.009+layer*1.31;
   const mesa=Math.max(0,Math.min(1,(Math.cos(u*2.4)+.22)*4));
   p.push([x,H*(.205+.044*layer-.044*mesa-.028*Math.sin(u)+.004*Math.sin(u*20))]);
  }p.push([W+6,H*.65]);shape((Trail.snow?['#bdcfda','#90aabd','#758ea6']:Trail.night?['#626781','#4b526d','#333d59']:['#c9977f','#ac7770','#8d6764'])[layer],p);}
  const floor=g.createLinearGradient(0,H*.30,0,H);floor.addColorStop(0,'#a37669');floor.addColorStop(.55,'#504957');floor.addColorStop(1,'#24454b');g.fillStyle=floor;g.fillRect(0,H*.35,W,H);
 }
 function stone(o,time){
  const x=Trail.center(o.s)+Trail.offset(o,time),s=o.s;
  if(o.type==='cone'||o.type==='barrel'){
   const cone=o.type==='cone',height=cone?.88:1.05;
   const width=y=>cone?.46-.41*y/height:.46+.05*Math.sin(Math.PI*y/height);
   for(let i=0;i<4;i++){const lo=height*i/4,hi=height*(i+1)/4;
    shape(i%2?'#fff0be':cone?'#e86e36':'#407c83',[point(x-width(lo),s,lo),point(x+width(lo),s,lo),point(x+width(hi),s,hi),point(x-width(hi),s,hi)]);}
   return;
  }
  if(o.type==='barrier'){
   for(const side of [-1,1])shape('#554c43',[point(x+side*.64-.07,s,0),point(x+side*.64+.07,s,0),point(x+side*.64+.07,s,.88),point(x+side*.64-.07,s,.88)]);
   for(let j=0;j<6;j++){const a=x-.90+j*.30;shape(j%2?'#df713e':'#fff2c5',[point(a,s,.38),point(a+.30,s,.38),point(a+.42,s,.88),point(a+.12,s,.88)]);}return;
  }
  if(o.type==='swing'){
   const p=point(x,s,0),q=point(x,s,1.4),r=Math.abs(point(x+.77,s,0)[0]-p[0]);
   g.fillStyle='#58394a';g.beginPath();g.arc(q[0],q[1],r,0,7);g.fill();g.strokeStyle='#ffd07c';g.lineWidth=Math.max(1,r*.16);g.beginPath();g.arc(q[0],q[1],r*.69,0,7);g.stroke();
   shape('#573a39',[point(x-.3,s,0),point(x+.3,s,0),q]);
  }else{
   const a=point(x-.9,s-.45,0),b=point(x+.87,s-.42,0),c=point(x+.64,s+.75,.67),d=point(x-.59,s+.55,1.2),e=point(x-.14,s-.35,.84);
   shape('#6f4844',[a,b,c,d]);shape('#bd805b',[a,d,e]);shape('#edb17b',[d,c,e]);shape('#80544a',[e,c,b]);}
 }
 function hasReflector(s){return s>=0&&s<Trail.length&&s%24===0;}
 function marker(s,title){
  const x=Trail.center(s),p=point(x-2.6,s,3.15),q=point(x+2.6,s,2.3);
  for(const side of [-1,1]){const a=point(x+side*2.6,s,0),b=point(x+side*2.6,s,3.2);g.strokeStyle='#513b32';g.lineWidth=Math.max(1,(q[0]-p[0])*.022);g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke();}
  g.fillStyle='#25454a';g.fillRect(p[0],p[1],q[0]-p[0],q[1]-p[1]);if(q[0]-p[0]>26){g.fillStyle='#fff1bf';g.font='bold '+Math.max(5,(q[1]-p[1])*.74)+'px monospace';g.textAlign='center';g.fillText(title,(p[0]+q[0])/2,q[1]-1);}
 }
 // Project the body panels and wheels of the rally coupe in a common local frame.
 function rally(x,y,size,yaw,roll,pitch,ghost,brake){
  const panels=[],cy=Math.cos(yaw),sy=Math.sin(yaw),cr=Math.cos(roll),sr=Math.sin(roll);
  const cp=Math.cos(pitch),sp=Math.sin(pitch);
  function vertex(v){
   const [a,b,c]=v,xx=a*cr-b*sr,up=a*sr+b*cr;
   const h=up*cp-c*sp,z=up*sp+c*cp;
   const depth=z*cy-xx*sy;
   return [xx*cy+z*sy,-h*.94-depth*.36,depth-h*.35];
  }
  function panel(col,coords){const p=coords.map(vertex);panels.push([p.reduce((n,v)=>n+v[2],0)/p.length,col,p]);}
  function body(bottom,top,colors){
   for(let i=0;i<4;i++){const j=(i+1)%4;panel(colors[i],[bottom[i],bottom[j],top[j],top[i]]);}
   panel(colors[4],top);panel('#21262a',bottom.slice().reverse());
  }
  function rect(w,h,back,front){return [[-w,h,back],[w,h,back],[w,h,front],[-w,h,front]];}
  const paint=ghost?'#75cab8':carColor,trim=ghost?'#d0fff4':'#fff0c4';
  for(const side of [-1,1])for(const axle of [-.73,.83]){
   const outer=[],inner=[];
   for(let i=0;i<10;i++){const angle=i*Math.PI/5,py=.29+.30*Math.cos(angle),pz=axle+.30*Math.sin(angle);
    outer.push([side*1.02,py,pz]);inner.push([side*.72,py,pz]);}
   panel('#252d32',outer);for(let i=0;i<10;i++){let j=(i+1)%10;panel(i%2?'#34373b':'#1e282b',[outer[i],outer[j],inner[j],inner[i]]);}
  }
  body(rect(.86,.26,-1.20,1.28),rect(.95,.68,-1.10,1.14),[paint,paint,paint,paint,paint]);
  body(rect(.77,.69,-.73,.82),rect(.58,1.18,-.37,.41),['#263e47','#395761','#799394','#395761',trim]);
  panel(paint,[[-.10,1.19,-.37],[.10,1.19,-.37],[.10,1.19,.41],[-.10,1.19,.41]]);
  for(const side of [-1,1]){
   panel(brake?'#fff3c7':'#ff6760',[[side*.47,.46,-1.18],[side*.80,.46,-1.18],[side*.80,.61,-1.14],[side*.47,.61,-1.14]]);
  }
  panel('#243034',[[-.84,.28,-1.22],[.84,.28,-1.22],[.84,.37,-1.21],[-.84,.37,-1.21]]);
  body(rect(.97,.75,-1.23,-1.01),rect(.97,.80,-1.23,-1.01),['#293c40','#293c40','#293c40','#293c40','#405459']);
  panels.sort((a,b)=>b[0]-a[0]);g.save();g.translate(x,y);g.scale(size,size);
  if(ghost)g.globalAlpha=.54;
  for(const [,color,p] of panels)shape(color,p);
  g.restore();
 }
 function cockpit(r,steer,wiper){
  g.save();
  g.scale(W/1000,H/500);
  // The pillars and dashboard frame the road without blocking the racing line.
  shape('#101a1f',[[0,0],[1000,0],[1000,29],[0,29]]);
  shape('#152129',[[0,15],[49,15],[88,327],[132,407],[0,453]]);
  shape('#152129',[[1000,15],[951,15],[912,327],[868,407],[1000,453]]);
  shape('#647378',[[42,27],[50,27],[94,341],[87,336]]);
  shape('#647378',[[958,27],[950,27],[906,341],[913,336]]);
  shape(carColor,[[265,401],[352,366],[655,366],[746,401]]);
  if(Trail.snow){
   g.fillStyle='#e1f2f6aa';
   const sweep=wiper?Math.sin(r.time*4)*.98:0;
   for(let i=0;i<33;i++){
    const x=65+(i*139.7)%870,y=40+(i*67.3+r.time*28)%315;
    if(wiper&&Math.abs(Math.atan2(x-505,380-y)-sweep)<.49)continue;
    g.fillRect(x,y,2+i%2,2);
   }
  }
  if(wiper){
   const sweep=Math.sin(r.time*4)*.98;
   g.save();g.translate(505,379);g.rotate(sweep);
   g.strokeStyle='#141d22';g.lineWidth=6;
   g.beginPath();g.moveTo(0,0);g.lineTo(0,-174);g.stroke();
   g.lineWidth=11;g.beginPath();g.moveTo(0,-129);g.lineTo(0,-244);g.stroke();g.restore();
  }
  const dash=g.createLinearGradient(0,363,0,500);
  dash.addColorStop(0,'#35434a');dash.addColorStop(.3,'#19272f');dash.addColorStop(1,'#0e161b');
  shape(dash,[[0,392],[275,379],[382,362],[620,362],[735,379],[1000,392],[1000,500],[0,500]]);
  shape('#111e24',[[374,418],[389,370],[611,370],[627,418]]);
  g.fillStyle='#b6f6e8';g.font='bold 24px monospace';g.textAlign='center';
  g.fillText(Math.round(r.v*3.6)+' km/sa',500,397);
  g.font='bold 12px monospace';
  g.fillStyle=r.lights?'#aefde2':'#76898f';g.fillText(r.lights?'FAR AÇIK':'FAR KAPALI',462,413);
  g.fillStyle=r.brake?'#ff9b82':'#76898f';g.fillText(r.brake?'FREN':'SÜRÜŞ',553,413);
  g.save();g.translate(500,480);g.rotate(steer*2.09);
  g.scale(H/W*2,1);
  g.strokeStyle='#78898b';g.lineWidth=16;g.beginPath();g.arc(0,0,53,0,Math.PI*2);g.stroke();
  g.strokeStyle='#222e34';g.lineWidth=11;g.beginPath();g.arc(0,0,53,0,Math.PI*2);g.stroke();
  g.strokeStyle='#354249';g.lineWidth=13;g.beginPath();g.moveTo(-52,-8);g.lineTo(0,3);g.lineTo(52,-8);g.moveTo(0,3);g.lineTo(0,53);g.stroke();
  g.fillStyle=carColor;g.fillRect(-4,-59,8,11);
  g.fillStyle='#26333b';g.beginPath();g.arc(0,0,18,0,Math.PI*2);g.fill();
  g.restore();g.restore();
 }
 function draw(r,steer,ghost=null,inside=false,wiper=false){
  const crash=r.lock>0?r.crash:null;
  const progress=crash?1-r.lock:0;
  if(crash){r={...r,s:crash.s,x:crash.x,time:crash.time,heading:crash.heading};steer=crash.wheel;}

  if(!W)resize();origin=r.s;eye=r.x+.45*Math.sin(r.heading||0);fx=Math.min(W*.73,H*.72);fy=H*.77;horizon=H*.236;
  cameraDepth=inside?1.05:6.8;
  cameraHeight=inside?1.65:4.8;
  cameraAim=inside?Math.tan((r.heading||0)*.73):0;
  if(inside){
   horizon=H*.34;
   if(crash){
    eye+=crash.dir*(crash.fall?progress*2:Math.sin(progress*23)*.22*(1-progress));
    cameraHeight-=crash.fall?progress*progress*2:0;
   }
  }
  backdrop();
  const step=3,near=Math.floor(origin/step)*step-3,far=near+210;
  let obstacleIndex=Trail.obstacles.length-1;
  for(let s=far;s>=near;s-=step){
   const t=s+step;cliff(s,t,-1);cliff(s,t,1);
   between(s,t,z=>Trail.center(z)-2,z=>Trail.center(z)+2,-24,'#578b86');
   if(s<Trail.length+12){
    const bridge=Trail.bridge(s+1.5),n=Math.floor(s/step);
    shape(bridge?'#714c3b':'#a16a50',[point(left(s),s,0),point(left(t),t,0),point(left(t)+.6,t,-5),point(left(s)+.6,s,-5)]);
    shape('#8e5b48',[point(right(s),s,0),point(right(t),t,0),point(right(t)-.7,t,-6),point(right(s)-.7,s,-6)]);
    between(s,t,left,right,0,bridge?(n%2?'#bd8656':'#d19862'):Trail.snow?(n%2?'#b4c9d6':'#b7cdd9'):(['#e1ae7e','#e2b080','#dfac7b'][Math.abs(n)%3]));
    if(bridge){between(s,s+.15,left,right,.01,'#573f39');}
    for(const side of [-1,1]){const rim=side<0?left:right;
     between(s,t,rim,z=>rim(z)-side*.13,.018,bridge?'#fae2a0':Trail.snow?'#f6fdff':'#f3ce9d');}
    if(!bridge&&n%4===0){const v=Math.sin(n*1.3)*1.55;between(s,s+.65,z=>Trail.center(z)+v,z=>Trail.center(z)+v+.12,.02,'#c09268');}
   }
   if(!Trail.bridge(s)&&hasReflector(s)){
    const side=Math.floor(s/24)%2?1:-1,x=Trail.center(s)+side*(Trail.half(s)-.12);
    between(s,s+.17,()=>x-.055,()=>x+.055,.03,'#634b39');
    shape('#594439',[point(x-.055,s,0),point(x+.055,s,0),point(x+.055,s,.74),point(x-.055,s,.74)]);
    shape('#ffc672',[point(x-.08,s,.54),point(x+.08,s,.54),point(x+.08,s,.71),point(x-.08,s,.71)]);
    if(s%72===0){const d=Trail.center(s+18)>Trail.center(s)?1:-1;
     shape('#ffce73',[point(x-.39,s,.7),point(x+.39,s,.7),point(x+.39,s,1.22),point(x-.39,s,1.22)]);
     shape('#3e4240',[point(x-d*.19,s,.77),point(x+d*.19,s,.97),point(x-d*.19,s,1.16)]);}
   }
   if(r.lights&&s>=origin&&s<origin+38){
    const reach=s-origin,alpha=(1-reach/38)*(Trail.night?.30:.16);
    for(const side of [-1,1]){
     const axis=z=>r.x+Math.tan(r.heading||0)*(z-origin)+side*.71;
     const lo=z=>Math.max(left(z),Math.min(right(z),axis(z)-.38-.067*(z-origin)));
     const hi=z=>Math.max(left(z),Math.min(right(z),axis(z)+.38+.067*(z-origin)));
     between(s,t,lo,hi,.04,'rgba(255,237,153,'+alpha+')');}
   }
   if(r.crystals){
    for(const gem of r.crystals){
     if(gem.taken||gem.s<s||gem.s>=t||gem.s<origin-.5)continue;
     const [cx,cy]=point(gem.x,gem.s,.85+.12*Math.sin(r.time*4+gem.s));
     const radius=fx*.39/(gem.s-origin+cameraDepth);
     const top=[cx,cy-1.42*radius],bottom=[cx,cy+1.42*radius];
     g.save();g.shadowColor='#36ffdf';g.shadowBlur=10;
     shape('#00695e',[top,[cx+radius,cy],bottom,[cx-radius,cy]]);
     shape('#99fff1',[top,[cx-radius,cy],bottom]);
     shape('#fffde6',[top,[cx+.6*radius,cy],[cx,cy-.24*radius]]);
     g.restore();
    }
   }
   while(obstacleIndex>=0&&Trail.obstacles[obstacleIndex].s>=t)obstacleIndex--;
   if(obstacleIndex>=0&&Trail.obstacles[obstacleIndex].s>=s)stone(Trail.obstacles[obstacleIndex--],r.time);
   if(Trail.bridge(s)&&s%12===0){
    for(const side of [-1,1]){
     const x=Trail.center(s)+side*(Trail.half(s)+.1);
     const a=point(x,s,0),b=point(x,s,.96),c=point(x,s,.70);
     g.strokeStyle='#704d3b';g.lineWidth=Math.max(1,Math.abs(point(x+.13,s,0)[0]-a[0]));g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke();
     if(Trail.bridge(s+12)){const end=point(Trail.center(s+12)+side*(Trail.half(s+12)+.1),s+12,.70);
      const mid=point(Trail.center(s+6)+side*(Trail.half(s+6)+.1),s+6,.33);
      g.lineWidth=Math.max(.7,g.lineWidth*.30);g.beginPath();g.moveTo(...c);g.quadraticCurveTo(...mid,...end);g.stroke();}
    }
   }
   if(s>0&&s%450===0)marker(s,s===3600?'FİNİŞ':String(s)+' m');
  }
  if(Trail.night){g.fillStyle='rgba(22,34,81,.43)';g.fillRect(0,horizon,W,H-horizon);}
  if(Trail.snow){
   g.fillStyle='#ffffffa8';
   for(let i=0;i<100;i++){
    const x=(i*133.71+r.time*18)%W,y=(i*57.34+r.time*(33+i%39))%H;
    g.fillRect(x,y,1+i%2,1+i%3);
   }
  }
  if(ghost&&ghost.s>=r.s+(inside?1.8:-1.5)&&ghost.s<r.s+150){
   const pos=point(ghost.x,ghost.s,.5),factor=6.8/Math.max(1,ghost.s-r.s+cameraDepth);
   const sz=Math.min(W*.057,H*.047)*factor;
   rally(pos[0],pos[1],sz*1.23,0,0,.05,true,false);
  }
  if(inside){
   cockpit(r,steer,wiper);
   if(crash){g.fillStyle='rgba(12,20,24,'+Math.min(.86,progress)+')';g.fillRect(0,0,W,H);}
   return;
  }
  let [x,y]=point(r.x,r.s,.08),size=Math.min(W*.072,H*.058);
  const fall=crash&&crash.fall,dir=crash?crash.dir:1;
  let roll=-steer*.08,pitch=.09,yaw=(r.heading||0)*.88+steer*.06;
  if(fall){
   x+=dir*W*.24*progress;y+=H*(.59*progress*progress-.1*progress);
   size*=1-.57*progress;roll+=dir*progress*3.9;pitch+=progress*1.3;
  }else if(crash){
   const force=.35+.65*Math.min(1,crash.speed/12);
   const recoil=force*Math.exp(-4*progress)*Math.sin(21*progress);
   x+=dir*size*.26*recoil;y-=size*Math.abs(recoil)*.44;pitch+=recoil*.58;yaw+=dir*force*.75*Math.sin(progress*2.4);x+=dir*size*force*.78*Math.sin(progress*2);y+=size*progress*.58;
   for(let i=0;i<13;i++){const angle=i*2.4,range=size*progress*(1.4+i%4);
    g.fillStyle=i%3?'#d19c68':'#ffdf85';g.globalAlpha=1-progress;g.fillRect(x+Math.cos(angle)*range,y-size-.5*range+Math.sin(angle)*range*.6+progress*progress*size,size*.09,size*.12);}g.globalAlpha=1;
  }
  if(!fall){g.fillStyle='#4b39366b';g.beginPath();g.ellipse(x,y+.12*size,size*1.15,size*.41,0,0,7);g.fill();}
  rally(x,y,size,yaw,roll,pitch,false,r.brake);
  if(crash&&progress>.86){g.fillStyle='rgba(23,37,41,'+((progress-.86)*5)+')';g.fillRect(0,0,W,H);}

 }
 window.addEventListener('resize',resize);return {draw,setColor(value){carColor=value;}};
})();
