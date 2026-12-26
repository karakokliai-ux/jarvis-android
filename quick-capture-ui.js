/* Batch 42: quick capture inbox, local only. */
(function(){
'use strict';
var KEY='jarvisQuickCaptureV1';
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'[]');}catch(e){return [];}}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function init(){
  if(document.getElementById('quickCapture'))return;
  var box=document.createElement('section');box.id='quickCapture';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">לכידה מהירה</h3><textarea id="qcText" rows="3" style="width:100%" placeholder="רעיון, תזכורת או קישור"></textarea><label>תגית <input id="qcTag" maxlength="40" placeholder="למשל: רעיון"></label> <button type="button" id="qcSave">שמור</button> <button type="button" id="qcExport">ייצוא</button><label>חיפוש <input id="qcQ" maxlength="80"></label><div id="qcList" style="margin-top:10px"></div><p style="opacity:.8">נשמר מקומית בלבד במכשיר.</p>';
  document.body.appendChild(box);
  var items=load();
  function render(){var q=box.querySelector('#qcQ').value.trim().toLowerCase();box.querySelector('#qcList').innerHTML=items.filter(function(x){return !q||(x.text+' '+x.tag).toLowerCase().indexOf(q)>-1;}).map(function(x){var i=items.indexOf(x);return '<article>'+esc(x.text)+' <small>'+esc(x.tag)+' · '+esc(x.at)+'</small> <button type="button" data-del="'+i+'">מחק</button></article>';}).join('')||'<p>אין פריטים.</p>';box.querySelectorAll('[data-del]').forEach(function(b){b.addEventListener('click',function(){items.splice(Number(b.getAttribute('data-del')),1);localStorage.setItem(KEY,JSON.stringify(items));render();});});}
  box.querySelector('#qcSave').addEventListener('click',function(){var t=box.querySelector('#qcText').value.trim();if(!t)return;items.unshift({text:t,tag:box.querySelector('#qcTag').value.trim(),at:new Date().toISOString()});box.querySelector('#qcText').value='';localStorage.setItem(KEY,JSON.stringify(items));render();});
  box.querySelector('#qcQ').addEventListener('input',render);
  box.querySelector('#qcExport').addEventListener('click',function(){var blob=new Blob([JSON.stringify(items,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='quick-capture.json';a.click();setTimeout(function(){URL.revokeObjectURL(a.href);},1000);});
  render();
}
if(typeof window!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
