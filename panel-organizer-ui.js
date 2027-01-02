/* Batch 41 + batch mode: panel organizer for all added JARVIS panels.
   Compact mode caps each panel height with internal scroll, persisted
   locally, so the page itself stops being one long scroll. */
(function(){
'use strict';
var IDS=['financePriceChart','intelCrosscheck','androidPermissions','voiceExperience','tasksPlanner','documentsTools','systemDiagnostics','navigationTools','a11yPrefs','financeAlerts','intelBriefs','quickCapture','dailyBriefing','focusTimer','unitConverter','worldClock','habitTracker','localBackup','searchHistory','themeCustomizer','dataExport','offlineStatus','performanceMonitor'];
var KEY='jarvisPanelCompactV1';
function panels(){return IDS.map(function(id){return document.getElementById(id);}).filter(Boolean);}
function isCompact(){try{return localStorage.getItem(KEY)==='1';}catch(e){return false;}}
function applyCompact(on){
  panels().forEach(function(p){
    if(on){p.style.maxHeight='180px';p.style.overflow='auto';}
    else{p.style.maxHeight='';p.style.overflow='';}
  });
  try{localStorage.setItem(KEY,on?'1':'0');}catch(e){}
}
function init(){
  if(document.getElementById('panelOrganizer'))return;
  var box=document.createElement('section');box.id='panelOrganizer';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">ארגון פאנלים</h3><button type="button" id="poCollapse">כווץ הכל</button> <button type="button" id="poExpand">הרחב הכל</button> <button type="button" id="poCompact" aria-pressed="false">מצב קומפקטי</button> <label>קפוץ לפאנל <select id="poJump"></select></label> <span id="poCount" aria-live="polite"></span>';
  document.body.insertBefore(box,document.body.firstChild);
  var sel=box.querySelector('#poJump');
  var compactBtn=box.querySelector('#poCompact');
  function refresh(){
    var list=panels();
    sel.innerHTML=list.map(function(p){var h=p.querySelector('h3');return '<option value="'+p.id+'">'+(h?h.textContent:p.id)+'</option>';}).join('');
    box.querySelector('#poCount').textContent=list.length+' פאנלים';
    compactBtn.setAttribute('aria-pressed',isCompact()?'true':'false');
  }
  var collapseBtn=box.querySelector('#poCollapse'),expandBtn=box.querySelector('#poExpand');
  collapseBtn.setAttribute('aria-expanded','true');expandBtn.setAttribute('aria-expanded','true');
  collapseBtn.addEventListener('click',function(){panels().forEach(function(p){p.style.display='none';});collapseBtn.setAttribute('aria-expanded','false');expandBtn.setAttribute('aria-expanded','false');box.querySelector('#poCount').textContent='כל הפאנלים כווצו';});
  expandBtn.addEventListener('click',function(){panels().forEach(function(p){p.style.display='';});collapseBtn.setAttribute('aria-expanded','true');expandBtn.setAttribute('aria-expanded','true');refresh();});
  compactBtn.addEventListener('click',function(){applyCompact(!isCompact());refresh();});
  sel.addEventListener('change',function(){var p=document.getElementById(sel.value);if(p){p.style.display='';var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;p.scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'});p.setAttribute('tabindex','-1');p.focus({preventScroll:true});}});
  if(isCompact())applyCompact(true);
  setTimeout(function(){refresh();if(isCompact())applyCompact(true);},500);refresh();
}
var api={panelIds:IDS.slice()};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.PanelOrganizer=api;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
