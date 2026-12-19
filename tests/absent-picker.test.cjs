'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const picker=require('../teacher-timetable/assets/absent-picker.js');

test('absent picker search and checkbox selection are explicit',()=>{
  const names=['أحمد البلوشي','خليل عربي','سارة الهنائية','أحمد الكعبي'];
  assert.deepEqual(picker.filterTeachers(names,'احمد'),['أحمد البلوشي','أحمد الكعبي']);
  assert.deepEqual(picker.filterTeachers(names,'هنائيه'),['سارة الهنائية']);
  let selected=picker.toggleSelection(new Set(),'خليل عربي',true);
  selected=picker.toggleSelection(selected,'أحمد البلوشي',true);
  selected=picker.toggleSelection(selected,'خليل عربي',false);
  assert.deepEqual([...selected],['أحمد البلوشي']);
  selected=picker.selectVisible(selected,['أحمد البلوشي','أحمد الكعبي']);
  assert.deepEqual([...selected],['أحمد البلوشي','أحمد الكعبي']);
});

test('extracting several absent teachers adds all lessons once and reports missing',()=>{
  let id=0;
  const plan=picker.planExtraction({
    date:'2026-12-20',day:'الأحد',
    selected:['معلم أ','معلمة ب','معلم ج','معلم أ'],
    records:[{date:'2026-12-20',day:'الأحد',absent:'معلم أ',period:1,className:'1/5'}],
    schedule:{
      'معلم أ':{'الأحد':{1:'1/5',3:'2/5'}},
      'معلمة ب':{'الأحد':{2:'3/6',4:'4/6'}},
      'معلم ج':{'الأحد':{}}
    },
    makeId:()=>'new-'+(++id)
  });
  assert.deepEqual(plan.names,['معلم أ','معلمة ب','معلم ج']);
  assert.deepEqual(plan.rows.map(r=>[r.absent,r.period,r.className]),[
    ['معلم أ',3,'2/5'],['معلمة ب',2,'3/6'],['معلمة ب',4,'4/6']
  ]);
  assert.equal(plan.duplicates,1);
  assert.deepEqual(plan.missing,['معلم ج']);
  assert.equal(plan.teachersWithLessons,2);
});

test('reserve uses touch checkboxes, search, count, chips and explicit manual teacher',()=>{
  const reserve=read('reserve.html'),css=read('teacher-timetable/assets/admin.css');
  assert.doesNotMatch(reserve,/<select[^>]+id="absent"[^>]+multiple/);
  assert.doesNotMatch(reserve,/absent\.selectedOptions/);
  for(const marker of [
    'id="absentPicker"','id="absentSearch"','id="absentCount"','المحدد: 0',
    'id="selectVisibleAbsent"','تحديد الظاهرين','id="clearAbsentSelection"','مسح التحديد',
    'id="absentChips"','id="absentList"','id="manualAbsent"','معلم الحصة اليدوية',
    "check.type='checkbox'","check.className='absent-check'",
    'selectedAbsentTeachers','renderAbsentPicker()','planExtraction',
    'اختر «معلم الحصة اليدوية» من المحددين'
  ])assert.ok(reserve.includes(marker),marker);
  assert.match(css,/\.absent-option\{[^}]*min-height:56px/);
  assert.match(css,/\.absent-check\{[^}]*width:27px;height:27px/);
  assert.match(css,/html\[data-saad-theme=dark\] \.absent-option\.is-selected/);
  assert.match(reserve,/check\.disabled=!reserveCanEdit/);
  assert.match(reserve,/manual\.disabled=!reserveCanEdit/);
  const {cachePolicy}=require('../sw.js');
  assert.equal(cachePolicy('teacher-timetable/assets/absent-picker.js'),'asset');
  assert.equal(cachePolicy('reserve.html'),'none');
  assert.match(read('sw.js'),/v7-20261219absent1/);
});
