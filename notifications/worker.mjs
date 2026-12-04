import webpush from 'web-push';
import timetable from '../teacher-timetable/assets/timetable-2026-11-29.json';
const days=['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const bells=[['07:35','08:15'],['08:20','09:00'],['09:05','09:45'],['09:50','10:30'],['10:55','11:35'],['11:40','12:20'],['12:25','13:05'],['13:10','13:50']];
const origin='https://omk811.github.io';
const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Cache-Control':'no-store'};
const reply=(data,status=200)=>Response.json(data,{status,headers:cors});
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
function allowedEndpoint(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','notify.windows.com'].some(h=>u.hostname===h||u.hostname.endsWith('.'+h))}catch{return false}}
function keyValid(s,n){return typeof s==='string'&&s.length===n&&/^[A-Za-z0-9_-]+$/.test(s)}
function clock(ms){const d=new Date(ms+4*3600000);return {date:d.toISOString().slice(0,10),time:d.toISOString().slice(11,16),day:days[d.getUTCDay()]}}
async function dispatch(env,ms){
 if(!env.DB||!env.VAPID_PUBLIC_KEY||!env.VAPID_PRIVATE_KEY)return;
 const {date,time,day}=clock(ms);
 if(date<'2026-11-01'||date>'2027-03-25'||day==='الجمعة'||day==='السبت')return;
 const events=bells.flatMap(([a,b],i)=>time===a?[{slot:i,kind:'start'}]:time===b?[{slot:i,kind:'end'}]:[]);
 if(!events.length)return;
 // Explicit school-day allowlist: no notices on unconfirmed dates.
 if(!await env.DB.prepare('SELECT date FROM school_days WHERE date=?').bind(date).first())return;
 const url=new URL('https://script.google.com/macros/s/AKfycbxaE54AYPy3XPTl7JUUw_nVEjA466BJqwZvwHfwPObBAxUuP_tfSZWgmbbne2xMsnxh/exec');
 url.searchParams.set('action','schoolChangesPublic');url.searchParams.set('date',date);
 const response=await fetch(url,{signal:AbortSignal.timeout(8000)});const changes=await response.json();
 if(!response.ok||!changes.ok||!Array.isArray(changes.changes))throw Error('Daily schedule unavailable');
 const schedule=Object.fromEntries(Object.entries(timetable.teachers).map(([n,d])=>[n,[...(d[day]||Array(8).fill(''))]]));
 for(const c of changes.changes){if(c.type!=='swap')continue;const section=String(c.group).split('/').reverse().join('/');for(const [slot,teacher] of [[c.first,c.afterFirst],[c.second,c.afterSecond]]){if(!Number.isInteger(Number(slot))||slot<1||slot>8||!schedule[teacher])continue;for(const slots of Object.values(schedule))if(slots[slot-1]===section)slots[slot-1]='';schedule[teacher][slot-1]=section}}
 const subscriptions=(await env.DB.prepare('SELECT * FROM subscriptions LIMIT 500').all()).results;
 for(const e of events){const jobs=subscriptions.filter(s=>schedule[s.teacher]?.[e.slot]&&(e.kind==='start'?s.starts:s.ends));for(let i=0;i<jobs.length;i+=10)await Promise.allSettled(jobs.slice(i,i+10).map(async s=>{
 const id=await hash([s.id,date,e.slot,e.kind].join('|'));const claimed=await env.DB.prepare('INSERT OR IGNORE INTO deliveries(id,created) VALUES(?,?)').bind(id,ms).run();if(!claimed.meta.changes)return;
 const group=schedule[s.teacher][e.slot].split('/').reverse().join('/');
 const payload=JSON.stringify({title:(e.kind==='start'?'بدأت':'انتهت')+' الحصة '+(e.slot+1),body:group+' · '+time,tag:id,teacher:s.teacher});
 try{await webpush.sendNotification({endpoint:s.endpoint,keys:{p256dh:s.p256dh,auth:s.auth}},payload,{TTL:60,timeout:8000,vapidDetails:{subject:env.VAPID_SUBJECT,publicKey:env.VAPID_PUBLIC_KEY,privateKey:env.VAPID_PRIVATE_KEY}})}catch(err){if([404,410].includes(err.statusCode))await env.DB.prepare('DELETE FROM subscriptions WHERE id=?').bind(s.id).run();else console.error('Push delivery failed',err.statusCode||'transport')}
 }))}
 await env.DB.prepare('DELETE FROM deliveries WHERE created<?').bind(ms-7*86400000).run();
}
export default {
 async fetch(request,env){
 const path=new URL(request.url).pathname;
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(path==='/health'&&request.method==='GET')return reply({ok:true,ready:!!(env.DB&&env.VAPID_PUBLIC_KEY&&env.VAPID_PRIVATE_KEY),configured:{database:!!env.DB,publicKey:!!env.VAPID_PUBLIC_KEY,privateKey:!!env.VAPID_PRIVATE_KEY}});
 if(request.headers.get('Origin')!==origin)return reply({error:'Origin not allowed'},403);
 if(!env.DB||!env.VAPID_PUBLIC_KEY||!env.VAPID_PRIVATE_KEY)return reply({error:'Not configured'},503);
 if(path==='/key'&&request.method==='GET')return reply({key:env.VAPID_PUBLIC_KEY});
 if(request.method!=='POST')return reply({error:'Not found'},404);
 try{
 const raw=await request.text();if(raw.length>8192)return reply({error:'Too large'},413);
 const b=JSON.parse(raw);if(!keyValid(b.token,43)||!keyValid(b.id,43))return reply({error:'Invalid device'},400);
 const h=await hash(b.token);const old=await env.DB.prepare('SELECT token_hash FROM subscriptions WHERE id=?').bind(b.id).first();
 if(old&&old.token_hash!==h)return reply({error:'Forbidden'},403);
 if(path==='/unsubscribe'){await env.DB.prepare('DELETE FROM subscriptions WHERE id=? AND token_hash=?').bind(b.id,h).run();return reply({ok:true})}
 if(path==='/test'){
 const device=await env.DB.prepare('SELECT * FROM subscriptions WHERE id=? AND token_hash=?').bind(b.id,h).first();
 if(!device)return reply({error:'Device not registered'},404);
 const now=Date.now(),gate='test-'+await hash(b.id);
 const claim=await env.DB.prepare('INSERT INTO deliveries(id,created) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET created=excluded.created WHERE deliveries.created<=?').bind(gate,now,now-60000).run();
 if(!claim.meta.changes)return reply({error:'انتظر دقيقة قبل إعادة الاختبار'},429);
 const payload=JSON.stringify({title:'إشعار تجريبي · بوابة سعد',body:'تم اختبار إشعارات جهاز '+device.teacher+' بنجاح. هذا ليس موعد حصة.',tag:'test-'+crypto.randomUUID(),teacher:device.teacher});
 try{await webpush.sendNotification({endpoint:device.endpoint,keys:{p256dh:device.p256dh,auth:device.auth}},payload,{TTL:120,timeout:8000,vapidDetails:{subject:env.VAPID_SUBJECT,publicKey:env.VAPID_PUBLIC_KEY,privateKey:env.VAPID_PRIVATE_KEY}});return reply({ok:true,accepted:true})}
 catch(err){if([404,410].includes(err.statusCode)){await env.DB.prepare('DELETE FROM subscriptions WHERE id=? AND token_hash=?').bind(b.id,h).run();return reply({error:'انتهى الاشتراك. أعد تفعيل الإشعارات.'},410)}return reply({error:'تعذر إرسال الاختبار إلى خدمة الإشعارات ('+(Number(err.statusCode)||'transport')+')'},502)}
 }
 if(path!=='/subscribe')return reply({error:'Not found'},404);
 const s=b.subscription;
 if(!Object.hasOwn(timetable.teachers,b.teacher)||!s||!allowedEndpoint(s.endpoint)||!keyValid(s.keys?.p256dh,87)||!keyValid(s.keys?.auth,22))return reply({error:'Invalid subscription'},400);
 await env.DB.prepare('INSERT INTO subscriptions(id,token_hash,teacher,endpoint,p256dh,auth,starts,ends) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET teacher=excluded.teacher,endpoint=excluded.endpoint,p256dh=excluded.p256dh,auth=excluded.auth,starts=excluded.starts,ends=excluded.ends WHERE subscriptions.token_hash=excluded.token_hash').bind(b.id,h,b.teacher,s.endpoint,s.keys.p256dh,s.keys.auth,b.start===true?1:0,b.end===true?1:0).run();
 return reply({ok:true});
 }catch{return reply({error:'Request failed'},400)}
 },
 async scheduled(event,env,ctx){ctx.waitUntil(dispatch(env,event.scheduledTime))}
};
