/* Data export: download visible chat as text or local GRAVIS data as JSON. Nothing uploaded. */
(function(){
'use strict';
function summarize(entries){
  return {keys:entries.length,totalChars:entries.reduce(function(s,e){return s+String(e.value||'').length;},0)};
}
function collectLocal(){
  var out=[];
  for(var i=0;i<localStorage.length;i++){
    var k=localStorage.key(i);
    if(k&&/gravis|jarvis/i.test(k))out.push({key:k,value:localStorage.getItem(k)});
  }
  return out;
}
function download(name,content,type){
  var blob=new Blob([content],{type:type}),a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=name;a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href);},1000);
}
function init(){
  if(document.getElementById('dataExport'))return;
  var box=document.createElement('section');box.id='dataExport';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">ייצוא נתונים</h3>'+
    '<button type="button" id="deChat">הורד שיחה (טקסט)</button> '+
    '<button type="button" id="deJson">הורד נתונים מקומיים (JSON)</button>'+
    '<div id="deOut" aria-live="polite"></div>'+
    '<p style="opacity:.8">הקובץ נוצר במכשיר ואינו מועלה לשרת.</p>';
  document.body.appendChild(box);
  var out=box.querySelector('#deOut');
  box.querySelector('#deChat').addEventListener('click',function(){
    var msgs=document.getElementById('messages');
    var text=msgs?msgs.innerText.trim():'';
    download('gravis-chat.txt',text||'(אין הודעות גלויות)','text/plain;charset=utf-8');
    out.textContent='יוצאו '+text.length+' תווים מהשיחה הגלויה.';
  });
  box.querySelector('#deJson').addEventListener('click',function(){
    var entries=collectLocal(),s=summarize(entries),data={};
    entries.forEach(function(e){data[e.key]=e.value;});
    download('gravis-data-export.json',JSON.stringify({exportedAt:new Date().toISOString(),data:data},null,2),'application/json');
    out.textContent='יוצאו '+s.keys+' מפתחות מקומיים ('+s.totalChars+' תווים).';
  });
}
var api={summarize:summarize};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.GravisDataExport=api;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
