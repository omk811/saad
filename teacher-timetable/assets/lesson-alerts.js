/* Personal lesson alerts — Web Push subscription management. */
(function(root){
'use strict';
const KEY='saad-personal-alerts-v1';
const DAY=['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
function dueEvents({date,time,teacher,schedule,bells,from,to,start=true,end=true,closed=false}){
 if(closed||!teacher||date<from||date>to)return [];
 const day=DAY[new Date(date+'T12:00:00+04:00').getUTCDay()];
 if(!day||day==='الجمعة'||day==='السبت')return [];
 const slots=schedule[teacher]?.[day]||[];
 return bells.flatMap(([a,b],i)=>slots[i]?[...(start&&time.slice(0,5)===a?[{kind:'start',slot:i+1,group:slots[i],at:a}]:[]),...(end&&time.slice(0,5)===b?[{kind:'end',slot:i+1,group:slots[i],at:b}]:[])]:[]);
}
function pushError(e){const msg=String(e?.message||'');if(e?.name==='NotAllowedError')return 'لم يُسمح بالإشعارات. راجع إذن الموقع والمتصفح.';if(/push service error|registration failed|AbortError/i.test(msg+' '+e?.name))return 'تعذر التسجيل لدى خدمة الإشعارات في المتصفح. على أندرويد افتح Chrome العادي، حدّثه وخدمات Google Play إن وجدت، وجرّب شبكة أخرى أو Firefox. ثم اضغط إصلاح الاشتراك.';if(e?.name==='InvalidStateError')return 'اشتراك قديم أو عامل خدمة غير جاهز. اضغط إصلاح الاشتراك.';return msg||'خطأ غير معروف';}
async function acquireSubscription(manager,key,force=false){let sub=await manager.getSubscription();if(sub&&(force||(sub.options?.applicationServerKey&&Array.from(new Uint8Array(sub.options.applicationServerKey)).join()!==Array.from(key).join()))){if(!await sub.unsubscribe()&&await manager.getSubscription())throw Error('تعذر إزالة الاشتراك القديم');sub=null;}if(sub)return sub;try{return await manager.subscribe({userVisibleOnly:true,applicationServerKey:key});}catch(e){if(e.name!=='AbortError'&&e.name!=='InvalidStateError'&&!/registration failed|push service error/i.test(e.message||''))throw e;const current=await manager.getSubscription();if(current)return current;await new Promise(resolve=>setTimeout(resolve,800));return manager.subscribe({userVisibleOnly:true,applicationServerKey:key});}}
if(typeof module!=='undefined')module.exports={dueEvents,pushError,acquireSubscription};
if(!root.document)return;
const d=root.document,$=id=>d.getElementById(id),API='https://saad-notifications.omk456456.workers.dev';
let prefs={teacher:'',enabled:false,start:true,end:true,push:false},busy=false,registration=null;
try{prefs={...prefs,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch{}
function save(){localStorage.setItem(KEY,JSON.stringify(prefs))}
function status(s){$('alertStatus').textContent=s}
function render(){
 $('pinnedTeacher').textContent=prefs.teacher?'المعلم المثبت: '+prefs.teacher:'لم يُثبّت معلم بعد';
 $('alertStart').checked=prefs.start;$('alertEnd').checked=prefs.end;
 $('toggleAlerts').textContent=prefs.enabled&&prefs.push?'إيقاف الإشعارات':'تفعيل إشعارات الحصص';
 $('unpinTeacher').disabled=busy||!prefs.teacher;
 $('testAlerts').disabled=busy||!prefs.enabled||!prefs.push;
 $('repairAlerts').disabled=busy||!prefs.teacher;
 for(const id of ['pinTeacher','toggleAlerts','alertStart','alertEnd'])$(id).disabled=busy;
}
function random(){return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function decode(s){return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0))}
async function api(path,body){
 const res=await fetch(API+path,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 const data=await res.json();if(!res.ok||data.error)throw Error(data.error||'تعذر الاتصال بالخادم');return data;
}
async function reg(){
 if(!('serviceWorker' in navigator)||!('PushManager' in root))throw Error('المتصفح لا يدعم Web Push. على iPhone وiPad افتح التطبيق المثبت.');
 if(!root.isSecureContext)throw Error('افتح الرابط الآمن HTTPS.');
 if(!registration){const wanted=await navigator.serviceWorker.register('../sw.js',{scope:'../'});let timer;try{registration=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('عامل الخدمة غير جاهز؛ أعد فتح الصفحة.')),15000)})]);if(registration.scope!==wanted.scope)throw Error('نطاق عامل الخدمة غير صحيح');}finally{clearTimeout(timer)}}
 return registration;
}
async function subscribe(force=false){
 const worker=await reg(),{key}=await api('/key');
 const publicKey=decode(key);if(publicKey.length!==65||publicKey[0]!==4)throw Error('مفتاح الخادم العام غير صالح');
 if(!prefs.id||!prefs.token){prefs.id=random();prefs.token=random();save()}
 status('جارٍ تسجيل الجهاز لدى خدمة الإشعارات في المتصفح…');
 const sub=await acquireSubscription(worker.pushManager,publicKey,force);
 status('جارٍ حفظ اشتراك الجهاز لدى خادم المدرسة…');
 await api('/subscribe',{id:prefs.id,token:prefs.token,teacher:prefs.teacher,start:prefs.start,end:prefs.end,subscription:sub.toJSON()});
 prefs.enabled=true;prefs.push=true;save();status('تم تسجيل الجهاز للإشعارات الخلفية. تصل إشعارات الحصص في أيام الدوام المعتمدة، حسب دعم الجهاز والاتصال.');
}
async function stop(){
 const worker=await reg(),sub=await worker.pushManager.getSubscription();
 if(sub&&!await sub.unsubscribe())throw Error('تعذر إلغاء اشتراك المتصفح');
 prefs.enabled=false;prefs.push=false;save();
 if(prefs.id&&prefs.token){try{await api('/unsubscribe',{id:prefs.id,token:prefs.token})}catch{status('أوقف اشتراك الجهاز؛ تعذر تنظيف السجل في الخادم.');return}}
 status('أوقفت الإشعارات.');
}
async function run(fn){if(busy)return;busy=true;render();try{await fn()}catch(e){status('تعذر إكمال العملية: '+pushError(e))}finally{busy=false;render()}}
root.SaadAlerts={get teacher(){return prefs.teacher},tick(){}};
d.addEventListener('DOMContentLoaded',()=>{
 if(!root.SAAD_TIMETABLE?.teachers?.[prefs.teacher]){prefs.teacher='';prefs.enabled=false;prefs.push=false;try{save()}catch{}}
 if(!prefs.push){prefs.enabled=false;try{save()}catch{}}
 render();
 status(prefs.enabled?'الاشتراك الخلفي مسجل على هذا الجهاز.':'ثبّت اسم المعلم ثم فعّل الإشعارات الخلفية.');
 if(prefs.enabled)reg().then(async worker=>{if(!await worker.pushManager.getSubscription()||root.Notification?.permission!=='granted'){prefs.enabled=false;prefs.push=false;save();render();status('أعد تفعيل الإشعارات.')}}).catch(()=>status('تعذر التحقق من الاشتراك؛ راجع اتصالك.'));
 $('pinTeacher').addEventListener('click',()=>run(async()=>{if($('mode').value!=='teacher')return status('اختر عرض معلم أولًا.');const name=$('who').value;if(name===prefs.teacher)return status('هذا المعلم مثبت بالفعل.');if(prefs.push)await stop();prefs.teacher=name;prefs.enabled=false;save();status('تم تثبيت المعلم. فعّل الإشعارات عند الرغبة.')}));
 $('unpinTeacher').addEventListener('click',()=>run(async()=>{if(prefs.push)await stop();prefs.teacher='';prefs.enabled=false;save();status('أُلغي تثبيت المعلم والإشعارات.')}));
 for(const [id,k] of [['alertStart','start'],['alertEnd','end']])$(id).addEventListener('change',()=>run(async()=>{const old=prefs[k];prefs[k]=$(id).checked;try{if(prefs.enabled)await subscribe();else save()}catch(e){prefs[k]=old;throw e}}));
 $('repairAlerts').addEventListener('click',()=>run(async()=>{
 if(!prefs.teacher)return status('ثبّت اسم المعلم أولًا.');
 if(!prefs.start&&!prefs.end)return status('اختر بداية الحصة أو نهايتها.');
 if(!root.Notification)return status('افتح الموقع في Chrome أو Firefox مباشرة؛ على iPhone وiPad افتح التطبيق المثبت.');
 if(await root.Notification.requestPermission()!=='granted')return status('اسمح بالإشعارات من إعدادات الموقع والمتصفح.');
 prefs.enabled=false;prefs.push=false;save();await subscribe(true);
 }));
 $('testAlerts').addEventListener('click',()=>run(async()=>{
 if(!prefs.enabled||!prefs.push||!prefs.id||!prefs.token)return status('فعّل الإشعارات أولًا.');
 const worker=await reg();if(!await worker.pushManager.getSubscription()||root.Notification?.permission!=='granted')return status('أعد تفعيل الإشعارات أولًا.');
 status('جارٍ إرسال الإشعار التجريبي عبر الخادم…');
 await api('/test',{id:prefs.id,token:prefs.token});
 status('قبلت خدمة الإشعارات طلب الاختبار. تحقق من ظهور الإشعار في جهازك.');
 }));
 $('toggleAlerts').addEventListener('click',()=>run(async()=>{
 if(prefs.enabled&&prefs.push)return stop();
 if(!prefs.teacher)return status('ثبّت اسم المعلم أولًا.');
 if(!prefs.start&&!prefs.end)return status('اختر بداية الحصة أو نهايتها.');
 if(!root.Notification)return status('هذا المتصفح لا يدعم الإشعارات. على iPhone وiPad افتح التطبيق المثبت.');
 const permission=await root.Notification.requestPermission();if(permission!=='granted')return status('لم يُمنح إذن الإشعارات. راجع إعدادات المتصفح.');
 await subscribe();
 }));
});
})(typeof window==='undefined'?globalThis:window);
