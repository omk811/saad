/* بوابة سعد — تحديد المعلمين الغائبين بمربعات اختيار واضحة */
'use strict';
(function(root){
  function normalize(value){
    return String(value||'')
      .normalize('NFKC')
      .replace(/[\u064B-\u065F\u0670]/g,'')
      .replace(/[أإآٱ]/g,'ا')
      .replace(/ى/g,'ي')
      .replace(/ة/g,'ه')
      .replace(/\s+/g,' ')
      .trim()
      .toLowerCase();
  }
  function filterTeachers(names,query){
    const q=normalize(query);
    const unique=[...new Set((names||[]).filter(Boolean))];
    return q?unique.filter(name=>normalize(name).includes(q)):unique;
  }
  function toggleSelection(selected,name,checked){
    const next=new Set(selected||[]);
    if(checked)next.add(name);else next.delete(name);
    return next;
  }
  function selectVisible(selected,visible){
    const next=new Set(selected||[]);
    (visible||[]).forEach(name=>next.add(name));
    return next;
  }
  function planExtraction({records=[],schedule={},selected=[],date,day,makeId}={}){
    const names=[...new Set(selected||[])];
    const existing=new Set(records
      .filter(r=>r.date===date&&r.day===day)
      .map(r=>r.absent+'\u0000'+Number(r.period)));
    const rows=[],missing=[];
    let duplicates=0,teachersWithLessons=0;
    for(const name of names){
      const daySchedule=schedule?.[name]?.[day]||{};
      const lessons=Object.entries(daySchedule)
        .filter(([,className])=>className)
        .map(([period,className])=>({period:Number(period),className}))
        .sort((a,b)=>a.period-b.period);
      if(!lessons.length){missing.push(name);continue;}
      teachersWithLessons++;
      for(const lesson of lessons){
        const key=name+'\u0000'+lesson.period;
        if(existing.has(key)){duplicates++;continue;}
        existing.add(key);
        rows.push({
          id:makeId?makeId():Date.now()+Math.random(),
          date,day,absent:name,period:lesson.period,
          className:lesson.className,reserve:''
        });
      }
    }
    return{names,rows,missing,duplicates,teachersWithLessons};
  }
  const api={normalize,filterTeachers,toggleSelection,selectVisible,planExtraction};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.SaadAbsentPicker=api;
})(typeof window==='undefined'?globalThis:window);
