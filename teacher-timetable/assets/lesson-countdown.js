/* Countdown derived from the selected Oman-local timetable, not device timezone. */
(function(root){'use strict';
function seconds(time){if(typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time))return null;const [h,m,s=0]=time.split(':').map(Number);return h*3600+m*60+s;}
function remaining(target,now){const a=seconds(target),b=seconds(now);if(a===null||b===null||a<=b)return null;const n=a-b;return [Math.floor(n/3600),Math.floor(n%3600/60),n%60].map(x=>String(x).padStart(2,'0')).join(':');}
function values(plan,time){return {current:remaining(plan?.end,time),next:remaining(plan?.next,time)};}
const api={seconds,remaining,values};if(typeof module!=='undefined')module.exports=api;root.SaadLessonCountdown=api;
})(typeof window==='undefined'?globalThis:window);
