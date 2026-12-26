/* Batch 36: SYSTEM diagnostics. No personal data, no secrets, unknown stays unknown. */
(function(){
'use strict';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function init(){
  if(document.getElementById('systemDiagnostics'))return;
  var box=document.createElement('section');box.id='systemDiagnostics';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">SYSTEM — אבחון</h3><div id="sdOut" aria-live="polite">בודק...</div><button type="button" id="sdRefresh">רענן אבחון</button> <button type="button" id="sdCopy">העתק אבחון</button> <button type="button" id="sdClear">נקה נתוני פאנלים מקומיים</button><p style="opacity:.8">האבחון לא כולל תוכן אישי או סודות. ניקוי מוחק רק מפתחות מקומיים של פאנלי JARVIS החדשים, לאחר אישור.</p>';
  document.body.appendChild(box);
  var lastText='';
  function render(){
    var conn=navigator.connection||{};
    var rows=[['חיבור',navigator.onLine?'מחובר':'לא מחובר'],['סוג רשת',conn.effectiveType||'לא ידוע'],['מצב מותקן',(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)?'כן':'לא / לא ידוע'],['שפה',navigator.language||'לא ידוע'],['אזור זמן',(Intl.DateTimeFormat().resolvedOptions().timeZone)||'לא ידוע'],['Service Worker',('serviceWorker' in navigator)?(navigator.serviceWorker.controller?'פעיל':'נתמך, לא פעיל כרגע'):'לא נתמך']];
    function show(extra){
      var all=rows.concat(extra||[]);lastText=all.map(function(r){return r[0]+': '+r[1];}).join('\n');
      box.querySelector('#sdOut').innerHTML='<ul>'+all.map(function(r){return '<li>'+esc(r[0])+': '+esc(r[1])+'</li>';}).join('')+'</ul>';
    }
    var extra=[];
    var p1=(navigator.storage&&navigator.storage.estimate)?navigator.storage.estimate().then(function(e){extra.push(['אחסון בשימוש (הערכה)',Math.round((e.usage||0)/1024)+' KB']);}).catch(function(){}):Promise.resolve();
    var p2=navigator.getBattery?navigator.getBattery().then(function(b){extra.push(['סוללה',Math.round(b.level*100)+'%'+(b.charging?' (נטענת)':'')]);}).catch(function(){}):Promise.resolve();
    Promise.all([p1,p2]).then(function(){show(extra);});
  }
  box.querySelector('#sdRefresh').addEventListener('click',render);
  box.querySelector('#sdCopy').addEventListener('click',function(){if(navigator.clipboard)navigator.clipboard.writeText(lastText);});
  box.querySelector('#sdClear').addEventListener('click',function(){
    if(!confirm('למחוק נתוני פאנלים מקומיים של JARVIS במכשיר זה?'))return;
    ['jarvisTasksPlannerV1','homeAgentNavCollapsed'].forEach(function(k){try{localStorage.removeItem(k);}catch(e){}});
    render();
  });
  window.addEventListener('online',render);window.addEventListener('offline',render);render();
}
if(typeof window!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
