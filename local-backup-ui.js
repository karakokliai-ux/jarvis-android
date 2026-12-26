/* Batch 48: export local panel data as JSON. Nothing is uploaded. */
(function(){
'use strict';
function collect(){var out={};for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.toLowerCase().indexOf('jarvis')>=0)out[k]=localStorage.getItem(k);}return out;}
function init(){
  if(document.getElementById('localBackup'))return;
  var box=document.createElement('section');box.id='localBackup';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">גיבוי מקומי</h3><button type="button" id="lbExport">הורד גיבוי JSON</button><div id="lbOut" aria-live="polite"></div><p style="opacity:.8">הקובץ נוצר במכשיר ואינו מועלה לשרת. שמור אותו במקום בטוח אם יש בו מידע אישי שהזנת.</p>';
  document.body.appendChild(box);
  box.querySelector('#lbExport').addEventListener('click',function(){var data=collect();var blob=new Blob([JSON.stringify({exportedAt:new Date().toISOString(),data:data},null,2)],{type:'application/json'});var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='jarvis-local-backup.json';a.click();setTimeout(function(){URL.revokeObjectURL(a.href);},1000);box.querySelector('#lbOut').textContent='יוצאו '+Object.keys(data).length+' מפתחות מקומיים.';});
}
var api={collect:collect};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.LocalBackup=api;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
