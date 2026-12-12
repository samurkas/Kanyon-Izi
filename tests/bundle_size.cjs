const assert=require('assert'),fs=require('fs'),path=require('path');

const htmlPath=path.join('releases','2.0.0','Kanyon-Izi-2.0.0.html');
assert(fs.existsSync(htmlPath),'Release HTML missing: '+htmlPath+' (run node scripts/build.mjs)');
const htmlBytes=fs.statSync(htmlPath).size;
const HTML_BUDGET=300*1024; // 300 KB budget including 4 embedded car PNG sprites
assert(htmlBytes<HTML_BUDGET,'HTML bundle exceeded budget: '+htmlBytes+' >= '+HTML_BUDGET);

// Verify zero external script/stylesheet links in standalone release
const html=fs.readFileSync(htmlPath,'utf8');
assert(!/<script\s+src=/i.test(html),'Standalone HTML must inline all scripts');
assert(!/<link\s+rel="stylesheet"/i.test(html),'Standalone HTML must inline CSS');

const apkPath=path.join('releases','2.0.0','Kanyon-Izi-2.0.0.apk');
let apkInfo='';
if(fs.existsSync(apkPath)){
 const apkBytes=fs.statSync(apkPath).size;
 assert(apkBytes<350*1024,'APK exceeded 350 KB budget: '+apkBytes);
 apkInfo=', APK='+(apkBytes/1024).toFixed(1)+' KB';
}

console.log('PASS bundle_size: HTML='+(htmlBytes/1024).toFixed(1)+' KB (budget '+(HTML_BUDGET/1024)+' KB)'+apkInfo);
