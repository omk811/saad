const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');const links=s=>[...s.matchAll(/<a\b[^>]*>/g)].map(m=>m[0]).filter(m=>! /\bhidden\b/.test(m));
test('home has two gates: open teachers portal and code-protected admin portal',()=>{
  const home=read('index.html');
  const gates=links(home).filter(x=>/gate-card/.test(x));
  assert.equal(gates.length,2);
  assert.ok(gates.some(x=>x.includes('teacher-timetable/teachers.html')));
  assert.ok(gates.some(x=>x.includes('teacher-timetable/administration.html')));
  assert.match(home,/بوابة المعلمين/);assert.match(home,/مفتوحة بلا رمز/);
  assert.match(home,/البوابة الإدارية/);assert.match(home,/خدماتها بالرمز/);
  // current/next period strip stays on the home page
  assert.match(home,/data-school-dashboard/);assert.match(home,/الحصة الحالية/);assert.match(home,/الحصة التالية/);
  // small student strip, not a third gate
  assert.match(home,/student-strip/);
  assert.ok(links(home).some(x=>x.includes('teacher-timetable/student.html')));
  assert.ok(links(home).some(x=>x.includes('teacher-timetable/readiness.html')));
  // no duplicated service cards on the home page any more
  assert.ok(!links(home).some(x=>/reserve\.html|exam-planner\.html|now\.html|weekly\.html|classes\.html|meetings\.html/.test(x)&&/class="card/.test(x)));
});
test('teachers portal is open and holds no admin or reserve cards',()=>{
  const page=read('teacher-timetable/teachers.html');
  assert.match(page,/<title>بوابة المعلمين/);
  for(const p of ['now.html','weekly.html','classes.html','meetings.html','readiness.html'])assert.ok(links(page).some(x=>x.includes('href="'+p+'"')),p);
  assert.ok(!links(page).some(x=>/administration\.html|reserve\.html|exam-planner\.html|emergency\.html|admin\.html|student-records\.html|guardian-visits\.html|action=attendance/.test(x)));
});
test('admin portal splits teacher affairs and student affairs',()=>{
  const page=read('teacher-timetable/administration.html');
  assert.match(page,/<title>البوابة الإدارية/);
  assert.match(page,/شؤون المعلمين/);assert.match(page,/شؤون الطلاب/);
  const teacherAffairs=page.split('<h2>شؤون المعلمين</h2>')[1].split('<h2>شؤون الطلاب</h2>')[0], studentAffairs=page.split('<h2>شؤون الطلاب</h2>')[1];
  for(const p of ['../reserve.html','../exam-planner.html','admin.html','emergency.html'])assert.ok(teacherAffairs.includes('href="'+p+'"'),p);
  for(const p of ['student-records.html','guardian-visits.html','action=attendance'])assert.ok(studentAffairs.includes(p),p);
  // honest protection wording: per-service codes now, unified code is phase two
  assert.match(page,/كل خدمة محمية برمزها الحالي/);
  assert.match(page,/توحيد رمز دخول واحد للبوابة الإدارية مرحلة ثانية/);
});
test('archived service files remain and manifest has no student shortcut',()=>{
  for(const p of ['Attendance.html','teacher-timetable/students.html','teacher-timetable/student-records.html','teacher-timetable/guardian-visits.html','teacher-timetable/emergency.html','teacher-timetable/readiness.html','teacher-timetable/admin.html'])assert.ok(read(p).length>0);
  assert.ok(!JSON.parse(read('manifest.webmanifest')).shortcuts.some(x=>x.url.includes('student.html')));
});
