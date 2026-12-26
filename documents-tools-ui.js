/* Batch 35: DOCUMENTS local tools. Text is processed in the browser only. */
(function(){
'use strict';
function analyze(text){
  var words=(text.match(/\S+/g)||[]).length;
  var headings=text.split(/\n/).filter(function(l){return /^#{1,6}\s+/.test(l);}).map(function(l){return l.replace(/^#+\s+/,'');});
  var sentences=text.replace(/\s+/g,' ').match(/[^.!?]+[.!?]+/g)||[];
  return {words:words,chars:text.length,headings:headings,summary:sentences.slice(0,3).join(' ').trim(),readingMinutes:Math.max(1,Math.round(words/180))};
}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function init(){
  if(document.getElementById('documentsTools'))return;
  var box=document.createElement('section');box.id='documentsTools';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">DOCUMENTS — כלים מקומיים</h3><label>קובץ טקסט/Markdown <input id="dtFile" type="file" accept=".txt,.md,text/plain,text/markdown"></label><textarea id="dtText" rows="6" style="width:100%;margin-top:8px" placeholder="או הדביקו טקסט כאן"></textarea><label>חיפוש <input id="dtQ" maxlength="80"></label> <button type="button" id="dtAnalyze">נתח</button> <button type="button" id="dtDownload">הורד סיכום Markdown</button><div id="dtOut" aria-live="polite" style="margin-top:10px"></div><p style="opacity:.8">הקובץ נקרא בדפדפן בלבד ולא מועלה לשרת מהפאנל הזה.</p>';
  document.body.appendChild(box);
  var last=null;
  box.querySelector('#dtFile').addEventListener('change',function(){var f=this.files&&this.files[0];if(!f)return;f.text().then(function(t){box.querySelector('#dtText').value=t;});});
  box.querySelector('#dtAnalyze').addEventListener('click',function(){
    var text=box.querySelector('#dtText').value, a=analyze(text), q=box.querySelector('#dtQ').value.trim();last=a;
    var hits=q?(text.toLowerCase().split(q.toLowerCase()).length-1):0;
    box.querySelector('#dtOut').innerHTML='<p>מילים: '+a.words+' · תווים: '+a.chars+' · זמן קריאה משוער: '+a.readingMinutes+' דק׳'+(q?' · מופעי חיפוש: '+hits:'')+'</p>'+(a.headings.length?'<h4>כותרות</h4><ul>'+a.headings.map(function(h){return '<li>'+esc(h)+'</li>';}).join('')+'</ul>':'<p>לא נמצאו כותרות Markdown.</p>')+'<h4>סיכום חילוצי (משפטים ראשונים)</h4><p>'+esc(a.summary||'אין מספיק טקסט לסיכום.')+'</p>';
  });
  box.querySelector('#dtDownload').addEventListener('click',function(){
    if(!last)box.querySelector('#dtAnalyze').click();
    var md='# סיכום מסמך\n\nמילים: '+last.words+'\n\n'+last.summary+'\n';
    var blob=new Blob([md],{type:'text/markdown'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='document-summary.md';a.click();setTimeout(function(){URL.revokeObjectURL(a.href);},1000);
  });
}
var api={analyze:analyze};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.DocumentsTools=api;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
