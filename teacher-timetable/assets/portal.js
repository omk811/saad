'use strict';
(() => {
  const TZ = 'Asia/Muscat';
  const BELLS = [
    { label: 'الحصة الأولى', start: '07:35', end: '08:15' },
    { label: 'الحصة الثانية', start: '08:20', end: '09:00' },
    { label: 'الحصة الثالثة', start: '09:05', end: '09:45' },
    { label: 'الحصة الرابعة', start: '09:50', end: '10:30' },
    { label: 'الفسحة المدرسية', start: '10:30', end: '10:55' },
    { label: 'الحصة الخامسة', start: '10:55', end: '11:35' },
    { label: 'الحصة السادسة', start: '11:40', end: '12:20' },
    { label: 'الحصة السابعة', start: '12:25', end: '13:05' },
    { label: 'الحصة الثامنة', start: '13:10', end: '13:50' }
  ];

  const toMin = hm => {
    const [h, m] = hm.split(':').map(Number);
    return h * 60 + m;
  };

  function currentSchoolStatus(now) {
    const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: TZ }).format(now);
    const timeStr = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: TZ }).format(now);
    const displayTime = new Intl.DateTimeFormat('ar-OM', { hour: 'numeric', minute: '2-digit', timeZone: TZ }).format(now);
    if (weekday === 'Fri' || weekday === 'Sat') {
      return { active: false, text: 'عطلة نهاية الأسبوع · ' + displayTime };
    }
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(p=>[p.type,p.value]));
    const date=parts.year+'-'+parts.month+'-'+parts.day;
    if(date<'2026-11-01'||date>'2027-03-25')return {active:false,text:'التوقيت يحتاج تحديثًا · '+displayTime};
    if(window.SaadDayStatus){const s=window.SaadDayStatus(now);return {active:s.remaining!==null||s.current==='الفسحة',text:s.current+' · '+displayTime};}
    const mins = toMin(timeStr);
    const active = BELLS.find(b => mins >= toMin(b.start) && mins < toMin(b.end));
    if (active) {
      return { active: true, text: active.label + ' الآن · ' + displayTime };
    }
    if (mins < toMin(BELLS[0].start)) {
      return { active: false, text: 'قبل بداية الدوام · ' + displayTime };
    }
    if (mins >= toMin(BELLS[BELLS.length - 1].end)) {
      return { active: false, text: 'انتهى الدوام المدرسي · ' + displayTime };
    }
    return { active: true, text: 'فاصل بين الحصص · ' + displayTime };
  }

  function renderDateCard() {
    const dateLabel = document.getElementById('portal-date');
    if (!dateLabel) return;
    const now = new Date();
    const dayName = new Intl.DateTimeFormat('ar-OM', { weekday: 'long', timeZone: TZ }).format(now);
    const fullDate = new Intl.DateTimeFormat('ar-OM', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ }).format(now);
    const status = currentSchoolStatus(now);

    const wrap = document.createElement('div');
    const dayEl = document.createElement('strong');
    dayEl.textContent = dayName;
    const dateEl = document.createElement('span');
    dateEl.textContent = fullDate;
    wrap.append(dayEl, dateEl);

    const pill = document.createElement('div');
    pill.className = 'live-pill' + (status.active ? '' : ' is-idle');
    const dot = document.createElement('span');
    dot.className = 'live-dot';
    dot.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span');
    text.textContent = status.text;
    pill.append(dot, text);

    dateLabel.replaceChildren(wrap, pill);
  }

  if (window.SaadConfig && window.SaadConfig.ATTENDANCE_URL) {
    document.querySelectorAll('[data-attendance-link]').forEach(link => {
      link.setAttribute('href', window.SaadConfig.ATTENDANCE_URL);
    });
  }

  renderDateCard();
  setInterval(renderDateCard, 30000);
})();
