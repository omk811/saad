const test=require('node:test'),assert=require('node:assert/strict');
const {dueEvents}=require('../teacher-timetable/assets/lesson-alerts.js');
const input={date:'2026-12-06',time:'07:35:10',teacher:'a',schedule:{a:{'الأحد':['1/5','']},b:{'الأحد':['2/5','3/5']}},bells:[['07:35','08:15'],['08:20','09:00']],from:'2026-11-01',to:'2027-03-25'};
test('only pinned teacher actual start and end',()=>{assert.deepEqual(dueEvents(input),[{kind:'start',slot:1,group:'1/5',at:'07:35'}]);assert.equal(dueEvents({...input,time:'08:15:03'})[0].kind,'end');assert.deepEqual(dueEvents({...input,time:'08:20:00'}),[]);assert.deepEqual(dueEvents({...input,start:false}),[])});
test('no weekend, closures, or out-of-season alerts',()=>{for(const x of [{date:'2026-12-04'},{closed:true},{date:'2027-04-04'},{teacher:'unknown'}])assert.deepEqual(dueEvents({...input,...x}),[])});
