/* Batch 40: INTELLIGENCE saved topics and local briefs. */
(function(){
'use strict';
var KEY='jarvisIntelBriefsV1';
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'[]');}catch(e){return [];}}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function init(){
  if(document.getElementById('intelBriefs'))return;
  var box=document.createElement('section');box.id='intelBriefs';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">INTELLIGENCE — תדריכים שמורים</h3><label>נושא <input id="ibTopic" maxlength="120"></label><br><label>עובדה <input id="ibFact" maxlength="300"></label><br><label>הערכה <input id="ibEst" maxlength="300"></label><br><label>חסר <input id="ibMissing" maxlength="300"></label><br><button type="button" id="ibSave">שמור תדריך</button> <button type="button" id="ibExport">ייצוא Markdown</button><div id="ibList" style="margin-top:10px"></div><p style="opacity:.8">נשמר מקומית בלבד. הפרדה בין עובדה, הערכה וחסר נשמרת בייצוא.</p>';
  document.body.appendChild(box);
  var briefs=load();
  function render(){box.querySelector('#ibList').innerHTML=briefs.map(function(b,i){return '<article><strong>'+esc(b.topic)+'</strong> <small>'+esc(b.at)+'</small><br>עובדה: '+esc(b.fact)+'<br>הערכה: '+esc(b.estimate)+'<br>חסר: '+esc(b.missing)+' <button type="button" data-del="'+i+'">מחק</button></article>';}).join('')||'<p>אין תדריכים שמורים.</p>';box.querySelectorAll('[data-del]').forEach(function(btn){btn.addEventListener('click',function(){briefs.splice(Number(btn.getAttribute('data-del')),1);localStorage.setItem(KEY,JSON.stringify(briefs));render();});});}
  box.querySelector('#ibSave').addEventListener('click',function(){var topic=box.querySelector('#ibTopic').value.trim();if(!topic)return;briefs.unshift({topic:topic,fact:box.querySelector('#ibFact').value.trim(),estimate:box.querySelector('#ibEst').value.trim(),missing:box.querySelector('#ibMissing').value.trim(),at:new Date().toISOString()});localStorage.setItem(KEY,JSON.stringify(briefs));render();});
  box.querySelector('#ibExport').addEventListener('click',function(){var md=briefs.map(function(b){return '# '+b.topic+'\n\n- עובדה: '+b.fact+'\n- הערכה: '+b.estimate+'\n- חסר: '+b.missing+'\n- נשמר: '+b.at+'\n';}).join('\n');var blob=new Blob([md],{type:'text/markdown'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='intelligence-briefs.md';a.click();setTimeout(function(){URL.revokeObjectURL(a.href);},1000);});
  render();
}
if(typeof window!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
