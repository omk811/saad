/* أدوات المعلم اليومية في بوابة سعد — واجهة أمامية فقط، دون تغيير البيانات أو الخادم. */
(function (root) {
'use strict';
const DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس'];
const ALL_DAYS = [...DAYS, 'الجمعة', 'السبت'];
const PERIODS = [['07:35','08:15'],['08:20','09:00'],['09:05','09:45'],['09:50','10:30'],['10:55','11:35'],['11:40','12:20'],['12:25','13:05'],['13:10','13:50']];
const GRADES = {5:'الخامس',6:'السادس',7:'السابع',8:'الثامن'};
const IDENTITY_KEY = 'saad-teacher-identity-v1';
const LEGACY_TEACHER_KEY = 'saad-timetable-teacher';
const NOW_SELECTION_KEY = 'saad-now-selection';
const ALERTS_KEY = 'saad-personal-alerts-v1';
const MEETING_INDEX_KEY = 'saad-meeting-groups-v1';
const SEASON_FROM = '2026-11-01';
const SEASON_TO = '2027-03-25';
const minutes = time => Number(String(time).slice(0,2)) * 60 + Number(String(time).slice(3,5));
const teacherLabel = name => name === 'خليل عربي' ? 'الأستاذ خليل البلوشي' : (root.SaadTeacherLabel?.(name) || name);
const sectionLabel = code => {
  const [section, grade] = String(code || '').split('/');
  return grade ? (GRADES[grade] || grade) + ' — الشعبة ' + section : String(code || '');
};
const groupLabel = group => {
  const [grade, section] = String(group || '').split('/');
  return section ? (GRADES[grade] || grade) + ' — الشعبة ' + section : String(group || '');
};
function muscatNow(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone:'Asia/Muscat', year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'
  }).formatToParts(now).map(part => [part.type, part.value]));
  return {date:[parts.year,parts.month,parts.day].join('-'), time:[parts.hour,parts.minute,parts.second].join(':')};
}
function dayNameForDate(date) {
  return ALL_DAYS[new Date(date + 'T12:00:00Z').getUTCDay()] || '';
}
function phaseAt(date, time) {
  const day = dayNameForDate(date), now = minutes(time);
  if (date < SEASON_FROM || date > SEASON_TO) return {kind:'unavailable', day, label:'خارج فترة التوقيت الشتوي'};
  if (!DAYS.includes(day)) return {kind:'weekend', day, label:'عطلة نهاية الأسبوع'};
  const slot = PERIODS.findIndex(([start,end]) => now >= minutes(start) && now < minutes(end));
  if (slot !== -1) return {kind:'lesson', day, slot, period:slot+1, start:PERIODS[slot][0], end:PERIODS[slot][1], label:'الحصة ' + (slot+1) + ' جارية'};
  if (now >= minutes('10:30') && now < minutes('10:55')) return {kind:'recess', day, start:'10:30', end:'10:55', label:'الاستراحة (الفسحة)'};
  if (now >= minutes('07:20') && now < minutes(PERIODS[0][0])) return {kind:'assembly', day, start:'07:20', end:PERIODS[0][0], label:'الطابور الصباحي'};
  if (now >= minutes(PERIODS[7][1])) return {kind:'finished', day, label:'انتهى الدوام'};
  const nextSlot = PERIODS.findIndex(([start]) => minutes(start) > now);
  return {kind: now < minutes(PERIODS[0][0]) ? 'before' : 'transition', day, nextSlot, label: now < minutes(PERIODS[0][0]) ? 'قبل بداية الدوام' : 'فاصل بين الحصص'};
}
function applySwaps(teachers, day, changes = []) {
  const swaps = (changes || []).filter(change => change && change.type === 'swap');
  if (!swaps.length || !DAYS.includes(day)) return teachers;
  const effective = Object.fromEntries(Object.entries(teachers).map(([name,days]) => [name, {...days, [day]:[...(days[day] || Array(8).fill(''))]}]));
  for (const change of swaps) {
    const code = String(change.group || '').split('/').reverse().join('/');
    for (const [period, teacher] of [[change.first, change.afterFirst], [change.second, change.afterSecond]]) {
      if (!teacher || !Number.isInteger(Number(period))) continue;
      for (const days of Object.values(effective)) if (days[day][Number(period)-1] === code) days[day][Number(period)-1] = '';
      if (!effective[teacher]) effective[teacher] = {[day]:Array(8).fill('')};
      effective[teacher][day][Number(period)-1] = code;
    }
  }
  return effective;
}
function daySummary(teachers, name, day) {
  const values = DAYS.includes(day) ? [...(teachers?.[name]?.[day] || Array(8).fill(''))] : Array(8).fill('');
  const lessons = values.map((code,index) => code ? {period:index+1, code, start:PERIODS[index][0], end:PERIODS[index][1]} : null).filter(Boolean);
  return {day, values, lessons, lessonCount:lessons.length, freeCount:8-lessons.length,
    freePeriods:values.map((code,index) => code ? null : index+1).filter(Boolean)};
}
function weeklySummary(teachers, name) {
  const days = DAYS.map(day => daySummary(teachers, name, day));
  const total = days.reduce((sum,day) => sum + day.lessonCount, 0);
  const busiest = days.reduce((best,day) => day.lessonCount > best.lessonCount ? day : best, days[0]);
  const sections = [...new Set(days.flatMap(day => day.lessons.map(lesson => lesson.code)))];
  return {days,total,free:40-total,busiest,sections};
}
function currentAndNext(teachers, name, date, time, changes = []) {
  const phase = phaseAt(date, time);
  const schedule = applySwaps(teachers, phase.day, changes);
  const summary = daySummary(schedule, name, phase.day);
  const now = minutes(time);
  let current = null;
  if (phase.kind === 'lesson') {
    const code = summary.values[phase.slot] || '';
    current = {period:phase.period, code, start:phase.start, end:phase.end, remaining:minutes(phase.end)-now};
  }
  const nextLesson = summary.lessons.find(lesson => minutes(lesson.start) > now) || null;
  const next = nextLesson ? {...nextLesson, startsIn:minutes(nextLesson.start)-now} : null;
  return {phase,current,next,summary,schedule};
}
function isAvailable(teachers, name, day, period) {
  if (!teachers?.[name] || !DAYS.includes(day)) return false;
  if (name === 'خليل اسلامية' && day === 'الأحد') return false;
  if (name === 'عمر البلوشي' && day !== 'الأربعاء' && day !== 'الخميس') return false;
  return !(teachers[name][day]?.[period-1]);
}
function freeTeachers(teachers, day, period) {
  return Object.keys(teachers || {}).filter(name => isAvailable(teachers,name,day,period))
    .sort((a,b) => teacherLabel(a).localeCompare(teacherLabel(b),'ar'));
}
function classTeachersAt(teachers, code, day, period) {
  return Object.keys(teachers || {}).filter(name => teachers[name]?.[day]?.[period-1] === code)
    .sort((a,b) => teacherLabel(a).localeCompare(teacherLabel(b),'ar'));
}
function nextFreeSlot(teachers, name, day, period) {
  const startDay = Math.max(0, DAYS.indexOf(day));
  for (let dayIndex = startDay; dayIndex < DAYS.length; dayIndex++) {
    const firstPeriod = dayIndex === startDay ? period : 1;
    for (let slot = firstPeriod; slot <= 8; slot++) {
      if (isAvailable(teachers,name,DAYS[dayIndex],slot)) return {day:DAYS[dayIndex],period:slot,start:PERIODS[slot-1][0],end:PERIODS[slot-1][1]};
    }
  }
  return null;
}
function meetingSlots(teachers, members, duration = 1) {
  const group = [...new Set((members || []).filter(name => teachers?.[name]))];
  const length = duration === 2 ? 2 : 1;
  if (group.length < 2) return [];
  const slots = [];
  DAYS.forEach((day,dayIndex) => {
    for (let period = 1; period + length - 1 <= 8; period++) {
      if (length === 2 && period === 4) continue; // لا يعبر الاجتماع الفسحة
      const periods = Array.from({length},(_,index) => period+index);
      if (!group.every(name => periods.every(slot => isAvailable(teachers,name,day,slot)))) continue;
      let score = 100 - dayIndex * 3;
      if (period === 1) score -= 12;
      if (period + length - 1 === 8) score -= 10;
      if ([2,3,6,7].includes(period)) score += 6;
      if (period === 5) score += 2;
      const reasons = [];
      if (period !== 1) reasons.push('ليس في أول الدوام');
      if (period + length - 1 !== 8) reasons.push('قبل نهاية الدوام');
      if (length === 2) reasons.push('حصتان متتاليتان دون عبور الفسحة');
      slots.push({day,dayIndex,period,periods,duration:length,start:PERIODS[period-1][0],end:PERIODS[period+length-2][1],score,reasons});
    }
  });
  return slots.sort((a,b) => b.score-a.score || a.dayIndex-b.dayIndex || a.period-b.period);
}
function weeklyText(teachers, name, subjectLookup = () => '') {
  const lines = ['جدول ' + teacherLabel(name) + ' الأسبوعي', 'مدرسة سعد بن معاذ للتعليم الأساسي', ''];
  for (const day of DAYS) {
    const summary = daySummary(teachers,name,day);
    lines.push(day + ' (' + summary.lessonCount + ' حصص):');
    if (!summary.lessons.length) lines.push('  لا حصص مجدولة');
    for (const lesson of summary.lessons) {
      const subject = subjectLookup(name,lesson.code);
      lines.push('  الحصة ' + lesson.period + ' ' + lesson.start + '–' + lesson.end + ': ' + sectionLabel(lesson.code) + (subject ? ' · ' + subject : ''));
    }
  }
  return lines.join('\n');
}
const icsEscape = value => String(value || '').replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
function addDays(date, amount) {
  const value = new Date(date + 'T12:00:00Z');
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0,10);
}
function icsText(teachers, name, subjectLookup = () => '', fromDate = muscatNow().date) {
  const byDay = ['SU','MO','TU','WE','TH'];
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Saad Portal//Teacher Tools//AR','CALSCALE:GREGORIAN',
    'BEGIN:VTIMEZONE','TZID:Asia/Muscat','BEGIN:STANDARD','DTSTART:19700101T000000','TZOFFSETFROM:+0400','TZOFFSETTO:+0400','TZNAME:GST','END:STANDARD','END:VTIMEZONE'];
  DAYS.forEach((day,dayIndex) => {
    let first = fromDate < SEASON_FROM ? SEASON_FROM : fromDate;
    while (new Date(first + 'T12:00:00Z').getUTCDay() !== dayIndex) first = addDays(first,1);
    if (first > SEASON_TO) return;
    for (const lesson of daySummary(teachers,name,day).lessons) {
      const stamp = first.replaceAll('-','');
      const subject = subjectLookup(name,lesson.code);
      lines.push('BEGIN:VEVENT',
        'UID:saad-' + encodeURIComponent(name) + '-' + dayIndex + '-' + lesson.period + '@omk811.github.io',
        'DTSTAMP:' + stamp + 'T000000Z',
        'DTSTART;TZID=Asia/Muscat:' + stamp + 'T' + lesson.start.replace(':','') + '00',
        'DTEND;TZID=Asia/Muscat:' + stamp + 'T' + lesson.end.replace(':','') + '00',
        'RRULE:FREQ=WEEKLY;BYDAY=' + byDay[dayIndex] + ';UNTIL=' + SEASON_TO.replaceAll('-','') + 'T235959Z',
        'SUMMARY:' + icsEscape((subject ? subject + ' — ' : '') + sectionLabel(lesson.code)),
        'DESCRIPTION:' + icsEscape('حصة ' + teacherLabel(name) + ' في مدرسة سعد بن معاذ'),
        'LOCATION:' + icsEscape('مدرسة سعد بن معاذ للتعليم الأساسي'),
        'END:VEVENT');
    }
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
function meetingInvite(subject, members, slot) {
  if (!slot) return '';
  const periodText = slot.duration === 2 ? 'الحصتان ' + slot.period + ' و' + (slot.period+1) : 'الحصة ' + slot.period;
  return ['دعوة اجتماع' + (subject ? ' — ' + subject : ''),
    'اليوم: ' + slot.day,
    'الوقت: ' + periodText + ' (' + slot.start + '–' + slot.end + ')',
    'المشاركون: ' + (members || []).map(teacherLabel).join('، '),
    'يرجى تأكيد الحضور، مع التحقق من أي التزامات إدارية أو حصص احتياط قبل الاعتماد.'].join('\n');
}
function readIdentity(storage, teachers) {
  if (!storage) return '';
  const candidates = [];
  try { candidates.push(storage.getItem(IDENTITY_KEY), storage.getItem(LEGACY_TEACHER_KEY)); } catch {}
  try { candidates.push(JSON.parse(storage.getItem(NOW_SELECTION_KEY) || '{}').teacher); } catch {}
  try { candidates.push(JSON.parse(storage.getItem(ALERTS_KEY) || '{}').teacher); } catch {}
  return candidates.find(name => name && teachers?.[name]) || '';
}
function writeIdentity(storage, name) {
  if (!storage || !name) return false;
  try {
    storage.setItem(IDENTITY_KEY,name);
    storage.setItem(LEGACY_TEACHER_KEY,name);
    let selection = {};
    try { selection = JSON.parse(storage.getItem(NOW_SELECTION_KEY) || '{}'); } catch {}
    storage.setItem(NOW_SELECTION_KEY,JSON.stringify({...selection,teacher:name,mode:'teacher'}));
    return true;
  } catch { return false; }
}
function clearIdentity(storage) {
  if (!storage) return;
  try {
    storage.removeItem(IDENTITY_KEY);
    storage.removeItem(LEGACY_TEACHER_KEY);
    const selection = JSON.parse(storage.getItem(NOW_SELECTION_KEY) || '{}');
    delete selection.teacher;
    storage.setItem(NOW_SELECTION_KEY,JSON.stringify(selection));
  } catch {}
}
const api = {DAYS,PERIODS,IDENTITY_KEY,MEETING_INDEX_KEY,minutes,muscatNow,dayNameForDate,phaseAt,applySwaps,
  daySummary,weeklySummary,currentAndNext,isAvailable,freeTeachers,classTeachersAt,nextFreeSlot,meetingSlots,
  weeklyText,icsText,meetingInvite,readIdentity,writeIdentity,clearIdentity,teacherLabel,sectionLabel,groupLabel};
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.SaadTeacherTools = api;
if (!root.document) return;

const d = root.document;
const $ = id => d.getElementById(id);
const el = (tag, className, text) => {
  const node = d.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const button = (text, className = 'tt-btn') => { const node = el('button',className,text); node.type = 'button'; return node; };
const link = (text, href, className = 'tt-link secondary') => { const node = el('a',className,text); node.href = href; return node; };
function timetable() { return root.SAAD_TIMETABLE?.teachers || {}; }
function teacherNames() { return Object.keys(timetable()).sort((a,b) => teacherLabel(a).localeCompare(teacherLabel(b),'ar')); }
function subjectOf(name, code) { return root.SaadSubjects?.lookup?.(name,code) || ''; }
function identity() { return readIdentity(root.localStorage,timetable()); }
function setIdentity(name, announce = true) {
  if (!name || !timetable()[name]) return;
  writeIdentity(root.localStorage,name);
  if (announce) root.dispatchEvent(new CustomEvent('saad-teacher-identity',{detail:{teacher:name}}));
}
function identityField(labelText = 'أنا المعلم') {
  const wrap = el('div','tt-identity');
  const field = el('label','tt-field');
  field.append(el('span','',labelText));
  const select = el('select');
  select.setAttribute('aria-label',labelText);
  select.append(new Option('اختر اسمك مرة واحدة',''));
  teacherNames().forEach(name => select.append(new Option(teacherLabel(name),name)));
  select.value = identity();
  field.append(select);
  const clear = button('مسح الاسم','tt-btn secondary');
  clear.hidden = !select.value;
  select.addEventListener('change',() => {
    if (select.value) setIdentity(select.value);
    else { clearIdentity(root.localStorage); root.dispatchEvent(new CustomEvent('saad-teacher-identity',{detail:{teacher:''}})); }
    clear.hidden = !select.value;
  });
  clear.addEventListener('click',() => { select.value=''; select.dispatchEvent(new Event('change')); });
  wrap.append(field,clear);
  return {wrap,select};
}
async function copyText(text, statusNode, success = 'تم النسخ. الصقه حيث تريد.') {
  try {
    if (root.navigator.clipboard?.writeText) await root.navigator.clipboard.writeText(text);
    else {
      const area = el('textarea'); area.value = text; area.style.position='fixed'; area.style.opacity='0';
      d.body.append(area); area.select(); d.execCommand('copy'); area.remove();
    }
    if (statusNode) statusNode.textContent = success;
    return true;
  } catch {
    if (statusNode) statusNode.textContent = 'تعذر النسخ التلقائي في هذا المتصفح.';
    return false;
  }
}
function downloadText(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text],{type}));
  const anchor = el('a'); anchor.href=url; anchor.download=filename; d.body.append(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url),1000);
}
function lessonText(name, lesson) {
  if (!lesson) return 'لا حصة';
  if (!lesson.code) return 'لا حصة مجدولة';
  const subject = subjectOf(name,lesson.code);
  return sectionLabel(lesson.code) + (subject ? ' · ' + subject : '');
}

function initHome() {
  const host = $('teacherHome');
  if (!host) return;
  let changes = [], changesState = 'loading', lastFetch = 0;
  const field = identityField('أنا المعلم');
  async function loadChanges() {
    const name = identity();
    if (!name || Date.now() - lastFetch < 5 * 60 * 1000) return;
    lastFetch = Date.now();
    try {
      const apiUrl = root.SaadConfig?.API_URL;
      if (!apiUrl) throw Error('no api');
      const response = await fetch(apiUrl + '?' + new URLSearchParams({action:'schoolChangesPublic',date:muscatNow().date}),{cache:'no-store'});
      const data = await response.json();
      if (!data.ok || !Array.isArray(data.changes)) throw Error('bad changes');
      changes = data.changes; changesState = 'ready';
    } catch { changes = []; changesState = 'error'; }
    render();
  }
  function render() {
    const name = identity();
    field.select.value = name;
    host.replaceChildren();
    const head = el('div','tt-head');
    const titleBox = el('div');
    titleBox.append(el('span','tt-eyebrow','بوابتي الشخصية'),
      el('h2','',name ? 'أهلًا، ' + teacherLabel(name) : 'اجعل البوابة تعرف يومك'),
      el('p','',name ? 'حصتك الحالية والتالية وتغييرات يومك في مكان واحد.' : 'اختر اسمك مرة واحدة، وستحفظه البوابة على هذا الجهاز فقط لتفتح على جدولك في كل خدمة.'));
    head.append(titleBox,field.wrap);
    host.append(head);
    if (!name) {
      host.append(el('p','tt-note','لن يتغير شيء في الخدمات العامة قبل اختيار الاسم، ولن تُمس إشعارات الحصص المثبتة.'));
      return;
    }
    const now = muscatNow();
    const view = currentAndNext(timetable(),name,now.date,now.time,changes);
    const grid = el('div','tt-grid');
    const currentCard = el('article','tt-card');
    currentCard.append(el('h3','','الآن · ' + view.phase.label));
    if (view.current) {
      currentCard.append(el('strong','',lessonText(name,view.current)),
        el('p','','الحصة ' + view.current.period + ' · ' + view.current.start + '–' + view.current.end + ' · متبقي ' + view.current.remaining + ' دقيقة'));
    } else if (view.phase.kind === 'recess') {
      currentCard.append(el('strong','','الاستراحة (الفسحة)'),el('p','','10:30–10:55'));
    } else {
      currentCard.append(el('strong','',view.phase.label),el('p','','لا حصة جارية الآن.'));
    }
    const nextCard = el('article','tt-card gold');
    nextCard.append(el('h3','','حصتي التالية'));
    if (view.next) nextCard.append(el('strong','',lessonText(name,view.next)),
      el('p','','الحصة ' + view.next.period + ' · تبدأ ' + view.next.start + ' بعد ' + view.next.startsIn + ' دقيقة'));
    else nextCard.append(el('strong','','لا حصص متبقية اليوم'),el('p','','انتهت حصصك المجدولة لهذا اليوم.'));
    const todayCard = el('article','tt-card');
    if (view.phase.kind === 'weekend' || view.phase.kind === 'unavailable') {
      todayCard.append(el('h3','','يومي في أرقام'),el('strong','','لا حصص اليوم'),
        el('p','',view.phase.kind === 'weekend' ? 'عطلة نهاية الأسبوع.' : 'خارج فترة التوقيت الشتوي.'));
    } else {
      todayCard.append(el('h3','','يومي في أرقام'),
        el('strong','',view.summary.lessonCount + ' حصص · ' + view.summary.freeCount + ' شاغرة'),
        el('p','',view.summary.freePeriods.length ? 'الحصص الشاغرة: ' + view.summary.freePeriods.join('، ') : 'لا حصص شاغرة اليوم.'));
    }
    grid.append(currentCard,nextCard,todayCard);
    host.append(grid);
    const taughtGroups = new Set(view.summary.lessons.map(lesson => lesson.code.split('/').reverse().join('/')));
    const relevant = changes.filter(change =>
      (change.type === 'swap' && [change.afterFirst,change.afterSecond].includes(name)) ||
      (change.type === 'note' && taughtGroups.has(change.group)));
    const changeBox = el('div','tt-changes');
    changeBox.append(el('strong','','تغييرات اليوم التي تخصك'));
    if (changesState === 'loading') changeBox.append(el('p','','جارٍ التحقق من التبديلات والتغييرات المعتمدة…'));
    else if (changesState === 'error') changeBox.append(el('p','','تعذر جلب تغييرات اليوم الآن؛ المعروض وفق الجدول الأصلي.'));
    else if (!relevant.length) changeBox.append(el('p','','لا تبديل أو تغيير معتمد يخصك اليوم.'));
    else {
      const list = el('ul');
      relevant.forEach(change => {
        const text = change.type === 'swap'
          ? 'تبديل في ' + groupLabel(change.group) + ': الحصة ' + change.first + ' (' + teacherLabel(change.afterFirst) + ') والحصة ' + change.second + ' (' + teacherLabel(change.afterSecond) + ').'
          : (change.slot ? 'الحصة ' + change.slot + ' · ' : '') + String(change.text || 'تغيير معتمد');
        list.append(el('li','',text));
      });
      changeBox.append(list);
    }
    host.append(changeBox);
    const actions = el('div','tt-actions tt-no-print');
    actions.append(
      link('يومي الدراسي','teacher-timetable/now.html','tt-link'),
      link('جدولي الأسبوعي','teacher-timetable/weekly.html'),
      link('شعبي والحصص','teacher-timetable/classes.html'),
      link('اجتماعاتي','teacher-timetable/meetings.html'),
      link('طباعة يومي','teacher-timetable/now.html?print=1','tt-link gold'));
    host.append(actions);
  }
  root.addEventListener('saad-teacher-identity',() => { changes=[]; changesState='loading'; lastFetch=0; render(); loadChanges(); });
  root.SaadSubjects?.subscribe?.(render);
  root.SaadSubjects?.refresh?.().then(render).catch(() => {});
  render(); loadChanges();
  setInterval(() => { render(); loadChanges(); },30000);
}

function initNow() {
  const mode = $('mode'), who = $('who');
  if (!mode || !who) return;
  const name = identity();
  const linkedGroup = new URLSearchParams(location.search).get('group');
  if (name && !linkedGroup) {
    if (mode.value !== 'teacher') { mode.value='teacher'; mode.dispatchEvent(new Event('change')); }
    if (who.value !== name) { who.value=name; who.dispatchEvent(new Event('change')); }
  }
  who.addEventListener('change',() => { if (mode.value === 'teacher') setIdentity(who.value,false); });
  const host = el('section','tt-panel tt-no-print');
  host.setAttribute('aria-label','اختصارات المعلم');
  const head = el('div','tt-head');
  const title = el('div');
  title.append(el('span','tt-eyebrow','اختصاراتي'),el('h2','',name ? 'يوم ' + teacherLabel(name) : 'اختصارات المعلم'),
    el('p','','الاسم المختار هنا يُستخدم في الجدول والشعب والاجتماعات، دون تغيير معلم الإشعارات المثبت.'));
  head.append(title);
  const actions = el('div','tt-actions');
  actions.append(link('جدولي الأسبوعي','weekly.html','tt-link'),link('الشعب والحصص','classes.html'),link('اجتماعات المواد','meetings.html'),link('الرئيسية الشخصية','../index.html','tt-link gold'));
  host.append(head,actions);
  d.querySelector('main')?.append(host);
  if (new URLSearchParams(location.search).get('print') === '1') {
    setTimeout(() => $('printDay')?.click(),700);
  }
}

function initWeekly() {
  const select = $('teacher'), body = $('weekBody');
  if (!select || !body) return;
  [...select.options].forEach(option => { option.textContent = teacherLabel(option.value); });
  const saved = identity();
  if (saved && select.value !== saved) { select.value=saved; select.dispatchEvent(new Event('change')); }
  const panel = el('section','tt-panel tt-no-print');
  panel.setAttribute('aria-label','ملخص الجدول وأدوات المشاركة');
  const status = el('p','tt-status'); status.setAttribute('role','status');
  function highlight() {
    const now = muscatNow(), phase = phaseAt(now.date,now.time);
    [...body.rows].forEach((row,index) => {
      row.classList.toggle('tt-today-row',DAYS[index] === phase.day);
      [...row.cells].forEach((cell,cellIndex) => {
        cell.classList.toggle('tt-current-cell',DAYS[index] === phase.day && phase.kind === 'lesson' && cellIndex === phase.period);
      });
    });
  }
  function render() {
    const name = select.value;
    const summary = weeklySummary(timetable(),name);
    panel.replaceChildren();
    const head = el('div','tt-head');
    const title = el('div');
    title.append(el('span','tt-eyebrow','ملخصي الأسبوعي'),el('h2','','جدول ' + teacherLabel(name)),
      el('p','','يُبرز الجدول يوم اليوم والحصة الجارية، ويمكنك نسخ جدولك أو إضافته إلى تقويم هاتفك.'));
    head.append(title);
    const stats = el('div','tt-stats');
    [[summary.total,'حصة أسبوعيًا'],[summary.free,'حصة شاغرة'],[summary.busiest.day + ' · ' + summary.busiest.lessonCount,'أزدحم يوم'],[summary.sections.length,'شعبة أدرّسها']]
      .forEach(([value,label]) => { const stat=el('div','tt-stat'); stat.append(el('b','',String(value)),el('span','',label)); stats.append(stat); });
    const actions = el('div','tt-actions');
    const copy = button('نسخ الجدول نصًا');
    copy.addEventListener('click',() => copyText(weeklyText(timetable(),name,subjectOf),status,'تم نسخ جدولك الأسبوعي.'));
    const calendar = button('إضافة إلى تقويم الهاتف','tt-btn secondary');
    calendar.addEventListener('click',() => {
      downloadText('جدول-' + teacherLabel(name) + '.ics',icsText(timetable(),name,subjectOf),'text/calendar;charset=utf-8');
      status.textContent = 'نُزّل ملف التقويم الأسبوعي المتكرر حتى نهاية التوقيت الشتوي.';
    });
    const print = button('طباعة / حفظ PDF','tt-btn gold');
    print.addEventListener('click',() => root.printSection?.('weeklyTimetable'));
    actions.append(copy,calendar,print);
    if (root.navigator.share) {
      const share = button('مشاركة الجدول','tt-btn secondary');
      share.addEventListener('click',async () => {
        try { await root.navigator.share({title:'جدولي الأسبوعي',text:weeklyText(timetable(),name,subjectOf)}); }
        catch {}
      });
      actions.append(share);
    }
    panel.append(head,stats,actions,status);
    highlight();
  }
  select.addEventListener('change',() => { setIdentity(select.value,false); render(); });
  root.SaadSubjects?.subscribe?.(render);
  $('teacherControls')?.after(panel);
  new MutationObserver(highlight).observe(body,{childList:true});
  render();
  setInterval(highlight,30000);
  initSwapImpact(select);
}
function initSwapImpact(select) {
  const option = $('swapOption'), preview = $('swapPreview'), choices = $('swapChoices');
  if (!option || !preview || !choices) return;
  const impact = el('div','tt-swap-impact');
  impact.setAttribute('aria-live','polite');
  choices.insertBefore(impact,preview.nextSibling);
  function render() {
    const text = option.selectedOptions?.[0]?.textContent || '';
    const match = text.match(/^(.+?) — (\d+) ↔ (\d+) — (.+)$/);
    if (!match) { impact.hidden = true; return; }
    const [,group,first,second,other] = match;
    impact.hidden = false;
    impact.replaceChildren(
      el('strong','','قبل الاعتماد — أثر التبديل: '),
      d.createTextNode('في ' + group + '، سيدرّس ' + teacherLabel(other) + ' الحصة ' + first + ' بدلًا من ' + teacherLabel(select.value) +
        '، وسيدرّس ' + teacherLabel(select.value) + ' الحصة ' + second + ' بدلًا من ' + teacherLabel(other) +
        '. يسري ذلك في التاريخ المختار فقط، ولا يتغير الجدول الأسبوعي الأصلي. تأكد من اتفاق المعلمين قبل الاعتماد.'));
  }
  option.addEventListener('change',render);
  new MutationObserver(render).observe(option,{childList:true});
  render();
}

function initClasses() {
  const classSelect = $('classTeacherSelect');
  if (!classSelect) return;
  const teachers = timetable();
  const sections = [...new Set(Object.values(teachers).flatMap(days => Object.values(days).flat()).filter(Boolean))]
    .sort((a,b) => Number(a.split('/')[1])-Number(b.split('/')[1]) || Number(a.split('/')[0])-Number(b.split('/')[0]));
  const panel = el('section','tt-panel tt-no-print');
  panel.setAttribute('aria-label','بحث سريع في الشعب والحصص');
  const head = el('div','tt-head');
  const title = el('div');
  const name = identity();
  title.append(el('span','tt-eyebrow','بحث سريع'),el('h2','','من يدرّس؟ وأين المعلم؟ ومن الشاغر؟'),
    el('p','','قراءة مباشرة من الجدول المعروض، دون توزيع احتياط أو بيانات إدارية.'));
  head.append(title);
  const controls = el('div','tt-controls');
  const makeSelect = (label,options,value) => {
    const field = el('label','tt-field'); field.append(el('span','',label));
    const select = el('select'); select.setAttribute('aria-label',label);
    options.forEach(([optionValue,text]) => select.append(new Option(text,optionValue)));
    select.value = value; field.append(select); controls.append(field); return select;
  };
  const now = muscatNow(), phase = phaseAt(now.date,now.time);
  const defaultDay = DAYS.includes(phase.day) ? phase.day : DAYS[0];
  const defaultPeriod = phase.kind === 'lesson' ? phase.period : (phase.nextSlot >= 0 ? phase.nextSlot+1 : 1);
  const mySections = name ? weeklySummary(teachers,name).sections : [];
  const sectionSelect = makeSelect('الشعبة',sections.map(code => [code,sectionLabel(code)]),mySections[0] || sections[0]);
  const teacherSelect = makeSelect('المعلم',teacherNames().map(value => [value,teacherLabel(value)]),name || teacherNames()[0]);
  const daySelect = makeSelect('اليوم',DAYS.map(day => [day,day]),defaultDay);
  const periodSelect = makeSelect('الحصة',PERIODS.map((time,index) => [String(index+1),'الحصة '+(index+1)+' · \u2066'+time.join('–')+'\u2069']),String(defaultPeriod));
  const result = el('div','tt-result'); result.setAttribute('aria-live','polite');
  function render() {
    const day = daySelect.value, period = Number(periodSelect.value), code = sectionSelect.value, teacher = teacherSelect.value;
    const atClass = classTeachersAt(teachers,code,day,period);
    const teacherCode = teachers[teacher]?.[day]?.[period-1] || '';
    const free = freeTeachers(teachers,day,period);
    const nextFree = nextFreeSlot(teachers,teacher,day,period);
    result.replaceChildren();
    const grid = el('div','tt-grid');
    const classCard = el('article','tt-card');
    classCard.append(el('h3','',sectionLabel(code) + ' · ' + day + ' · الحصة ' + period),
      el('strong','',atClass.length ? atClass.map(teacherLabel).join('، ') : 'لا معلم مسجل'),
      el('p','',atClass.length ? atClass.map(value => subjectOf(value,code) || 'المادة غير محددة').join('، ') : 'لا توجد حصة مسجلة لهذه الشعبة في هذا التوقيت.'));
    const teacherCard = el('article','tt-card gold');
    teacherCard.append(el('h3','','أين ' + teacherLabel(teacher) + '؟'),
      el('strong','',teacherCode ? sectionLabel(teacherCode) : (isAvailable(teachers,teacher,day,period) ? 'شاغر في هذه الحصة' : 'غير متاح في هذا التوقيت')),
      el('p','',(teacherCode && subjectOf(teacher,teacherCode) ? subjectOf(teacher,teacherCode) + ' · ' : '') +
        (nextFree ? 'أقرب حصة شاغرة: ' + nextFree.day + ' · الحصة ' + nextFree.period + ' (' + nextFree.start + '–' + nextFree.end + ')' : 'لا حصة شاغرة متبقية هذا الأسبوع.')));
    const freeCard = el('article','tt-card');
    freeCard.append(el('h3','','الشاغرون في هذا التوقيت'),el('strong','',free.length + ' معلمًا'),
      el('p','',free.length ? free.map(teacherLabel).join('، ') : 'لا معلم شاغرًا وفق الجدول.'));
    grid.append(classCard,teacherCard,freeCard);
    result.append(grid);
  }
  [sectionSelect,teacherSelect,daySelect,periodSelect].forEach(select => select.addEventListener('change',render));
  teacherSelect.addEventListener('change',() => setIdentity(teacherSelect.value,false));
  const actions = el('div','tt-actions');
  const nowButton = button('الآن');
  nowButton.addEventListener('click',() => {
    const current = muscatNow(), currentPhase = phaseAt(current.date,current.time);
    if (DAYS.includes(currentPhase.day)) daySelect.value = currentPhase.day;
    if (currentPhase.kind === 'lesson') periodSelect.value = String(currentPhase.period);
    render();
  });
  const nextButton = button('الحصة القادمة','tt-btn secondary');
  nextButton.addEventListener('click',() => {
    const current = muscatNow(), currentPhase = phaseAt(current.date,current.time);
    if (DAYS.includes(currentPhase.day)) daySelect.value = currentPhase.day;
    const nextSlot = PERIODS.findIndex(([start]) => minutes(start) > minutes(current.time));
    if (nextSlot !== -1) periodSelect.value = String(nextSlot+1);
    render();
  });
  actions.append(nowButton,nextButton);
  panel.append(head,controls,actions,result);
  if (mySections.length) {
    const chipsBox = el('div');
    chipsBox.append(el('p','tt-note','شعبي التي أدرّسها:'));
    const chips = el('div','tt-chips');
    mySections.forEach(code => {
      const chip = button(sectionLabel(code),'tt-chip');
      chip.addEventListener('click',() => {
        sectionSelect.value = code;
        classSelect.value = code;
        classSelect.dispatchEvent(new Event('change'));
        render();
        $('classTeachers')?.scrollIntoView({behavior:'smooth',block:'start'});
      });
      chips.append(chip);
    });
    chipsBox.append(chips);
    panel.append(chipsBox);
  }
  d.querySelector('.section-tabs')?.before(panel);
  root.SaadSubjects?.subscribe?.(render);
  render();
}

function initMeetings() {
  const find = $('findMeetings'), subject = $('meetingSubject'), slotsHost = $('meetingSlots');
  if (!find || !subject || !slotsHost) return;
  const setup = find.closest('.meeting-panel') || find.parentElement;
  const tools = el('div','tt-panel tt-no-print');
  tools.style.margin = '14px 0';
  const durationField = el('label','tt-field');
  durationField.append(el('span','','مدة الاجتماع'));
  const duration = el('select');
  duration.append(new Option('حصة واحدة','1'),new Option('حصتان متتاليتان','2'));
  durationField.append(duration);
  const savedField = el('label','tt-field');
  savedField.append(el('span','','مجموعاتي المحفوظة'));
  const saved = el('select');
  savedField.append(saved);
  const controls = el('div','tt-controls');
  controls.append(durationField,savedField);
  const actions = el('div','tt-actions');
  const loadSaved = button('استرجاع المجموعة','tt-btn secondary');
  const deleteSaved = button('حذف المجموعة','tt-btn gold');
  const addMe = button('إضافة اسمي','tt-btn secondary');
  actions.append(loadSaved,deleteSaved,addMe);
  const status = el('p','tt-status'); status.setAttribute('role','status');
  tools.append(el('h3','','خيارات الاجتماع'),controls,actions,status);
  setup.insertBefore(tools,find);
  function savedGroups() {
    let index = {};
    try { index = JSON.parse(root.localStorage.getItem(MEETING_INDEX_KEY) || '{}'); } catch {}
    try {
      for (let i=0;i<root.localStorage.length;i++) {
        const key = root.localStorage.key(i);
        if (key?.startsWith('saad-meeting-group:')) {
          const groupName = key.slice('saad-meeting-group:'.length);
          if (!index[groupName]) index[groupName] = JSON.parse(root.localStorage.getItem(key) || '[]');
        }
      }
    } catch {}
    return index;
  }
  function refreshSaved(selectedName = '') {
    const groups = savedGroups();
    saved.replaceChildren(new Option('اختر مجموعة محفوظة',''));
    Object.keys(groups).sort((a,b) => a.localeCompare(b,'ar')).forEach(groupName => saved.append(new Option(groupName,groupName)));
    saved.value = groups[selectedName] ? selectedName : '';
    loadSaved.disabled = deleteSaved.disabled = !saved.value;
  }
  saved.addEventListener('change',() => { loadSaved.disabled = deleteSaved.disabled = !saved.value; });
  loadSaved.addEventListener('click',() => {
    if (!saved.value) return;
    subject.value = saved.value;
    $('loadGroup')?.click();
    status.textContent = 'استرجعت مجموعة «' + saved.value + '».';
  });
  deleteSaved.addEventListener('click',() => {
    if (!saved.value) return;
    const groupName = saved.value;
    try {
      root.localStorage.removeItem('saad-meeting-group:' + groupName.trim().toLowerCase());
      const index = savedGroups(); delete index[groupName];
      root.localStorage.setItem(MEETING_INDEX_KEY,JSON.stringify(index));
    } catch {}
    refreshSaved();
    status.textContent = 'حُذفت مجموعة «' + groupName + '» من هذا الجهاز.';
  });
  $('saveGroup')?.addEventListener('click',() => {
    const groupName = subject.value.trim();
    const members = [...d.querySelectorAll('#meetingTeachers input[data-name]:checked')].map(input => input.dataset.name);
    if (!groupName || members.length < 2) return;
    try {
      const index = savedGroups(); index[groupName] = members;
      root.localStorage.setItem(MEETING_INDEX_KEY,JSON.stringify(index));
    } catch {}
    refreshSaved(groupName);
  });
  function addIdentity() {
    const name = identity();
    if (!name) { status.textContent = 'اختر اسمك أولًا من الرئيسية أو الجدول الأسبوعي.'; return false; }
    const checkbox = d.querySelector('#meetingTeachers input[data-name="' + CSS.escape(name) + '"]');
    if (checkbox && !checkbox.checked) checkbox.click();
    status.textContent = 'أُضيف ' + teacherLabel(name) + ' إلى أعضاء الاجتماع.';
    return true;
  }
  addMe.addEventListener('click',addIdentity);
  if (identity()) {
    const checkbox = d.querySelector('#meetingTeachers input[data-name="' + CSS.escape(identity()) + '"]');
    if (checkbox && !checkbox.checked) checkbox.click();
  }
  function enhanceResults() {
    const members = [...d.querySelectorAll('#meetingTeachers input[data-name]:checked')].map(input => input.dataset.name);
    if (members.length < 2) return;
    const length = Number(duration.value);
    const ranked = meetingSlots(timetable(),members,length);
    slotsHost.replaceChildren();
    slotsHost.append(el('h3','','المواعيد المقترحة مرتبة من الأنسب'));
    if (!ranked.length) {
      slotsHost.append(el('div','no-slots',length === 2
        ? 'لا توجد حصتان متتاليتان يتفرغ خلالهما الجميع دون عبور الفسحة. جرّب مدة حصة واحدة أو عدّل الأعضاء.'
        : 'لا توجد حصة أسبوعية يتفرغ خلالها جميع المعلمين المختارين.'));
      return;
    }
    ranked.slice(0,12).forEach((slot,index) => {
      const row = el('div','tt-slot' + (index === 0 ? ' best' : ''));
      const text = el('div');
      const heading = el('strong');
      heading.append(el('span','tt-rank',String(index+1)),
        d.createTextNode(slot.day + ' — ' + (length === 2 ? 'الحصتان ' + slot.period + ' و' + (slot.period+1) : 'الحصة ' + slot.period) +
          ' · \u2066' + slot.start + '–' + slot.end + '\u2069' + (index === 0 ? ' · الأنسب' : '')));
      text.append(heading,el('small','',slot.reasons.join(' · ') || 'موعد مشترك متاح للجميع'));
      const copy = button('نسخ الدعوة',index === 0 ? 'tt-btn' : 'tt-btn secondary');
      copy.addEventListener('click',() => copyText(meetingInvite(subject.value.trim(),members,slot),status,'تم نسخ دعوة الاجتماع.'));
      row.append(text,copy);
      slotsHost.append(row);
    });
    if (ranked.length > 12) slotsHost.append(el('p','tt-note','توجد ' + (ranked.length-12) + ' مواعيد إضافية أقل ترتيبًا.'));
  }
  find.addEventListener('click',() => setTimeout(enhanceResults,0));
  duration.addEventListener('change',() => {
    if (d.querySelectorAll('#meetingTeachers input[data-name]:checked').length >= 2 && slotsHost.textContent.trim()) enhanceResults();
  });
  refreshSaved();
}

function init() {
  initHome();
  initNow();
  initWeekly();
  initClasses();
  initMeetings();
}
if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded',init,{once:true});
else init();
})(typeof window === 'undefined' ? globalThis : window);
