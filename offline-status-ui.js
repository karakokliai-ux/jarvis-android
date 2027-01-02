/* Offline status: live connectivity panel + banner. */
(function(){
'use strict';
function describe(online,connection){
  var type=connection&&connection.effectiveType?connection.effectiveType:null;
  return {online:!!online,label:online?'מחובר לאינטרנט':'לא מחובר — מצב מקומי בלבד',effectiveType:type};
}
function init(){
  if(document.getElementById('offlineStatus'))return;
  var box=document.createElement('section');box.id='offlineStatus';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">מצב חיבור</h3><div id="osOut" aria-live="polite"></div>'+
    '<button type="button" id="osPing">בדוק שרת</button> <span id="osPingOut"></span>';
  document.body.appendChild(box);
  var out=box.querySelector('#osOut'),lastChange=new Date();
  function render(){
    var d=describe(navigator.onLine,navigator.connection);
    out.textContent=d.label+(d.effectiveType?' · '+d.effectiveType:'')+
      ' · שינוי אחרון: '+lastChange.toLocaleTimeString('he-IL');
    box.style.borderColor=d.online?'rgba(45,255,143,.5)':'rgba(255,176,32,.7)';
  }
  window.addEventListener('online',function(){lastChange=new Date();render();});
  window.addEventListener('offline',function(){lastChange=new Date();render();});
  box.querySelector('#osPing').addEventListener('click',function(){
    var el=box.querySelector('#osPingOut');el.textContent='בודק…';
    var started=Date.now();
    fetch('/api/health',{cache:'no-store'}).then(function(r){
      el.textContent='שרת: HTTP '+r.status+' · '+(Date.now()-started)+'ms';
    }).catch(function(){el.textContent='השרת לא נגיש כרגע.';});
  });
  render();
}
var api={describe:describe};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.GravisOfflineStatus=api;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
