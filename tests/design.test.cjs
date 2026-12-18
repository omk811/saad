const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { cachePolicy } = require('../sw.js');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

const rootPages = ['index.html', 'reserve.html', 'exam-planner.html'];
const timetablePages = ['admin', 'administration', 'all', 'classes', 'emergency',
  'guardian-visits', 'meetings', 'now', 'readiness', 'student-records',
  'student', 'students', 'teachers', 'weekly']
  .map(x => 'teacher-timetable/' + x + '.html');

test('channel identity design layer is linked on every active page', () => {
  for (const p of rootPages) {
    assert.match(read(p), /teacher-timetable\/assets\/design\.css\?v=20261218/, p);
  }
  for (const p of timetablePages) {
    assert.match(read(p), /assets\/design\.css\?v=20261218/, p);
  }
  const css = read('teacher-timetable/assets/design.css');
  assert.match(css, /@media screen\{/);
  assert.match(css, /--channel-teal:#0c4a42/);
  assert.match(css, /--channel-gold:#b8862f/);
  assert.match(css, /--channel-cream:#faf6ec/);
  assert.match(css, /content:"ض"/);
  assert.equal(cachePolicy('teacher-timetable/assets/design.css'), 'asset');
});

test('guardian visits page has no duplicate stylesheet or absolute self asset', () => {
  const page = read('teacher-timetable/guardian-visits.html');
  assert.equal((page.match(/assets\/theme\.css/g) || []).length, 1);
  assert.doesNotMatch(page, /omk811\.github\.io\/saad\/teacher-timetable\/assets\/print-a4\.js/);
  assert.match(page, /src="assets\/print-a4\.js\?v=20261204r4"/);
});

test('attendance page declares a mobile viewport', () => {
  assert.match(read('Attendance.html'), /<meta name="viewport" content="width=device-width,initial-scale=1/);
});

test('meetings and student records stylesheets are cache-versioned', () => {
  assert.doesNotMatch(read('teacher-timetable/meetings.html'), /href="assets\/(portal|meetings)\.css"/);
  assert.doesNotMatch(read('teacher-timetable/student-records.html'), /href="assets\/(portal|students)\.css"/);
});
