/* Batch 41: panel organizer for the added JARVIS panels. */
(function(){
'use strict';
var IDS=['financePriceChart','intelCrosscheck','androidPermissions','homeAgentNav','voiceExperience','tasksPlanner','documentsTools','systemDiagnostics','navigationTools','a11yPrefs','financeAlerts','intelBriefs'];
function panels(){return IDS.map(function(id){return document.getElementById(id);}).filter(Boolean);}
function init(){
  if(document.getElementById('panelOrganizer'))return;
  var box=document.createElement('section');box.id='panelOrganizer';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">ארגון פאנלים</h3><button type="button" id="poCollapse">כווץ הכל</button> <button type="button" id="poExpand">הרחב הכל</button> <label>קפוץ לפאנל <select id="poJump"></select></label>';
  document.body.insertBefore(box,document.body.firstChild);
  var sel=box.querySelector('#poJump');
  function refresh(){sel.innerHTML=panels().map(function(p){var h=p.querySelector('h3');return '<option value="'+p.id+'">'+(h?h.textContent:p.id)+'</option>';}).join('');}
  box.querySelector('#poCollapse').addEventListener('click',function(){panels().forEach(function(p){p.style.display='none';});});
  box.querySelector('#poExpand').addEventListener('click',function(){panels().forEach(function(p){p.style.display='';});refresh();});
  sel.addEventListener('change',function(){var p=document.getElementById(sel.value);if(p){p.style.display='';p.scrollIntoView({behavior:'smooth',block:'start'});}});
  setTimeout(refresh,500);refresh();
}
if(typeof window!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
