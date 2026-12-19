/* بوابة سعد — جلسة المشرفين دون حفظ الأسرار محليًا */
'use strict';
window.SaadAdmin=(()=>{
  const roleLabels={owner:'مالك',editor:'مشرف محرر',viewer:'مشرف عرض فقط'};
  const scopeLabels={reserve:'الاحتياط',exam:'المراقبة',users:'المستخدمون',audit:'التدقيق'};
  async function request(endpoint,payload){
    const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload),cache:'no-store',credentials:'omit'});
    const raw=await response.text();let data;
    try{data=JSON.parse(raw);}catch(_){throw Error('الخادم أعاد صفحة HTML بدل بيانات JSON. راجع نشر Apps Script.');}
    if(!response.ok||!data.ok)throw Error(data.error||'تعذر الاتصال بالخادم');
    return data;
  }
  function authFields(auth){
    if(!auth)return{};
    if(auth.sessionToken)return{sessionToken:auth.sessionToken};
    if(auth.legacyKey)return{adminKey:auth.legacyKey};
    return{};
  }
  async function login(endpoint,mode,username,password,legacyAction){
    try{
      const data=await request(endpoint,mode==='owner'?{action:'adminLogin',mode:'owner',adminKey:password}:{action:'adminLogin',mode:'supervisor',username,password});
      return{sessionToken:data.sessionToken,principal:data.principal,expiresIn:data.expiresIn,legacy:false};
    }catch(error){
      if(mode==='owner'&&/إجراء غير معروف/.test(error.message)&&legacyAction){
        return{legacyKey:password,principal:{username:'owner',displayName:'المالك',role:'owner',scopes:['reserve','exam','users','audit']},legacy:true};
      }
      if(mode!=='owner'&&/إجراء غير معروف/.test(error.message))throw Error('حسابات المشرفين الفردية تحتاج تحديث Code.gs في Apps Script أولًا. يمكن للمالك الدخول بالرمز القائم حتى التحديث.');
      throw error;
    }
  }
  function canEdit(principal,service){
    if(!principal)return false;
    if(principal.role==='owner')return true;
    return principal.role==='editor'&&Array.isArray(principal.scopes)&&principal.scopes.includes(service);
  }
  function idle({warnAfter=13*60*1000,lockAfter=15*60*1000,onWarn,onLock}){
    let warnTimer,lockTimer,stopped=false;
    const clear=()=>{clearTimeout(warnTimer);clearTimeout(lockTimer);};
    const arm=()=>{
      if(stopped)return;clear();
      warnTimer=setTimeout(()=>onWarn&&onWarn(),warnAfter);
      lockTimer=setTimeout(()=>{stop();onLock&&onLock();},lockAfter);
    };
    const events=['pointerdown','keydown','touchstart'];
    events.forEach(name=>window.addEventListener(name,arm,{passive:true}));
    function stop(){stopped=true;clear();events.forEach(name=>window.removeEventListener(name,arm));}
    arm();return{stop,reset:arm};
  }
  function csvCell(value){
    let text=String(value??'');
    if(/^[=+\-@]/.test(text))text="'"+text;
    return '"'+text.replace(/"/g,'""')+'"';
  }
  function downloadCsv(filename,rows){
    const text='\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return{roleLabels,scopeLabels,request,authFields,login,canEdit,idle,downloadCsv};
})();
