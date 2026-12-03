/* جرس المدرسة الشتوي — الأستاذ خليل البلوشي */
'use strict';
window.SaadSchoolTimes=Object.freeze({from:'2026-11-01',to:'2027-03-25',periods:Object.freeze([['07:35','08:15'],['08:20','09:00'],['09:05','09:45'],['09:50','10:30'],['10:55','11:35'],['11:40','12:20'],['12:25','13:05'],['13:10','13:50']].map(Object.freeze))});
document.addEventListener('DOMContentLoaded',()=>{
 const style=document.createElement('style');style.textContent='.school-period-time{display:block;white-space:nowrap;font-size:.75rem;font-weight:500;line-height:1.6;margin-top:4px;font-variant-numeric:tabular-nums}.school-bell{margin:12px 0;padding:12px 16px;border:1px solid #cfdfda;border-radius:12px;background:#f3f8f6;color:#173e42}.school-bell summary{cursor:pointer;font-weight:700}.school-bell-grid{display:flex;flex-wrap:wrap;gap:12px;margin-top:12px}.school-bell-grid span{display:inline-block;padding:6px 10px;border:1px solid #cfdfda;border-radius:8px}.school-bell p{margin:8px 0;font-size:.9rem}@media print{.school-period-time{font-size:8pt;color:#111!important}.school-bell{display:none!important}}';document.head.append(style);
 const main=document.querySelector('main');if(!main)return;
 const labels=['الأولى','الثانية','الثالثة','الرابعة','الخامسة','السادسة','السابعة','الثامنة'];
 const panel=document.createElement('details');panel.className='school-bell';
 panel.innerHTML='<summary>التوقيت الشتوي للحصص · بداية ونهاية كل حصة</summary><p>من ١ نوفمبر ٢٠٢٦ إلى ٢٥ مارس ٢٠٢٧ · توقيت سلطنة عُمان بنظام ٢٤ ساعة. الوقت الأول للبداية والثاني للنهاية.</p><div class="school-bell-grid"><span>الطابور <bdi>07:20 – 07:35</bdi></span>'+window.SaadSchoolTimes.periods.map((t,i)=>'<span>الحصة '+labels[i]+' <bdi>'+t.join(' – ')+'</bdi></span>').join('')+'<span>الفسحة <bdi>10:30 – 10:55</bdi></span></div>';
 main.prepend(panel);
});
