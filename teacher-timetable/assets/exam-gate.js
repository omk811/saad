/* بوابة منظّم المراقبة — جلسة مشرف وإطار خاص معزول */
'use strict';
(() => {
 const $=id=>document.getElementById(id);
 const form=$('examLogin'),mode=$('examLoginMode'),username=$('examUsername'),key=$('examKey'),submit=$('examSubmit'),status=$('examStatus'),frame=$('examFrame');
 let busy=false,generation=0,auth=null,principal=null,meta=null,dirty=false,writes=0,idleGuard=null;
 function toast(message){const box=$('examToast');box.textContent=message;box.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>box.hidden=true,6500);}
 function renderMeta(){
   const el=$('examMeta');if(!el)return;
   if(auth?.legacy){el.textContent='الخادم القديم — حدّث Apps Script لتفعيل المشرفين والاعتماد والتدقيق';$('examApprove').hidden=true;return;}
   if(!meta){el.textContent='لا توجد نسخة محفوظة بعد';}
   else{
     const state=meta.status==='approved'?'معتمدة':'مسودة';
     el.textContent='الإصدار '+meta.revision+' · '+state+(meta.updatedAt?' · آخر حفظ '+meta.updatedAt:'')+(meta.savedBy?' بواسطة '+meta.savedBy:'')+(meta.status==='approved'&&meta.approvedBy?' · اعتمدها '+meta.approvedBy+' في '+meta.approvedAt:'');
   }
   $('examApprove').hidden=!SaadAdmin.canEdit(principal,'exam')||!meta?.revision||meta.status==='approved';
 }
 function syncMode(){
   const owner=mode.value==='owner';
   $('examUsernameWrap').hidden=owner;
   $('examKeyLabel').textContent=owner?'رمز المالك الإداري':'الرمز الشخصي';
 }
 mode.addEventListener('change',syncMode);syncMode();
 async function lock(manual){
   const oldAuth=auth;
   generation++;auth=null;principal=null;meta=null;dirty=false;
   if(idleGuard)idleGuard.stop();idleGuard=null;
   frame.removeAttribute('srcdoc');frame.src='about:blank';
   $('unlocked').hidden=true;$('locked').hidden=false;key.value='';status.textContent=manual?'قُفل المنظّم وأُنهيت الجلسة.':'';key.focus();
   if(oldAuth&&!oldAuth.legacy){try{await SaadAdmin.request(window.SaadConfig.API_URL,{action:'adminLogout',sessionToken:oldAuth.sessionToken});}catch(_){}}
 }
 form.addEventListener('submit',async event=>{
   event.preventDefault();if(busy)return;
   const secret=key.value;key.value='';if(!secret)return;
   busy=true;submit.disabled=true;status.textContent='جارٍ التحقق من بيانات الدخول…';const current=++generation;
   try{
     const endpoint=window.SaadConfig?.API_URL;if(!endpoint)throw Error('لم يتم إعداد رابط الخادم.');
     auth=await SaadAdmin.login(endpoint,mode.value,username.value.trim(),secret,'examPlannerOpen');
     principal=auth.principal;
     const data=await SaadAdmin.request(endpoint,{action:'examPlannerOpen',...SaadAdmin.authFields(auth)});
     if(typeof data.html!=='string'||!data.html.includes('id="emApply"'))throw Error('لم يكتمل تثبيت ملف المنظّم الخاص في الخادم.');
     if(current!==generation)return;
     if(data.principal)principal=data.principal;
     meta=data.examMeta||null;dirty=false;
     $('examPrincipal').textContent=principal.displayName+' · '+(SaadAdmin.roleLabels[principal.role]||principal.role);
     frame.removeAttribute('src');frame.srcdoc=data.html;
     $('locked').hidden=true;$('unlocked').hidden=false;status.textContent='';renderMeta();
     idleGuard=SaadAdmin.idle({onWarn:()=>toast('سيُقفل المنظّم بعد دقيقتين من الخمول. احفظ عملك أو حرّك المؤشر للاستمرار.'),onLock:()=>lock(true)});
     if(auth.legacy)toast('أنت على الخادم القديم. حدّث Code.gs في Apps Script لتفعيل المشرفين والاعتماد والتدقيق.');
   }catch(e){if(current===generation){auth=null;principal=null;status.textContent=e.message;}}
   finally{busy=false;submit.disabled=false;}
 });
 $('examLock').addEventListener('click',()=>{if(writes){toast('جارٍ حفظ التغييرات. انتظر تأكيد الحفظ قبل القفل.');return;}if(!dirty||confirm('توجد تغييرات غير محفوظة. هل تريد إغلاق المنظّم دون حفظها؟'))lock(true);});
 $('examApprove').addEventListener('click',async()=>{
   if(!meta?.revision||busy)return;
   if(dirty){toast('احفظ التغييرات أولًا، ثم اعتمد النسخة المحفوظة.');return;}
   if(!confirm('اعتماد الإصدار '+meta.revision+' من منظّم المراقبة؟ أي حفظ لاحق سيعيد الحالة إلى مسودة.'))return;
   busy=true;
   try{
     const data=await SaadAdmin.request(window.SaadConfig.API_URL,{action:'examPlannerApprove',revision:meta.revision,...SaadAdmin.authFields(auth)});
     meta=data.examMeta;renderMeta();toast('اعتُمد الإصدار '+meta.revision+'.');
   }catch(e){toast(e.message);}
   finally{busy=false;}
 });
 window.addEventListener('pagehide',()=>{generation++;auth=null;principal=null;dirty=false;if(idleGuard)idleGuard.stop();frame.removeAttribute('srcdoc');frame.src='about:blank';$('unlocked').hidden=true;$('locked').hidden=false;key.value='';});
 window.addEventListener('beforeunload',e=>{if(dirty||writes){e.preventDefault();e.returnValue='';}});
 window.addEventListener('message',async e=>{
   if(e.source!==frame.contentWindow||e.origin!=='null'||!auth||$('unlocked').hidden)return;
   const m=e.data;
   if(m?.type==='saad-exam-dirty'){dirty=m.dirty===true;return;}
   if(m?.type!=='saad-exam-request'||!Number.isSafeInteger(m.id)||!['load','save'].includes(m.action))return;
   const current=generation,write=m.action==='save';
   const reply=data=>{if(current===generation&&auth)frame.contentWindow.postMessage({type:'saad-exam-response',id:m.id,...data},'*');};
   if(write&&!SaadAdmin.canEdit(principal,'exam')){reply({ok:false,error:'حسابك للعرض فقط ولا يمكنه حفظ منظّم المراقبة.'});return;}
   if(write)writes++;
   try{
     const endpoint=window.SaadConfig?.API_URL;if(!endpoint)throw Error('رابط الخادم غير متاح');
     const payload=write?{action:'examPlannerSave',revision:m.revision,state:m.state,...SaadAdmin.authFields(auth)}:{action:'examPlannerLoad',...SaadAdmin.authFields(auth)};
     const data=await SaadAdmin.request(endpoint,payload);
     if(data.examMeta){meta=data.examMeta;renderMeta();}
     if(write)dirty=false;
     reply({ok:true,revision:data.revision,state:data.state,updated:data.updated});
   }catch(error){reply({ok:false,error:error.message});}
   finally{if(write)writes--;}
 });
 window.addEventListener('pageshow',e=>{if(e.persisted)lock(false);});
})();
