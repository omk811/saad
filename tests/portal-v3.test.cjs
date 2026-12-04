const test=require('node:test'),assert=require('node:assert/strict');
const {cachePolicy}=require('../sw.js'),{status}=require('../teacher-timetable/assets/dashboard.js');
test('private services never cached',()=>{for(const p of ['reserve.html','Attendance.html','parent-meeting.html','teacher-timetable/student-records.html','teacher-timetable/guardian-visits.html','teacher-timetable/emergency.html','api'])assert.equal(cachePolicy(p),'none');assert.equal(cachePolicy('index.html','?token=x'),'none')});
test('public assets allowed',()=>{assert.equal(cachePolicy('index.html'),'network');assert.equal(cachePolicy('teacher-timetable/assets/fonts/noto-sans-arabic-bold.woff2'),'asset')});
test('Muscat current period and weekend',()=>{assert.equal(status(new Date('2026-12-06T03:40:00Z')).current,'الحصة الأولى');assert.equal(status(new Date('2026-12-06T03:40:00Z')).remaining,35);assert.equal(status(new Date('2026-12-04T03:40:00Z')).current,'عطلة نهاية الأسبوع')});
test('winter bells not used out of season',()=>assert.equal(status(new Date('2027-04-04T04:00:00Z')).remaining,null));
