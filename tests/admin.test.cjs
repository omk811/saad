'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
function load(){
 const props={SUBJECT_ADMIN_KEY:'OwnerKey2026!Strong',SPREADSHEET_ID:'main'};
 const cache=new Map(),tabs=new Map();let uuid=0;
 const makeTab=rows=>({
  rows,getLastRow:()=>rows.length,getMaxColumns:()=>26,setFrozenRows(){},insertColumnsAfter(){},
  deleteRow(r){rows.splice(r-1,1)},
  appendRow(row){rows.push(row)},
  getDataRange(){return{getValues:()=>rows.map(r=>r.slice()),getDisplayValues:()=>rows.map(r=>r.map(x=>String(x??'')))};},
  getRange(r,c,n=1,m=1){return{
   getValue:()=>rows[r-1]?.[c-1],getValues:()=>Array.from({length:n},(_,i)=>Array.from({length:m},(_,j)=>rows[r-1+i]?.[c-1+j]??'')),
   setValue(v){rows[r-1]??=[];rows[r-1][c-1]=v;},
   setValues(v){v.forEach((line,i)=>{rows[r-1+i]??=[];line.forEach((x,j)=>rows[r-1+i][c-1+j]=x);});},
   setNumberFormat(){}
  };}
 });
 const seed=(name,rows)=>tabs.set(name,makeTab(rows));
 seed('المعلمون',[['الاسم'],['معلم أ',18,0,'','','','', 'نعم','معلم أ',0,'',7],['غائب أ',20,0,'','','','', 'نعم','غائب أ',0,'',5]]);
 seed('الجدول الأسبوعي',[['المعلم','اليوم',1,2,3,4,5,6,7,8],['معلم أ','الأحد','','','','','','','',''],['غائب أ','الأحد','1/5','','','','','','','']]);
 seed('سجل الاحتياط',[['المعرف','التاريخ','اليوم','الغائب','الحصة','الاحتياط','الشعبة','الاعتماد','ملاحظات']]);
 seed('دورات الاحتياط',[['رقم','بداية','نهاية','هدف','منجز','نسبة','مكتمل','حالة','ملاحظات'],[1,'2026-12-01','','10','0','0','0','نشطة','']]);
 const sandbox={console,Date,Math,JSON,Map,Set,Array,Object,String,Number,Boolean,RegExp,Error,
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null,setProperties:o=>Object.assign(props,o)})},
  CacheService:{getScriptCache:()=>({get:k=>cache.get(k)??null,put:(k,v)=>cache.set(k,String(v)),remove:k=>cache.delete(k)})},
  Utilities:{Charset:{UTF_8:'utf8'},DigestAlgorithm:{SHA_256:'sha256'},computeDigest:(_a,v)=>Array.from(crypto.createHash('sha256').update(String(v),'utf8').digest()),formatDate:(d,_tz,f)=>f.includes('HH')?'2026-12-20 08:00:00':'2026-12-20',getUuid:()=>'uuid-'+(++uuid)},
  ContentService:{MimeType:{JSON:'application/json'},createTextOutput:text=>({text,setMimeType(){return this;}})},
  HtmlService:{createHtmlOutputFromFile:()=>({getContent:()=>'<div id="emApply"></div>'})},
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
  SpreadsheetApp:{openById:()=>({getSheetByName:n=>tabs.get(n)||null,insertSheet:n=>{const t=makeTab([]);tabs.set(n,t);return t;}}),flush(){}}
 };
 vm.createContext(sandbox);vm.runInContext(read('Code.gs'),sandbox,{filename:'Code.gs'});
 const call=payload=>JSON.parse(sandbox.doPost({postData:{contents:JSON.stringify(payload)}}).text);
 return{sandbox,call,tabs,cache};
}
test('individual supervisors, roles, salted hashes, sessions and audit are enforced server-side',()=>{
 const{call,tabs}=load();
 const owner=call({action:'adminLogin',mode:'owner',adminKey:'OwnerKey2026!Strong'});
 assert.equal(owner.ok,true);assert.equal(owner.principal.role,'owner');
 assert.equal(call({action:'adminUserSave',sessionToken:owner.sessionToken,username:'editor1',displayName:'مشرف محرر',role:'editor',scopes:['reserve','exam'],active:true,password:'EditorPass2026!'}).ok,true);
 assert.equal(call({action:'adminUserSave',sessionToken:owner.sessionToken,username:'viewer1',displayName:'مشرف عرض',role:'viewer',scopes:['reserve','exam'],active:true,password:'ViewerPass2026!'}).ok,true);
 const stored=JSON.stringify(tabs.get('المشرفون').rows);
 assert.doesNotMatch(stored,/EditorPass2026|ViewerPass2026/);
 assert.match(stored,/[a-f0-9]{64}/);
 const editor=call({action:'adminLogin',mode:'supervisor',username:'editor1',password:'EditorPass2026!'});
 const viewer=call({action:'adminLogin',mode:'supervisor',username:'viewer1',password:'ViewerPass2026!'});
 assert.equal(editor.principal.role,'editor');assert.equal(viewer.principal.role,'viewer');
 assert.equal(call({action:'adminUsersList',sessionToken:editor.sessionToken}).ok,false);
 assert.equal(call({action:'reserveBootstrap',sessionToken:viewer.sessionToken}).ok,true);
 const denied=call({action:'saveDay',sessionToken:viewer.sessionToken,date:'2026-12-20',day:'الأحد',records:[],baseRevision:0});
 assert.equal(denied.ok,false);assert.match(denied.error,/صلاحية/);
 const saved=call({action:'saveDay',sessionToken:editor.sessionToken,date:'2026-12-20',day:'الأحد',baseRevision:0,records:[{id:'r1',absent:'غائب أ',period:1,className:'1/5',reserve:'معلم أ'}]});
 assert.equal(saved.ok,true,JSON.stringify(saved));assert.equal(saved.reserveRevision.revision,1);assert.equal(saved.reserveRevision.updatedBy,'مشرف محرر');
 const conflict=call({action:'saveDay',sessionToken:editor.sessionToken,date:'2026-12-20',day:'الأحد',baseRevision:0,records:[]});
 assert.equal(conflict.ok,false);assert.match(conflict.error,/تعارض/);
 const audit=call({action:'adminAuditList',sessionToken:owner.sessionToken});
 assert.equal(audit.ok,true);
 assert.ok(audit.audit.some(x=>x.action==='إنشاء حساب مشرف'));
 assert.ok(audit.audit.some(x=>x.action==='رفض صلاحية'));
 assert.ok(audit.audit.some(x=>x.action==='تعارض حفظ يوم'));
 assert.doesNotMatch(JSON.stringify(audit),/EditorPass2026|OwnerKey2026/);
 assert.equal(call({action:'adminLogout',sessionToken:editor.sessionToken}).ok,true);
 assert.equal(call({action:'reserveBootstrap',sessionToken:editor.sessionToken}).ok,false);
});
test('exam approval tracks draft and approved revisions without changing private state schema',()=>{
 const{call}=load();
 const owner=call({action:'adminLogin',mode:'owner',adminKey:'OwnerKey2026!Strong'});
 call({action:'adminUserSave',sessionToken:owner.sessionToken,username:'viewer1',displayName:'مشرف عرض',role:'viewer',scopes:['exam'],active:true,password:'ViewerPass2026!'});
 const viewer=call({action:'adminLogin',mode:'supervisor',username:'viewer1',password:'ViewerPass2026!'});
 const settings={teachers:'',rooms:'',schedule:'',absences:'',perRoom:'1',minDays:'1',maxDays:'2',correction:'',control:'',students:'30',nextExam:false};
 const state={schema:1,settings,result:null,history:[]};
 assert.equal(call({action:'examPlannerSave',sessionToken:viewer.sessionToken,revision:0,state}).ok,false);
 const saved=call({action:'examPlannerSave',sessionToken:owner.sessionToken,revision:0,state});
 assert.equal(saved.ok,true,JSON.stringify(saved));assert.equal(saved.examMeta.status,'draft');assert.equal(saved.examMeta.savedBy,'المالك');
 const approved=call({action:'examPlannerApprove',sessionToken:owner.sessionToken,revision:1});
 assert.equal(approved.ok,true);assert.equal(approved.examMeta.status,'approved');assert.equal(approved.examMeta.approvedRevision,1);
 const saved2=call({action:'examPlannerSave',sessionToken:owner.sessionToken,revision:1,state});
 assert.equal(saved2.examMeta.status,'draft');assert.equal(saved2.examMeta.approvedRevision,1);
 const loaded=call({action:'examPlannerLoad',sessionToken:viewer.sessionToken});
 assert.equal(loaded.ok,true);assert.equal(loaded.examMeta.revision,2);
});
test('last owner account cannot be disabled, demoted or deleted',()=>{
 const{call}=load();
 const owner=call({action:'adminLogin',mode:'owner',adminKey:'OwnerKey2026!Strong'});
 call({action:'adminUserSave',sessionToken:owner.sessionToken,username:'owner1',displayName:'مالك إضافي',role:'owner',scopes:[],active:true,password:'OwnerPass2026!'});
 assert.equal(call({action:'adminUserSave',sessionToken:owner.sessionToken,username:'owner1',displayName:'مالك إضافي',role:'viewer',scopes:['reserve'],active:true}).ok,false);
 assert.equal(call({action:'adminUserDelete',sessionToken:owner.sessionToken,username:'owner1'}).ok,false);
});
test('admin frontends lock, show state and never persist secrets',()=>{
 const reserve=read('reserve.html'),exam=read('exam-planner.html'),gate=read('teacher-timetable/assets/exam-gate.js'),admin=read('teacher-timetable/assets/admin.js');
 for(const marker of ['reserveLoginMode','lockReserve','reserveSaveState','adminUsersBody','auditBody','exceptionDialog','undoReserve','copyReserveDay','teacherSearch','historyQuery'])assert.match(reserve,new RegExp(marker));
 assert.doesNotMatch(reserve,/prompt\(/);
 assert.match(exam,/examLoginMode/);assert.match(exam,/examApprove/);assert.match(exam,/examMeta/);
 assert.doesNotMatch(admin+gate,/localStorage|sessionStorage|document\.cookie/);
 assert.match(admin,/idle/);assert.match(gate,/canEdit\(principal,'exam'\)/);
 const home=read('index.html');
 assert.match(home,/gate-card" href="teacher-timetable\/administration\.html"/);
 assert.match(home,/student-strip/);
 const{cachePolicy}=require('../sw.js');
 assert.equal(cachePolicy('reserve.html'),'none');assert.equal(cachePolicy('exam-planner.html'),'none');
 assert.equal(cachePolicy('teacher-timetable/assets/admin.js'),'asset');
});
