const CACHE='kanyon-izi-v2.0.1';
const ASSETS=['./','./index.html','./style.css','./track.js','./replay.js','./audio.js','./scene.js','./game.js','./manifest.json','./icon.svg','./cars/rally.png','./cars/buggy.png','./cars/snowcat.png','./cars/lunar.png'];
self.addEventListener('install',e=>{
 e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
 e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(res=>{
  const copy=res.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));return res;
 }).catch(()=>caches.match('./index.html'))));
});
