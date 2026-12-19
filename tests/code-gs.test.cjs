'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

function loadCodeGs(initialProps = {}) {
  const source = fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf8');
  const propsStore = { ...initialProps };
  const cacheStore = new Map();

  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    Map,
    Set,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (Object.prototype.hasOwnProperty.call(propsStore, k) ? propsStore[k] : null),
        setProperties: (obj) => Object.assign(propsStore, obj),
      }),
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => (cacheStore.has(k) ? cacheStore.get(k) : null),
        put: (k, v) => cacheStore.set(k, String(v)),
        remove: (k) => cacheStore.delete(k),
      }),
    },
    Utilities: {
      Charset: { UTF_8: 'utf8' },
      DigestAlgorithm: { SHA_256: 'sha256' },
      computeDigest: (_alg, value) => Array.from(crypto.createHash('sha256').update(String(value), 'utf8').digest()),
      formatDate: () => '2026-12-06',
      getUuid: () => 'uuid-test-1234',
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (text) => ({
        text,
        setMimeType() { return this; },
      }),
    },
    HtmlService: {createHtmlOutputFromFile: name => {assert.equal(name,'ExamPlanner');return {getContent:()=>'<html>PRIVATE_EXAM_PAYLOAD</html>'};}},
    LockService: {
      getScriptLock: () => ({
        waitLock() {},
        releaseLock() {},
      }),
    },
    SpreadsheetApp: {
      openById: () => {
        throw new Error('SpreadsheetApp mock should not be called in unit test');
      },
      flush() {},
    },
  };

  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: 'Code.gs' });
  return { sandbox, propsStore, cacheStore };
}

test('spreadsheet IDs are read from Script Properties and never hardcoded', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf8');
  assert.doesNotMatch(source, /1YWmUfGar1EYewF7m4kXt8ymKCekTkGjteJxUnJYI4bE/);
  assert.doesNotMatch(source, /1bv2nIKMcu9-I5_dAC7q8-dfcZlCj38fqJbMvyv1An2g/);

  const { sandbox } = loadCodeGs();
  assert.throws(() => sandbox.getMainSpreadsheetId_(), /SPREADSHEET_ID/);
  assert.throws(() => sandbox.getStudentsSpreadsheetId_(), /STUDENTS_PRIVATE_SPREADSHEET_ID/);

  sandbox.configureSpreadsheetIds('main-id-123', 'students-id-456');
  assert.equal(sandbox.getMainSpreadsheetId_(), 'main-id-123');
  assert.equal(sandbox.getStudentsSpreadsheetId_(), 'students-id-456');
});

test('doGet blocks private reserve endpoints and rejects unknown actions', () => {
  const { sandbox } = loadCodeGs();
  for (const action of ['bootstrap', 'teachers', 'timetable', 'records']) {
    const res = JSON.parse(sandbox.doGet({ parameter: { action } }).text);
    assert.equal(res.ok, false);
    assert.match(res.error, /تسجيل دخول/);
  }
  const unknown = JSON.parse(sandbox.doGet({ parameter: { action: 'nonexistent' } }).text);
  assert.equal(unknown.ok, false);
});

test('admin key verification uses constant-time digest and enforces lockout after 8 failed attempts', () => {
  const { sandbox } = loadCodeGs({
    SUBJECT_ADMIN_KEY: 'StrongAdminKey2026!',
    STUDENT_ADMIN_KEY: 'StudentKey99',
  });

  // Valid keys pass
  assert.doesNotThrow(() => sandbox.verifySubjectAdmin_({ adminKey: 'StrongAdminKey2026!' }));
  assert.doesNotThrow(() => sandbox.verifyStudentAdmin_({ adminKey: 'StudentKey99' }));

  // 8 failed attempts trigger lockout
  for (let i = 0; i < 8; i++) {
    assert.throws(() => sandbox.verifySubjectAdmin_({ adminKey: 'wrong-' + i }), /غير صحيح/);
  }
  assert.throws(() => sandbox.verifySubjectAdmin_({ adminKey: 'StrongAdminKey2026!' }), /تجاوز عدد المحاولات/);
});

test('attendance endpoints require a separate four-digit PIN', () => {
  const { sandbox } = loadCodeGs({ATTENDANCE_PIN:'4837'});
  assert.throws(()=>sandbox.attendanceBootstrap(),/غير صحيح/);
  assert.throws(()=>sandbox.attendanceOpen('99','1','0000'),/غير صحيح/);
  assert.throws(()=>sandbox.attendanceSave({},'0000'),/غير صحيح/);
  assert.throws(()=>sandbox.attendanceApprove({},'0000'),/غير صحيح/);
  assert.throws(()=>sandbox.attendanceReport('bad-date','','0000'),/غير صحيح/);
  assert.equal(sandbox.attendanceBootstrap('4837').timezone,'Asia/Muscat');
  assert.throws(()=>sandbox.attendanceOpen('99','1','4837'),/اختر الصف والشعبة/);
  assert.throws(()=>sandbox.attendanceReport('bad-date','','4837'),/اختر تاريخًا صحيحًا/);
  assert.throws(()=>loadCodeGs().sandbox.attendanceBootstrap('4837'),/يلزم إعداد/);
});

test('reserve rules enforce exclusions, trainee schedule limits, and daily caps', () => {
  const { sandbox } = loadCodeGs();
  assert.equal(sandbox.reserveDailyLimit_('عزام علي', 'الأحد'), 0);
  assert.equal(sandbox.reserveDailyLimit_('عزام علي', 'الأربعاء'), 2);
  assert.equal(sandbox.reserveDailyLimit_('أحمد العجمي', 'الأربعاء'), 1);
  assert.equal(sandbox.reserveDailyLimit_('أحمد العجمي', 'الخميس'), 2);
  assert.equal(sandbox.reserveLimit_({ name: 'عزام علي', base: 10, extra: 0 }), 4);

  const teachers = [
    { name: 'معلم أ', base: 18, extra: 0, eligible: true, scheduleName: 'معلم أ' },
    { name: 'خليل عربي', base: 15, extra: 0, eligible: true, scheduleName: 'خليل عربي' },
  ];
  const tt = [
    { teacher: 'معلم أ', day: 'الأحد', periods: { 1: '1/5', 2: '', 3: '2/5', 4: '', 5: '', 6: '', 7: '', 8: '' } },
    { teacher: 'خليل عربي', day: 'الأحد', periods: { 1: '', 2: '', 3: '', 4: '', 5: '', 6: '', 7: '', 8: '' } },
  ];

  // Excluded teacher cannot be assigned
  assert.throws(
    () => sandbox.hardValidate({ reserve: 'خليل عربي', day: 'الأحد', className: '1/5', period: 2 }, teachers, tt, new Map(), new Map(), new Set()),
    /غير مؤهل/
  );

  // Teacher with original class in period 1 cannot take reserve in period 1
  assert.throws(
    () => sandbox.hardValidate({ reserve: 'معلم أ', day: 'الأحد', className: '3/5', period: 1 }, teachers, tt, new Map(), new Map(), new Set()),
    /حصة أصلية/
  );

  // Valid assignment succeeds
  const batch = new Map();
  assert.doesNotThrow(
    () => sandbox.hardValidate({ reserve: 'معلم أ', day: 'الأحد', className: '3/5', period: 2 }, teachers, tt, new Map(), batch, new Set())
  );
  assert.equal(batch.get('معلم أ'), 1);
});

test('exam planner private content requires the reserve admin key on POST',()=>{const {sandbox}=loadCodeGs({SUBJECT_ADMIN_KEY:'StrongAdminKey2026!'});const call=adminKey=>JSON.parse(sandbox.doPost({postData:{contents:JSON.stringify({action:'examPlannerOpen',adminKey})}}).text);for(const k of [undefined,'wrong-key']){const denied=call(k);assert.equal(denied.ok,false);assert.equal(denied.html,undefined)}const deniedGet=JSON.parse(sandbox.doGet({parameter:{action:'examPlannerOpen'}}).text);assert.equal(deniedGet.ok,false);assert.equal(deniedGet.html,undefined);const allowed=call('StrongAdminKey2026!');assert.equal(allowed.ok,true);assert.match(allowed.html,/PRIVATE_EXAM_PAYLOAD/);});

test('exam storage authenticated, revision-checked, append-only and round-trips chunks',()=>{
 const {sandbox}=loadCodeGs({SUBJECT_ADMIN_KEY:'StrongAdminKey2026!'});
 const rows=[];const tabs=new Map();const makeTab=target=>({getLastRow:()=>target.length,getMaxColumns:()=>26,setFrozenRows(){},insertColumnsAfter(){},deleteRow(r){target.splice(r-1,1)},getRange(r,c,n=1,m=1){return {getValue:()=>target[r-1]?.[c-1],getValues:()=>Array.from({length:n},(_,i)=>Array.from({length:m},(_,j)=>target[r-1+i]?.[c-1+j]??'')),setValue(v){target[r-1]??=[];target[r-1][c-1]=v},setValues(v){v.forEach((line,i)=>{target[r-1+i]??=[];line.forEach((x,j)=>target[r-1+i][c-1+j]=x);});}}}});
 sandbox.ss=()=>({getSheetByName:name=>tabs.get(name)||null,insertSheet:name=>{const target=name==='المراقبة الامتحانية'?rows:[];const tab=makeTab(target);tabs.set(name,tab);return tab;}});
 const call=(action,adminKey,extra={})=>JSON.parse(sandbox.doPost({postData:{contents:JSON.stringify({action,adminKey,...extra})}}).text);
 const key='StrongAdminKey2026!',settings={teachers:'x'.repeat(23000),rooms:'',schedule:'',absences:'',perRoom:'1',minDays:'2',maxDays:'4',correction:'',control:'',students:'30',nextExam:false},state={schema:1,settings,result:null,history:[]};
 assert.equal(call('examPlannerLoad','wrong').ok,false);assert.equal(rows.length,0);
 assert.equal(call('examPlannerLoad',key).revision,0);
 assert.equal(call('examPlannerSave',key,{revision:0,state}).revision,1);
 assert.deepEqual(call('examPlannerLoad',key).state,state);
 assert.equal(call('examPlannerSave',key,{revision:0,state}).ok,false);assert.equal(rows.length,2);
 assert.equal(call('examPlannerSave',key,{revision:1,state}).revision,2);assert.equal(rows.length,3);
 assert.equal(call('examPlannerSave','wrong',{revision:2,state}).ok,false);assert.equal(rows.length,3);
});

test('today swap offers only conflict-free same-class future slots and checks agreement',()=>{const {sandbox}=loadCodeGs();sandbox.serverNow=()=>({date:'2026-12-06',time:'07:00:00'});sandbox.getRecords=()=>[];sandbox.schoolDayGrid_=()=>({day:'الأحد',names:['أ','ب','ج'],grid:new Map([['5/1|1',['أ']],['5/1|2',['ب']],['5/1|3',['ج']],['5/2|1',['ج']]])});const d={date:'2026-12-06',teacher:'أ'};const result=sandbox.schoolTodaySwapOptions_(d);assert.equal(result.options.length,1);assert.equal(result.options[0].beforeSecond,'ب');assert.equal(sandbox.schoolTodaySwapOptions_({...d,date:'2026-12-07'}).options.length,1);assert.throws(()=>sandbox.schoolTodaySwapOptions_({...d,date:'2026-12-03'}),/سابق/);assert.throws(()=>sandbox.schoolTodaySwapPublish_({...d,reason:'طارئ'}),/اتفاق/);sandbox.getRecords=()=>[{date:d.date,reserve:'ب',period:1,absent:'د'}];assert.equal(sandbox.schoolTodaySwapOptions_(d).options.length,0);});
