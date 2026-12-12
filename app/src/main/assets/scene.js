const Scene=(()=>{
 const canvas=document.querySelector('#world'),g=canvas.getContext('2d',{alpha:false});
 let carColor='#db5934';
 let W,H,fx,fy,horizon,eye,origin,cameraDepth=6.8,cameraHeight=4.8,cameraAim=0;
 let camPitch=0,camFov=1,shake=0,dustOnGlass=0,lastDrawTime=0,camX=null,visTurn=0;

 // Object-pooled particles & tire skid marks (zero per-frame GC allocation)
 const P_MAX=160,S_MAX=110;
 const particles=Array.from({length:P_MAX},()=>({on:false,x:0,s:0,y:0,vx:0,vs:0,vy:0,life:0,max:1,size:2,col:'#fff',glow:false}));
 const skids=Array.from({length:S_MAX},()=>({on:false,s1:0,x1:0,s2:0,x2:0,life:0,max:1,col:'#2a201c'}));
 let pHead=0,sHead=0,prevSkidS=-1,prevSkidX=0;

 function resetEffects(){
  for(const p of particles)p.on=false;
  for(const sk of skids)sk.on=false;
  camPitch=0;camFov=1;shake=0;dustOnGlass=0;prevSkidS=-1;camX=null;visTurn=0;
 }
 function addShake(amount){shake=Math.min(1,Math.max(shake,amount));}
 function spawnParticle(x,s,y,vx,vs,vy,life,size,col,glow=false){
  const p=particles[pHead];pHead=(pHead+1)%P_MAX;
  p.on=true;p.x=x;p.s=s;p.y=y;p.vx=vx;p.vs=vs;p.vy=vy;p.life=life;p.max=life;p.size=size;p.col=col;p.glow=glow;
 }
 function emit(kind,x,s,count=10){
  for(let i=0;i<count;i++){
   const ang=Math.random()*6.283,spd=.8+Math.random()*2.8;
   if(kind==='gem'){
    spawnParticle(x,s,.75,Math.cos(ang)*spd,Math.sin(ang)*spd*.6,1.2+Math.random()*2.5,.45+Math.random()*.25,.22,'#7bfff0',true);
   }else if(kind==='near'){
    spawnParticle(x,s,.55,(Math.random()-.5)*3,-2-Math.random()*3,.6+Math.random()*1.5,.35+Math.random()*.2,.18,'#ffe68f',true);
   }else if(kind==='shield'){
    spawnParticle(x,s,.65,Math.cos(ang)*spd*1.4,Math.sin(ang)*spd,1+Math.random()*2.4,.5,.26,'#7ce8ff',true);
    addShake(.55);
   }else if(kind==='crash'){
    spawnParticle(x,s,.5,Math.cos(ang)*spd*1.8,(Math.random()-.5)*4,1.5+Math.random()*3.5,.55+Math.random()*.35,.24,i%2?'#ffdf85':'#d19c68',i%2===0);
    addShake(.95);
   }else if(kind==='spark'){
    spawnParticle(x,s,.35,(Math.random()-.5)*2.5,-3-Math.random()*3,.8+Math.random()*2.1,.28+Math.random()*.18,.14,'#ffcf6b',true);
   }
  }
 }
 function addSkid(s1,x1,s2,x2,col){
  const sk=skids[sHead];sHead=(sHead+1)%S_MAX;
  sk.on=true;sk.s1=s1;sk.x1=x1;sk.s2=s2;sk.x2=x2;sk.life=2.6;sk.max=2.6;sk.col=col;
 }

 function hexToRgb(h){
  const n=parseInt(h.slice(1),16);
  return [(n>>16)&255,(n>>8)&255,n&255];
 }
 function lerpCol(a,b,t){
  const c1=hexToRgb(a),c2=hexToRgb(b),k=Math.max(0,Math.min(1,t));
  const r=Math.round(c1[0]+(c2[0]-c1[0])*k),gr=Math.round(c1[1]+(c2[1]-c1[1])*k),bl=Math.round(c1[2]+(c2[2]-c1[2])*k);
  return 'rgb('+r+','+gr+','+bl+')';
 }

 function resize(){
  const box=canvas.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1);
  W=box.width;H=box.height;canvas.width=Math.round(W*d);canvas.height=Math.round(H*d);
  g.setTransform(d,0,0,d,0,0);
 }
 function point(x,s,elevation){
  const z=Math.max(1,s-origin+cameraDepth);
  return [W*.5+((x-eye)/z-cameraAim)*fx,horizon+(cameraHeight-elevation)*fy/z];
 }
 function shape(color,points){
  g.fillStyle=color;g.beginPath();g.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)g.lineTo(...points[i]);
  g.closePath();g.fill();
 }
 function between(s,t,leftFn,rightFn,y,color){
  shape(color,[point(leftFn(s),s,y),point(rightFn(s),s,y),point(rightFn(t),t,y),point(leftFn(t),t,y)]);
 }
 const left=s=>Trail.center(s)-Trail.half(s),right=s=>Trail.center(s)+Trail.half(s);
 function edge(s,side){return Trail.center(s)+side*(13+2*Math.sin(s/13+side)+2*Math.cos(s/31));}

 function cliff(s,t,side,sunset){
  const heights=[1.7,.6,-1.8,-2.4,-4.1,-6.6,-7.4,-11.5,-17,-26];
  const light=['#efb78b','#d28f65','#935e51','#d19470','#a76d57','#c58d67','#905f54','#75524f','#56434a'];
  const shade=['#cd927a','#a26960','#80535a','#b58370','#966457','#a77a69','#82585c','#674c56','#503e4a'];
  const snowPal=['#c0dce6','#8ca6b6','#637d96','#a9c3d4','#61819c','#768ba0','#536677','#48576a','#35485b'];
  const duskLight=['#e49678','#c07259','#864c4d','#be7864','#945850','#ae705d','#7d4b4f','#644149','#473542'];
  const palette=Trail.snow?snowPal:side===1?shade:(sunset>.15?light.map((c,i)=>lerpCol(c,duskLight[i],sunset)):light);
  const corner=(z,j)=>point(edge(z,side)+side*(j*.46+Math.sin(z/12)*.55),z,heights[j]+.9*Math.sin(z/27+side));
  const rimCol=Trail.snow?'#eaf7ff':side>0?'#e1a181':lerpCol('#f3bd87','#e69a74',sunset);
  shape(rimCol,[corner(s,0),corner(t,0),point(edge(t,side)+side*95,t,2),point(edge(s,side)+side*95,s,2)]);
  for(let j=0;j<palette.length;j++)shape(palette[j],[corner(s,j),corner(t,j),corner(t,j+1),corner(s,j+1)]);
 }

 function backdrop(time,sunset){
  const sky=g.createLinearGradient(0,0,0,H*.54);
  if(Trail.night){
   sky.addColorStop(0,'#0b132b');sky.addColorStop(.52,'#2c3c63');sky.addColorStop(1,'#5e718c');
  }else if(Trail.snow){
   sky.addColorStop(0,'#5d8fa6');sky.addColorStop(.54,'#cfefff');sky.addColorStop(1,'#a8c9db');
  }else{
   sky.addColorStop(0,lerpCol('#63999d','#354768',sunset));
   sky.addColorStop(.54,lerpCol('#f9c991','#ec8d68',sunset));
   sky.addColorStop(1,lerpCol('#e3a376','#bd6458',sunset));
  }
  g.fillStyle=sky;g.fillRect(-W*.08,-H*.08,W*1.16,H*1.16);

  if(Trail.night){
   // Subtle twinkling stars
   for(let i=0;i<90;i++){
    const xx=((i*.61803399)%1)*W,yy=((i*i*.37291)%1)*H*.24;
    const tw=.45+.55*Math.sin(time*2.2+i*1.7);
    g.fillStyle='rgba(226,240,255,'+tw.toFixed(2)+')';
    g.fillRect(xx,yy,i%4===0?2:1.2,i%4===0?2:1.2);
   }
   // Atmospheric aurora ribbon on Moon Pass
   g.save();
   const aur=g.createLinearGradient(0,H*.04,W,H*.22);
   aur.addColorStop(0,'rgba(72,226,195,0)');
   aur.addColorStop(.35,'rgba(72,226,195,.09)');
   aur.addColorStop(.65,'rgba(128,162,255,.08)');
   aur.addColorStop(1,'rgba(72,226,195,0)');
   g.fillStyle=aur;g.beginPath();g.moveTo(0,H*.18);
   for(let x=0;x<=W;x+=24)g.lineTo(x,H*(.11+.035*Math.sin(x/120+time*.35)+.02*Math.cos(x/70-time*.2)));
   g.lineTo(W,H*.24);g.lineTo(0,H*.24);g.closePath();g.fill();
   g.restore();
  }

  // Sun / Moon disc with soft atmospheric halo
  const orbX=.76*W,orbY=(.125+(Trail.night||Trail.snow?0:sunset*.08))*H,orbR=Math.min(W,H)*.068;
  const halo=g.createRadialGradient(orbX,orbY,orbR*.4,orbX,orbY,orbR*2.8);
  halo.addColorStop(0,Trail.night?'rgba(218,238,255,.32)':Trail.snow?'rgba(255,250,235,.28)':'rgba(255,212,135,.38)');
  halo.addColorStop(1,'rgba(255,212,135,0)');
  g.fillStyle=halo;g.beginPath();g.arc(orbX,orbY,orbR*2.8,0,7);g.fill();
  g.fillStyle=Trail.night?'#e9f4fa':lerpCol('#ffe4a0','#ffb26b',sunset);
  g.beginPath();g.arc(orbX,orbY,orbR,0,7);g.fill();

  for(let layer=0;layer<3;layer++){
   const p=[[-W*.08,H*.68]];
   for(let x=-W*.08;x<=W*1.08;x+=6){
    const u=x/W*10+eye*.009+layer*1.31;
    const mesa=Math.max(0,Math.min(1,(Math.cos(u*2.4)+.22)*4));
    p.push([x,H*(.205+.044*layer-.044*mesa-.028*Math.sin(u)+.004*Math.sin(u*20))]);
   }
   p.push([W*1.08,H*.68]);
   const mCols=Trail.snow?['#bdcfda','#90aabd','#758ea6']
    :Trail.night?['#56607d','#3d4765','#27324e']
    :[lerpCol('#c9977f','#a96c6b',sunset),lerpCol('#ac7770','#8a525c',sunset),lerpCol('#8d6764','#694150',sunset)];
   shape(mCols[layer],p);
  }
  const floor=g.createLinearGradient(0,H*.30,0,H);
  floor.addColorStop(0,Trail.night?'#3f435a':Trail.snow?'#7d96a8':'#a37669');
  floor.addColorStop(.55,'#504957');floor.addColorStop(1,'#24454b');
  g.fillStyle=floor;g.fillRect(-W*.08,H*.35,W*1.16,H*.75);
 }

 function stone(o,time,lit){
  const x=Trail.center(o.s)+Trail.offset(o,time),s=o.s;
  if(o.type==='cone'||o.type==='barrel'){
   const cone=o.type==='cone',height=cone?.88:1.05;
   const width=y=>cone?.46-.41*y/height:.46+.05*Math.sin(Math.PI*y/height);
   for(let i=0;i<4;i++){
    const lo=height*i/4,hi=height*(i+1)/4;
    const stripe=i%2?(lit?'#ffffff':'#fff0be'):cone?'#e86e36':'#407c83';
    shape(stripe,[point(x-width(lo),s,lo),point(x+width(lo),s,lo),point(x+width(hi),s,hi),point(x-width(hi),s,hi)]);
   }
   return;
  }
  if(o.type==='barrier'){
   for(const side of [-1,1])shape('#554c43',[point(x+side*.64-.07,s,0),point(x+side*.64+.07,s,0),point(x+side*.64+.07,s,.88),point(x+side*.64-.07,s,.88)]);
   for(let j=0;j<6;j++){const a=x-.90+j*.30;shape(j%2?'#df713e':(lit?'#ffffff':'#fff2c5'),[point(a,s,.38),point(a+.30,s,.38),point(a+.42,s,.88),point(a+.12,s,.88)]);}
   return;
  }
  if(o.type==='swing'){
   const p=point(x,s,0),q=point(x,s,1.4),r=Math.abs(point(x+.77,s,0)[0]-p[0]);
   g.fillStyle='#58394a';g.beginPath();g.arc(q[0],q[1],r,0,7);g.fill();
   g.strokeStyle=lit?'#fff3b0':'#ffd07c';g.lineWidth=Math.max(1,r*.16);g.beginPath();g.arc(q[0],q[1],r*.69,0,7);g.stroke();
   shape('#573a39',[point(x-.3,s,0),point(x+.3,s,0),q]);
  }else{
   const a=point(x-.9,s-.45,0),b=point(x+.87,s-.42,0),c=point(x+.64,s+.75,.67),d=point(x-.59,s+.55,1.2),e=point(x-.14,s-.35,.84);
   shape('#6f4844',[a,b,c,d]);shape('#bd805b',[a,d,e]);shape('#edb17b',[d,c,e]);shape('#80544a',[e,c,b]);
  }
 }
 function hasReflector(s){return s>=0&&s%24===0;}
 function marker(s,title){
  const x=Trail.center(s),p=point(x-2.6,s,3.15),q=point(x+2.6,s,2.3);
  for(const side of [-1,1]){
   const a=point(x+side*2.6,s,0),b=point(x+side*2.6,s,3.2);
   g.strokeStyle='#513b32';g.lineWidth=Math.max(1,(q[0]-p[0])*.022);g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke();
  }
  g.fillStyle='#25454a';g.fillRect(p[0],p[1],q[0]-p[0],q[1]-p[1]);
  g.fillStyle='#ffd18b';g.fillRect(p[0],p[1],q[0]-p[0],Math.max(1,(q[1]-p[1])*.14));
  if(q[0]-p[0]>26){
   g.fillStyle='#fff1bf';g.font='bold '+Math.max(5,(q[1]-p[1])*.68)+'px monospace';
   g.textAlign='center';g.fillText(title,(p[0]+q[0])/2,q[1]-2);
  }
 }

 const GHOST_COLORS={
  personal:['#75cab8','#d0fff4'],
  gold:['#ffd45e','#fff6cc'],
  silver:['#b8d8ee','#eff8ff'],
  bronze:['#dc9363','#ffe0c8'],
  friend:['#d78bff','#f6dcff']
 };

 // Preload stylized rear-view vehicle sprites (data URIs in single-file bundle, or cars/*.png)
 const carSprites={},tintCache={};
 if(typeof Image==='function'){
  for(const id of ['rally','buggy','snowcat','lunar']){
   const im=new Image();
   im.onload=()=>{for(const k of Object.keys(tintCache)){if(k.startsWith(id+'|'))delete tintCache[k];}};
   im.src=(typeof window!=='undefined'&&window.CAR_SPRITES&&window.CAR_SPRITES[id])||('cars/'+id+'.png');
   carSprites[id]=im;
  }
 }

 function getTintedSprite(carType,hexColor,ghostTier){
  const img=carSprites[carType];
  if(!img||!img.complete||!img.naturalWidth)return null;
  if(!ghostTier&&hexColor.toLowerCase()==='#e2f2f7')return img;
  const key=carType+'|'+hexColor+'|'+(ghostTier||'');
  if(tintCache[key])return tintCache[key];
  try{
   const oc=document.createElement('canvas');
   oc.width=img.naturalWidth;oc.height=img.naturalHeight;
   const ctx=oc.getContext('2d');
   ctx.drawImage(img,0,0);
   const imgData=ctx.getImageData(0,0,oc.width,oc.height);
   const d=imgData.data;
   if(ghostTier){
    const [tr,tg,tb]=hexToRgb((GHOST_COLORS[ghostTier]||GHOST_COLORS.personal)[0]);
    for(let i=0;i<d.length;i+=4){
     if(d[i+3]<=20)continue;
     const lum=(d[i]*.299+d[i+1]*.587+d[i+2]*.114)/255;
     const boost=.35+lum*.85;
     d[i]=Math.min(255,Math.round(tr*boost));
     d[i+1]=Math.min(255,Math.round(tg*boost));
     d[i+2]=Math.min(255,Math.round(tb*boost));
    }
   }else{
    const [tr,tg,tb]=hexToRgb(hexColor);
    for(let i=0;i<d.length;i+=4){
     if(d[i+3]<=20)continue;
     const r=d[i],gr=d[i+1],b=d[i+2];
     const max=r>gr?(r>b?r:b):(gr>b?gr:b);
     const min=r<gr?(r<b?r:b):(gr<b?gr:b);
     const lum=r*.299+gr*.587+b*.114;
     const sat=max?(max-min)/max:0;
     if(lum>112&&sat<.24){
      const w=Math.min(1,(lum-112)/55)*(1-sat/.24);
      d[i]=Math.round(r*(1-w)+(r*tr/255)*w);
      d[i+1]=Math.round(gr*(1-w)+(gr*tg/255)*w);
      d[i+2]=Math.round(b*(1-w)+(b*tb/255)*w);
     }
    }
   }
   ctx.putImageData(imgData,0,0);
   tintCache[key]=oc;
   return oc;
  }catch{return img;}
 }

 // Draw high-detail sprite when loaded; fall back to 3D projected panels in headless environments.
 function rally(x,y,size,yaw,roll,pitch,ghostTier,brake,carType='rally',boosting=false,shield=0){
  const isGhost=Boolean(ghostTier);
  const sprite=getTintedSprite(carType,carColor,ghostTier);
  if(sprite){
   const raw=carSprites[carType];
   const drawW=size*(carType==='lunar'?2.85:carType==='snowcat'?2.65:2.60);
   const drawH=drawW*(raw.naturalHeight/raw.naturalWidth);
   g.save();
   g.translate(x,y+size*.18);
   const turnAmt=isGhost?0:visTurn;
   const bodyRoll=turnAmt*.075+roll*.35;
   const skewX=Math.max(-.18,Math.min(.18,yaw*.16+turnAmt*.09));
   const sqY=brake?.95:boosting?.96:1;
   const sqX=brake?1.03:boosting?1.04:1;
   g.rotate(bodyRoll);
   g.transform(sqX,0,-skewX,sqY,0,0);
   if(isGhost)g.globalAlpha=ghostTier==='gold'?.68:.56;
   g.drawImage(sprite,-drawW*.5,-drawH,drawW,drawH);

   if(brake&&!isGhost){
    g.save();
    if(carType==='lunar'){
     const lg=g.createLinearGradient(-drawW*.38,-drawH*.40,drawW*.38,-drawH*.40);
     lg.addColorStop(0,'rgba(255,48,68,0)');lg.addColorStop(.15,'rgba(255,68,88,.85)');
     lg.addColorStop(.5,'rgba(255,210,190,.92)');lg.addColorStop(.85,'rgba(255,68,88,.85)');
     lg.addColorStop(1,'rgba(255,48,68,0)');
     g.fillStyle=lg;g.fillRect(-drawW*.39,-drawH*.43,drawW*.78,drawH*.07);
    }else{
     const lx=carType==='buggy'?.26:.35,ly=carType==='buggy'?.55:carType==='snowcat'?.38:.37;
     for(const side of [-1,1]){
      const bx=side*drawW*lx,by=-drawH*ly,br=drawW*.13;
      const rg=g.createRadialGradient(bx,by,1,bx,by,br);
      rg.addColorStop(0,'rgba(255,220,195,.95)');rg.addColorStop(.45,'rgba(255,55,55,.78)');rg.addColorStop(1,'rgba(255,30,30,0)');
      g.fillStyle=rg;g.beginPath();g.arc(bx,by,br,0,7);g.fill();
     }
    }
    g.restore();
   }

   if(boosting&&!isGhost){
    const fl=drawW*(.12+Math.random()*.08);
    const exList=carType==='lunar'?[[-.05,.105],[.05,.105]]:carType==='rally'?[[-.25,.10],[-.18,.10]]:carType==='buggy'?[[.18,.31],[-.18,.31]]:[[-.16,.14],[.16,.14]];
    for(const [ex,ey] of exList){
     const fx0=drawW*ex,fy0=-drawH*ey;
     const fg=g.createRadialGradient(fx0,fy0,1,fx0,fy0,fl*1.25);
     fg.addColorStop(0,'rgba(255,250,210,.98)');fg.addColorStop(.45,'rgba(94,246,255,.85)');fg.addColorStop(1,'rgba(50,190,255,0)');
     g.fillStyle=fg;g.beginPath();g.ellipse(fx0,fy0+fl*.15,fl*.45,fl*.75,0,0,7);g.fill();
    }
   }

   if(shield>0&&!isGhost){
    g.strokeStyle='rgba(124,232,255,.65)';g.lineWidth=Math.max(1.5,size*.08);
    g.beginPath();g.ellipse(0,-drawH*.5,drawW*.56,drawH*.58,0,0,7);g.stroke();
   }
   g.restore();
   return;
  }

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

  const gPal=GHOST_COLORS[ghostTier]||GHOST_COLORS.personal;
  const paint=isGhost?gPal[0]:carColor,trim=isGhost?gPal[1]:'#fff0c4';

  const wRad=carType==='snowcat'?.35:carType==='buggy'?.34:carType==='lunar'?.27:.30;
  const wOut=carType==='snowcat'?1.14:carType==='buggy'?1.12:1.02;
  const wIn=carType==='snowcat'?.74:carType==='buggy'?.82:.72;
  for(const side of [-1,1])for(const axle of [-.74,.84]){
   const outer=[],inner=[];
   for(let i=0;i<10;i++){
    const angle=i*Math.PI/5,py=wRad+wRad*Math.cos(angle),pz=axle+wRad*Math.sin(angle);
    outer.push([side*wOut,py,pz]);inner.push([side*wIn,py,pz]);
   }
   panel('#252d32',outer);
   for(let i=0;i<10;i++){const j=(i+1)%10;panel(i%2?'#34373b':'#1e282b',[outer[i],outer[j],inner[j],inner[i]]);}
  }

  if(carType==='buggy'){
   // Agile desert buggy: slim tapered nose, exposed roll cage, rear engine block
   body(rect(.72,.30,-1.15,1.25),rect(.76,.62,-1.05,1.02),[paint,paint,paint,paint,paint]);
   body(rect(.62,.63,-.68,.62),rect(.46,1.12,-.32,.36),['#1f333b','#2c454f','#648287','#2c454f','#2a3a40']);
   // Roll-cage roof bar & rear spoiler wing
   body(rect(.48,1.12,-.38,.32),rect(.48,1.18,-.38,.32),['#ffd18b','#ffd18b','#ffd18b','#ffd18b',trim]);
   body(rect(.82,.82,-1.18,-.96),rect(.82,.88,-1.18,-.96),['#293c40','#293c40','#293c40','#293c40',trim]);
  }else if(carType==='snowcat'){
   // Heavy 4x4 snow truck: wide high stance, roof rack + amber floodlights
   body(rect(.96,.34,-1.24,1.30),rect(1.02,.80,-1.18,1.20),[paint,paint,paint,paint,paint]);
   body(rect(.88,.81,-.95,.78),rect(.76,1.34,-.80,.48),['#233942','#34525c','#76949a','#34525c',trim]);
   body(rect(.70,1.35,-.68,.38),rect(.70,1.42,-.68,.38),['#2f3e44','#2f3e44','#2f3e44','#2f3e44','#3d4f56']);
   // Roof spotlight bar
   panel('#ffe48a',[[-.55,1.40,.39],[.55,1.40,.39],[.55,1.46,.39],[-.55,1.46,.39]]);
  }else if(carType==='lunar'){
   // Sleek low-slung prototype hypercar with aero canopy & full-width LED tailbar
   body(rect(.96,.20,-1.28,1.40),rect(1.04,.54,-1.20,1.18),[paint,paint,paint,paint,paint]);
   body(rect(.72,.55,-.66,.78),rect(.46,.95,-.26,.34),['#1a2e3d','#28475c','#78c8d8','#28475c','#1e3748']);
   panel(trim,[[-.12,.96,-.26],[.12,.96,-.26],[.12,.96,.34],[-.12,.96,.34]]);
   // Wide carbon aero wing
   body(rect(1.06,.72,-1.30,-1.04),rect(1.06,.77,-1.30,-1.04),['#1c2a32','#1c2a32','#1c2a32','#1c2a32','#354f5c']);
  }else{
   // Classic Kanyon Rally coupe
   body(rect(.86,.26,-1.20,1.28),rect(.95,.68,-1.10,1.14),[paint,paint,paint,paint,paint]);
   body(rect(.77,.69,-.73,.82),rect(.58,1.18,-.37,.41),['#263e47','#395761','#799394','#395761',trim]);
   panel(paint,[[-.10,1.19,-.37],[.10,1.19,-.37],[.10,1.19,.41],[-.10,1.19,.41]]);
   body(rect(.97,.75,-1.23,-1.01),rect(.97,.80,-1.23,-1.01),['#293c40','#293c40','#293c40','#293c40','#405459']);
  }

  // Tail lights / full LED bar on Lunar
  if(carType==='lunar'){
   panel(brake?'#fff6cc':'#ff5468',[[-.86,.42,-1.24],[.86,.42,-1.24],[.86,.52,-1.21],[-.86,.52,-1.21]]);
  }else{
   for(const side of [-1,1]){
    panel(brake?'#fff3c7':'#ff6760',[[side*.47,.46,-1.18],[side*.80,.46,-1.18],[side*.80,.61,-1.14],[side*.47,.61,-1.14]]);
   }
  }
  panel('#243034',[[-.84,.28,-1.22],[.84,.28,-1.22],[.84,.37,-1.21],[-.84,.37,-1.21]]);

  // Nitro twin afterburner cones
  if(boosting&&!isGhost){
   const fl=.45+Math.random()*.42;
   for(const side of [-.34,.34]){
    panel('#5ef6ff',[[side-.11,.31,-1.24],[side+.11,.31,-1.24],[side,.34,-1.24-fl]]);
    panel('#fff8d1',[[side-.06,.32,-1.24],[side+.06,.32,-1.24],[side,.33,-1.24-fl*.62]]);
   }
  }

  panels.sort((a,b)=>b[0]-a[0]);
  g.save();g.translate(x,y);g.scale(size,size);
  if(isGhost)g.globalAlpha=ghostTier==='gold'?.66:.54;
  for(const [,color,p] of panels)shape(color,p);
  if(shield>0&&!isGhost){
   g.strokeStyle='rgba(124,232,255,.55)';g.lineWidth=.08;
   g.beginPath();g.ellipse(0,-.48,1.35,.88,0,0,7);g.stroke();
  }
  g.restore();
 }

 function speedLines(intensity,boosting){
  if(intensity<=.05)return;
  g.save();
  const cx=W*.5,cy=H*.44;
  g.strokeStyle=boosting?'rgba(120,250,245,'+(intensity*.38).toFixed(2)+')':'rgba(255,244,214,'+(intensity*.24).toFixed(2)+')';
  g.lineWidth=boosting?2.2:1.4;
  for(let i=0;i<22;i++){
   const a=i*(Math.PI*2/22)+.13;
   const r1=Math.min(W,H)*(.42+.06*((i*37)%5)/5);
   const r2=Math.max(W,H)*.78;
   g.beginPath();g.moveTo(cx+Math.cos(a)*r1,cy+Math.sin(a)*r1);g.lineTo(cx+Math.cos(a)*r2,cy+Math.sin(a)*r2);g.stroke();
  }
  g.restore();
 }

 function cockpit(r,steer,wiper,ghost){
  g.save();
  g.scale(W/1000,H/500);

  // Windshield grime: snow + canyon dust cleared by wiper sweep
  const sweep=wiper?Math.sin(r.time*4.5)*.98:0;
  if(Trail.snow){
   g.fillStyle='#e1f2f6bb';
   for(let i=0;i<38;i++){
    const x=65+(i*139.7)%870,y=40+(i*67.3+r.time*28)%315;
    if(wiper&&Math.abs(Math.atan2(x-505,380-y)-sweep)<.52)continue;
    g.fillRect(x,y,2+i%2,2);
   }
  }else if(dustOnGlass>.05){
   g.fillStyle='rgba(218,162,112,'+Math.min(.42,dustOnGlass*.45).toFixed(2)+')';
   const count=Math.floor(dustOnGlass*28);
   for(let i=0;i<count;i++){
    const x=90+(i*173.3)%820,y=55+(i*91.7)%290;
    if(wiper&&Math.abs(Math.atan2(x-505,380-y)-sweep)<.52)continue;
    g.beginPath();g.arc(x,y,2.2+(i%3),0,7);g.fill();
   }
  }
  if(wiper){
   g.save();g.translate(505,379);g.rotate(sweep);
   g.strokeStyle='#141d22';g.lineWidth=6;
   g.beginPath();g.moveTo(0,0);g.lineTo(0,-174);g.stroke();
   g.lineWidth=11;g.beginPath();g.moveTo(0,-129);g.lineTo(0,-244);g.stroke();
   g.restore();
  }

  // Pillars, roof header & hood
  shape('#101a1f',[[-30,-20],[1030,-20],[1030,30],[-30,30]]);
  shape('#152129',[[-30,15],[49,15],[88,327],[132,407],[-30,465]]);
  shape('#152129',[[1030,15],[951,15],[912,327],[868,407],[1030,465]]);
  shape('#647378',[[42,27],[50,27],[94,341],[87,336]]);
  shape('#647378',[[958,27],[950,27],[906,341],[913,336]]);
  shape(carColor,[[265,401],[352,366],[655,366],[746,401]]);

  // Rearview Mirror showing behind-horizon & approaching ghost!
  shape('#1a272e',[[412,18],[588,18],[580,58],[420,58]]);
  shape(Trail.night?'#1d294a':Trail.snow?'#8cb0c4':'#7e9a9c',[[419,23],[581,23],[574,40],[426,40]]);
  shape(Trail.night?'#2f3344':Trail.snow?'#b3c8d4':'#b58768',[[426,40],[574,40],[574,53],[426,53]]);
  if(ghost&&ghost.s<r.s&&r.s-ghost.s<65){
   const dist=r.s-ghost.s,relX=Math.max(-1,Math.min(1,(ghost.x-r.x)/4));
   const mx=500-relX*55,my=43-Math.min(1,dist/65)*4,ms=Math.max(2,9*(1-dist/65));
   const col=(GHOST_COLORS[ghost.tier]||GHOST_COLORS.personal)[0];
   g.fillStyle=col;g.fillRect(mx-ms,my-ms*.5,ms*2,ms);
   g.fillStyle='#fffbe0';g.fillRect(mx-ms*.7,my-ms*.2,ms*.4,ms*.4);g.fillRect(mx+ms*.3,my-ms*.2,ms*.4,ms*.4);
  }

  // Sculpted Dashboard
  const dash=g.createLinearGradient(0,360,0,520);
  dash.addColorStop(0,'#35434a');dash.addColorStop(.28,'#19272f');dash.addColorStop(1,'#0d151a');
  shape(dash,[[-30,392],[275,379],[382,360],[620,360],[735,379],[1030,392],[1030,520],[-30,520]]);
  shape('#0f1b21',[[358,424],[378,368],[622,368],[642,424]]);

  // Analog + Digital RPM Arc & Shift LEDs
  const rpm=r.rpm||.2;
  g.lineWidth=6;g.lineCap='round';
  g.strokeStyle='#243840';g.beginPath();g.arc(415,404,24,Math.PI*.85,Math.PI*2.15);g.stroke();
  g.strokeStyle=rpm>.84?'#ff6b6b':rpm>.64?'#ffd166':'#6ef2d6';
  g.beginPath();g.arc(415,404,24,Math.PI*.85,Math.PI*(.85+1.3*rpm));g.stroke();
  g.fillStyle='#fff2d3';g.font='bold 16px monospace';g.textAlign='center';
  g.fillText('V'+(r.gear||1),415,409);

  // Center Digital Speedometer
  g.fillStyle=r.boosting?'#7efcff':'#b6f6e8';g.font='bold 24px monospace';g.textAlign='center';
  g.fillText(Math.round((r.v||0)*3.6)+' km/sa',506,396);
  g.font='bold 11px monospace';
  g.fillStyle=r.lights?'#aefde2':'#6f8288';g.fillText(r.lights?'FAR':'FAR·',468,413);
  g.fillStyle=r.brake?'#ff9b82':'#6f8288';g.fillText(r.brake?'FREN':'GAZ',510,413);
  g.fillStyle=Math.abs(r.drift||0)>.2?'#ffd166':'#6f8288';g.fillText(Math.abs(r.drift||0)>.2?'DRİFT':'×'+(r.cleanMult||1).toFixed(1),554,413);

  // Integrated Nitro Bar on Right Side of Cluster
  g.fillStyle='#1f323b';g.fillRect(584,380,40,12);
  g.fillStyle=r.boosting?'#68f8ff':'#ffb85c';g.fillRect(585,381,38*Math.max(0,Math.min(1,r.nitro||0)),10);
  g.fillStyle='#9adbd0';g.font='bold 9px monospace';g.fillText('N2O',604,405);

  // Dynamic Steering Wheel with RPM/Nitro Center Ring
  g.save();g.translate(500,480);g.rotate(steer*2.09);
  g.scale(H/W*2,1);
  g.strokeStyle='#78898b';g.lineWidth=16;g.beginPath();g.arc(0,0,53,0,Math.PI*2);g.stroke();
  g.strokeStyle='#222e34';g.lineWidth=11;g.beginPath();g.arc(0,0,53,0,Math.PI*2);g.stroke();
  g.strokeStyle='#354249';g.lineWidth=13;g.beginPath();g.moveTo(-52,-8);g.lineTo(0,3);g.lineTo(52,-8);g.moveTo(0,3);g.lineTo(0,53);g.stroke();
  g.fillStyle=r.boosting?'#68f8ff':carColor;g.fillRect(-4,-59,8,11);
  g.fillStyle='#26333b';g.beginPath();g.arc(0,0,18,0,Math.PI*2);g.fill();
  g.strokeStyle=r.boosting?'#68f8ff':'#ffd18b';g.lineWidth=2;g.beginPath();g.arc(0,0,14,0,Math.PI*2);g.stroke();
  g.restore();

  g.restore();
 }

 function stepEffects(r,dt){
  // Update pooled particles
  for(let i=0;i<P_MAX;i++){
   const p=particles[i];if(!p.on)continue;
   p.life-=dt;if(p.life<=0){p.on=false;continue;}
   p.x+=p.vx*dt;p.s+=p.vs*dt;p.y=Math.max(0,p.y+p.vy*dt);p.vy-=6.5*dt;
  }
  for(let i=0;i<S_MAX;i++){
   const sk=skids[i];if(!sk.on)continue;
   sk.life-=dt;if(sk.life<=0)sk.on=false;
  }
  shake=Math.max(0,shake-dt*2.8);
  if(r.lock>0||!r.v)return;

  // Emit continuous surface / drift / nitro particles
  const driftAmt=Math.abs(r.drift||0);
  if(r.boosting&&Math.random()<.9){
   for(const side of [-.35,.35]){
    spawnParticle(r.x+side,r.s-1.15,.35+(r.air||0),(Math.random()-.5)*.5,-4-Math.random()*3,.3+Math.random()*.5,.20,.22,Math.random()>.35?'#64f6ff':'#ffe480',true);
   }
  }
  if((driftAmt>.25||r.brake&&r.v>6)&&!r.air){
   const col=Trail.snow?'#eaf7ff':r.biome==='bridge'?'#a89882':'#d8b48c';
   for(const side of [-.78,.78]){
    if(Math.random()<.7)spawnParticle(r.x+side,r.s-.8,.12,(Math.random()-.5)*1.4,-1.5,.6+Math.random()*1.1,.38,.26,col,false);
   }
   if(prevSkidS>0&&r.s-prevSkidS>.35&&r.s-prevSkidS<4){
    const sc=Trail.snow?'rgba(148,175,194,.55)':'rgba(46,32,26,.45)';
    addSkid(prevSkidS,prevSkidX-.72,r.s,r.x-.72,sc);
    addSkid(prevSkidS,prevSkidX+.72,r.s,r.x+.72,sc);
   }
   prevSkidS=r.s;prevSkidX=r.x;
  }else{prevSkidS=-1;}

  if(r.gravel&&r.v>4){
   dustOnGlass=Math.min(1,dustOnGlass+dt*.32);
   if(Math.random()<.8)spawnParticle(r.x+(Math.random()-.5)*1.5,r.s-.9,.1,(Math.random()-.5)*1.8,-2,.9+Math.random()*1.4,.42,.24,'#c98c5b',false);
  }else{
   dustOnGlass=Math.max(0,dustOnGlass-dt*.08);
  }
  if(r.scrape>0){
   const railSide=r.x>=Trail.center(r.s)?1:-1;
   emit('spark',r.x+railSide*.85,r.s,2);
  }
  if(Trail.snow&&r.v>5&&Math.random()<.45&&!r.air){
   spawnParticle(r.x+(Math.random()-.5)*1.6,r.s-.9,.12,(Math.random()-.5)*1.6,-1.8,.7+Math.random()*1.1,.34,.20,'#f2fbff',false);
  }
 }

 function draw(r,steer,ghost=null,inside=false,wiper=false,alpha=1){
  const now=performance.now()/1000;
  const dt=Math.min(.05,Math.max(.001,lastDrawTime?now-lastDrawTime:.016));
  lastDrawTime=now;
  if(r&&r.v!==undefined&&r.lock===0)stepEffects(r,dt);
  else if(r&&r.lock>0)stepEffects(r,dt);

  const crash=r.lock>0?r.crash:null;
  const progress=crash?1-r.lock:0;
  let drawR=r;
  if(crash){
   drawR={...r,s:crash.s,x:crash.x,time:crash.time,heading:crash.heading,air:0};
   steer=crash.wheel;
  }else if(alpha<1&&r.prevS!==undefined&&Math.abs(r.s-r.prevS)<5){
   drawR={
    ...r,
    s:r.prevS+(r.s-r.prevS)*alpha,
    x:r.prevX+(r.x-r.prevX)*alpha,
    heading:r.prevHeading+(r.heading-r.prevHeading)*alpha
   };
  }

  if(!W)resize();
  // Steady camera during steering; subtle FOV & pitch during active nitro/braking
  const targetFov=drawR.boosting?.95:1;
  const targetPitch=drawR.boosting?-.014:(drawR.brake?.012:0);
  camFov+=(targetFov-camFov)*(1-Math.exp(-5*dt));
  camPitch+=(targetPitch-camPitch)*(1-Math.exp(-6*dt));

  const shX=shake>.005?Math.sin(now*58)*shake*7:0;
  const shY=shake>.005?Math.cos(now*47)*shake*5:0;

  if(camX===null||Math.abs(drawR.x-camX)>4)camX=drawR.x;
  else camX+=(drawR.x-camX)*(1-Math.exp(-8.5*dt));
  visTurn+=((steer||0)-visTurn)*(1-Math.exp(-11*dt));

  origin=drawR.s;
  const lookX=(Trail.center(drawR.s+14)-Trail.center(drawR.s))*.18;
  eye=inside?(drawR.x+.45*Math.sin(drawR.heading||0)):(camX+lookX);
  fx=Math.min(W*(inside?.73:.88),H*(inside?.72:.88))*camFov;
  fy=H*(inside?.77:.88)*camFov;
  horizon=H*((inside?.34:.255)+camPitch);
  cameraDepth=inside?1.05:(4.7+(drawR.boosting?.40:0));
  cameraHeight=(inside?1.65:3.1)+(drawR.air||0)*(inside?.95:.45);
  cameraAim=inside?Math.tan((drawR.heading||0)*.73):0;

  if(inside&&crash){
   eye+=crash.dir*(crash.fall?progress*2:Math.sin(progress*23)*.22*(1-progress));
   cameraHeight-=crash.fall?progress*progress*2:0;
  }

  // Dynamic sunset factor across 3.6km canyon route (gentle progression)
  const sunset=!Trail.night&&!Trail.snow?Math.min(.85,((origin%3600)/3600)*.85):0;

  g.save();
  if(shake>.005){
   g.translate(shX,shY);
  }

  backdrop(drawR.time||0,sunset);

  const step=3,near=Math.floor(origin/step)*step-3,far=near+210;
  let obstacleIndex=Trail.obstacles.length-1;
  const maxRoad=drawR.mode==='endless'?Infinity:Trail.length+12;

  for(let s=far;s>=near;s-=step){
   const t=s+step;
   cliff(s,t,-1,sunset);cliff(s,t,1,sunset);
   between(s,t,z=>Trail.center(z)-2,z=>Trail.center(z)+2,-24,Trail.night?'#234654':'#578b86');
   if(s<maxRoad){
    const bridge=Trail.bridge(s+1.5),n=Math.floor(s/step);
    const icePatch=Trail.snow&&!bridge&&Math.sin((s+1.5)/19+.7)>.55;
    shape(bridge?'#714c3b':'#a16a50',[point(left(s),s,0),point(left(t),t,0),point(left(t)+.6,t,-5),point(left(s)+.6,s,-5)]);
    shape('#8e5b48',[point(right(s),s,0),point(right(t),t,0),point(right(t)-.7,t,-6),point(right(s)-.7,s,-6)]);
    const roadCol=bridge?(n%2?'#bd8656':'#d19862')
     :icePatch?(n%2?'#99d7f0':'#a8e2f8')
     :Trail.snow?(n%2?'#b4c9d6':'#b7cdd9')
     :(['#e1ae7e','#e2b080','#dfac7b'][Math.abs(n)%3]);
    between(s,t,left,right,0,roadCol);
    if(bridge)between(s,s+.15,left,right,.01,'#573f39');
    if(icePatch&&n%2===0)between(s,s+1.1,z=>Trail.center(z)-1.2,z=>Trail.center(z)+1.2,.015,'rgba(240,253,255,.38)');
    for(const side of [-1,1]){
     const rim=side<0?left:right;
     between(s,t,rim,z=>rim(z)-side*.13,.018,bridge?'#fae2a0':Trail.snow?'#f6fdff':'#f3ce9d');
    }
    if(!bridge&&n%4===0){
     const v=Math.sin(n*1.3)*1.55;
     between(s,s+.65,z=>Trail.center(z)+v,z=>Trail.center(z)+v+.12,.02,Trail.snow?'#92aebf':'#c09268');
    }
   }

   // World-space tire skid marks in this slice
   for(let i=0;i<S_MAX;i++){
    const sk=skids[i];if(!sk.on||sk.s1<s||sk.s1>=t)continue;
    const p1=point(sk.x1,sk.s1,.025),p2=point(sk.x2,sk.s2,.025);
    g.strokeStyle=sk.col;g.globalAlpha=Math.min(1,sk.life/sk.max);
    g.lineWidth=Math.max(1.2,fx*.12/Math.max(1,sk.s1-origin+cameraDepth));
    g.beginPath();g.moveTo(p1[0],p1[1]);g.lineTo(p2[0],p2[1]);g.stroke();
    g.globalAlpha=1;
   }

   // Reflector posts & illuminated chevron signs
   if(!Trail.bridge(s)&&hasReflector(s)&&(drawR.mode==='endless'||s<Trail.length)){
    const side=Math.floor(s/24)%2?1:-1,x=Trail.center(s)+side*(Trail.half(s)-.12);
    const inBeam=drawR.lights&&s>=origin&&s<origin+64;
    between(s,s+.17,()=>x-.055,()=>x+.055,.03,'#634b39');
    shape('#594439',[point(x-.055,s,0),point(x+.055,s,0),point(x+.055,s,.74),point(x-.055,s,.74)]);
    const reflCol=inBeam?'#fff6b8':'#ffc672';
    shape(reflCol,[point(x-.08,s,.54),point(x+.08,s,.54),point(x+.08,s,.71),point(x-.08,s,.71)]);
    if(inBeam&&Trail.night){
     const rp=point(x,s,.63),rr=Math.max(2,fx*.18/Math.max(1,s-origin+cameraDepth));
     const rg=g.createRadialGradient(rp[0],rp[1],1,rp[0],rp[1],rr*2.4);
     rg.addColorStop(0,'rgba(255,235,140,.75)');rg.addColorStop(1,'rgba(255,200,80,0)');
     g.fillStyle=rg;g.beginPath();g.arc(rp[0],rp[1],rr*2.4,0,7);g.fill();
    }
    if(s%72===0){
     const d=Trail.center(s+18)>Trail.center(s)?1:-1;
     shape(inBeam?'#fff299':'#ffce73',[point(x-.39,s,.7),point(x+.39,s,.7),point(x+.39,s,1.22),point(x-.39,s,1.22)]);
     shape('#3e4240',[point(x-d*.19,s,.77),point(x+d*.19,s,.97),point(x-d*.19,s,1.16)]);
    }
   }

   // Enhanced Dual Headlight Cones (longer & richer on Ay Geçidi)
   const beamLen=Trail.night?56:40;
   if(drawR.lights&&s>=origin&&s<origin+beamLen){
    const reach=s-origin,falloff=Math.pow(1-reach/beamLen,1.25);
    const alpha=falloff*(Trail.night?.44:.18);
    for(const side of [-1,1]){
     const axis=z=>drawR.x+Math.tan(drawR.heading||0)*(z-origin)+side*.68;
     const lo=z=>Math.max(left(z),Math.min(right(z),axis(z)-.42-.078*(z-origin)));
     const hi=z=>Math.max(left(z),Math.min(right(z),axis(z)+.42+.078*(z-origin)));
     between(s,t,lo,hi,.04,'rgba(255,244,185,'+alpha.toFixed(3)+')');
    }
   }

   // Collectible Crystals
   if(drawR.crystals){
    for(const gem of drawR.crystals){
     if(gem.taken||gem.s<s||gem.s>=t||gem.s<origin-.5)continue;
     const [cx,cy]=point(gem.x,gem.s,.85+.14*Math.sin(drawR.time*4.5+gem.s));
     const radius=fx*.39/(gem.s-origin+cameraDepth);
     const top=[cx,cy-1.42*radius],bottom=[cx,cy+1.42*radius];
     g.save();g.shadowColor='#36ffdf';g.shadowBlur=12;
     shape('#00695e',[top,[cx+radius,cy],bottom,[cx-radius,cy]]);
     shape('#99fff1',[top,[cx-radius,cy],bottom]);
     shape('#fffde6',[top,[cx+.6*radius,cy],[cx,cy-.24*radius]]);
     g.restore();
    }
   }

   while(obstacleIndex>=0&&Trail.obstacles[obstacleIndex].s>=t)obstacleIndex--;
   if(obstacleIndex>=0&&Trail.obstacles[obstacleIndex].s>=s){
    const ob=Trail.obstacles[obstacleIndex--];
    const lit=Boolean(drawR.lights&&ob.s>=origin&&ob.s<origin+beamLen);
    stone(ob,drawR.time||0,lit);
   }

   if(Trail.bridge(s)&&s%12===0){
    for(const side of [-1,1]){
     const x=Trail.center(s)+side*(Trail.half(s)+.1);
     const a=point(x,s,0),b=point(x,s,.96),c=point(x,s,.70);
     g.strokeStyle='#704d3b';g.lineWidth=Math.max(1,Math.abs(point(x+.13,s,0)[0]-a[0]));
     g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke();
     if(Trail.bridge(s+12)){
      const end=point(Trail.center(s+12)+side*(Trail.half(s+12)+.1),s+12,.70);
      const mid=point(Trail.center(s+6)+side*(Trail.half(s+6)+.1),s+6,.33);
      g.lineWidth=Math.max(.7,g.lineWidth*.30);g.beginPath();g.moveTo(...c);g.quadraticCurveTo(...mid,...end);g.stroke();
     }
    }
   }
   if(s>0&&s%450===0){
    const isFin=drawR.mode!=='endless'&&s===drawR.end;
    marker(s,isFin?'FİNİŞ':String(s)+' m');
   }
  }

  // Night atmospheric tint (leaves headlight cones brighter via lighter veil)
  if(Trail.night){
   g.fillStyle=drawR.lights?'rgba(16,26,64,.30)':'rgba(18,28,70,.48)';
   g.fillRect(-W*.08,horizon,W*1.16,H-horizon+H*.1);
  }

  // Layered Snowfall
  if(Trail.snow){
   for(let i=0;i<115;i++){
    const depth=1+(i%3)*.6;
    const x=((i*133.71+(drawR.time||0)*20*depth)%W+W)%W;
    const y=((i*57.34+(drawR.time||0)*(34+i%42)*depth)%H+H)%H;
    g.fillStyle=i%3===0?'rgba(255,255,255,.85)':'rgba(232,246,255,.55)';
    g.fillRect(x,y,1+i%2.5,1+i%3);
   }
  }

  // World-space particles (dust, snow spray, sparks, nitro flames, crystal bursts)
  for(let i=0;i<P_MAX;i++){
   const p=particles[i];if(!p.on||p.s<origin-cameraDepth+1.2)continue;
   const [px,py]=point(p.x,p.s,p.y);
   const rPx=Math.max(1.2,fx*p.size/Math.max(1,p.s-origin+cameraDepth));
   g.save();
   g.globalAlpha=Math.max(0,p.life/p.max);
   if(p.glow){g.shadowColor=p.col;g.shadowBlur=8;}
   g.fillStyle=p.col;
   g.beginPath();g.arc(px,py,rPx,0,7);g.fill();
   g.restore();
  }

  // Ghost Car (supports Gold / Silver / Bronze / Friend / Personal)
  if(ghost&&ghost.s>=drawR.s+(inside?1.8:-1.5)&&ghost.s<drawR.s+155){
   const pos=point(ghost.x,ghost.s,.5),factor=(inside?6.8:4.7)/Math.max(1,ghost.s-drawR.s+cameraDepth);
   const sz=Math.min(W*(inside?.057:.076),H*(inside?.047:.068))*factor;
   rally(pos[0],pos[1],sz*1.23,0,0,.05,ghost.tier||'personal',false,ghost.car||'rally',false,0);
  }

  // High-speed / Nitro peripheral speed lines
  const speedInt=drawR.boosting?1:Math.max(0,((drawR.v||0)-11.8)/4);
  if(speedInt>.05)speedLines(speedInt,drawR.boosting);

  if(inside){
   g.restore();
   cockpit(drawR,steer,wiper,ghost);
   if(crash){g.fillStyle='rgba(12,20,24,'+Math.min(.86,progress)+')';g.fillRect(0,0,W,H);}
   return;
  }

  // Player Car (Chase View) with Airtime, Drift Yaw & Crash Physics
  const air=drawR.air||0;
  let [x,y]=point(drawR.x,drawR.s,.08+air);
  const [sx,sy]=point(drawR.x,drawR.s,.08);
  let size=Math.min(W*.096,H*.086);
  const fall=crash&&crash.fall,dir=crash?crash.dir:1;
  let roll=-steer*.08-(drawR.drift||0)*.05,pitch=.09+(drawR.boosting?-.05:(drawR.brake?.05:0))-air*.08;
  let yaw=(drawR.heading||0)*.88+steer*.06+(drawR.drift||0)*.14;

  if(fall){
   x+=dir*W*.24*progress;y+=H*(.59*progress*progress-.1*progress);
   size*=1-.57*progress;roll+=dir*progress*3.9;pitch+=progress*1.3;
  }else if(crash){
   const force=.35+.65*Math.min(1,crash.speed/12);
   const recoil=force*Math.exp(-4*progress)*Math.sin(21*progress);
   x+=dir*size*.26*recoil;y-=size*Math.abs(recoil)*.44;pitch+=recoil*.58;yaw+=dir*force*.75*Math.sin(progress*2.4);
   x+=dir*size*force*.78*Math.sin(progress*2);y+=size*progress*.58;
   for(let i=0;i<13;i++){
    const angle=i*2.4,range=size*progress*(1.4+i%4);
    g.fillStyle=i%3?'#d19c68':'#ffdf85';g.globalAlpha=1-progress;
    g.fillRect(x+Math.cos(angle)*range,y-size-.5*range+Math.sin(angle)*range*.6+progress*progress*size,size*.09,size*.12);
   }
   g.globalAlpha=1;
  }
  if(!fall){
   const shScale=Math.max(.55,1-air*.22);
   g.fillStyle='rgba(42,30,28,'+(.42*shScale).toFixed(2)+')';
   g.beginPath();g.ellipse(sx,sy+.12*size,size*1.15*shScale,size*.41*shScale,0,0,7);g.fill();
  }
  rally(x,y,size,yaw,roll,pitch,false,drawR.brake,drawR.car||'rally',drawR.boosting,drawR.shield||0);
  if(crash&&progress>.86){g.fillStyle='rgba(23,37,41,'+((progress-.86)*5)+')';g.fillRect(0,0,W,H);}
  g.restore();
 }

 window.addEventListener('resize',resize);
 return {draw,emit,addShake,resetEffects,setColor(value){carColor=value;}};
})();
