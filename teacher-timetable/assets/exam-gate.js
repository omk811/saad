'use strict';
(() => {
 const $=id=>document.getElementById(id);
 const form=$('examLogin'), key=$('examKey'), submit=$('examSubmit'), status=$('examStatus'), frame=$('examFrame');
 let busy=false, generation=0;
 function lock(){
   generation++; frame.removeAttribute('srcdoc'); frame.src='about:blank';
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
     frame.removeAttribute('src');frame.srcdoc=data.html;
     $('locked').hidden=true;$('unlocked').hidden=false;status.textContent='';
   }catch(e){if(current===generation)status.textContent=e.name==='AbortError'?'انتهت مهلة الاتصال؛ أعد المحاولة.':e.message;}
   finally{clearTimeout(timer);busy=false;submit.disabled=false;}
 });
 $('examLock').addEventListener('click',()=>{if(confirm('سيُقفل المنظّم وتُمسح المسودة الحالية من الذاكرة. هل تريد المتابعة؟'))lock();});
 window.addEventListener('pagehide',()=>{generation++;frame.removeAttribute('srcdoc');frame.src='about:blank';$('unlocked').hidden=true;$('locked').hidden=false;key.value='';});
 window.addEventListener('pageshow',e=>{if(e.persisted)lock();});
})();
