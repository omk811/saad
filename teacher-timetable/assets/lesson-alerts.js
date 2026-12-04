/* Personal lesson alerts — local, never impersonates a push subscription. */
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
if(typeof module!=='undefined')module.exports={dueEvents};
if(!root.document)return;
const d=root.document,$=id=>d.getElementById(id);
let prefs={teacher:'',enabled:false,start:true,end:true},registration=null,busy=false;
try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');prefs={...prefs,...v}}catch{}
function save(){try{localStorage.setItem(KEY,JSON.stringify(prefs));return true}catch{return false}}
function render(){
 $('pinnedTeacher').textContent=prefs.teacher?'المعلم المثبت: '+(root.SAAD_TIMETABLE?.names?.[prefs.teacher]||prefs.teacher):'لم يُثبّت معلم بعد';
 $('alertStart').checked=prefs.start;$('alertEnd').checked=prefs.end;
 $('toggleAlerts').textContent=prefs.enabled?'إيقاف الإشعارات':'تفعيل إشعارات الحصص';
 $('unpinTeacher').disabled=!prefs.teacher;
}
function status(s){$('alertStatus').textContent=s}
async function reg(){if(!('serviceWorker'in navigator))throw Error('المتصفح لا يدعم الخدمة');return registration||(registration=await navigator.serviceWorker.register('../sw.js',{scope:'../'}))}
function pin(teacher){prefs.teacher=teacher;prefs.enabled=false;save();render();status('تم تثبيت المعلم على هذا الجهاز. فعّل الإشعارات عند الرغبة.');}
async function tick({date,time,schedule,closed=false}){
 if(busy||!prefs.enabled||!prefs.teacher||root.Notification?.permission!=='granted')return;
 const bells=root.SaadSchoolTimes;
 const events=dueEvents({date,time,teacher:prefs.teacher,schedule,bells:bells.periods,from:bells.from,to:bells.to,start:prefs.start,end:prefs.end,closed});
 if(!events.length)return;busy=true;
 try{
  const worker=await reg();
  for(const e of events){
   const tag='saad-'+date+'-'+prefs.teacher+'-'+e.slot+'-'+e.kind;
   let seen;try{seen=JSON.parse(localStorage.getItem(KEY+'-seen')||'{}')}catch{seen={}}
   if(seen[tag])continue;
   const subject=root.SaadSubjects?.lookup(prefs.teacher,e.group)||'';
   await worker.showNotification((e.kind==='start'?'بدأت':'انتهت')+' الحصة '+e.slot,{body:[subject,e.group.split('/').reverse().join('/'),e.at].filter(Boolean).join(' · '),icon:'../pwa/icon-192.png',tag,renotify:false,data:{url:'teacher-timetable/now.html'}});
   seen[tag]=date;for(const k of Object.keys(seen))if(seen[k]!==date)delete seen[k];try{localStorage.setItem(KEY+'-seen',JSON.stringify(seen))}catch{}
  }
 }catch(e){status('تعذر إظهار الإشعار: '+e.message)}finally{busy=false}
}
root.SaadAlerts={get teacher(){return prefs.teacher},tick};
d.addEventListener('DOMContentLoaded',()=>{
 const teachers=root.SAAD_TIMETABLE?.teachers||{};
 if(!teachers[prefs.teacher]){prefs.teacher='';prefs.enabled=false;save()}
 if(!root.Notification||root.Notification.permission!=='granted'){prefs.enabled=false;save()}
 render();reg().catch(()=>{});
 $('pinTeacher').addEventListener('click',()=>{if($('mode').value!=='teacher')return status('اختر عرض معلم أولًا.');pin($('who').value)});
 $('unpinTeacher').addEventListener('click',()=>{prefs.teacher='';prefs.enabled=false;save();render();status('أُلغي تثبيت المعلم والإشعارات.')});
 for(const [id,k] of [['alertStart','start'],['alertEnd','end']])$(id).addEventListener('change',()=>{prefs[k]=$(id).checked;save()});
 $('toggleAlerts').addEventListener('click',async()=>{
  if(prefs.enabled){prefs.enabled=false;save();render();status('أوقفت الإشعارات.');return}
  if(!prefs.teacher)return status('ثبّت اسم المعلم أولًا.');
  if(!root.Notification)return status('هذا المتصفح لا يدعم الإشعارات. على iPhone وiPad افتح التطبيق المثبت.');
  try{const permission=await root.Notification.requestPermission();if(permission!=='granted')return status('لم يُمنح إذن الإشعارات. راجع إعدادات المتصفح.');await reg();prefs.enabled=true;save();render();status('الإشعارات المحلية مفعلة أثناء تشغيل الصفحة؛ لا تعمل عند إغلاق التطبيق.');}catch(e){status('تعذر التفعيل: '+e.message)}
 });
});
})(typeof window==='undefined'?globalThis:window);
