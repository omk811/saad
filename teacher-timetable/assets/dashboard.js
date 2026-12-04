'use strict';
(function(root){
const TZ='Asia/Muscat';
const bells=[['الأولى','07:35','08:15'],['الثانية','08:20','09:00'],['الثالثة','09:05','09:45'],['الرابعة','09:50','10:30'],['الخامسة','10:55','11:35'],['السادسة','11:40','12:20'],['السابعة','12:25','13:05'],['الثامنة','13:10','13:50']];
const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3));
function status(now){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(p=>[p.type,p.value]));
 const date=parts.year+'-'+parts.month+'-'+parts.day;
 const day=new Intl.DateTimeFormat('en-US',{timeZone:TZ,weekday:'short'}).format(now);
 const m=minutes(new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now));
 if(day==='Fri'||day==='Sat')return {current:'عطلة نهاية الأسبوع',next:'—',remaining:null};
 if(date<'2026-11-01'||date>'2027-03-25')return {current:'التوقيت يحتاج تحديثًا',next:'—',remaining:null};
 const current=bells.find(b=>m>=minutes(b[1])&&m<minutes(b[2])),next=bells.find(b=>minutes(b[1])>m);
 return {current:current?'الحصة '+current[0]:m>=630&&m<655?'الفسحة':next?(m<minutes(bells[0][1])?'قبل بداية الدوام':'فاصل بين الحصص'):'انتهى الدوام',next:next?'الحصة '+next[0]+' · '+next[1]:'—',remaining:current?minutes(current[2])-m:null};
}
if(typeof module!=='undefined')module.exports={status};
root.SaadDayStatus=status;
if(!root.document)return;
const d=root.document;
function render(){const panel=d.querySelector('[data-school-dashboard]');if(!panel)return;const s=status(new Date());panel.querySelector('[data-current]').textContent=s.current;panel.querySelector('[data-next]').textContent=s.next;panel.querySelector('[data-remaining]').textContent=s.remaining===null?'':('متبقي '+s.remaining+' دقيقة');panel.querySelector('[data-network]').textContent=navigator.onLine?'وفق التوقيت الشتوي المعتاد؛ لا يشمل الإجازات والتغييرات':'دون اتصال · قد تكون البيانات قديمة';}
render();setInterval(render,15000);root.addEventListener('online',render);root.addEventListener('offline',render);
})(typeof window==='undefined'?globalThis:window);
