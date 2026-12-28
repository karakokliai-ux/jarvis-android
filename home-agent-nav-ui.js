/* Batch 32: tidy home + quick navigation between the six agents. Original UI is preserved. */
(function(){
'use strict';
var AGENTS=[['FINANCE','פיננסים'],['INTELLIGENCE','מודיעין'],['DOCUMENTS','מסמכים'],['NAVIGATION','ניווט'],['TASKS','משימות'],['SYSTEM','מערכת']];
function findTarget(name,nav){
  var els=Array.prototype.slice.call(document.querySelectorAll('button,a,[role="button"],.tile,.card,section')); 
  return els.filter(function(el){return !nav.contains(el)&&(el.textContent||'').toUpperCase().indexOf(name)>-1;})[0]||null;
}
function go(name,nav,status){
  var target=findTarget(name,nav);
  if(target){target.scrollIntoView({behavior:'smooth',block:'center'});if(target.tagName==='BUTTON'||target.tagName==='A')target.click();status.textContent='עברת ל-'+name;return;}
  var input=document.querySelector('textarea,input[type="text"],input:not([type])');
  if(input){input.focus();if(!input.value)input.value=name+': ';input.dispatchEvent(new Event('input',{bubbles:true}));status.textContent='לא נמצא כרטיס '+name+' במסך; הוכן קלט לפנייה אליו.';}
  else status.textContent='לא נמצא יעד '+name+' במסך הנוכחי.';
}
function init(){
  if(document.getElementById('homeAgentNav'))return;
  var nav=document.createElement('nav');nav.id='homeAgentNav';nav.dir='rtl';nav.setAttribute('aria-label','ניווט מהיר בין הסוכנים');
  nav.style.cssText='margin:12px;padding:12px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  var collapsed=false;try{collapsed=localStorage.getItem('homeAgentNavCollapsed')==='1';}catch(e){}
  nav.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><strong>בית — שישה מומחי מודל + SECURITY מקומי</strong><button type="button" id="hanToggle">'+(collapsed?'הצג':'כווץ')+'</button></div><div id="hanGrid" style="display:'+(collapsed?'none':'grid')+';grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px">'+AGENTS.map(function(a){return '<button type="button" data-agent="'+a[0]+'" style="padding:12px 6px;border-radius:12px">'+a[0]+'<br><small>'+a[1]+'</small></button>';}).join('')+'</div><div id="hanSecurity" style="display:'+(collapsed?'none':'block')+';margin-top:8px;padding:10px 6px;border:1px dashed rgba(255,255,255,.25);border-radius:12px;text-align:center">SECURITY<br><small>בדיקת מדיניות מקומית מייעצת בלבד במועצת הסוכנים — בלי קריאת מודל, הרשאות או ביצוע</small></div><div id="hanStatus" aria-live="polite" style="margin-top:8px"></div>';
  document.body.insertBefore(nav,document.body.firstChild);
  var status=nav.querySelector('#hanStatus');
  nav.querySelectorAll('[data-agent]').forEach(function(btn){btn.addEventListener('click',function(){go(btn.getAttribute('data-agent'),nav,status);});});
  nav.querySelector('#hanToggle').addEventListener('click',function(){
    var grid=nav.querySelector('#hanGrid'),hide=grid.style.display!=='none';
    grid.style.display=hide?'none':'grid';nav.querySelector('#hanSecurity').style.display=hide?'none':'block';this.textContent=hide?'הצג':'כווץ';
    try{localStorage.setItem('homeAgentNavCollapsed',hide?'1':'0');}catch(e){}
  });
}
var api={AGENTS:AGENTS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.HomeAgentNav=api;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
