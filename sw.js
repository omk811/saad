/* SAAD: cache public assets only. */
const PREFIX='saad-portal-', CACHE_NAME=PREFIX+'v3-20261204r4';
function cachePolicy(path,search=''){
 if(['','index.html','teacher-timetable/teachers.html','teacher-timetable/students.html'].includes(path)&&!search)return 'network';
 if(/^teacher-timetable\/assets\/timetable-[0-9-]+\.json$/.test(path))return 'network';
 if(/^(?:teacher-timetable\/assets\/(?:portal|theme|site|school-times|config|dashboard|release|print-a4)\.(?:js|css)|teacher-timetable\/assets\/fonts\/[\w-]+\.woff2|pwa\/(?:install\.js|icon-\d+\.png)|manifest\.webmanifest)$/.test(path))return 'asset';
 return 'none';
}
if(typeof module!=='undefined')module.exports={cachePolicy};
if(typeof self!=='undefined'&&self.addEventListener){
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE_NAME).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE_NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const r=e.request,scope=new URL(self.registration.scope),u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
 const policy=cachePolicy(u.pathname.slice(scope.pathname.length),u.search);
 if(policy==='none')return;
 e.respondWith((async()=>{
 const c=await caches.open(CACHE_NAME);
 if(policy==='asset'&&u.search){const hit=await c.match(r);if(hit)return hit}
 try{const response=await fetch(r);if(response.ok&&!/no-store|private/i.test(response.headers.get('Cache-Control')||''))await c.put(r,response.clone()).catch(()=>{});return response}
 catch(err){const hit=await c.match(r);if(hit)return hit;return new Response('تعذر الاتصال. يرجى إعادة المحاولة عند توفر الإنترنت.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})}
 })());
});
}
