/* SAAD: cache public assets only. */
const PREFIX='saad-portal-', CACHE_NAME=PREFIX+'v7-20261219absent1';
function cachePolicy(path,search=''){
 if(['','index.html','teacher-timetable/teachers.html','teacher-timetable/students.html'].includes(path)&&!search)return 'network';
 if(/^teacher-timetable\/assets\/timetable-[0-9-]+\.json$/.test(path))return 'network';
 if(/^(?:teacher-timetable\/assets\/(?:portal|theme|appearance|design|site|school-times|config|dashboard|release|print-a4|lesson-alerts|teacher-tools|admin|absent-picker|meeting-data|subjects)\.(?:js|css)|teacher-timetable\/assets\/fonts\/[\w-]+\.woff2|pwa\/(?:install\.js|icon-\d+\.png)|manifest\.webmanifest)$/.test(path))return 'asset';
 return 'none';
}
if(typeof module!=='undefined')module.exports={cachePolicy};
if(typeof self!=='undefined'&&self.addEventListener){
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE_NAME).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE_NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('push',e=>{e.waitUntil((async()=>{let p;try{p=e.data.json()}catch{return}if(!p||typeof p.title!=='string'||typeof p.tag!=='string'||p.title.length>100)return;await self.registration.showNotification(p.title,{body:String(p.body||'').slice(0,300),tag:p.tag,renotify:false,icon:new URL('pwa/icon-192.png',self.registration.scope).href,data:{url:'teacher-timetable/now.html'}})})())});
self.addEventListener('notificationclick',e=>{e.notification.close();const url=new URL('teacher-timetable/now.html',self.registration.scope).href;e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{const client=list.find(c=>c.url===url);return client?client.focus():self.clients.openWindow(url)}));});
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
