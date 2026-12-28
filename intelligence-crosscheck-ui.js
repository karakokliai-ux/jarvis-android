/* Batch 30: INTELLIGENCE free-source cross-check via /api/intelligence. Fact / estimate / missing separate. Sources: GDELT, Hacker News, Wikipedia. */
(function(){
'use strict';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function classify(results){
  var ok=results.filter(function(r){return r&&r.items&&r.items.length;});
  var missing=results.filter(function(r){return !r||r.error||!r.items||!r.items.length;}).map(function(r){return r?r.source:'מקור לא ידוע';});
  return {fact:ok,estimate:ok.length>=2?'נמצאו תוצאות ב-'+ok.length+' מקורות עצמאיים; זו הצלבה ראשונית, לא אימות מלא.':'אין מספיק מקורות עצמאיים להצלבה.',missing:missing};
}
function init(){
  if(document.getElementById('intelCrosscheck'))return;
  var box=document.createElement('section');box.id='intelCrosscheck';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">INTELLIGENCE — הצלבת מקורות חינמיים</h3><label>נושא <input id="icQ" maxlength="120" placeholder="למשל: climate summit"></label> <button type="button" id="icGo">הצליב מקורות</button><div id="icOut" aria-live="polite" style="margin-top:10px">מקורות: GDELT, Hacker News, Wikipedia. ללא מפתח וללא חיוב.</div>';
  document.body.appendChild(box);
  box.querySelector('#icGo').addEventListener('click',function(){
    var q=box.querySelector('#icQ').value.trim(),out=box.querySelector('#icOut');
    if(q.length<2){out.textContent='הזינו נושא לחיפוש.';return;}
    out.textContent='מחפש במקורות...';
    fetch('/api/intelligence?q='+encodeURIComponent(q),{headers:(function(){try{var t=localStorage.getItem('gravis_owner_token');return t?{Authorization:'Bearer '+t}:{};}catch(e){return {};}})()}).then(function(r){return r.json();}).then(function(d){
      var c=classify((d&&d.results)||[]),html='<p>נשלף: '+esc(d&&d.retrievedAt||'לא צוין')+'</p><h4>עובדה (מה שהמקורות החזירו)</h4>';
      if(!c.fact.length)html+='<p>לא נמצאו תוצאות.</p>';
      c.fact.forEach(function(r){html+='<strong>'+esc(r.source)+'</strong><ul>'+r.items.map(function(i){return '<li><a href="'+esc(i.url)+'" target="_blank" rel="noopener noreferrer">'+esc(i.title)+'</a> <small>'+esc(i.by)+' '+esc(i.time)+'</small></li>';}).join('')+'</ul>';});
      html+='<h4>הערכה</h4><p>'+esc(c.estimate)+'</p><h4>חסר</h4><p>'+(c.missing.length?('מקורות שלא החזירו תוצאה: '+esc(c.missing.join(', '))):'כל המקורות החזירו תוצאה; עדיין נדרש אימות אנושי לפני הסתמכות.')+'</p>';
      out.innerHTML=html;
    }).catch(function(){out.textContent='החיפוש נכשל. ייתכן שהשירות עדיין לא נפרס בייצור.';});
  });
}
var api={classify:classify};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.IntelligenceCrosscheck=api;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
