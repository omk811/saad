const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const tools = require('../teacher-timetable/assets/teacher-tools.js');
const {cachePolicy} = require('../sw.js');
const read = p => fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const empty = () => Array(8).fill('');
const teachers = {
  'أ': {'الأحد':['1/5','','2/5','','','','',''],'الإثنين':empty(),'الثلاثاء':empty(),'الأربعاء':empty(),'الخميس':empty()},
  'ب': {'الأحد':['','1/5','2/5','','','','',''],'الإثنين':empty(),'الثلاثاء':empty(),'الأربعاء':empty(),'الخميس':empty()},
  'ج': {'الأحد':['','','','','','','',''],'الإثنين':empty(),'الثلاثاء':empty(),'الأربعاء':empty(),'الخميس':empty()}
};

test('teacher identity is unified locally without touching alert preferences', () => {
  const values = new Map([['saad-personal-alerts-v1',JSON.stringify({teacher:'ب',push:true})]]);
  const storage = {
    getItem:key => values.get(key) ?? null,
    setItem:(key,value) => values.set(key,value),
    removeItem:key => values.delete(key)
  };
  assert.equal(tools.readIdentity(storage,teachers),'ب');
  assert.equal(tools.writeIdentity(storage,'أ'),true);
  assert.equal(tools.readIdentity(storage,teachers),'أ');
  assert.equal(values.get('saad-timetable-teacher'),'أ');
  assert.equal(JSON.parse(values.get('saad-now-selection')).teacher,'أ');
  assert.deepEqual(JSON.parse(values.get('saad-personal-alerts-v1')),{teacher:'ب',push:true});
  tools.clearIdentity(storage);
  assert.equal(values.has('saad-teacher-identity-v1'),false);
  assert.equal(JSON.parse(values.get('saad-personal-alerts-v1')).teacher,'ب');
});

test('current and next lesson honor approved swaps', () => {
  const changes = [{type:'swap',group:'5/1',first:1,second:2,afterFirst:'ب',afterSecond:'أ'}];
  const view = tools.currentAndNext(teachers,'أ','2026-12-06','07:40:00',changes);
  assert.equal(view.phase.day,'الأحد');
  assert.equal(view.current.code,'');
  assert.equal(view.current.remaining,35);
  assert.equal(view.next.period,2);
  assert.equal(view.next.code,'1/5');
  assert.equal(view.summary.lessonCount,2);
  assert.equal(view.summary.freeCount,6);
});

test('weekly summary, copied text and recurring calendar are complete', () => {
  const summary = tools.weeklySummary(teachers,'أ');
  assert.equal(summary.total,2);
  assert.equal(summary.free,38);
  assert.equal(summary.busiest.day,'الأحد');
  assert.deepEqual(summary.sections,['1/5','2/5']);
  const text = tools.weeklyText(teachers,'أ',() => 'اللغة العربية');
  assert.match(text,/الأحد \(2 حصص\)/);
  assert.match(text,/الخامس — الشعبة 1 · اللغة العربية/);
  const ics = tools.icsText(teachers,'أ',() => 'اللغة العربية','2026-12-06');
  assert.match(ics,/BEGIN:VCALENDAR/);
  assert.match(ics,/DTSTART;TZID=Asia\/Muscat:20261206T073500/);
  assert.match(ics,/RRULE:FREQ=WEEKLY;BYDAY=SU;UNTIL=20270325T235959Z/);
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length,2);
});

test('class lookup, free teachers and next free slot use the displayed timetable', () => {
  assert.deepEqual(tools.classTeachersAt(teachers,'1/5','الأحد',1),['أ']);
  assert.deepEqual(tools.freeTeachers(teachers,'الأحد',1),['ب','ج']);
  assert.deepEqual(tools.nextFreeSlot(teachers,'أ','الأحد',1),{day:'الأحد',period:2,start:'08:20',end:'09:00'});
});

test('meeting slots are ranked and two-period meetings never cross recess', () => {
  const one = tools.meetingSlots(teachers,['أ','ب'],1);
  assert.ok(one.length > 0);
  assert.ok(one[0].score >= one[1].score);
  const two = tools.meetingSlots(teachers,['أ','ب'],2);
  assert.ok(two.length > 0);
  assert.ok(two.every(slot => slot.period !== 4 && slot.period < 8));
  assert.match(tools.meetingInvite('اللغة العربية',['أ','ب'],two[0]),/دعوة اجتماع — اللغة العربية/);
  assert.match(tools.meetingInvite('اللغة العربية',['أ','ب'],two[0]),/الحصتان/);
});

test('displayed pages load teacher tools while archived services stay hidden', () => {
  for (const page of ['index.html','teacher-timetable/now.html','teacher-timetable/weekly.html','teacher-timetable/classes.html','teacher-timetable/meetings.html']) {
    assert.match(read(page),/teacher-tools\.css\?v=20261219/,page);
    assert.match(read(page),/teacher-tools\.js\?v=20261219/,page);
  }
  const home = read('index.html');
  assert.match(home,/id="teacherHome"/);
  assert.match(home,/خدمات إدارية محمية/);
  assert.match(home,/cards admin-cards/);
  for (const href of ['teacher-timetable/teachers.html','teacher-timetable/students.html','teacher-timetable/administration.html','teacher-timetable/readiness.html','teacher-timetable/student.html']) {
    assert.match(home,new RegExp('<a hidden data-archived-service="true"[^>]+href="' + href.replaceAll('/','\\/') + '"'),href);
  }
  assert.equal(cachePolicy('teacher-timetable/assets/teacher-tools.js'),'asset');
  assert.equal(cachePolicy('teacher-timetable/assets/teacher-tools.css'),'asset');
  assert.equal(cachePolicy('reserve.html'),'none');
  assert.equal(cachePolicy('exam-planner.html'),'none');
  assert.match(read('sw.js'),/v7-20261219absent1/);
  assert.match(read('index.html'),/تحديثات ١٩ ديسمبر ٢٠٢٦/);
});
