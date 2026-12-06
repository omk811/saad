/* Saad appearance — stores only a display preference, never credentials. */
(function(root){
'use strict';
const KEY='saad-appearance-v1', choices=['system','light','dark'];
function normalize(v){return choices.includes(v)?v:'system';}
function effective(v,dark){return normalize(v)==='system'?(dark?'dark':'light'):normalize(v);}
if(typeof module!=='undefined')module.exports={normalize,effective};
if(!root.document)return;
const d=root.document, media=root.matchMedia('(prefers-color-scheme: dark)');
let mode='system',control;
try{mode=normalize(root.localStorage.getItem(KEY));}catch(_){}
const meta=d.querySelector('meta[name="theme-color"]'), original=meta?.content||'#125c50';
function apply(){
 const value=effective(mode,media.matches);
 d.documentElement.dataset.saadTheme=value;
 if(meta)meta.content=value==='dark'?'#101c20':original;
 if(control)control.value=mode;
 root.dispatchEvent(new CustomEvent('saad-theme-change',{detail:{theme:value}}));
}
function mount(){
 if(d.getElementById('saad-theme-choice'))return;
 const box=d.createElement('label');box.className='saad-theme-control no-print';
 const title=d.createElement('span');title.textContent='المظهر';
 control=d.createElement('select');control.id='saad-theme-choice';control.setAttribute('aria-label','مظهر بوابة سعد');
 for(const [v,label] of [['system','تلقائي'],['light','نهاري'],['dark','ليلي']]){const option=d.createElement('option');option.value=v;option.textContent=label;control.append(option);}
 control.addEventListener('change',()=>{mode=normalize(control.value);try{root.localStorage.setItem(KEY,mode);}catch(_){}apply();});
 box.append(title,control);
 const host=d.querySelector('.topbar-actions')||d.querySelector('.exam-bar')||d.querySelector('header .header-bar')||d.querySelector('header .hero-content')||d.querySelector('header .hero-inner')||d.querySelector('header > div')||d.querySelector('header')||d.querySelector('.hero');
 if(host)host.append(box);else{box.classList.add('saad-theme-floating');d.body.append(box);}
 if(d.getElementById('reserveGate')){box.classList.add('saad-theme-floating');d.body.append(box);}
 if(d.getElementById('examLogin')){box.classList.add('saad-theme-floating');d.body.append(box);}
 apply();
}
apply();
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
if(media.addEventListener)media.addEventListener('change',apply);else media.addListener(apply);
root.addEventListener('storage',e=>{if(e.key===KEY||e.key===null){mode=normalize(e.newValue);apply();}});
})(typeof window==='undefined'?globalThis:window);
