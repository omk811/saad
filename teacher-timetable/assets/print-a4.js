/* SAAD unified A4 printing; attendance reports intentionally excluded. */
(function(root){
'use strict';
const PX_PER_MM=96/25.4;
function fitScale(width,height,landscape=false){
 const w=(landscape?297:210)-16,h=(landscape?210:297)-16;
 return Math.min(1,(w*PX_PER_MM-3)/Math.max(1,width),(h*PX_PER_MM-5)/Math.max(1,height));
}
if(typeof module!=='undefined')module.exports={fitScale};
if(!root.document)return;
const d=root.document;
let sheet=null;
function cleanup(){if(sheet)sheet.remove();sheet=null;d.documentElement.removeAttribute('data-saad-print');d.documentElement.style.removeProperty('--saad-print-scale');}
function prepare(){
 cleanup();
 const path=root.location.pathname, target=d.body.dataset.printTarget;
 const landscape=/emergency\.html|meetings\.html/.test(path)||['weeklyTimetable','studentClassTimetable','lookup'].includes(target);
 const width=landscape?281:194;
 d.documentElement.setAttribute('data-saad-print','');
 sheet=d.createElement('style');
 const common=`
 @page{size:A4 ${landscape?'landscape':'portrait'};margin:8mm}
 html[data-saad-print],html[data-saad-print] body{margin:0!important;padding:0!important;min-height:0!important;height:auto!important;max-height:none!important;background:white!important;overflow:visible!important}
 html[data-saad-print] body{width:${width}mm!important;max-width:none!important;zoom:var(--saad-print-scale,1);box-sizing:border-box!important}
 html[data-saad-print] main,html[data-saad-print] .wrap,html[data-saad-print] .app,html[data-saad-print] .student-main,html[data-saad-print] .shell{width:100%!important;max-width:none!important;min-width:0!important;margin:0!important;padding:0!important}
 html[data-saad-print] .weekly,html[data-saad-print] .tablewrap,html[data-saad-print] .student-scroll,html[data-saad-print] .meeting-matrix{overflow:visible!important;max-height:none!important}
 html[data-saad-print] table{max-width:100%;min-width:0!important}
 html[data-saad-print] .print-page,html[data-saad-print] .sheet{break-after:auto!important;page-break-after:auto!important;min-height:0!important;height:auto!important}
 html[data-saad-print] .print-page .phead{margin-bottom:1mm;padding-bottom:1mm;gap:2mm}
 html[data-saad-print] .print-page td,html[data-saad-print] .print-page th{padding:1mm!important}
 html[data-saad-print] .print-page .pfoot{margin-top:1mm;padding-top:1mm}
 html[data-saad-print] #printArea[data-scope=all]{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr));gap:2mm}
 html[data-saad-print] #printArea[data-scope=all] .print-page{min-width:0;font-size:7pt}
 html[data-saad-print] #printArea[data-scope=all] .print-page table{font-size:6pt}
 html[data-saad-print] #printArea[data-scope=all] .phead h1,html[data-saad-print] #printArea[data-scope=all] .phead h2{font-size:8pt}
 html[data-saad-print] #printArea[data-scope=all] .phead{display:block}
 html[data-saad-print] #printArea[data-scope=all] .pfoot,html[data-saad-print] #printArea[data-scope=all] .print-tag,html[data-saad-print] #printArea[data-scope=all] .tiny{font-size:6pt}
 html[data-saad-print] .meeting-layout{display:block!important}
 html[data-saad-print] .slot{padding:3px 6px!important;margin:2px 0!important}
 html[data-saad-print] #studentResults{padding:0!important;margin:0!important;border:0!important}
 html[data-saad-print] #studentResults td,html[data-saad-print] #studentResults th{padding:2px 3px!important}
 html[data-saad-print] #daily td.sig{height:5mm!important}
 html[data-saad-print] #daily th,html[data-saad-print] #daily td{padding:.7mm!important}
 html[data-saad-print] .school-bell{display:none!important}
 html[data-saad-print] body[data-print-target=studentClassTimetable] #studentClassTimetable{margin:0!important;padding:0!important;border:0!important;box-shadow:none!important}
 html[data-saad-print] body[data-print-target=studentClassTimetable] .student-timetable{width:100%!important;table-layout:fixed!important;font-size:9pt!important;border-collapse:collapse!important}
 html[data-saad-print] body[data-print-target=studentClassTimetable] .student-timetable td,html[data-saad-print] body[data-print-target=studentClassTimetable] .student-timetable th{padding:2mm 1mm!important;line-height:1.3!important;overflow-wrap:anywhere!important;white-space:normal!important;vertical-align:middle!important}
 html[data-saad-print] body[data-print-target=studentClassTimetable] .student-timetable th:first-child{width:10%!important}
 html[data-saad-print] body[data-print-target=studentClassTimetable] .student-lesson{display:block!important;line-height:1.3!important;min-height:0!important}
 html[data-saad-print] body[data-print-target=studentClassTimetable] .student-lesson small{display:block!important;font-size:8pt!important;line-height:1.3!important}
 html[data-saad-print] body[data-print-target=studentClassTimetable] .print-meta{font-size:14pt!important;margin:0 0 4mm!important}
 html[data-saad-print] body[data-print-target=studentClassTimetable] .foot{padding:2mm 0!important;margin:0!important}
 html[data-saad-print] .day-lesson{padding:3px 0!important}
 html[data-saad-print] .day-schedule{padding:0!important}
 `;
 // Some browsers fire beforeprint before switching to print media. Mirror the existing print rules for measurement.
 let printRules='';
 if(!root.matchMedia('print').matches){
  for(const s of Array.from(d.styleSheets)){try{for(const rule of Array.from(s.cssRules||[])){if(rule.conditionText&&/(^|\s|,)print($|\s|,)/.test(rule.conditionText)&&rule.cssRules){for(const inner of Array.from(rule.cssRules))printRules+=inner.cssText+'\n';}}}catch(_){}}
 }
 sheet.textContent=printRules+common;d.head.append(sheet);
 const b=d.body;
 const scale=fitScale(Math.max(b.scrollWidth,b.getBoundingClientRect().width),Math.max(b.scrollHeight,b.getBoundingClientRect().height),landscape);
 d.documentElement.style.setProperty('--saad-print-scale',String(scale));
}
root.addEventListener('beforeprint',prepare);
root.addEventListener('afterprint',cleanup);
root.SaadPrint={async print(){if(d.fonts)await d.fonts.ready;root.print();},fitScale};
})(typeof window==='undefined'?globalThis:window);
