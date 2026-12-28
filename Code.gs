/* معرّفات الجداول محفوظة في Script Properties ولا تُنشر في المستودع العام */
function getScriptPropRequired_(name, label){
  const value=String(PropertiesService.getScriptProperties().getProperty(name)||'').trim();
  if(!value)throw Error('يلزم إعداد الخاصية '+name+' ('+label+') في خصائص السكريبت.');
  return value;
}
function getMainSpreadsheetId_(){return getScriptPropRequired_('SPREADSHEET_ID','ملف الجداول والاحتياط')}
function getStudentsSpreadsheetId_(){return getScriptPropRequired_('STUDENTS_PRIVATE_SPREADSHEET_ID','ملف سجل الطلاب الخاص')}
function configureSpreadsheetIds(mainId,studentsId){
  if(!mainId||!studentsId)throw Error('مرّر معرّف ملف الجداول ثم معرّف ملف الطلاب الخاص.');
  PropertiesService.getScriptProperties().setProperties({
    SPREADSHEET_ID:String(mainId).trim(),
    STUDENTS_PRIVATE_SPREADSHEET_ID:String(studentsId).trim()
  });
  return 'تم حفظ معرّفات جداول البيانات في خصائص السكريبت بنجاح.';
}
const TZ='Asia/Muscat';
const SH={teachers:'المعلمون',records:'سجل الاحتياط',timetable:'الجدول الأسبوعي',rules:'قواعد التوزيع',cycles:'دورات الاحتياط',settings:'إعدادات النظام'};
function out(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON)}
function ss(){return SpreadsheetApp.openById(getMainSpreadsheetId_())}
function sheet(n){const s=ss().getSheetByName(n);if(!s)throw Error('الورقة غير موجودة: '+n);return s}
function doGet(e){
  try{
    const a=(e.parameter.action||'bootstrap');
    if(a==='attendance')return attendancePage_();
    if(a==='readinessPublic')return out({ok:true,...readinessPublic_(e.parameter)});
    if(a==='schoolChangesPublic')return out({ok:true,...schoolChangesPublic_(e.parameter)});
    if(a==='ping')return out({ok:true,version:'20261219-admin1',attendancePinRequired:true});
    if(a==='subjects')return out({ok:true,subjects:getSubjects()});
    if(a==='now')return out({ok:true,...serverNow()});
    if(a==='teachers'||a==='timetable'||a==='records'||a==='bootstrap'){
      return out({ok:false,error:'الوصول إلى حصص الاحتياط يتطلب تسجيل دخول الإدارة'});
    }
    return out({ok:false,error:'إجراء غير معروف'});
  }catch(x){return out({ok:false,error:x.message})}
}
function doPost(e){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    const d=JSON.parse(e.postData.contents||'{}');let r;
    if(d.action==='adminLogin'){r=adminLogin_(d);}
    else if(d.action==='adminLogout'){r=adminLogout_(d);}
    else if(d.action==='adminMe'){const p=authenticateAdmin_(d,null,'view','adminMe');r={principal:publicPrincipal_(p)};}
    else if(d.action==='adminUsersList'){const p=authenticateAdmin_(d,'users','edit','adminUsersList');r={users:adminUsersList_()};}
    else if(d.action==='adminUserSave'){const p=authenticateAdmin_(d,'users','edit','adminUserSave');r=adminUserSave_(d,p);}
    else if(d.action==='adminUserDelete'){const p=authenticateAdmin_(d,'users','edit','adminUserDelete');r=adminUserDelete_(d,p);}
    else if(d.action==='adminAuditList'){const p=authenticateAdmin_(d,'audit','view','adminAuditList');r={audit:adminAuditList_(d)};}
    else if(d.action==='examPlannerOpen'){const p=authenticateAdmin_(d,'exam','view','examPlannerOpen');const meta=examPlannerMeta_();auditAdmin_(p,'exam','فتح المنظّم',String(meta.revision||''),'فتح بوابة منظّم المراقبة','ناجح');return out({ok:true,html:HtmlService.createHtmlOutputFromFile('ExamPlanner').getContent(),principal:publicPrincipal_(p),examMeta:meta});}
    else if(d.action==='examPlannerLoad'){const p=authenticateAdmin_(d,'exam','view','examPlannerLoad');r={...examPlannerLoad_(),principal:publicPrincipal_(p)};}
    else if(d.action==='examPlannerSave'){const p=authenticateAdmin_(d,'exam','edit','examPlannerSave');r={...examPlannerSave_(d,p),principal:publicPrincipal_(p)};}
    else if(d.action==='examPlannerApprove'){const p=authenticateAdmin_(d,'exam','edit','examPlannerApprove');r={...examPlannerApprove_(d,p),principal:publicPrincipal_(p)};}
    else if(d.action==='reserveBootstrap'){const p=authenticateAdmin_(d,'reserve','view','reserveBootstrap');r={teachers:getTeachers(),timetable:getTimetable(),records:getRecords(),cycles:getCycles(),serverNow:serverNow(),principal:publicPrincipal_(p),reserveRevisions:reserveRevisions_()};}
    else if(d.action==='saveDay'){const p=authenticateAdmin_(d,'reserve','edit','saveDay');r={...saveDay(d,p),principal:publicPrincipal_(p)};}
    else if(d.action==='saveSubject'){verifySubjectAdmin_(d);r=saveSubject(d);}
    else if(d.action==='saveSubjectAll'){verifySubjectAdmin_(d);r=saveSubjectAll(d);}
    else if(d.action==='studentsQuery'){verifyStudentAdmin_(d);r=studentsQuery_(d);}
    else if(d.action==='studentUpdate'){verifyStudentAdmin_(d);r=studentUpdate_(d);}
    else if(d.action==='studentsImport'){verifyStudentAdmin_(d);r=studentsImport_(d);}
    else if(d.action==='guardianVisitSave'){verifyStudentAdmin_(d);r=guardianVisitSave_(d);}
    else if(d.action==='guardianVisitRecent'){verifyStudentAdmin_(d);r=guardianVisitRecent_(d);}
    else if(d.action==='updateTeacher'){const p=authenticateAdmin_(d,'reserve','edit','updateTeacher');r={...updateTeacher(d),principal:publicPrincipal_(p)};auditAdmin_(p,'reserve','تعديل معلم/نصاب',String(d.name||''),'نصاب تدريسي: '+String(d.base),'ناجح');}
    else if(d.action==='readinessPublish'){verifySubjectAdmin_(d);r=readinessPublish_(d);}
    else if(d.action==='readinessWithdraw'){verifySubjectAdmin_(d);r=readinessWithdraw_(d);}
    else if(d.action==='schoolTodaySwapOptions'){r=schoolTodaySwapOptions_(d);}
    else if(d.action==='schoolTodaySwapPublish'){r=schoolTodaySwapPublish_(d);}
    else if(d.action==='schoolPreviewSwap'){verifySubjectAdmin_(d);r=schoolPreviewSwap_(d);}
    else if(d.action==='schoolPublishChange'){verifySubjectAdmin_(d);r=schoolPublishChange_(d);}
    else if(d.action==='schoolMeetingCheck'){verifySubjectAdmin_(d);r=schoolMeetingCheck_(d);}
    else if(d.action==='schoolProgress'){verifySubjectAdmin_(d);r=schoolProgress_(d);}
    else if(d.action==='startCycle'){const p=authenticateAdmin_(d,'reserve','edit','startCycle');r={...startCycle(d),principal:publicPrincipal_(p)};auditAdmin_(p,'reserve','بدء دورة احتياط','','بدء دورة جديدة','ناجح');}
    else throw Error('إجراء غير معروف');
    SpreadsheetApp.flush();return out({ok:true,...r});
  }catch(x){return out({ok:false,error:x.message})}
  finally{lock.releaseLock()}
}

/* حسابات المشرفين والصلاحيات والتدقيق — لا تُحفظ الرموز صريحة أبدًا */
const ADMIN_USERS_TAB_='المشرفون';
const ADMIN_AUDIT_TAB_='سجل التدقيق الإداري';
const RESERVE_REVISIONS_TAB_='إصدارات الاحتياط';
const EXAM_APPROVAL_TAB_='اعتماد المراقبة';
const ADMIN_SESSION_TTL_=1800;
function adminNow_(){return Utilities.formatDate(new Date(),TZ,'yyyy-MM-dd HH:mm:ss')}
function adminSheet_(name,headers){
  const book=ss();let tab=book.getSheetByName(name);
  if(!tab){tab=book.insertSheet(name);tab.getRange(1,1,1,headers.length).setValues([headers]);if(tab.setFrozenRows)tab.setFrozenRows(1);return tab;}
  if(String(tab.getRange(1,1).getValue()||'')!==headers[0])throw Error('توجد ورقة بالاسم «'+name+'» ذات بنية مختلفة؛ لم تُمس بياناتها.');
  return tab;
}
function adminRows_(tab){const last=tab.getLastRow();if(last<=1)return[];return tab.getRange(2,1,last-1,tab.getMaxColumns?Math.min(tab.getMaxColumns(),12):12).getValues();}
function appendAdminRow_(tab,row){tab.getRange(tab.getLastRow()+1,1,1,row.length).setValues([row]);}
function sha256Hex_(value){
  const bytes=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(value||''),Utilities.Charset.UTF_8);
  return bytes.map(b=>('0'+(b&255).toString(16)).slice(-2)).join('');
}
function passwordHash_(salt,password){
  let value=String(salt)+':'+String(password);
  for(let i=0;i<1000;i++)value=sha256Hex_(value+':'+salt);
  return value;
}
function constantTextEqual_(a,b){
  a=String(a||'');b=String(b||'');let diff=a.length^b.length;
  for(let i=0;i<Math.max(a.length,b.length);i++)diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);
  return diff===0;
}
function cleanAdminText_(value,max){return String(value||'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max||120);}
function auditAdmin_(principal,service,action,target,summary,result){
  try{
    const tab=adminSheet_(ADMIN_AUDIT_TAB_,['الوقت','المشرف','اسم المستخدم','الدور','الخدمة','الإجراء','المستهدف','ملخص آمن','النتيجة']);
    appendAdminRow_(tab,[adminNow_(),cleanAdminText_(principal&&principal.displayName,80),cleanAdminText_(principal&&principal.username,60),cleanAdminText_(principal&&principal.role,30),cleanAdminText_(service,30),cleanAdminText_(action,80),cleanAdminText_(target,120),cleanAdminText_(summary,240),cleanAdminText_(result,40)]);
    return true;
  }catch(_){return false;}
}
function publicPrincipal_(p){return p?{username:p.username,displayName:p.displayName,role:p.role,scopes:p.scopes.slice()}:null;}
function ownerPrincipal_(){return{username:'owner',displayName:'المالك',role:'owner',scopes:['reserve','exam','users','audit']};}
function parseScopes_(value){
  const allowed=['reserve','exam','users','audit'];
  return [...new Set(String(value||'').split(',').map(x=>x.trim()).filter(x=>allowed.includes(x)))];
}
function adminUsers_(){
  const tab=adminSheet_(ADMIN_USERS_TAB_,['اسم المستخدم','الاسم الظاهر','الدور','النطاقات','الملح','تجزئة الرمز','نشط','أُنشئ','حُدّث','آخر دخول']);
  return adminRows_(tab).map((r,i)=>({row:i+2,username:String(r[0]||''),displayName:String(r[1]||''),role:String(r[2]||''),scopes:parseScopes_(r[3]),salt:String(r[4]||''),hash:String(r[5]||''),active:String(r[6])==='نعم'||r[6]===true,createdAt:String(r[7]||''),updatedAt:String(r[8]||''),lastLogin:String(r[9]||'')})).filter(u=>u.username);
}
function principalFromUser_(u){return{username:u.username,displayName:u.displayName||u.username,role:u.role,scopes:u.role==='owner'?['reserve','exam','users','audit']:u.scopes};}
function canAdmin_(p,service,level){
  if(!p)return false;
  if(p.role==='owner')return true;
  if(!service)return true;
  if(service==='users'||service==='audit')return false;
  if(!p.scopes.includes(service))return false;
  return level==='view'||p.role==='editor';
}
function sessionPrincipal_(token){
  if(!token)return null;
  const cache=CacheService.getScriptCache();
  const raw=cache.get('saad_admin_session_'+sha256Hex_(token));
  if(!raw)return null;
  let data;try{data=JSON.parse(raw);}catch(_){return null;}
  if(!data||Number(data.expires)<=Date.now()){cache.remove('saad_admin_session_'+sha256Hex_(token));return null;}
  if(data.username==='owner')return ownerPrincipal_();
  const user=adminUsers_().find(u=>u.username===data.username&&u.active);
  return user?principalFromUser_(user):null;
}
function authenticateAdmin_(d,service,level,action){
  let principal=null;
  if(d&&d.sessionToken)principal=sessionPrincipal_(String(d.sessionToken));
  else if(d&&d.adminKey){verifySubjectAdmin_(d);principal=ownerPrincipal_();}
  if(!principal)throw Error('انتهت جلسة المشرف أو لم يتم تسجيل الدخول. سجّل الدخول مجددًا.');
  if(!canAdmin_(principal,service,level)){
    auditAdmin_(principal,service||'admin','رفض صلاحية',action||'','حاول تنفيذ إجراء خارج صلاحياته','مرفوض');
    throw Error('ليست لديك صلاحية تنفيذ هذا الإجراء.');
  }
  return principal;
}
function createAdminSession_(principal){
  const token=Utilities.getUuid()+'-'+Utilities.getUuid();
  CacheService.getScriptCache().put('saad_admin_session_'+sha256Hex_(token),JSON.stringify({username:principal.username,expires:Date.now()+ADMIN_SESSION_TTL_*1000}),ADMIN_SESSION_TTL_);
  return token;
}
function adminLogin_(d){
  if(d.mode==='owner'||d.adminKey){
    try{verifySubjectAdmin_(d);}catch(e){auditAdmin_({username:'owner',displayName:'المالك',role:'owner'},'admin','دخول مالك فاشل','','رمز مالك غير مقبول','فاشل');throw e;}
    const principal=ownerPrincipal_();const token=createAdminSession_(principal);
    auditAdmin_(principal,'admin','دخول مالك','','دخول ناجح بالرمز الإداري القائم','ناجح');
    return{sessionToken:token,principal:publicPrincipal_(principal),expiresIn:ADMIN_SESSION_TTL_};
  }
  const username=cleanAdminText_(d.username,60),password=String(d.password||'');
  const cache=CacheService.getScriptCache(),failKey='saad_admin_login_fail_'+sha256Hex_(username.toLowerCase());
  const attempts=Number(cache.get(failKey)||0);
  if(attempts>=8)throw Error('تم تجاوز عدد محاولات الدخول مؤقتًا. انتظر 10 دقائق ثم أعد المحاولة.');
  const user=adminUsers_().find(u=>u.username===username);
  const ok=!!user&&user.active&&password.length>=10&&constantTextEqual_(passwordHash_(user.salt,password),user.hash);
  if(!ok){
    cache.put(failKey,String(attempts+1),600);
    auditAdmin_({username:username||'غير معروف',displayName:username||'غير معروف',role:''},'admin','دخول مشرف فاشل',username,'بيانات دخول غير مقبولة','فاشل');
    throw Error('اسم المستخدم أو الرمز الشخصي غير صحيح، أو الحساب معطّل.');
  }
  cache.remove(failKey);
  const tab=adminSheet_(ADMIN_USERS_TAB_,['اسم المستخدم','الاسم الظاهر','الدور','النطاقات','الملح','تجزئة الرمز','نشط','أُنشئ','حُدّث','آخر دخول']);
  tab.getRange(user.row,10).setValue(adminNow_());
  const principal=principalFromUser_(user),token=createAdminSession_(principal);
  auditAdmin_(principal,'admin','دخول مشرف','','دخول ناجح بحساب فردي','ناجح');
  return{sessionToken:token,principal:publicPrincipal_(principal),expiresIn:ADMIN_SESSION_TTL_};
}
function adminLogout_(d){
  let principal=null;
  try{principal=d&&d.sessionToken?sessionPrincipal_(String(d.sessionToken)):null;}catch(_){}
  if(d&&d.sessionToken)CacheService.getScriptCache().remove('saad_admin_session_'+sha256Hex_(String(d.sessionToken)));
  if(principal)auditAdmin_(principal,'admin','قفل/خروج','','أنهى جلسة المشرف','ناجح');
  return{loggedOut:true};
}
function adminUsersList_(){
  return adminUsers_().map(u=>({username:u.username,displayName:u.displayName,role:u.role,scopes:u.scopes,active:u.active,createdAt:u.createdAt,updatedAt:u.updatedAt,lastLogin:u.lastLogin}));
}
function validateAdminUserInput_(d,isNew){
  const username=cleanAdminText_(d.username,60),displayName=cleanAdminText_(d.displayName,80),role=String(d.role||'');
  if(!/^[A-Za-z0-9_.\-\u0600-\u06FF]{3,60}$/.test(username))throw Error('اسم المستخدم يجب أن يكون 3 أحرف فأكثر دون مسافات.');
  if(username==='owner')throw Error('اسم المستخدم owner محجوز للمالك.');
  if(!displayName)throw Error('الاسم الظاهر مطلوب.');
  if(!['owner','editor','viewer'].includes(role))throw Error('اختر دورًا صحيحًا.');
  let scopes=Array.isArray(d.scopes)?parseScopes_(d.scopes.join(',')):parseScopes_(d.scopes);
  if(role==='owner')scopes=['reserve','exam','users','audit'];
  else scopes=scopes.filter(x=>x==='reserve'||x==='exam');
  if(role!=='owner'&&!scopes.length)throw Error('اختر نطاق خدمة واحدًا على الأقل.');
  const password=String(d.password||'');
  if((isNew||password)&&password.length<10)throw Error('الرمز الشخصي يجب ألا يقل عن 10 أحرف.');
  return{username,displayName,role,scopes,active:d.active!==false,password};
}
function adminUserSave_(d,principal){
  const users=adminUsers_(),existing=users.find(u=>u.username===cleanAdminText_(d.username,60));
  const input=validateAdminUserInput_(d,!existing);
  if(existing&&existing.role==='owner'&&existing.active&&(input.role!=='owner'||!input.active)){
    const otherOwners=users.filter(u=>u.username!==existing.username&&u.role==='owner'&&u.active).length;
    if(!otherOwners)throw Error('لا يمكن تعطيل أو تخفيض آخر حساب مالك نشط.');
  }
  const tab=adminSheet_(ADMIN_USERS_TAB_,['اسم المستخدم','الاسم الظاهر','الدور','النطاقات','الملح','تجزئة الرمز','نشط','أُنشئ','حُدّث','آخر دخول']);
  const now=adminNow_();
  if(existing){
    const salt=input.password?Utilities.getUuid():existing.salt;
    const hash=input.password?passwordHash_(salt,input.password):existing.hash;
    tab.getRange(existing.row,1,1,10).setValues([[input.username,input.displayName,input.role,input.scopes.join(','),salt,hash,input.active?'نعم':'لا',existing.createdAt||now,now,existing.lastLogin||'']]);
    auditAdmin_(principal,'users',input.password?'إعادة تعيين رمز مشرف':(input.active?'تعديل حساب مشرف':'تعطيل حساب مشرف'),input.username,'الدور: '+input.role+'؛ النطاقات: '+input.scopes.join(', '),'ناجح');
  }else{
    const salt=Utilities.getUuid();
    appendAdminRow_(tab,[input.username,input.displayName,input.role,input.scopes.join(','),salt,passwordHash_(salt,input.password),input.active?'نعم':'لا',now,now,'']);
    auditAdmin_(principal,'users','إنشاء حساب مشرف',input.username,'الدور: '+input.role+'؛ النطاقات: '+input.scopes.join(', '),'ناجح');
  }
  return{users:adminUsersList_()};
}
function adminUserDelete_(d,principal){
  const username=cleanAdminText_(d.username,60),users=adminUsers_(),existing=users.find(u=>u.username===username);
  if(!existing)throw Error('حساب المشرف غير موجود.');
  if(existing.role==='owner'&&existing.active&&!users.some(u=>u.username!==username&&u.role==='owner'&&u.active))throw Error('لا يمكن حذف آخر حساب مالك نشط.');
  const tab=adminSheet_(ADMIN_USERS_TAB_,['اسم المستخدم','الاسم الظاهر','الدور','النطاقات','الملح','تجزئة الرمز','نشط','أُنشئ','حُدّث','آخر دخول']);
  tab.deleteRow(existing.row);
  auditAdmin_(principal,'users','حذف حساب مشرف',username,'حذف حساب المشرف','ناجح');
  return{users:adminUsersList_()};
}
function adminAuditList_(d){
  const tab=adminSheet_(ADMIN_AUDIT_TAB_,['الوقت','المشرف','اسم المستخدم','الدور','الخدمة','الإجراء','المستهدف','ملخص آمن','النتيجة']);
  const service=cleanAdminText_(d.service,30),query=cleanAdminText_(d.query,80).toLowerCase(),date=cleanAdminText_(d.date,10);
  return adminRows_(tab).map(r=>({time:String(r[0]||''),displayName:String(r[1]||''),username:String(r[2]||''),role:String(r[3]||''),service:String(r[4]||''),action:String(r[5]||''),target:String(r[6]||''),summary:String(r[7]||''),result:String(r[8]||'')}))
    .filter(x=>(!service||x.service===service)&&(!date||x.time.startsWith(date))&&(!query||JSON.stringify(x).toLowerCase().includes(query)))
    .slice(-500).reverse();
}
function reserveRevisionRows_(){
  const tab=adminSheet_(RESERVE_REVISIONS_TAB_,['التاريخ','الإصدار','آخر حفظ','حفظ بواسطة','عدد الحصص']);
  return{tab,rows:adminRows_(tab).map((r,i)=>({row:i+2,date:fmt(r[0]),revision:Number(r[1])||0,updatedAt:String(r[2]||''),updatedBy:String(r[3]||''),count:Number(r[4])||0})).filter(x=>x.date)};
}
function reserveRevisions_(){
  const out={};for(const x of reserveRevisionRows_().rows)out[x.date]={revision:x.revision,updatedAt:x.updatedAt,updatedBy:x.updatedBy,count:x.count};return out;
}
function reserveRevisionFor_(date){
  return reserveRevisionRows_().rows.find(x=>x.date===date)||{date,revision:0,updatedAt:'',updatedBy:'',count:0};
}
function bumpReserveRevision_(date,principal,count){
  const data=reserveRevisionRows_(),existing=data.rows.find(x=>x.date===date),revision=(existing?existing.revision:0)+1,now=adminNow_(),by=principal?principal.displayName:'المالك';
  const row=[date,revision,now,by,count];
  if(existing)data.tab.getRange(existing.row,1,1,5).setValues([row]);else appendAdminRow_(data.tab,row);
  return{revision,updatedAt:now,updatedBy:by,count};
}

function serverNow(){const n=new Date(),date=Utilities.formatDate(n,TZ,'yyyy-MM-dd'),dow=+Utilities.formatDate(n,TZ,'u');const days={1:'الإثنين',2:'الثلاثاء',3:'الأربعاء',4:'الخميس',5:'الجمعة',6:'السبت',7:'الأحد'};return{date,day:days[dow],time:Utilities.formatDate(n,TZ,'HH:mm:ss'),timezone:TZ}}
function getTeachers(){
  const rows=sheet(SH.teachers).getDataRange().getValues();
  return rows.slice(1).filter(r=>r[0]).map(r=>{
    const name=String(r[0]),base=Number(r[1])||0;
    const extra=r[2]!==''&&Number.isFinite(Number(r[2]))&&Number(r[2])>=0?Number(r[2]):(RESERVE_ADMIN_LOAD_[name]||0);
    const reserveCount=Number(r[9])||0;
    const eligible=String(r[7]||'نعم')!=='لا'&&!FULL_RESERVE_EXCLUSIONS_.includes(name);
    return {name,base,extra,reserveCount,currentLoad:base+extra+reserveCount,
      remaining:eligible?Math.max(0,reserveLimit_({name,base,extra})-reserveCount):0,lastReserve:fmt(r[5]),
      status:String(r[6]||''),eligible,scheduleName:String(r[8]||name)};
  });
}
function getTimetable(){const v=sheet(SH.timetable).getDataRange().getValues();return v.slice(1).filter(r=>r[0]&&r[1]).map(r=>({teacher:String(r[0]),day:String(r[1]),periods:Object.fromEntries([1,2,3,4,5,6,7,8].map((p,i)=>[p,String(r[i+2]||'')])),dailyCount:+r[10]||0}))}
function fmt(v){return v instanceof Date?Utilities.formatDate(v,TZ,'yyyy-MM-dd'):String(v||'')}
function getRecords(){const v=sheet(SH.records).getDataRange().getValues();return v.slice(1).filter(r=>r[0]).map(r=>({id:String(r[0]),date:fmt(r[1]),day:String(r[2]),absent:String(r[3]),period:+r[4],reserve:String(r[5]||''),className:String(r[6]||''),approvedAt:fmt(r[7]),notes:String(r[8]||'')}))}
function getCycles(){const s=ss().getSheetByName(SH.cycles);if(!s)return[];const v=s.getDataRange().getValues();return v.slice(1).filter(r=>r[0]).map(r=>({number:+r[0],start:fmt(r[1]),end:fmt(r[2]),target:+r[3]||0,done:+r[4]||0,progress:r[5],completed:+r[6]||0,status:String(r[7]||''),notes:String(r[8]||'')}))}
function updateTeacher(d){
  if(!d.name)throw Error('اسم المعلم مطلوب');
  const name=String(d.name).trim();
  const base=Number(d.base);
  if(!Number.isInteger(base)||base<0||base>25)throw Error('أدخل نصابًا تدريسيًا صحيحًا.');
  const tab=sheet(SH.teachers), rows=tab.getDataRange().getValues();
  const index=rows.findIndex((r,i)=>i>0&&String(r[0])===name);
  const eligible=!FULL_RESERVE_EXCLUSIONS_.includes(name)&&(d.eligible===undefined?index<0||rows[index][7]!=='لا':d.eligible===true);
  if(index>=0){
    tab.getRange(index+1,2).setValue(base);
    tab.getRange(index+1,8).setValue(eligible?'نعم':'لا');
    if(d.scheduleName)tab.getRange(index+1,9).setValue(d.scheduleName);
  }else{
    if(!d.create)throw Error('المعلم غير موجود');
    const row=tab.getLastRow()+1;
    const has="COUNTIF('الجدول الأسبوعي'!A:A,A"+row+")";
    const start=`IFERROR(INT(LOOKUP(2,1/('دورات الاحتياط'!$H$2:$H="نشطة"),'دورات الاحتياط'!$B$2:$B)),1)`;
    const history=`=SUMPRODUCT(N('سجل الاحتياط'!$F$2:$F=A${row}),N(IFERROR(IF(ISNUMBER('سجل الاحتياط'!$B$2:$B),INT('سجل الاحتياط'!$B$2:$B),DATEVALUE('سجل الاحتياط'!$B$2:$B)),0)>=${start}))`;
    tab.getRange(row,1,1,12).setValues([[name,base,RESERVE_ADMIN_LOAD_[name]||0,'=B'+row+'+C'+row+'+J'+row,
      '=MAX(0,L'+row+'-J'+row+')','','=IF(H'+row+'="لا","مستبعد",IF('+has+'=0,"بلا جدول معتمد",IF(D'+row+'>=25,"أكمل النصاب","متاح")))',
      eligible?'نعم':'لا',d.scheduleName||name,history,'','=IF(OR(H'+row+'="لا",'+has+'=0),0,MAX(0,25-B'+row+'-C'+row+'))']]);
  }
  SpreadsheetApp.flush();
  return {teachers:getTeachers()};
}
const FULL_RESERVE_EXCLUSIONS_=["خليل عربي","ياسر الذهلي","راشد المزروعي","عبدالله حسن","سعيد المخمري","ناصر بريك","عبدالله المقبالي"];
const RESERVE_ADMIN_LOAD_={"خليفة قناص":7,"خليفة سعيد":7,"اسماعيل البلوشي":7,"خليل اسلامية":7,"سعيد الحضرمي":7,"ابراهيم الهاشمي":0,"سالم المعمري":5,"علي المعمري":3,"خميس المزروعي":5,"علي العبري":3,"وليد الريسي":3};
function reserveLimit_(teacher){
  if(RESERVE_TRAINEES_.includes(teacher.name))return 4;
  return Math.max(0,25-teacher.base-(teacher.extra??(RESERVE_ADMIN_LOAD_[teacher.name]||0)));
}

const RESERVE_TRAINEES_=['عزام علي','محمد حمد','عبدالرحمن قاسم','أحمد العجمي'];
function reserveDailyLimit_(name,day){
  if(!RESERVE_TRAINEES_.includes(name))return 1;
  if(day==='الأربعاء')return name==='أحمد العجمي'?1:2;
  return day==='الخميس'?2:0;
}

function hardValidate(r,teachers,tt,usedBeforeDay,batchNames,absentNames){
  const teacher=teachers.find(t=>t.name===r.reserve);
  if(!teacher||!teacher.eligible||FULL_RESERVE_EXCLUSIONS_.includes(r.reserve))throw Error('معلم الاحتياط غير مؤهل: '+r.reserve);
  if(r.reserve==='عمر البلوشي'&&!['الأربعاء','الخميس'].includes(r.day))throw Error('عمر البلوشي منتدب ولا يحضر المدرسة إلا الأربعاء والخميس.');
  if(r.reserve==='خليل اسلامية'&&r.day==='الأحد')throw Error('خليل إسلامية مرتبط بالتدريب يوم الأحد.');
  if(!/^[1-7]\/[5-8]$/.test(String(r.className||'').trim())||!Number.isInteger(r.period)||r.period<1||r.period>8)throw Error('الصف والشعبة والحصة يجب أن تكون صالحة.');
  if(absentNames.has(r.reserve))throw Error('لا يمكن تكليف معلم مسجل غائبًا اليوم.');
  const row=tt.find(x=>(x.teacher===r.reserve||x.teacher===teacher.scheduleName)&&x.day===r.day);
  if(!row)throw Error('لا يوجد جدول معتمد لـ '+r.reserve);
  if(row.periods[r.period])throw Error(r.reserve+' لديه حصة أصلية في الحصة '+r.period);
  const dailyLimit=reserveDailyLimit_(r.reserve,r.day);
  const dailyCount=batchNames.get(r.reserve)||0;
  const slotKey=r.reserve+'|'+r.period;
  if(!dailyLimit||(RESERVE_TRAINEES_.includes(r.reserve)&&r.period>6))throw Error('المتدرب متاح للاحتياط الأربعاء والخميس حتى الحصة السادسة فقط.');
  if(dailyCount>=dailyLimit)throw Error('أكمل المعلم الحد اليومي للاحتياط.');
  if(batchNames.has(slotKey))throw Error('لا يجوز إسناد حصتين للمعلم في الوقت نفسه.');
  const original=Object.keys(row.periods).filter(p=>row.periods[p]).map(Number);
  const occupied=new Set(original);
  const adjacent=original.some(p=>[1,2,3].every(offset=>occupied.has(p+offset))&&(r.period===p-1||r.period===p+4));
  if(r.exceptional!==true&&(original.length>=5||adjacent||(r.period===8&&!occupied.has(7)))){
    throw Error('التكليف يحتاج إلى اعتماد استثنائي وفق شروط العبء اليومي.');
  }
  if((usedBeforeDay.get(r.reserve)||0)+dailyCount>=reserveLimit_(teacher))throw Error(r.reserve+' أكمل نصاب الدورة.');
  batchNames.set(r.reserve,dailyCount+1);
  batchNames.set(slotKey,true);
}
function saveDay(d,principal){if(!d.date||!d.day)throw Error('التاريخ واليوم مطلوبان');
 const currentRevision=reserveRevisionFor_(d.date);
 if(d.baseRevision!==undefined&&d.baseRevision!==null&&Number(d.baseRevision)!==currentRevision.revision){
   auditAdmin_(principal||ownerPrincipal_(),'reserve','تعارض حفظ يوم',d.date,'الإصدار الأساسي '+String(d.baseRevision)+' والحالي '+currentRevision.revision,'مرفوض');
   throw Error('تعارض: حفظ مشرف آخر نسخة أحدث لهذا اليوم (الإصدار '+currentRevision.revision+'). حدّث البيانات قبل الاعتماد؛ مسودتك المحلية لم تُحذف.');
 }const incoming=(d.records||[]).map(r=>({...r,date:d.date,day:d.day,period:+r.period}));const assigned=incoming.filter(r=>r.reserve);const all=getRecords(),teachers=getTeachers(),tt=getTimetable(),seen=new Map(),absentNames=new Set(incoming.map(r=>String(r.absent||'')).filter(Boolean));
 const cycle=getCycles().filter(c=>c.start<=d.date&&(!c.end||d.date<=c.end)).sort((a,b)=>b.number-a.number)[0];
 const counts=new Map();
 for(const entry of all){
   if(!entry.reserve||entry.date===d.date||(cycle&&(entry.date<cycle.start||cycle.end&&entry.date>cycle.end)))continue;
   counts.set(entry.reserve,(counts.get(entry.reserve)||0)+1);
 }
 assigned.forEach(r=>hardValidate(r,teachers,tt,counts,seen,absentNames));const s=sheet(SH.records),v=s.getDataRange().getValues();s.getRange('G:G').setNumberFormat('@');for(let i=v.length-1;i>=1;i--)if(fmt(v[i][1])===d.date&&String(v[i][2])===d.day)s.deleteRow(i+1);if(incoming.length)s.getRange(s.getLastRow()+1,1,incoming.length,9).setValues(incoming.map(r=>[r.id||Utilities.getUuid(),new Date(r.date+'T12:00:00'),r.day,r.absent,r.period,r.reserve||'',r.className||'',new Date(),r.reserve?(r.exceptional?'استثنائي':''):'غير مسند - لا يوجد متاح']));const meta=bumpReserveRevision_(d.date,principal||ownerPrincipal_(),incoming.length);auditAdmin_(principal||ownerPrincipal_(),'reserve',incoming.length?'اعتماد/حفظ يوم احتياط':'مسح يوم احتياط معتمد',d.date,'عدد الحصص: '+incoming.length+'؛ المسندة: '+assigned.length+'؛ الإصدار: '+meta.revision,'ناجح');return{records:getRecords(),teachers:getTeachers(),reserveRevision:meta}}
function startCycle(d){
  const tab=sheet(SH.cycles),cycles=getCycles(),active=cycles.find(x=>x.status==='نشطة');
  if(active){
    const oldRow=cycles.findIndex(x=>x.number===active.number)+2;
    const totals=tab.getRange(oldRow,4,1,4);
    totals.setValues(totals.getValues());
    tab.getRange(oldRow,3).setValue(new Date());
    tab.getRange(oldRow,8).setValue('مغلقة');
  }
  const number=cycles.length?Math.max(...cycles.map(x=>x.number))+1:1;
  const row=tab.getLastRow()+1;
  tab.appendRow([number,new Date(),'',`=SUM('المعلمون'!L2:L)`,
    `=SUMIF('المعلمون'!L2:L,">0",'المعلمون'!J2:J)`,'=IFERROR(E'+row+'/D'+row+',0)',
    `=COUNTIF('المعلمون'!G2:G,"أكمل النصاب")`,'نشطة',d.notes||'']);
  tab.getRange(row,6).setNumberFormat('0.0%');
  return {cycles:getCycles()};
}

function getSubjects(){const v=sheet('مواد المعلمين').getDataRange().getValues(),o={};v.slice(1).forEach(r=>{const n=String(r[0]||''),c=String(r[1]||''),s=String(r[2]||'');if(n&&c&&s)(o[n]||(o[n]={}))[c]=s});return o}
function saveSubject(d){const n=String(d.teacher||'').trim(),c=String(d.className||'').trim(),subject=String(d.subject||'').trim();if(!n||!c||!subject||subject.length>100)throw Error('بيانات المادة غير مكتملة');const tt=getTimetable();if(!tt.some(t=>t.teacher===n&&Object.values(t.periods).includes(c)))throw Error('المعلم لا يدرس هذه الشعبة في الجدول');const sh=sheet('مواد المعلمين'),v=sh.getDataRange().getValues();let i=v.findIndex((r,k)=>k>0&&String(r[0])===n&&String(r[1])===c);if(i<0)i=sh.getLastRow();sh.getRange(i+1,1,1,4).setValues([[n,c,subject,new Date()]]);return{subjects:getSubjects()}}

/* التحقق الآمن من رموز الإدارة مع تحديد المحاولات ومقارنة زمنية ثابتة */
function constantTimeSha256Equal_(input, saved){
  const a=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(input||''),Utilities.Charset.UTF_8);
  const b=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(saved||''),Utilities.Charset.UTF_8);
  let diff=0;
  for(let i=0;i<a.length;i++)diff|=a[i]^b[i];
  return diff===0;
}
function verifySecretKeys_(propSpecs, rawInput, scope, errorLabel){
  const cache=CacheService.getScriptCache();
  const lockKey='saad_auth_fail_'+scope;
  const attempts=Number(cache.get(lockKey)||0);
  if(attempts>=8)throw Error('تم تجاوز عدد المحاولات المسموح بها مؤقتًا. انتظر 10 دقائق ثم أعد المحاولة.');
  const props=PropertiesService.getScriptProperties();
  const configured=propSpecs
    .map(spec=>({name:spec.name,min:spec.min,value:String(props.getProperty(spec.name)||'').trim()}))
    .filter(item=>item.value.length>=item.min);
  if(!configured.length){
    throw Error('يلزم إعداد '+propSpecs[0].name+' برمز لا يقل عن '+propSpecs[0].min+' أحرف في خصائص السكريبت');
  }
  const input=String(rawInput||'').trim();
  let matched=false;
  for(const item of configured){
    if(constantTimeSha256Equal_(input,item.value))matched=true;
  }
  if(!matched){
    cache.put(lockKey,String(attempts+1),600);
    throw Error(errorLabel);
  }
  cache.remove(lockKey);
}
function verifyStudentAdmin_(d){
  verifySecretKeys_([{name:'STUDENT_ADMIN_KEY',min:8}],d&&d.adminKey,'student','رمز قسم الطلاب غير صحيح');
}
function verifySubjectAdmin_(d){
  verifySecretKeys_([{name:'SUBJECT_ADMIN_KEY',min:12}],d&&d.adminKey,'subject','رمز الإدارة غير صحيح');
}

function saveSubjectAll(d){
 const n=String(d.teacher||'').trim(),subject=String(d.subject||'').trim();
 if(!n||!subject||subject.length>100)throw Error('اختر المعلم واكتب المادة');
 const classes=[...new Set(getTimetable().filter(t=>t.teacher===n).reduce((a,t)=>a.concat(Object.values(t.periods)),[]).filter(Boolean))];
 if(!classes.length)throw Error('لا توجد شعب مسجلة لهذا المعلم');
 const sh=sheet('مواد المعلمين'),values=sh.getDataRange().getValues(),now=new Date();
 const pending=[];
 classes.forEach(c=>{
   let row=-1;
   for(let i=1;i<values.length;i++)if(String(values[i][0])===n&&String(values[i][1])===c){row=i+1;break}
   if(row>0)sh.getRange(row,1,1,4).setValues([[n,c,subject,now]]);
   else pending.push([n,c,subject,now]);
 });
 if(pending.length)sh.getRange(sh.getLastRow()+1,1,pending.length,4).setValues(pending);
 return{subjects:getSubjects(),updatedClasses:classes.length}
}

/* سجل الطلاب الخاص: لا يوفر doGet أي بيانات شخصية */
function studentsSheet_(){
 const sh=SpreadsheetApp.openById(getStudentsSpreadsheetId_()).getSheetByName('الطلاب');
 if(!sh)throw Error('ورقة الطلاب غير موجودة');
 return sh;
}

/* البحث الإداري: لا توجد استجابة عامة بأسماء الطلاب */
function studentsQuery_(d){
 const grade=String(d.grade||'الخامس').trim();
 if(!['الخامس','السادس','السابع','الثامن'].includes(grade))throw Error('الصف غير صالح');
 const section=String(d.section||'').trim();
 if(section&&!/^[1-7]$/.test(section))throw Error('الشعبة غير صالحة');
 const q=String(d.query||'').trim().toLowerCase().slice(0,100);
 const sh=studentsSheet_(),v=sh.getDataRange().getDisplayValues();
 const matches=v.slice(1).filter(r=>r[0]&&r[1]&&String(r[2])===grade)
  .filter(r=>(!section||String(r[3])===section)&&(!q||String(r[1]).toLowerCase().includes(q)||String(r[0]).includes(q)));
 return{students:matches.slice(0,250).map(r=>({schoolId:String(r[0]),name:String(r[1]),grade:String(r[2]),section:String(r[3]),phone:String(r[4]),status:String(r[5]),area:String(r[6])})),total:matches.length};
}
function studentUpdate_(d){
 const id=String(d.schoolId||'').trim(),phone=String(d.phone||'').trim();
 if(!id||id.length>50)throw Error('معرف السجل مطلوب');
 if(!/^[+0-9 -]{5,20}$/.test(phone))throw Error('رقم الجوال غير صالح');
 const sh=studentsSheet_(),v=sh.getRange(1,1,Math.max(1,sh.getLastRow()),5).getDisplayValues();
 const ix=v.findIndex((r,i)=>i>0&&String(r[0])===id);
 if(ix<0)throw Error('الطالب غير موجود');
 sh.getRange(ix+1,5).setValue(phone);
 sh.getRange(ix+1,8).setValue(new Date());
 return{updated:true};
}
function studentsImport_(d){
 const incoming=d.students;
 if(!Array.isArray(incoming)||incoming.length<1||incoming.length>900)throw Error('عدد سجلات الاستيراد غير صالح');
 const seen=new Set(),incomingRows=[],importedGrades=new Set();
 const validGrades=['الخامس','السادس','السابع','الثامن'];
 incoming.forEach(rec=>{
  const id=String(rec.schoolId||'').trim(),name=String(rec.name||'').trim();
  const grade=String(rec.grade||'الخامس').trim(),section=String(rec.section||'').trim();
  const phone=String(rec.phone||'').trim(),status=String(rec.status||'').trim(),area=String(rec.area||'').trim();
  if(!id||id.length>50||!name||name.length>160||!validGrades.includes(grade)||!/^[1-7]$/.test(section))throw Error('سجل غير مكتمل: الاسم أو معرف السجل أو الشعبة');
  if(grade!=='السابع'&&section==='7')throw Error('الشعبة السابعة متاحة للصف السابع فقط');
  if(seen.has(id))throw Error('معرف مكرر في ملف الاستيراد');
  if([id,name,grade,section,phone,status,area].some(v=>/^[=+@]/.test(v)))throw Error('قيمة غير آمنة في ملف الاستيراد');
  seen.add(id);importedGrades.add(grade);
  incomingRows.push([id,name,grade,section,phone,status,area,new Date()]);
 });
 const sh=studentsSheet_(),last=sh.getLastRow();
 const existing=last>1?sh.getRange(2,1,last-1,8).getValues():[];
 const keep=existing.filter(r=>r[0]&&r[1]&&!importedGrades.has(String(r[2])));
 const all=keep.concat(incomingRows);
 const allIds=new Set();
 all.forEach(r=>{const id=String(r[0]);if(allIds.has(id))throw Error('معرف مكرر بين الصفوف');allIds.add(id);});
 if(last>1)sh.getRange(2,1,last-1,8).clearContent();
 if(all.length){sh.getRange(2,1,all.length,8).setNumberFormat('@');sh.getRange(2,1,all.length,8).setValues(all);}
 return{imported:incomingRows.length,retained:keep.length,total:all.length,grades:[...importedGrades]};
}


/* أرشيف زيارات أولياء الأمور — قاعدة الطلاب الخاصة، دون أي مسار GET عام */
function guardianVisitsSheet_(){
 const sh=SpreadsheetApp.openById(getStudentsSpreadsheetId_()).getSheetByName('زيارات أولياء الأمور');
 if(!sh)throw Error('ورقة سجل الزيارات غير موجودة في قاعدة الطلاب الخاصة');
 return sh;
}
function guardianVisitText_(value,max,label){
 const s=String(value==null?'':value).trim().replace(/\s+/g,' ');
 if(!s||s.length>max||/^[=+@\-\t\r]/.test(s))throw Error('تحقق من '+label);
 return s;
}
function guardianVisitSave_(d){
 const id=guardianVisitText_(d.schoolId,55,'الرقم المدرسي');
 const grade=guardianVisitText_(d.grade,20,'الصف');
 const section=guardianVisitText_(d.section,2,'الشعبة');
 if(!['الخامس','السادس','السابع','الثامن'].includes(grade)||!/^[1-7]$/.test(section)||(section==='7'&&grade!=='السابع'))throw Error('اختيار الصف والشعبة غير صالح');
 const visitor=guardianVisitText_(d.visitorName||d.guardianName,120,'اسم الزائر');
 const relationship=guardianVisitText_(d.relationship,60,'صلة القرابة');
 if(!['الأب','الأم','الأخ','الأخت','الجد','الجدة','العم','العمة','الخال','الخالة','ولي الأمر','قريب آخر'].includes(relationship))throw Error('اختر صلة القرابة من القائمة');
 const identity=guardianVisitText_(d.identityNumber,22,'رقم الهوية').replace(/[\s-]/g,'');
 if(!/^[0-9]{5,20}$/.test(identity))throw Error('أدخل رقم الهوية بالأرقام فقط (5 إلى 20 رقمًا)');
 const phone=guardianVisitText_(d.phone,22,'رقم الهاتف').replace(/[\s-]/g,'');
 if(!/^\+?[0-9]{7,15}$/.test(phone))throw Error('رقم الهاتف غير صالح');
 const date=guardianVisitText_(d.visitDate,10,'تاريخ الزيارة');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('تاريخ الزيارة غير صالح');
 const dt=new Date(date+'T12:00:00Z');
 if(Number.isNaN(dt.getTime())||dt.toISOString().slice(0,10)!==date)throw Error('تاريخ الزيارة غير صالح');
 const day=['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'][dt.getUTCDay()];
 if(!['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس'].includes(day))throw Error('اختر تاريخًا من أيام الدراسة');
 const today=Utilities.formatDate(new Date(),TZ,'yyyy-MM-dd');
 if(date>today)throw Error('لا يمكن تسجيل زيارة بتاريخ مستقبلي');
 const period=Number(d.period);
 if(!Number.isInteger(period)||period<1||period>8)throw Error('الحصة غير صالحة');
 const time=guardianVisitText_(d.visitTime,5,'ساعة الزيارة');
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('حدد وقت الزيارة بدقة');
 const students=studentsSheet_().getDataRange().getDisplayValues();
 const student=students.slice(1).find(r=>String(r[0]).trim()===id&&String(r[2]).trim()===grade&&String(r[3]).trim()===section);
 if(!student)throw Error('الطالب غير موجود ضمن الصف والشعبة المحددين');
 const requestId=guardianVisitText_(d.requestId,80,'معرف التسجيل');
 if(!/^[a-zA-Z0-9-]{12,80}$/.test(requestId))throw Error('معرف التسجيل غير صالح');
 const sh=guardianVisitsSheet_(),last=sh.getLastRow();
 if(last>1){
  const existing=sh.getRange(2,1,last-1,10).getDisplayValues();
  const prior=existing.find(r=>String(r[0])===requestId);
  if(prior)return{saved:true,duplicate:true,visitId:requestId,studentName:String(prior[9]||student[1])};
 }
 const record=[requestId,Utilities.formatDate(new Date(),TZ,'yyyy-MM-dd HH:mm:ss'),date,day,String(period),time,grade,section,id,String(student[1]),visitor,identity,phone,relationship];
 sh.getRange(last+1,1,1,record.length).setNumberFormat('@');
 sh.getRange(last+1,1,1,record.length).setValues([record]);
 return{saved:true,visitId:requestId,studentName:String(student[1]),day:day};
}
function guardianVisitRecent_(d){
 const sh=guardianVisitsSheet_(),last=sh.getLastRow();
 if(last<2)return{visits:[],total:0};
 const count=Math.min(last-1,100),values=sh.getRange(last-count+1,1,count,14).getDisplayValues();
 return{visits:values.reverse().map(r=>({visitId:r[0],date:r[2],day:r[3],period:r[4],time:r[5],grade:r[6],section:r[7],studentName:r[9],visitorName:r[10],guardianName:r[10],relationship:r[13]||'',identityNumber:r[11],phone:r[12]})),total:last-1};
}

const ATTENDANCE_GRADES_ = {5:'الخامس', 6:'السادس', 7:'السابع', 8:'الثامن'};
const ATTENDANCE_SECTIONS_ = {5:6, 6:6, 7:7, 8:5};
const ATTENDANCE_DAYS_ = ['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const ATTENDANCE_SHEET_ = 'حضور وغياب الطلبة';
const ATTENDANCE_HEADERS_ = ['معرّف الحصة','التاريخ','اليوم','الصف','الشعبة','الحصة','المعلم','الحاضرون','الغائبون','أسماء الغائبين','بيانات الغياب','نسخة السجل','وقت الحفظ','وقت اعتماد المعلم'];

function attendancePage_() {
  return HtmlService.createHtmlOutputFromFile('Attendance')
    .setTitle('حضور وغياب الطلبة | بوابة سعد')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function attendanceSheet_(create) {
  const book = studentsSheet_().getParent();
  const current = book.getSheetByName(ATTENDANCE_SHEET_);
  if (current) {
    const column = ATTENDANCE_HEADERS_.length;
    if (create && current.getLastColumn() < column) {
      const missing = column-current.getMaxColumns();
      if (missing > 0) current.insertColumnsAfter(current.getMaxColumns(),missing);
      current.getRange(1,column).setValue(ATTENDANCE_HEADERS_[column-1]);
    }
    return current;
  }
  if (!create) return null;
  const tab = book.insertSheet(ATTENDANCE_SHEET_);
  tab.getRange(1,1,1,ATTENDANCE_HEADERS_.length).setValues([ATTENDANCE_HEADERS_]);
  tab.setFrozenRows(1);
  return tab;
}

function attendanceClass_(grade, section) {
  grade = String(grade);
  section = String(section);
  const max = ATTENDANCE_SECTIONS_[grade];
  if (!max || !/^[1-7]$/.test(section) || Number(section) > max) throw Error('اختر الصف والشعبة.');
  return {grade, section, label:ATTENDANCE_GRADES_[grade], code:section+'/'+grade};
}

function attendanceTimetableDay_(day) {
  const groups = new Map();
  const teachers = new Set();
  if (!ATTENDANCE_DAYS_.slice(0,5).includes(day)) return {groups, teachers:[]};
  const dayKey = value => String(value).trim().replace(/[أإآ]/g,'ا');
  const classKey = value => String(value).replace(/[٠-٩]/g, x => '٠١٢٣٤٥٦٧٨٩'.indexOf(x)).replace(/\s+/g,'');
  for (const row of getTimetable()) {
    const teacher = row.teacher.trim();
    if (!teacher) continue;
    teachers.add(teacher);
    if (dayKey(row.day) !== dayKey(day)) continue;
    for (const [period, value] of Object.entries(row.periods)) {
      const code = classKey(value);
      if (!/^[1-7]\/[5-8]$/.test(code)) continue;
      if (!groups.has(code)) groups.set(code,{});
      const periods = groups.get(code);
      if (!periods[period]) periods[period] = [];
      if (!periods[period].includes(teacher)) periods[period].push(teacher);
    }
  }
  return {groups, teachers:[...teachers].sort((a,b) => a.localeCompare(b,'ar'))};
}

function attendanceSchedule_(day, group, date) {
  const daySchedule = attendanceTimetableDay_(day);
  const periods=daySchedule.groups.get(group.code) || {};
  if(date){
    const label=group.grade+'/'+group.section;
    for(const change of schoolChanges_(date)){
      if(change.type!=='swap'||change.group!==label)continue;
      periods[change.first]=[change.afterFirst];
      periods[change.second]=[change.afterSecond];
    }
  }
  return {periods, teachers:daySchedule.teachers};
}

function attendanceRoster_(group) {
  return studentsSheet_().getDataRange().getDisplayValues().slice(1)
    .filter(r => r[0] && r[1] && r[2].trim() === group.label && r[3].trim() === group.section)
    .map(r => ({id:r[0].trim(),name:r[1].trim()}))
    .sort((a,b) => a.name.localeCompare(b.name,'ar'));
}

function attendanceRosterVersion_(roster) {
  const keys = JSON.stringify(roster.map(s => [s.id,s.name]));
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,keys));
}

function attendanceRows_(date, group) {
  const tab = attendanceSheet_(false);
  const last = tab ? tab.getLastRow() : 0;
  if (last < 2) return [];
  const prefix = group ? [date,group.grade,group.section,''].join('|') : date+'|';
  const keys = tab.getRange(2,1,last-1,1).getDisplayValues();
  const first = keys.findIndex(([key]) => key.startsWith(prefix));
  if (first < 0) return [];
  let end = keys.length-1;
  while (!keys[end][0].startsWith(prefix)) end--;
  const values = tab.getRange(first+2,1,end-first+1,Math.min(tab.getMaxColumns(),ATTENDANCE_HEADERS_.length)).getDisplayValues();
  return values.flatMap((r,index) => r[0].startsWith(prefix) ? [{
    row:first+index+2, key:r[0], period:Number(r[5]), teacher:r[6],
    absent:JSON.parse(r[10]), revision:r[11], approved:Boolean(r[13])
  }] : []);
}

function verifyAttendancePin_(pin) {
  const configured=String(PropertiesService.getScriptProperties().getProperty('ATTENDANCE_PIN')||'');
  if(!/^\d{4}$/.test(configured))throw Error('يلزم إعداد رمز الحضور من أربعة أرقام لدى الإدارة.');
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{verifySecretKeys_([{name:'ATTENDANCE_PIN',min:4}],pin,'attendance','رمز الحضور غير صحيح');}finally{lock.releaseLock();}
}
function attendanceBootstrap(pin) {
  verifyAttendancePin_(pin);
  return serverNow();
}

function attendanceOpen(grade, section, pin) {
  verifyAttendancePin_(pin);
  const today = serverNow();
  const group = attendanceClass_(grade,section);
  const schedule = attendanceSchedule_(today.day,group,today.date);
  const roster = attendanceRoster_(group);
  const indexes = new Map(roster.map((s,i) => [s.id,i]));
  const records = attendanceRows_(today.date,group).map(r => ({
    period:r.period, teacher:r.teacher,
    absentIndexes:r.absent.map(s => indexes.get(s.id)).filter(Number.isInteger),
    revision:r.revision, approved:r.approved
  }));
  return {today, schedule, roster:roster.map(s => s.name), rosterVersion:attendanceRosterVersion_(roster), records};
}

function attendanceSave(d,pin) {
  verifyAttendancePin_(pin);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const today = serverNow();
    if (d.date !== today.date) throw Error('تغيّر التاريخ. أعد فتح تسجيل اليوم.');
    const group = attendanceClass_(d.grade,d.section);
    const period = Number(d.period);
    const schedule = attendanceSchedule_(today.day,group,today.date);
    if (!Number.isInteger(period) || !schedule.periods[period]?.length) throw Error('لا توجد حصة مجدولة لهذا الاختيار.');
    if (!schedule.teachers.includes(d.teacher)) throw Error('اختر المعلم من القائمة.');
    if (!schedule.periods[period].includes(d.teacher)) throw Error('المعلم غير مجدول لهذه الحصة.');
    const roster = attendanceRoster_(group);
    if (!roster.length) throw Error('لا توجد أسماء طلبة لهذه الشعبة.');
    if (d.rosterVersion !== attendanceRosterVersion_(roster)) throw Error('تغيرت قائمة الطلبة. أعد تحميل الشعبة.');
    if (!Array.isArray(d.absentIndexes) || d.absentIndexes.length > roster.length ||
        (!d.absentIndexes.length && d.allPresent !== true)) throw Error('حدد الغائبين أو أكّد حضور الجميع.');
    const indexes = new Set(d.absentIndexes);
    if ([...indexes].some(i => !Number.isInteger(i) || i < 0 || i >= roster.length)) throw Error('اختيار الغياب غير صالح.');
    const absent = roster.filter((_,i) => indexes.has(i));
    const previous = attendanceRows_(today.date,group).find(r => r.period === period);
    if ((previous?.revision || '') !== (d.revision || '')) throw Error('عُدّل هذا السجل. أعد تحميل الشعبة قبل الحفظ.');
    const revision = Utilities.getUuid();
    const tab = attendanceSheet_(true);
    const range = tab.getRange(previous?.row || tab.getLastRow()+1,1,1,ATTENDANCE_HEADERS_.length);
    const key = [today.date,group.grade,group.section,period].join('|');
    const plain = value => /^[=+\-@]/.test(value) ? "'"+value : value;
    range.setNumberFormats([['@','@','@','@','@','0','@','0','0','@','@','@','@','@']]);
    range.setValues([[key,today.date,today.day,group.label,group.section,period,plain(d.teacher),
      roster.length-absent.length,absent.length,plain(absent.map(s => s.name).join('، ')),JSON.stringify(absent),
      revision,today.date+' '+today.time,'']]);
    SpreadsheetApp.flush();
    return {period, teacher:d.teacher, absentIndexes:[...indexes], revision, approved:false};
  } finally {
    lock.releaseLock();
  }
}

function attendanceApprove(d,pin) {
  verifyAttendancePin_(pin);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const today = serverNow();
    if (d.date !== today.date) throw Error('تغيّر التاريخ. أعد فتح تسجيل اليوم.');
    const group = attendanceClass_(d.grade,d.section);
    const period = Number(d.period);
    if (!Number.isInteger(period) || period < 1 || period > 8) throw Error('اختر الحصة.');
    const record = attendanceRows_(today.date,group).find(r => r.period === period);
    if (!record) throw Error('احفظ التسجيل قبل اعتماده.');
    if (record.revision !== d.revision) throw Error('عُدّل السجل. أعد تحميل الشعبة قبل الاعتماد.');
    if (record.approved) return {approved:true};
    const column = ATTENDANCE_HEADERS_.length;
    attendanceSheet_(true).getRange(record.row,column).setNumberFormat('@')
      .setValue(today.date+' '+today.time);
    SpreadsheetApp.flush();
    return {approved:true};
  } finally {
    lock.releaseLock();
  }
}

function attendanceReport(date, selectedPeriod, pin) {
  verifyAttendancePin_(pin);
  const today = serverNow();
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today.date) throw Error('اختر تاريخًا صحيحًا.');
  const calendarDate = new Date(date+'T12:00:00Z');
  if (!Number.isFinite(calendarDate.getTime()) || calendarDate.toISOString().slice(0,10) !== date) throw Error('اختر تاريخًا صحيحًا.');
  const day = ATTENDANCE_DAYS_[calendarDate.getUTCDay()];
  const period = selectedPeriod === '' ? 0 : Number(selectedPeriod);
  if (selectedPeriod !== '' && (!Number.isInteger(period) || period < 1 || period > 8)) throw Error('اختر الحصة.');
  const {groups} = attendanceTimetableDay_(day);
  for(const change of schoolChanges_(date)){
    if(change.type!=='swap')continue;
    const [grade,section]=change.group.split('/');
    const periods=groups.get(section+'/'+grade)||{};
    periods[change.first]=[change.afterFirst];
    periods[change.second]=[change.afterSecond];
    groups.set(section+'/'+grade,periods);
  }
  const saved = new Map(attendanceRows_(date).map(r => [r.key,r]));
  const records = [];
  for (const [grade,maxSection] of Object.entries(ATTENDANCE_SECTIONS_)) {
    for (let section=1; section<=maxSection; section++) {
      const schedule = groups.get(section+'/'+grade) || {};
      for (let slot=1; slot<=8; slot++) {
        if (period && slot !== period) continue;
        const entry = saved.get([date,grade,section,slot].join('|'));
        const scheduled = schedule[slot];
        if (!entry && !scheduled?.length) continue;
        records.push({
          grade:ATTENDANCE_GRADES_[grade], section, period:slot,
          teacher:entry ? entry.teacher : scheduled.join('، '),
          saved:Boolean(entry), approved:Boolean(entry?.approved), absent:entry ? entry.absent.map(s => s.name) : []
        });
      }
    }
  }
  return {date, day, period, records};
}

const READINESS_SHEET_ = 'نشر خطة الجاهزية';
const READINESS_CLASSES_ = Object.entries(ATTENDANCE_SECTIONS_).flatMap(([grade,count]) =>
  Array.from({length:count},(_,i) => grade+'/'+(i+1)));
const READINESS_MODES_ = ['live','async','postponed','cancelled'];

function readinessDate_(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw Error('اختر تاريخ الخطة.');
  const date = new Date(value+'T12:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== value || date.getUTCDay() > 4) {
    throw Error('اختر تاريخًا صحيحًا من الأحد إلى الخميس.');
  }
  return value;
}

function readinessSheet_(create) {
  const book = ss();
  let tab = book.getSheetByName(READINESS_SHEET_);
  if (!tab && create) {
    tab = book.insertSheet(READINESS_SHEET_);
    const headers = ['التاريخ','وقت النشر',...READINESS_CLASSES_];
    if (tab.getMaxColumns() < headers.length) tab.insertColumnsAfter(tab.getMaxColumns(),headers.length-tab.getMaxColumns());
    tab.getRange(1,1,1,headers.length).setNumberFormat('@').setValues([headers]);
    tab.setFrozenRows(1);
  }
  return tab;
}

function readinessRow_(tab,date) {
  const last = tab?.getLastRow() || 0;
  if (last < 2) return 0;
  const match = tab.getRange(2,1,last-1,1).createTextFinder(date).matchEntireCell(true).findNext();
  return match ? match.getRow() : 0;
}

function readinessPublish_(d) {
  const date = readinessDate_(d.date);
  if (date < serverNow().date) throw Error('اختر اليوم أو تاريخًا لاحقًا للنشر.');
  if (!Array.isArray(d.rows) || !d.rows.length || d.rows.length > READINESS_CLASSES_.length*4) throw Error('اختر حصصًا صالحة للنشر.');
  const seen = new Set();
  const grouped = new Map(READINESS_CLASSES_.map(group => [group,[]]));
  for (const row of d.rows) {
    if (!row || !grouped.has(row.group) || !Number.isInteger(row.slot) || row.slot<1 || row.slot>4 ||
        !READINESS_MODES_.includes(row.mode) || typeof row.subject!=='string' || row.subject.length>120 ||
        typeof row.teacher!=='string' || row.teacher.length>160 ||
        typeof row.link!=='string' || row.link.length>1500 || (row.link && !/^https:\/\/[^\s<>"']+$/.test(row.link)) ||
        typeof row.from!=='string' || typeof row.to!=='string' ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(row.from) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(row.to) || row.from>=row.to) {
      throw Error('راجع بيانات الحصص وأوقاتها وروابطها قبل النشر.');
    }
    const key = row.group+'|'+row.slot;
    if (seen.has(key)) throw Error('يوجد أكثر من سجل للشعبة في الحصة نفسها. راجع التوزيع قبل النشر.');
    seen.add(key);
    grouped.get(row.group).push({slot:row.slot,from:row.from,to:row.to,mode:row.mode,subject:row.subject,teacher:row.teacher,link:row.link});
  }
  const missing = READINESS_CLASSES_.filter(group=>!grouped.get(group).length);
  if(missing.length)throw Error('توجد شعب بلا حصص: '+missing.join('، '));
  for(const [group,rows] of grouped){const ordered=rows.slice().sort((a,b)=>a.from.localeCompare(b.from));for(let i=1;i<ordered.length;i++)if(ordered[i].from<ordered[i-1].to)throw Error('تداخل أوقات الحصص للشعبة '+group);}
  const tab = readinessSheet_(true);
  const row = readinessRow_(tab,date) || tab.getLastRow()+1;
  const published = serverNow();
  const values = [date,published.date+' '+published.time,...READINESS_CLASSES_.map(group =>
    JSON.stringify(grouped.get(group).sort((a,b)=>a.slot-b.slot)))];
  tab.getRange(row,1,1,values.length).setNumberFormat('@').setValues([values]);
  return {date,lessons:seen.size};
}

function readinessWithdraw_(d) {
  const date = readinessDate_(d.date);
  const tab = readinessSheet_(false);
  const row = readinessRow_(tab,date);
  if (row) tab.deleteRow(row);
  return {date,withdrawn:Boolean(row)};
}

function readinessPublic_(parameters) {
  const date = parameters.date || serverNow().date;
  const group = String(parameters.group || '');
  const index = READINESS_CLASSES_.indexOf(group);
  if (index<0) throw Error('اختر الصف والشعبة.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error('اختر تاريخًا صحيحًا.');
  const tab = readinessSheet_(false);
  const row = readinessRow_(tab,date);
  const lessons = row ? JSON.parse(tab.getRange(row,index+3).getDisplayValue() || '[]') : [];
  return {date,group,active:Boolean(row),lessons};
}

const SCHOOL_CHANGES_SHEET_ = 'التغييرات المدرسية المعتمدة';
const SCHOOL_CHANGES_HEADERS_ = ['المعرّف','التاريخ','الشعبة','النوع','بيانات التغيير'];

function schoolGroup_(value) {
  const group = String(value || '');
  if (!READINESS_CLASSES_.includes(group)) throw Error('اختر الصف والشعبة.');
  return group;
}

function schoolChanges_(date) {
  const tab = ss().getSheetByName(SCHOOL_CHANGES_SHEET_);
  if (!tab || tab.getLastRow()<2) return [];
  return tab.getRange(2,1,tab.getLastRow()-1,SCHOOL_CHANGES_HEADERS_.length).getDisplayValues()
    .flatMap(r=>r[1]===date?[{...JSON.parse(r[4]),id:r[0],group:r[2],type:r[3]}]:[]);
}

function schoolChangesPublic_(p) {
  const date = p.date || serverNow().date;
  const value = new Date(date+'T12:00:00Z');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(value.getTime())||value.toISOString().slice(0,10)!==date)throw Error('اختر تاريخًا صحيحًا.');
  const group = p.group ? schoolGroup_(p.group) : '';
  return {date,changes:schoolChanges_(date).filter(change=>!group||change.group===group)};
}

const SCHOOL_TRAINEE_SUPERVISORS_={'عزام علي':'فيصل القمشوعي','محمد حمد':'احمد الشرقي','عبدالرحمن قاسم':'محمد الخزيمي','أحمد العجمي':'محمد المعمري'};
function schoolDayGrid_(date) {
  const day = ATTENDANCE_DAYS_[new Date(date+'T12:00:00Z').getUTCDay()];
  const {groups,teachers}=attendanceTimetableDay_(day);
  const names=teachers.filter(n=>!SCHOOL_TRAINEE_SUPERVISORS_[n]);
  const grid=new Map();
  for(const [code,periods] of groups){
    const group=code.split('/').reverse().join('/');
    for(const [slot,teachers] of Object.entries(periods))grid.set(group+'|'+slot,[...new Set(teachers.map(n=>SCHOOL_TRAINEE_SUPERVISORS_[n]||n))]);
  }
  const changes = schoolChanges_(date);
  for (const change of changes.filter(c=>c.type==='swap')) {
    grid.set(change.group+'|'+change.first,[change.afterFirst]);
    grid.set(change.group+'|'+change.second,[change.afterSecond]);
  }
  return {day,grid,names,changes};
}

function schoolPreviewSwap_(d) {
  const date = readinessDate_(d.date), group=schoolGroup_(d.group);
  const first=Number(d.first), second=Number(d.second);
  if (![first,second].every(slot=>Number.isInteger(slot)&&slot>=1&&slot<=8)||first===second) throw Error('اختر حصتين مختلفتين.');
  const {grid}=schoolDayGrid_(date);
  const a=grid.get(group+'|'+first)||[], b=grid.get(group+'|'+second)||[];
  if (a.length!==1||b.length!==1) throw Error('يلزم وجود معلم واحد لكل من الحصتين في الجدول.');
  if (a[0]===b[0]) throw Error('المعلم نفسه يدرّس الحصتين.');
  const conflicts=[];
  for (const [key,names] of grid) {
    const [other,slot]=key.split('|');
    if (other===group) continue;
    if ((Number(slot)===first&&names.includes(b[0]))||(Number(slot)===second&&names.includes(a[0]))) {
      conflicts.push({group:other,slot:Number(slot),teacher:Number(slot)===first?b[0]:a[0]});
    }
  }
  return {date,group,first,second,beforeFirst:a[0],beforeSecond:b[0],afterFirst:b[0],afterSecond:a[0],conflicts};
}

function schoolPublishChange_(d) {
  const date=readinessDate_(d.date), group=schoolGroup_(d.group);
  if (date<serverNow().date) throw Error('اختر اليوم أو تاريخًا لاحقًا.');
  let change;
  if(d.type==='swap'){
    const next=schoolPreviewSwap_(d);
    if(next.conflicts.length)throw Error('تغيّر الجدول أو توجد حصة متعارضة. راجع المعاينة.');
    if(next.beforeFirst!==d.beforeFirst||next.beforeSecond!==d.beforeSecond)throw Error('تغيّرت الحصص. أعد المعاينة.');
    change={first:next.first,second:next.second,afterFirst:next.afterFirst,afterSecond:next.afterSecond,
      text:'تبديل الحصتين '+next.first+' و'+next.second,reason:['طارئ','استكمال نشاط','استكمال المنهج','تنسيق بين المعلمين'].includes(d.reason)?d.reason:''};
  }else if(d.type==='note'){
    const message=String(d.text||'').trim(), slot=Number(d.slot||0);
    if(!message||message.length>240||!Number.isInteger(slot)||slot<0||slot>8)throw Error('أدخل تنبيهًا مختصرًا واختر الحصة عند الحاجة.');
    change={slot,text:message};
  }else throw Error('اختر نوع التغيير.');
  const book=ss();
  let tab=book.getSheetByName(SCHOOL_CHANGES_SHEET_);
  if(!tab){
    tab=book.insertSheet(SCHOOL_CHANGES_SHEET_);
    tab.appendRow(SCHOOL_CHANGES_HEADERS_);
    tab.setFrozenRows(1);
  }
  const id=Utilities.getUuid();
  tab.getRange(tab.getLastRow()+1,1,1,5).setNumberFormat('@').setValues([[id,date,group,d.type,JSON.stringify(change)]]);
  return {date,id};
}

function schoolMeetingCheck_(d) {
  const date=readinessDate_(d.date), slot=Number(d.slot);
  const {grid,names,day}=schoolDayGrid_(date);
  const teachers=Array.isArray(d.teachers)?[...new Set(d.teachers)]:[];
  if(!Number.isInteger(slot)||slot<1||slot>8||teachers.length<2||teachers.some(t=>!names.includes(t))) throw Error('اختر حصة ومعلمين اثنين على الأقل.');
  const conflicts=[];
  for(const teacher of teachers){
    const groups=[...grid].filter(([key,members])=>key.endsWith('|'+slot)&&members.includes(teacher)).map(([key])=>key.split('|')[0]);
    if(groups.length||teacher==='عمر البلوشي'&&!['الأربعاء','الخميس'].includes(day)||teacher==='خليل اسلامية'&&day==='الأحد') conflicts.push({teacher,groups});
  }
  return {conflicts};
}

function schoolProgress_(d) {
  const date=readinessDate_(d.date);
  const {grid}=schoolDayGrid_(date);
  const attendance=new Map(attendanceRows_(date).map(r=>[r.key,r]));
  const waiting=[], missing=[];
  for(const [key,teachers] of grid){
    const [group,slot]=key.split('|');
    const [grade,section]=group.split('/');
    const saved=attendance.get([date,grade,section,slot].join('|'));
    const item={group,slot:Number(slot),teacher:saved?.teacher||teachers.join('، ')};
    if(!saved)missing.push(item);
    else if(!saved.approved)waiting.push(item);
  }
  const order=(a,b)=>a.group.localeCompare(b.group,'ar',{numeric:true})||a.slot-b.slot;
  const uncovered=getRecords().filter(r=>r.date===date&&!r.reserve).map(r=>({group:r.className.split('/').reverse().join('/'),slot:r.period,teacher:r.absent}));
  return {date,missing:missing.sort(order),waiting:waiting.sort(order),uncovered,scheduled:grid.size};
}

// Exam planner: append-only, revision-checked snapshots; all callers already hold the script lock and have verified the reserve administrator key.
const EXAM_PLANNER_TAB_='المراقبة الامتحانية';
function examPlannerSheet_(){
 const book=ss();let tab=book.getSheetByName(EXAM_PLANNER_TAB_);
 if(!tab){tab=book.insertSheet(EXAM_PLANNER_TAB_);tab.getRange(1,1,1,4).setValues([['الإصدار','وقت الحفظ','عدد الأجزاء','بيانات النسخة (JSON)']]);tab.setFrozenRows(1);}
 if(String(tab.getRange(1,1).getValue())!=='الإصدار')throw Error('توجد ورقة بالاسم نفسه ذات بنية مختلفة؛ لم تُمس بياناتها.');
 return tab;
}
function examPlannerRead_(tab){
 const row=tab.getLastRow();if(row<=1)return {revision:0,state:null};
 const [revision,updated,parts]=tab.getRange(row,1,1,3).getValues()[0];
 if(!Number.isInteger(revision)||revision<1||!Number.isInteger(parts)||parts<1||parts>40)throw Error('آخر إصدار غير صالح؛ راجع سجل المراقبة.');
 const raw=tab.getRange(row,4,1,parts).getValues()[0].map(x=>{if(typeof x!=='string'||!x.startsWith('JSON:'))throw Error('بيانات الإصدار ناقصة');return x.slice(5)}).join('');
 return {revision,state:JSON.parse(raw),updated:String(updated)};
}
function examApprovalRows_(){
 const tab=adminSheet_(EXAM_APPROVAL_TAB_,['الوقت','الإصدار','الحالة','حفظ بواسطة','وقت الحفظ','اعتمد بواسطة','وقت الاعتماد','الإصدار المعتمد']);
 return{tab,rows:adminRows_(tab).map(r=>({time:String(r[0]||''),revision:Number(r[1])||0,status:String(r[2]||''),savedBy:String(r[3]||''),savedAt:String(r[4]||''),approvedBy:String(r[5]||''),approvedAt:String(r[6]||''),approvedRevision:Number(r[7])||0}))};
}
function examPlannerMeta_(known){
 let current=known;
 if(!current){try{const read=examPlannerRead_(examPlannerSheet_());current={revision:read.revision,updated:read.updated||''};}catch(_){current={revision:0,updated:''};}}
 let latest=null;try{const rows=examApprovalRows_().rows;latest=rows.length?rows[rows.length-1]:null;}catch(_){}
 const approvedRevision=latest?latest.approvedRevision:0;
 const approved=!!current.revision&&approvedRevision===current.revision;
 return{revision:current.revision||0,updatedAt:(latest&&latest.revision===current.revision?latest.savedAt:current.updated)||'',savedBy:latest&&latest.revision===current.revision?latest.savedBy:'',status:approved?'approved':'draft',approvedRevision,approvedBy:approved?latest.approvedBy:'',approvedAt:approved?latest.approvedAt:''};
}
function examPlannerLoad_(){const read=examPlannerRead_(examPlannerSheet_());return{...read,examMeta:examPlannerMeta_(read)};}
function examPlannerApprove_(d,principal){
 const current=examPlannerRead_(examPlannerSheet_());
 if(!current.revision)throw Error('لا توجد نسخة محفوظة لاعتمادها.');
 if(Number(d.revision)!==current.revision){
   auditAdmin_(principal,'exam','تعارض اعتماد مراقبة',String(d.revision||''),'الإصدار الحالي '+current.revision,'مرفوض');
   throw Error('تعارض: توجد نسخة أحدث من منظّم المراقبة (الإصدار '+current.revision+'). استرجع آخر نسخة قبل الاعتماد.');
 }
 const before=examPlannerMeta_(current),now=adminNow_(),data=examApprovalRows_();
 appendAdminRow_(data.tab,[now,current.revision,'معتمدة',before.savedBy||'',before.updatedAt||current.updated||'',principal.displayName,now,current.revision]);
 auditAdmin_(principal,'exam','اعتماد منظّم المراقبة',String(current.revision),'اعتماد الإصدار الحالي','ناجح');
 return{examMeta:examPlannerMeta_(current)};
}
function examPlannerSave_(d,principal){
 const state=d.state;
 if(!state||state.schema!==1||!state.settings||typeof state.settings!=='object'||!Array.isArray(state.history)||state.history.length>500||state.settings.nextExam!==true&&state.settings.nextExam!==false)throw Error('صيغة بيانات المنظّم غير صالحة');
 const keys=['teachers','rooms','schedule','absences','perRoom','minDays','maxDays','correction','control','students'];
 for(const k of keys)if(typeof state.settings[k]!=='string'||state.settings[k].length>50000)throw Error('إعداد غير صالح: '+k);
 if(state.result!==null){const r=state.result;if(!r||!Array.isArray(r.rows)||!Array.isArray(r.teacherRows)||r.rows.length>40||r.teacherRows.length>200||!Number.isInteger(r.per)||r.per<1||r.per>4)throw Error('جدول غير صالح');
 const teachers=new Map(r.teacherRows.map(t=>[t.name,t]));if(teachers.size!==r.teacherRows.length)throw Error('أسماء مكررة');
 const dates=new Set();for(const day of r.rows){if(typeof day.date!=='string'||dates.has(day.date)||!Array.isArray(day.rooms)||day.rooms.length>100)throw Error('يوم غير صالح');dates.add(day.date);const used=new Set(),rooms=new Set();for(const room of day.rooms){if(typeof room.room!=='string'||rooms.has(room.room)||!Array.isArray(room.monitors)||room.monitors.length>r.per)throw Error('غرفة غير صالحة');rooms.add(room.room);for(const name of room.monitors){const t=teachers.get(name);if(!t||used.has(name)||!Array.isArray(t.blocked)||t.blocked.includes(day.date))throw Error('تعارض في توزيع المراقبة');used.add(name);}}}
 for(const t of r.teacherRows){if(r.rows.filter(day=>day.rooms.some(room=>room.monitors.includes(t.name))).length>r.max)throw Error('تجاوز الحد الأعلى للتكليف');}
 }
 const raw=JSON.stringify(state);if(raw.length>800000)throw Error('حجم النسخة أكبر من الحد المسموح');
 const tab=examPlannerSheet_(),current=examPlannerRead_(tab);if(!Number.isInteger(d.revision)||d.revision!==current.revision){auditAdmin_(principal||ownerPrincipal_(),'exam','تعارض حفظ مراقبة',String(d.revision),'الإصدار الحالي '+current.revision,'مرفوض');throw Error('حُفظ إصدار أحدث من جهاز آخر. استرجع آخر نسخة أولًا قبل إجراء تعديل جديد.');}
 const chunks=[];for(let i=0;i<raw.length;i+=20000)chunks.push('JSON:'+raw.slice(i,i+20000));
 const revision=current.revision+1,updated=Utilities.formatDate(new Date(),TZ,'yyyy-MM-dd HH:mm:ss'),values=[revision,updated,chunks.length,...chunks];
 if(tab.getMaxColumns()<values.length)tab.insertColumnsAfter(tab.getMaxColumns(),values.length-tab.getMaxColumns());
 tab.getRange(tab.getLastRow()+1,1,1,values.length).setValues([values]);
 const before=examPlannerMeta_(current),approval=examApprovalRows_();
 appendAdminRow_(approval.tab,[updated,revision,'مسودة',principal?principal.displayName:'المالك',updated,before.approvedBy||'',before.approvedAt||'',before.approvedRevision||0]);
 auditAdmin_(principal||ownerPrincipal_(),'exam','حفظ منظّم المراقبة',String(revision),'حفظ إصدار جديد؛ الحالة مسودة حتى الاعتماد','ناجح');
 SpreadsheetApp.flush();return {revision,updated,examMeta:examPlannerMeta_({revision,updated})};
}

/* Daily swaps: public, same class, today only; existing dated change ledger. */
function schoolTodaySwapContext_(d){
 const today=serverNow(),date=readinessDate_(d.date);
 if(date<today.date)throw Error('لا يمكن تبديل حصص يوم سابق.');
 const ctx=schoolDayGrid_(date),now=today.time;
 const starts=['07:35','08:20','09:00','09:50','10:55','11:40','12:25','13:10'];
 // Use the winter bell schedule; period three begins at 09:05.
 starts[2]='09:05';
 const future=slot=>date>today.date||now.slice(0,5)<starts[slot-1];
 const unavailable=(name)=>name==='عمر البلوشي'&&!['الأربعاء','الخميس'].includes(ctx.day)||name==='خليل اسلامية'&&ctx.day==='الأحد';
 const reserves=getRecords().filter(r=>r.date===date);
 const absent=new Set(reserves.map(r=>r.absent));
 const reserveBusy=(name,slot)=>reserves.some(r=>r.reserve===name&&Number(r.period)===slot);
 const allowed=(a,b,first,second)=>future(first)&&future(second)&&!unavailable(a)&&!unavailable(b)&&!absent.has(a)&&!absent.has(b)&&!reserveBusy(a,second)&&!reserveBusy(b,first)&&!reserves.some(r=>[first,second].includes(r.period)&&[a,b].includes(r.absent));
 return {...ctx,date,allowed,future};
}
function schoolTodaySwapOptions_(d){
 const ctx=schoolTodaySwapContext_(d),teacher=String(d.teacher||'');
 if(!ctx.names.includes(teacher))throw Error('اختر معلمًا صحيحًا.');
 const options=[],lessons=[];
 for(const [key,a] of ctx.grid){
  const [group,slot]=key.split('|'),first=Number(slot);
  if(a.length!==1||a[0]!==teacher||!ctx.future(first))continue;
  lessons.push({group,first});
  for(let second=1;second<=8;second++){
   if(second===first)continue;
   const b=ctx.grid.get(group+'|'+second)||[];
   if(b.length!==1||b[0]===teacher||SCHOOL_TRAINEE_SUPERVISORS_[b[0]]||!ctx.allowed(teacher,b[0],first,second))continue;
   const conflict=[...ctx.grid].some(([k,n])=>{const [g,p]=k.split('|');return g!==group&&((+p===first&&n.includes(b[0]))||(+p===second&&n.includes(teacher)));});
   if(!conflict)options.push({group,first,second,beforeFirst:teacher,beforeSecond:b[0],afterFirst:b[0],afterSecond:teacher});
  }
 }
 return {date:ctx.date,lessons,options};
}
function schoolTodaySwapPublish_(d){
 // حد معدل: تبديلات محدودة لكل معلم ولليوم كله، فالخدمة عامة للمعلمين بلا دخول
 const cache=CacheService.getScriptCache(),day=serverNow().date;
 const teacherKey='swap:'+day+':'+String(d.teacher||''),dayKey='swap:'+day+':all';
 if(Number(cache.get(teacherKey)||0)>=3)throw Error('بلغت حد التبديلات لهذا اليوم؛ تواصل مع الإدارة.');
 if(Number(cache.get(dayKey)||0)>=20)throw Error('بلغت تبديلات اليوم حدها؛ تواصل مع الإدارة.');
 const reason=String(d.reason||'');
 if(!['طارئ','استكمال نشاط','استكمال المنهج','تنسيق بين المعلمين'].includes(reason)||d.agreed!==true)throw Error('حدد السبب وأكد اتفاق المعلمين.');
 const options=schoolTodaySwapOptions_(d).options;
 const match=options.find(o=>o.group===d.group&&o.first===Number(d.first)&&o.second===Number(d.second)&&o.beforeSecond===d.beforeSecond);
 if(!match)throw Error('لم يعد التبديل متاحًا؛ أعد البحث عن البدائل.');
 const published=schoolPublishChange_({...match,date:d.date,type:'swap',reason});
 cache.put(teacherKey,String(Number(cache.get(teacherKey)||0)+1),86400);
 cache.put(dayKey,String(Number(cache.get(dayKey)||0)+1),86400);
 return published;
}
