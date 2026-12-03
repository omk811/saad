const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/../teacher-timetable/emergency.html','utf8');
const engine=html.match(/<script id="readinessMergeEngine">([\s\S]*?)<\/script>/)[1];
const context={};vm.createContext(context);vm.runInContext(engine,context);const api=context.SaadReadinessMerge;
const seed=JSON.parse(html.match(/id="seed">(.*?)<\/script>/s)[1]);
const official=JSON.parse(html.match(/id="officialSchedule">(.*?)<\/script>/s)[1]);
const subjects=['التربية الإسلامية','اللغة العربية','اللغة الإنجليزية','الرياضيات','العلوم','الدراسات الاجتماعية'];
const copy=x=>JSON.parse(JSON.stringify(x));
function plan(){const p=copy(seed),normal=s=>s.normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/\s+/g,'');p.base=[];let id=100;for(const [name,alias,days]of official.teachers){let t=p.teachers.find(t=>[name,alias].filter(Boolean).some(n=>normal(n)===normal(t.name)));if(!t){t={id:String(id++),name,subjects:[]};p.teachers.push(t)}days.forEach((ps,d)=>ps.forEach((c,i)=>{if(c)p.base.push({teacher:t.id,class:c.split('/').reverse().join('/'),day:d,slot:i+1})}));}return p;}
function verify(p,r){assert.equal(r.complete,true,JSON.stringify(r.diagnostics));assert.equal(r.rows.length,p.rows.length);assert.equal(r.rows.filter(x=>x.kind==='remote').length,480);
 const cells=new Set();for(const row of r.rows.filter(x=>x.kind==='remote')){assert(row.teacher);const k=[row.class,row.day,row.slot].join('|');assert(!cells.has(k));cells.add(k);const t=p.teachers.find(t=>t.id===row.teacher);assert(t.subjects.includes(row.subject));assert(p.base.some(b=>b.teacher===t.id&&b.class===row.class));}
 for(const c of p.classes){const quota=[3,4,3,+c[0]<7?5:4,+c[0]<7?3:4,2];subjects.forEach((sub,i)=>assert.equal(r.rows.filter(x=>x.kind==='remote'&&x.class===c&&x.subject===sub).length,quota[i]));}
 const sessions=api.sessions(r.rows),booked=new Set();for(const g of sessions){const a=g[0];for(const b of g){assert.equal(b.teacher,a.teacher);assert.equal(b.subject,a.subject);assert.equal(b.class[0],a.class[0]);assert.equal(b.link,a.link);}const k=[a.teacher,a.day,a.slot].join('|');assert(!booked.has(k),k);booked.add(k);}
 for(const t of p.teachers)for(let d=0;d<5;d++){const slots=sessions.filter(g=>g[0].teacher===t.id&&g[0].day===d).map(g=>g[0].slot);assert(slots.length<=3);assert(![1,2].some(start=>[start,start+1,start+2].every(s=>slots.includes(s))));}
 assert.deepEqual(copy(r.rows.filter(x=>x.kind==='training')),p.rows.filter(x=>x.kind==='training'));
 return sessions;
}
test('full 24-class week, original teachers, quotas and bounded online workload',()=>{const p=plan(),before=JSON.stringify(p);const sessions=verify(p,api.solve(p,subjects));assert.equal(JSON.stringify(p),before);assert.equal(sessions.length,178);assert(sessions.some(g=>g.length===5));});
test('same teacher grade and subject only; forged merge id cannot hide a conflict',()=>{const r=api.solve(plan(),subjects),g=api.sessions(r.rows).find(g=>g.length>1),a=g[0],b=g[1];assert(api.sameSession(a,b));for(const field of ['teacher','subject','day','slot'])assert(!api.sameSession(a,{...b,[field]:field==='day'?4:field==='slot'?8:'other'}));assert(!api.sameSession(a,{...b,class:'8/9'}));assert(!api.sameSession(a,{...b,mergeId:''}));});
test('links and training survive a repeat allocation; incompatible links remain reviewable',()=>{const p=plan(),r=api.solve(p,subjects);p.rows=copy(r.rows);const group=api.sessions(p.rows).find(g=>g.length>1);group.forEach(x=>x.link='https://example.org/shared');const out=api.solve(p,subjects);verify(p,out);assert.equal(out.rows.filter(x=>x.link==='https://example.org/shared').length,group.length);group[1].link='https://example.org/second';const changed=api.solve(p,subjects);assert(changed.rows.some(x=>x.previousLink==='https://example.org/second'));assert(!changed.rows.some(x=>x.link==='https://example.org/second'));});
test('non-live records and incomplete weeks never get replaced with a partial result',()=>{for(const alter of [p=>p.rows.find(r=>r.kind==='remote').mode='async',p=>p.rows.splice(p.rows.findIndex(r=>r.kind==='remote'),1),p=>p.teachers.forEach(t=>t.subjects=[])]){const p=plan();alter(p);const r=api.solve(p,subjects);assert.equal(r.complete,false);assert.deepEqual(copy(r.rows),p.rows);}});
test('teacher absence is honored or produces a complete diagnostic without mutating the plan',()=>{const p=plan();p.absences.push({teacher:'13',day:0,reason:'test'});const r=api.solve(p,subjects);verify(p,r);assert(!r.rows.some(x=>x.kind==='remote'&&x.teacher==='13'&&x.day===0));p.absences.push({teacher:'13',day:-1,reason:'test'});const failed=api.solve(p,subjects);assert.equal(failed.complete,false);assert.deepEqual(copy(failed.rows),p.rows);});
test('editor validation, publication and print recognize shared sessions',()=>{
 const p=plan(),r=api.solve(p,subjects);p.rows=copy(r.rows);p.mergeEnabled=true;
 const app=html.match(/<script>\s*'use strict';\s*const DAYS=([\s\S]*?)<\/script>/)[0];
 const ctx={S:p,SaadReadinessMerge:api,SUBJECTS:subjects,DAYS:['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس'],MODES:{live:'متزامن',async:'غير متزامن'},seed:p};
 ctx.active=r=>r.mode==='live'||r.mode==='async';ctx.assigned=r=>ctx.active(r)&&!!r.teacher;ctx.absent=(t,d)=>p.absences.some(a=>a.teacher===t&&(a.day===-1||a.day===d));ctx.trainingBusy=()=>false;
 ctx.sameMergedSession=(a,b)=>p.mergeEnabled&&api.sameSession(a,b);ctx.sharedSessions=rows=>api.sessions(rows);ctx.name=id=>p.teachers.find(t=>t.id===id)?.name;ctx.cls=c=>c;ctx.esc=s=>String(s??'');ctx.readinessToday=()=> '2026-12-03';ctx.clone=copy;
 vm.createContext(ctx);
 vm.runInContext(app.slice(app.indexOf('function onlineDayLoad('),app.indexOf('function opt(')),ctx);
 vm.runInContext(app.slice(app.indexOf('function publicationIssues('),app.indexOf('function newFollowupId(')),ctx);
 vm.runInContext(app.slice(app.indexOf('function printWeek('),app.indexOf('function buildPrint(')),ctx);
 vm.runInContext(app.slice(app.indexOf('const FOLLOWUP_CHECKS='),app.indexOf('function trainingCoverage(')),ctx);
 const normalized=ctx.normalizeFollowup(copy(p));assert.equal(normalized.mergeEnabled,true);assert(normalized.rows.some(r=>r.mergeId));
 for(const row of p.rows.filter(r=>r.kind==='remote'))assert.deepEqual(copy(ctx.issuesFor(row,p.rows)),[]);
 p.rows.filter(r=>r.kind==='remote').forEach(r=>r.link='https://example.org/live');
 for(let day=0;day<5;day++)assert.deepEqual(copy(ctx.publicationIssues(p,day,[1,2,3,4])),[]);
 const g=api.sessions(p.rows).find(g=>g.length>1),teacher=p.teachers.find(t=>t.id===g[0].teacher);assert(ctx.eligible(teacher,g[0],p.rows));
 const printed=ctx.printWeek(g,[g[0].day],[g[0].slot],true);for(const r of g)assert(printed.includes(r.class));assert.equal(printed.split('<b>'+g[0].subject+'</b>').length-1,1);
 const forged={...g[1],class:'8/9'};assert(ctx.issuesFor(forged,[g[0],forged]).includes('المعلم مرتبط باجتماع آخر في التوقيت نفسه'));
});
