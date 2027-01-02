/* Local backup: export/import local panel data as JSON. Nothing is uploaded. */
(function(){
'use strict';
var MAX_KEYS=500, MAX_CHARS=2000000;
function isLocalKey(k){return typeof k==='string'&&/gravis|jarvis/i.test(k)&&k!=='__proto__'&&k!=='constructor'&&k!=='prototype';}
function collect(storage){
  storage=storage||localStorage;var out={};
  for(var i=0;i<storage.length;i++){var k=storage.key(i);if(isLocalKey(k))out[k]=storage.getItem(k);}
  return out;
}
function validateImport(parsed){
  var data=parsed&&typeof parsed==='object'&&parsed.data&&typeof parsed.data==='object'?parsed.data:parsed;
  if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('קובץ גיבוי לא תקין');
  var entries={},keys=Object.keys(data),total=0,skipped=0;
  if(keys.length>MAX_KEYS)throw new Error('יותר מדי מפתחות בגיבוי');
  keys.forEach(function(k){
    if(!isLocalKey(k)||typeof data[k]!=='string'){skipped++;return;}
    total+=k.length+data[k].length;
    if(total>MAX_CHARS)throw new Error('הגיבוי גדול מדי');
    entries[k]=data[k];
  });
  if(!Object.keys(entries).length)throw new Error('אין בגיבוי נתוני GRAVIS מקומיים');
  return {entries:entries,skipped:skipped};
}
function applyImport(storage,entries){
  var n=0;Object.keys(entries).forEach(function(k){storage.setItem(k,entries[k]);n++;});return n;
}
function init(){
  if(document.getElementById('localBackup'))return;
  var box=document.createElement('section');box.id='localBackup';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">גיבוי מקומי</h3><button type="button" id="lbExport">הורד גיבוי JSON</button> <label>שחזר מגיבוי <input type="file" id="lbImport" accept="application/json,.json"></label><div id="lbOut" aria-live="polite"></div><p style="opacity:.8">הקובץ נוצר ונשחזר במכשיר בלבד ואינו מועלה לשרת; אין סנכרון ענן. שמור אותו במקום בטוח אם יש בו מידע אישי שהזנת.</p>';
  document.body.appendChild(box);
  var out=box.querySelector('#lbOut');
  box.querySelector('#lbExport').addEventListener('click',function(){var data=collect();var blob=new Blob([JSON.stringify({exportedAt:new Date().toISOString(),data:data},null,2)],{type:'application/json'});var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='gravis-local-backup.json';a.click();setTimeout(function(){URL.revokeObjectURL(a.href);},1000);out.textContent='יוצאו '+Object.keys(data).length+' מפתחות מקומיים.';});
  box.querySelector('#lbImport').addEventListener('change',function(ev){
    var file=ev.target.files&&ev.target.files[0];if(!file)return;
    file.text().then(function(text){
      var v=validateImport(JSON.parse(text));
      var count=Object.keys(v.entries).length;
      if(!window.confirm('לשחזר '+count+' מפתחות מקומיים? ערכים קיימים באותם מפתחות יוחלפו.')){out.textContent='השחזור בוטל.';return;}
      var n=applyImport(localStorage,v.entries);
      out.textContent='שוחזרו '+n+' מפתחות מקומיים'+(v.skipped?' (דולגו '+v.skipped+' לא־תקינים)':'')+'. רענן את הדף כדי לראות את הנתונים.';
    }).catch(function(e){out.textContent='שחזור נכשל: '+(e&&e.message?e.message:'קובץ לא תקין');});
    ev.target.value='';
  });
}
var api={collect:collect,validateImport:validateImport,applyImport:applyImport,isLocalKey:isLocalKey};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.LocalBackup=api;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
