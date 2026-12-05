'use strict';
(() => {
 const $=id=>document.getElementById(id);
 const form=$('examLogin'), key=$('examKey'), submit=$('examSubmit'), status=$('examStatus'), frame=$('examFrame');
 let busy=false, generation=0, adminKey='', dirty=false, writes=0;
 function lock(){
   generation++; adminKey='';dirty=false; frame.removeAttribute('srcdoc'); frame.src='about:blank';
   $('unlocked').hidden=true; $('locked').hidden=false; key.value='';status.textContent='';key.focus();
 }
 form.addEventListener('submit',async event=>{
   event.preventDefault();if(busy)return;
   const secret=key.value; key.value=''; if(!secret)return;
   busy=true;submit.disabled=true;status.textContent='جارٍ التحقق من الرمز…';const current=++generation;
   const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),25000);
   try{
     const endpoint=window.SaadConfig?.API_URL;
     if(!endpoint)throw Error('لم يتم إعداد رابط الخادم.');
     const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'examPlannerOpen',adminKey:secret}),cache:'no-store',credentials:'omit',signal:controller.signal});
     const data=await response.json();
     if(!response.ok||!data.ok)throw Error(data.error==='إجراء غير معروف'?'المنظّم غير مفعّل في خادم المدرسة بعد.':data.error||'تعذر التحقق من الرمز.');
     if(typeof data.html!=='string'||!data.html.includes('id="emApply"'))throw Error('لم يكتمل تثبيت ملف المنظّم في الخادم.');
     if(current!==generation)return;
     adminKey=secret;dirty=false;frame.removeAttribute('src');frame.srcdoc=data.html;
     $('locked').hidden=true;$('unlocked').hidden=false;status.textContent='';
   }catch(e){if(current===generation)status.textContent=e.name==='AbortError'?'انتهت مهلة الاتصال؛ أعد المحاولة.':e.message;}
   finally{clearTimeout(timer);busy=false;submit.disabled=false;}
 });
 $('examLock').addEventListener('click',()=>{if(writes){alert('جارٍ حفظ التغييرات. انتظر تأكيد الحفظ قبل القفل.');return;}if(!dirty||confirm('توجد تغييرات غير محفوظة. هل تريد إغلاق المنظّم دون حفظها؟'))lock();});
 window.addEventListener('pagehide',()=>{generation++;adminKey='';dirty=false;frame.removeAttribute('srcdoc');frame.src='about:blank';$('unlocked').hidden=true;$('locked').hidden=false;key.value='';});
 window.addEventListener('beforeunload',e=>{if(dirty||writes){e.preventDefault();e.returnValue='';}});
 window.addEventListener('message',async e=>{
  if(e.source!==frame.contentWindow||e.origin!=='null'||!adminKey||$('unlocked').hidden)return;
  const m=e.data;if(m?.type==='saad-exam-dirty'){dirty=m.dirty===true;return;}
  if(m?.type!=='saad-exam-request'||!Number.isSafeInteger(m.id)||!['load','save'].includes(m.action))return;
  const current=generation,write=m.action==='save';if(write)writes++;
  const reply=data=>{if(current===generation&&adminKey)frame.contentWindow.postMessage({type:'saad-exam-response',id:m.id,...data},'*');};
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
  try{const endpoint=window.SaadConfig?.API_URL;if(!endpoint)throw Error('رابط الخادم غير متاح');
   const payload=write?{action:'examPlannerSave',adminKey,revision:m.revision,state:m.state}:{action:'examPlannerLoad',adminKey};
   const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload),cache:'no-store',credentials:'omit',signal:controller.signal});
   const d=await response.json();if(!response.ok||!d.ok)throw Error(d.error||'تعذر الحفظ أو الاسترجاع');reply({ok:true,revision:d.revision,state:d.state,updated:d.updated});
  }catch(error){reply({ok:false,error:error.name==='AbortError'?'انتهت مهلة الاتصال؛ استرجع آخر نسخة قبل إعادة المحاولة.':error.message});}finally{clearTimeout(timer);if(write)writes--;}
 });
 window.addEventListener('pageshow',e=>{if(e.persisted)lock();});
})();
