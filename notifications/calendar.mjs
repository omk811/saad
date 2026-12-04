// Academic calendar 2026–2027; dates in Oman local time.
export const WINTER=[['07:35','08:15'],['08:20','09:00'],['09:05','09:45'],['09:50','10:30'],['10:55','11:35'],['11:40','12:20'],['12:25','13:05'],['13:10','13:50']];
export function isSchoolDay(date){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;
 const day=new Date(date+'T12:00:00+04:00').getUTCDay();
 if(!Number.isFinite(day)||day===5||day===6)return false;
 if(!((date>='2026-12-06'&&date<='2026-12-17')||(date>='2027-01-31'&&date<='2027-05-31')))return false;
 if(date==='2027-02-24')return false;
 // Conservative provisional Eid windows; update to official announcements.
 if((date>='2027-03-07'&&date<='2027-03-13')||(date>='2027-05-16'&&date<='2027-05-20'))return false;
 return true;
}
export function validBells(value){
 return Array.isArray(value)&&value.length===8&&value.every((p,i)=>Array.isArray(p)&&p.length===2&&p.every(t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t))&&p[0]<p[1]&&(!i||value[i-1][1]<=p[0]));
}
export function bellsFor(date,override){
 if(!isSchoolDay(date)||override?.closed)return [];
 if(override?.bells){try{const b=JSON.parse(override.bells);return validBells(b)?b:[]}catch{return []}}
 // Do not assume winter hours during Ramadan or after the approved winter period.
 if(date>='2027-02-08'&&date<='2027-03-13')return [];
 return date<='2027-03-25'?WINTER:[];
}
