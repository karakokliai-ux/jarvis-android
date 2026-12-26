/* Batch 43: daily briefing from local panels only. */
(function(){
'use strict';
function load(k){try{return JSON.parse(localStorage.getItem(k)||'[]');}catch(e){return [];}}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function init(){
  if(document.getElementById('dailyBriefing'))return;
  var box=document.createElement('section');box.id='dailyBriefing';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">תקציר יומי מקומי</h3><div id="dbOut" aria-live="polite"></div><button type="button" id="dbRefresh">רענן תקציר</button>';
  document.body.insertBefore(box,document.body.firstChild);
  function render(){
    var today=new Date().toISOString().slice(0,10);
    var tasks=load('jarvisTasksPlannerV1'),alerts=load('jarvisFinanceAlertsV1'),briefs=load('jarvisIntelBriefsV1'),capture=load('jarvisQuickCaptureV1');
    var overdue=tasks.filter(function(t){return !t.done&&t.due&&t.due<today;});
    var dueToday=tasks.filter(function(t){return !t.done&&t.due===today;});
    box.querySelector('#dbOut').innerHTML='<p>'+esc(new Date().toLocaleString('he-IL'))+'</p><ul><li>משימות באיחור: '+overdue.length+'</li><li>משימות להיום: '+dueToday.length+'</li><li>התראות FINANCE שמורות: '+alerts.length+' (בדיקה ידנית בפאנל)</li><li>תדריכי INTELLIGENCE: '+briefs.length+'</li><li>לכידות מהירות: '+capture.length+'</li><li>חיבור: '+(navigator.onLine?'מחובר':'לא מחובר')+'</li></ul>'+(overdue.length?'<p>באיחור: '+overdue.map(function(t){return esc(t.title);}).join(', ')+'</p>':'');
  }
  box.querySelector('#dbRefresh').addEventListener('click',render);render();
}
if(typeof window!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
