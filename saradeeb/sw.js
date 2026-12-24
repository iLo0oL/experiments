// سراديب: يحفظ ملفات اللعبة عشان تفتح بدون نت
const C='saradeeb-v1';
const SHELL=['./','./index.html','./i18n.js','./data.js','./world.js','./mobs.js','./sim.js','./mate.js','./cloud.js','./session.js','./net.js','./art.js','./art-chars.js','./art-world.js','./art-deep.js','./audio.js','./render.js','./ui.js','./main.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./fonts/px-arabic.woff2'];
// نفس رابط الخطوط اللي بالصفحة بالضبط
const FONTS='https://fonts.googleapis.com/css2?family=Handjet:wght@500..900&family=Tajawal:wght@500;700;800&display=swap';
// كل ملف لحاله: لو واحد ما نزل ما يخرب الباقي، ويتعبّى بعدين من الجلب العادي تحت
const shell=c=>Promise.all(SHELL.map(u=>c.add(u).catch(()=>{})));
// الخطوط: نحفظ ملف الستايل وملفات العربي واللاتيني من أول زيارة عشان العناوين تطلع صح بدون نت
const fonts=c=>fetch(FONTS).then(r=>{if(!r.ok)return;const cp=r.clone();return r.text().then(t=>Promise.all([c.put(FONTS,cp)].concat((t.match(/\/\* (?:arabic|latin) \*\/[^}]+\}/g)||[]).map(b=>{const u=(b.match(/url\((https:[^)]+)\)/)||[])[1];return u&&fetch(u).then(f=>f.ok&&c.put(u,f))}))))}).catch(()=>{});
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.all([shell(c),fonts(c)])).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('saradeeb-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);if(r.method!=='GET')return;
  if(u.origin===location.origin){
    // الملفات نجيبها من النت أول عشان توصلك التحديثات، وإذا ما فيه نت نفتح المحفوظ
    e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(r.mode==='navigate'?'./index.html':r,cp))}return res}).catch(()=>caches.match(r.mode==='navigate'?'./index.html':r,{ignoreSearch:true})));
    return;
  }
  if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com')
    e.respondWith(caches.match(r,{ignoreVary:true}).then(hit=>hit||fetch(r).then(res=>{const cp=res.clone();caches.open(C).then(c=>c.put(r,cp));return res})));
});
