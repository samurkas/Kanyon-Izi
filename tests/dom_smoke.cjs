// Full headless integration test for index.html + track + replay + audio + scene + game + standalone bundle.
const assert=require('assert'),fs=require('fs'),vm=require('vm');

function makeMockCanvasCtx(){
 const calls=[];
 const grad={addColorStop(){}};
 const noop=()=>{};
 return new Proxy({
  calls,
  save:noop,restore:noop,scale:noop,translate:noop,rotate:noop,transform:noop,setTransform:noop,
  beginPath:noop,closePath:noop,moveTo:noop,lineTo:noop,quadraticCurveTo:noop,arc:noop,ellipse:noop,drawImage:noop,
  fill(){calls.push('fill');},stroke(){calls.push('stroke');},fillRect(){calls.push('fillRect');},fillText(){calls.push('fillText');},
  createLinearGradient:()=>grad,createRadialGradient:()=>grad,
  fillStyle:'#000',strokeStyle:'#000',lineWidth:1,lineCap:'butt',globalAlpha:1,shadowColor:'',shadowBlur:0,font:'',textAlign:'left'
 },{
  get(t,k){if(k in t)return t[k];throw new Error('Unexpected canvas ctx method/prop: '+String(k));}
 });
}

function makeMockAudio(){
 const param=()=>({value:0,setValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){}});
 return class MockAudioContext{
  constructor(){this.currentTime=0;this.sampleRate=44100;this.state='running';this.destination={};}
  resume(){this.state='running';return Promise.resolve();}
  suspend(){this.state='suspended';return Promise.resolve();}
  createGain(){return {gain:param(),connect(){},disconnect(){}};}
  createOscillator(){return {type:'sine',frequency:param(),connect(){},disconnect(){},start(){},stop(){},onended:null};}
  createBiquadFilter(){return {type:'lowpass',frequency:param(),Q:param(),connect(){},disconnect(){}};}
  createBuffer(c,l){const d=new Float32Array(l);return {getChannelData:()=>d};}
  createBufferSource(){return {buffer:null,loop:false,connect(){},disconnect(){},start(){},stop(){},onended:null};}
 };
}

function createDomFromHtml(html){
 const byId=new Map();
 const allEls=[];
 const makeEl=(tag,id='',attrs={})=>{
  const classSet=new Set((attrs.class||'').split(/\s+/).filter(Boolean));
  const attrMap=new Map(Object.entries(attrs));
  const dataset={};
  for(const [k,v] of Object.entries(attrs)){if(k.startsWith('data-'))dataset[k.slice(5)]=v;}
  const el={
   tagName:tag.toUpperCase(),id,dataset,children:[],options:[],value:attrs.value||'',
   hidden:'hidden' in attrs,disabled:false,open:false,textContent:'',placeholder:'',
   style:{setProperty(){},left:'',width:'',background:'',display:'',margin:'',color:''},
   classList:{
    add:c=>classSet.add(c),remove:c=>classSet.delete(c),
    toggle:(c,f)=>{if(f===undefined)return classSet.has(c)?(classSet.delete(c),false):(classSet.add(c),true);f?classSet.add(c):classSet.delete(c);return f;},
    contains:c=>classSet.has(c)
   },
   get innerHTML(){return '';},set innerHTML(_v){this.children=[];},
   setAttribute(k,v){attrMap.set(k,String(v));},
   getAttribute(k){return attrMap.has(k)?attrMap.get(k):null;},
   append(...nodes){this.children.push(...nodes);},
   add(opt){this.options.push(opt);},
   select(){},remove(){},
   setPointerCapture(){},
   getBoundingClientRect(){return {left:0,top:0,width:1280,height:720};},
   click(){if(typeof this.onclick==='function')this.onclick({preventDefault(){}});},
   getContext(){return ctx;}
  };
  if(tag==='canvas'){el.width=1280;el.height=720;}
  allEls.push(el);
  if(id)byId.set(id,el);
  return el;
 };
 const ctx=makeMockCanvasCtx();

 // Parse tags in HTML to build all real IDs, options, data-car & data-key elements
 const tagRe=/<(section|div|span|button|select|option|canvas|small|strong|output|p|h1|h2|details|b|i|main|textarea)\b([^>]*)>/gi;
 let m,lastSelect=null;
 while((m=tagRe.exec(html))){
  const tag=m[1].toLowerCase(),rawAttrs=m[2];
  const attrs={};
  const aRe=/([a-zA-Z0-9_-]+)(?:="([^"]*)")?/g;
  let am;
  while((am=aRe.exec(rawAttrs))){attrs[am[1]]=am[2]===undefined?'':am[2];}
  if(tag==='option'&&lastSelect){
   lastSelect.options.push({value:attrs.value||'',textContent:''});
   if(!lastSelect.value)lastSelect.value=attrs.value||'';
   continue;
  }
  const el=makeEl(tag,attrs.id||'',attrs);
  if(tag==='select')lastSelect=el;
 }
 // Populate #strip with 3 child spans as in index.html
 const strip=byId.get('strip');
 if(strip){strip.children=[makeEl('span'),makeEl('span'),makeEl('span')];}
 // Ensure #bar has <i> child
 const barI=makeEl('i');

 const listeners={};
 const storage=new Map();
 let rafCb=null,nowMs=1000,rumbleCalls=0;
 const mockPad={
  connected:false,
  axes:[0,0,0,0],
  buttons:Array.from({length:16},()=>({pressed:false,value:0})),
  vibrationActuator:{playEffect(){rumbleCalls++;return Promise.resolve();}}
 };

 const doc={
  hidden:false,
  body:{append(){}},
  documentElement:{},
  getElementById(id){
   const el=byId.get(id);
   if(!el)throw new Error('Missing DOM element id=#'+id);
   return el;
  },
  createElement(tag){return makeEl(tag);},
  querySelector(sel){
   if(sel==='#world')return byId.get('world');
   if(sel==='#bar i')return barI;
   if(sel==='.controls')return allEls.find(e=>e.classList.contains('controls'));
   if(sel.startsWith('[data-key="')){const k=sel.slice(11,-2);return allEls.find(e=>e.dataset.key===k)||null;}
   return null;
  },
  querySelectorAll(sel){
   if(sel==='[data-key]')return allEls.filter(e=>'key' in e.dataset);
   if(sel.startsWith('[data-key="')){const k=sel.slice(11,-2);return allEls.filter(e=>e.dataset.key===k);}
   if(sel==='#cars button')return allEls.filter(e=>e.tagName==='BUTTON'&&'car' in e.dataset);
   return [];
  },
  addEventListener(ev,fn){(listeners[ev]??=[]).push(fn);},
  execCommand(){return true;}
 };

 const win={
  document:doc,
  console,Math,Date,JSON,Set,Map,Array,Object,Number,String,Boolean,Uint8Array,Error,Promise,parseInt,isNaN,
  AudioContext:makeMockAudio(),
  Option:function(text,val){return {textContent:text,value:val};},
  devicePixelRatio:2,
  innerWidth:1280,innerHeight:720,
  location:{protocol:'file:'},
  navigator:{vibrate(){},getGamepads:()=>mockPad.connected?[mockPad]:[]},
  matchMedia:()=>({matches:false}),
  localStorage:{
   getItem:k=>storage.has(k)?storage.get(k):null,
   setItem:(k,v)=>storage.set(k,String(v))
  },
  performance:{now:()=>nowMs},
  requestAnimationFrame(cb){rafCb=cb;return 1;},
  addEventListener(ev,fn){(listeners['win:'+ev]??=[]).push(fn);}
 };
 win.window=win;
 return {win,doc,ctx,listeners,mockPad,getRumbleCalls:()=>rumbleCalls,stepRaf(ms=16.7){nowMs+=ms;if(rafCb){const cb=rafCb;rafCb=null;cb(nowMs);}},setNow(v){nowMs=v;}};
}

function testSuite(label,html,scriptCode){
 const env=createDomFromHtml(html);
 vm.runInNewContext(scriptCode,env.win,{filename:label});
 const $=id=>env.doc.getElementById(id);

 // 1. Menu renders cleanly on all 3 routes & all 4 cars
 env.stepRaf();
 for(const rId of ['sun','moon','snow']){$(rId).click();env.stepRaf();env.stepRaf();}
 for(const b of env.doc.querySelectorAll('#cars button')){b.click();env.stepRaf();}

 // 2. Achievements & Ghost Import modals open and close cleanly
 $('achBtn').click();
 assert.strictEqual($('overlay').hidden,false,'Achievements modal failed to open');
 $('primary').click();
 assert.strictEqual($('menu').hidden,false,'Failed to return from achievements modal');

 $('ghostImportBtn').click();
 assert.strictEqual($('overlay').hidden,false,'Ghost import modal failed to open');
 $('primary').click();

 // 3. Test all 4 control schemes
 for(const scheme of ['buttons','slider','tilt','wheel']){
  $('controlMode').value=scheme;$('controlMode').onchange();
 }

 // 4. Launch and drive across every mode (Full, Tour, Daily, Endless, Sprint) + Cockpit + Wiper + Nitro + Pause
 for(const [mode,ghost] of [['-1','gold'],['tour','silver'],['daily','bronze'],['endless','off'],['sprint','personal']]){
  $('mode').value=mode;$('mode').onchange();
  $('ghostMode').value=ghost;$('ghostMode').onchange();
  $('start').click();
  assert.strictEqual($('hud').hidden,false,'HUD hidden after starting mode '+mode);
  // Drive 45 frames in chase view with nitro & steering
  for(const fn of env.listeners.keydown||[])fn({code:'ShiftLeft',preventDefault(){}});
  for(let f=0;f<30;f++)env.stepRaf(16.7);
  // Switch to Cockpit view + Wiper + Headlights + Horn
  $('camera').click();
  $('wiper').click();
  $('light').click();
  $('horn').click();
  for(let f=0;f<25;f++)env.stepRaf(16.7);
  // Release nitro, switch back to chase, pause & return to menu
  for(const fn of env.listeners.keyup||[])fn({code:'ShiftLeft'});
  $('camera').click();
  $('pause').click();
  assert.strictEqual($('overlay').hidden,false,'Pause overlay did not open in mode '+mode);
  $('secondary').click();
  assert.strictEqual($('menu').hidden,false,'Failed to exit to menu from mode '+mode);
 }

 // 5. Gamepad API test: connect, menu start (A), analog steer + RT nitro + rumble + Y camera + LT brake + Start pause + A resume
 const pad=env.mockPad;
 pad.connected=true;
 for(const fn of env.listeners['win:gamepadconnected']||[])fn({});
 assert.strictEqual($('padBadge').hidden,false,'padBadge should be visible when gamepad connects');
 // Start race with A button (0)
 pad.buttons[0]={pressed:true,value:1};
 env.stepRaf(16.7);
 assert.strictEqual($('hud').hidden,false,'Gamepad A button failed to start race');
 pad.buttons[0]={pressed:false,value:0};
 env.stepRaf(16.7);
 // Analog steer + RT nitro (7) + Y camera (3)
 pad.axes[0]=0.75;
 pad.buttons[7]={pressed:true,value:1};
 pad.buttons[3]={pressed:true,value:1};
 const camBefore=$('camera').getAttribute('aria-pressed');
 env.stepRaf(16.7);
 env.stepRaf(16.7);
 assert.notStrictEqual($('camera').getAttribute('aria-pressed'),camBefore,'Gamepad Y button failed to toggle camera');
 assert(env.getRumbleCalls()>0,'Gamepad dual-rumble vibrationActuator was not triggered on nitro');
 // LT brake (6) + Start pause (9)
 pad.buttons[7]={pressed:false,value:0};
 pad.buttons[3]={pressed:false,value:0};
 pad.buttons[6]={pressed:true,value:1};
 pad.buttons[9]={pressed:true,value:1};
 env.stepRaf(16.7);
 assert.strictEqual($('overlay').hidden,false,'Gamepad Start button failed to pause race');
 // Resume with A (0), then exit
 pad.buttons[9]={pressed:false,value:0};
 pad.buttons[6]={pressed:false,value:0};
 pad.buttons[0]={pressed:true,value:1};
 env.stepRaf(16.7);
 assert.strictEqual($('overlay').hidden,true,'Gamepad A button failed to resume from pause');
 pad.buttons[0]={pressed:false,value:0};
 pad.connected=false;
 for(const fn of env.listeners['win:gamepaddisconnected']||[])fn({});
 $('pause').click();
 $('secondary').click();

 assert(env.ctx.calls.length>5000,'Expected rich canvas rendering calls, got '+env.ctx.calls.length);
 console.log('PASS dom_smoke ['+label+']: all DOM IDs, 3 routes, 4 cars, 4 controls, 5 modes, gamepad, cockpit/wiper/nitro/audio ('+env.ctx.calls.length+' draw ops)');
}

// Run against development assets
const devHtml=fs.readFileSync('app/src/main/assets/index.html','utf8');
const devJs=['track.js','replay.js','audio.js','scene.js','game.js'].map(f=>fs.readFileSync('app/src/main/assets/'+f,'utf8')).join('\n');
testSuite('dev-assets',devHtml,devJs);

// Run against compiled standalone single-file release HTML
const relHtml=fs.readFileSync('releases/2.0.0/Kanyon-Izi-2.0.0.html','utf8');
const m=relHtml.match(/<script>([\s\S]*)<\/script>/);
assert(m,'Standalone release HTML missing inline <script>');
testSuite('release-2.0.0.html',relHtml,m[1]);
