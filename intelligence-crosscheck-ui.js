/* Batch 30: INTELLIGENCE free-source cross-check. Fact / estimate / missing are kept separate. */
(function(){
'use strict';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function classify(results){
  var ok=results.filter(function(r){return r&&r.items&&r.items.length;});
  var failed=results.filter(function(r){return !r||r.error;});
  return {fact:ok,estimate:ok.length>=2?'נמצאו תוצאות ב-'+ok.length+' מקורות עצמאיים; זו הצלבה ראשונית, לא אימות מלא.':'אין מספיק מקורות עצמאיים להצלבה.',missing:failed.map(function(r){return r?r.source:'מקור לא ידוע';})};
}
function getJson(url){return fetch(url).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json();});}
function sources(q){
  var e=encodeURIComponent(q);
  return [
    getJson('https://api.gdeltproject.org/api/v2/doc/doc?query='+e+'&mode=ArtList&maxrecords=5&format=json').then(function(d){return {source:'GDELT',items:(d.articles||[]).map(function(a){return {title:a.title,url:a.url,time:a.seendate||'',by:a.domain||''};})};}).catch(function(){return {source:'GDELT',error:true,items:[]};}),
    getJson('https://hn.algolia.com/api/v1/search?query='+e+'&hitsPerPage=5').then(function(d){return {source:'Hacker News (Algolia)',items:(d.hits||[]).filter(function(h){return h.title;}).map(function(h){return {title:h.title,url:h.url||('https://news.ycombinator.com/item?id='+h.objectID),time:h.created_at||'',by:h.author||''};})};}).catch(function(){return {source:'Hacker News (Algolia)',error:true,items:[]};}),
    getJson('https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=5&srsearch='+e).then(function(d){return {source:'Wikipedia',items:(((d.query||{}).search)||[]).map(function(h){return {title:h.title,url:'https://en.wikipedia.org/wiki/'+encodeURIComponent(h.title.replace(/ /g,'_')),time:h.timestamp||'',by:'Wikipedia'};})};}).catch(function(){return {source:'Wikipedia',error:true,items:[]};})
  ];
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
    Promise.all(sources(q)).then(function(results){
      var c=classify(results),html='<h4>עובדה (מה שהמקורות החזירו)</h4>';
      if(!c.fact.length)html+='<p>לא נמצאו תוצאות.</p>';
      c.fact.forEach(function(r){html+='<strong>'+esc(r.source)+'</strong><ul>'+r.items.map(function(i){return '<li><a href="'+esc(i.url)+'" target="_blank" rel="noopener noreferrer">'+esc(i.title)+'</a> <small>'+esc(i.by)+' '+esc(i.time)+'</small></li>';}).join('')+'</ul>';});
      html+='<h4>הערכה</h4><p>'+esc(c.estimate)+'</p><h4>חסר</h4><p>'+(c.missing.length?('מקורות שלא החזירו תוצאה: '+esc(c.missing.join(', '))):'כל המקורות החזירו תוצאה; עדיין נדרש אימות אנושי לפני הסתמכות.')+'</p>';
      out.innerHTML=html;
    });
  });
}
var api={classify:classify};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.IntelligenceCrosscheck=api;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
