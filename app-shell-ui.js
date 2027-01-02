/* App shell panel: version, connectivity, install prompt, fullscreen. Local only. */
(function(){
'use strict';
var deferredInstall=null;
function status(win,nav){
  return {
    version:(win&&win.GRAVIS_VERSION)||'unknown',
    online:nav?nav.onLine!==false:true,
    standalone:!!(win&&win.matchMedia&&win.matchMedia('(display-mode: standalone)').matches),
    language:(nav&&nav.language)||'he'
  };
}
function init(){
  if(document.getElementById('appShell'))return;
  var box=document.createElement('section');box.id='appShell';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">מעטפת אפליקציה</h3><div id="asOut" aria-live="polite"></div>'+
    '<button type="button" id="asInstall" hidden>התקן אפליקציה</button> '+
    '<button type="button" id="asFull">מסך מלא</button> '+
    '<button type="button" id="asReload">רענן</button>';
  document.body.appendChild(box);
  var out=box.querySelector('#asOut'),installBtn=box.querySelector('#asInstall');
  function render(){var s=status(window,navigator);
    out.textContent='גרסה '+s.version+' · '+(s.online?'מחובר':'לא מחובר')+' · '+(s.standalone?'מותקן':'דפדפן')+' · '+s.language;}
  window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferredInstall=e;installBtn.hidden=false;});
  installBtn.addEventListener('click',function(){if(!deferredInstall)return;deferredInstall.prompt();
    deferredInstall.userChoice.then(function(){deferredInstall=null;installBtn.hidden=true;render();});});
  box.querySelector('#asFull').addEventListener('click',function(){
    if(document.fullscreenElement)document.exitFullscreen();
    else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen();});
  box.querySelector('#asReload').addEventListener('click',function(){window.location.reload();});
  window.addEventListener('online',render);window.addEventListener('offline',render);render();
}
var api={status:status};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.GravisAppShell=api;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
