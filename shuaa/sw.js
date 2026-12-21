// شعاع: يحفظ ملفات اللعبة و«عين الليزر» (مكتبة MediaPipe ونموذج الجسم) عشان ما تنزل كل مرة
const C='shuaa-v1';
const SHELL=['./','./index.html','./sfx.js','./vision.js','./net.js','./room.js','./train.js','./game.js','./app.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./vendor/qrcode-generator-2.0.4.js'];
const FONTS='https://fonts.googleapis.com/css2?family=Tajawal:wght@500;700;800;900&display=swap';
const shell=c=>Promise.all(SHELL.map(u=>c.add(u).catch(()=>{})));
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(shell).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('shuaa-')&&k!==C&&k!=='shuaa-ai').map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// الملفات الكبيرة لها رقم إصدار بالرابط فما تتغير: من المحفوظ أول
const BIG=u=>u.hostname==='cdn.jsdelivr.net'&&u.pathname.startsWith('/npm/@mediapipe/')||u.hostname==='storage.googleapis.com'&&u.pathname.startsWith('/mediapipe-models/');
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);if(r.method!=='GET')return;
  if(u.origin===location.origin){
    // ملفات اللعبة من النت أول عشان توصلك التحديثات، وإذا ما فيه نت نفتح المحفوظ
    e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(r.mode==='navigate'?'./index.html':r,cp))}return res}).catch(()=>caches.match(r.mode==='navigate'?'./index.html':r,{ignoreSearch:true})));
    return;
  }
  if(BIG(u)){
    e.respondWith(caches.open('shuaa-ai').then(c=>c.match(r.url).then(hit=>hit||fetch(r).then(res=>{if(res.ok&&res.type!=='opaque')c.put(r.url,res.clone());return res}))));
    return;
  }
  if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com')
    e.respondWith(caches.match(r,{ignoreVary:true}).then(hit=>hit||fetch(r).then(res=>{const cp=res.clone();caches.open(C).then(c=>c.put(r,cp));return res})));
});
