/* Batch 39: FINANCE local threshold alerts from existing history source. No recommendation. */
(function(){
'use strict';
var KEY='jarvisFinanceAlertsV1';
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'[]');}catch(e){return [];}}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function triggered(alert,price){return alert.dir==='above'?price>=alert.threshold:price<=alert.threshold;}
function init(){
  if(document.getElementById('financeAlerts'))return;
  var box=document.createElement('section');box.id='financeAlerts';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">FINANCE — התראות סף מקומיות</h3><label>סימול <input id="faSym" value="AAPL" maxlength="12"></label> <label>כיוון <select id="faDir"><option value="above">מעל</option><option value="below">מתחת</option></select></label> <label>סף <input id="faThr" type="number" step="any" min="0"></label> <button type="button" id="faAdd">הוסף התראה</button> <button type="button" id="faCheck">בדוק עכשיו</button><ul id="faList"></ul><div id="faOut" aria-live="polite"></div><p style="opacity:.8">בדיקה ידנית מהמקור הקיים, עם ספק וזמן. אינו המלצה ואינו התראה בזמן אמת.</p>';
  document.body.appendChild(box);
  var alerts=load();
  function render(){box.querySelector('#faList').innerHTML=alerts.map(function(a,i){return '<li>'+esc(a.symbol)+' '+(a.dir==='above'?'מעל':'מתחת')+' '+esc(a.threshold)+' <button type="button" data-del="'+i+'">מחק</button></li>';}).join('')||'<li>אין התראות.</li>';box.querySelectorAll('[data-del]').forEach(function(b){b.addEventListener('click',function(){alerts.splice(Number(b.getAttribute('data-del')),1);localStorage.setItem(KEY,JSON.stringify(alerts));render();});});}
  box.querySelector('#faAdd').addEventListener('click',function(){var s=box.querySelector('#faSym').value.trim().toUpperCase(),t=Number(box.querySelector('#faThr').value);if(!s||!(t>0))return;alerts.push({symbol:s,dir:box.querySelector('#faDir').value,threshold:t});localStorage.setItem(KEY,JSON.stringify(alerts));render();});
  box.querySelector('#faCheck').addEventListener('click',function(){
    var out=box.querySelector('#faOut');out.textContent='בודק...';
    Promise.all(alerts.map(function(a){return fetch('/api/finance?type=history&symbol='+encodeURIComponent(a.symbol)+'&range=1mo',{headers:(function(){try{var t=localStorage.getItem('gravis_owner_token');return t?{Authorization:'Bearer '+t}:{};}catch(e){return {};}})()}).then(function(r){return r.json();}).then(function(d){var pts=(d&&d.points)||[],last=pts[pts.length-1];if(!last)return a.symbol+': אין נתונים';return a.symbol+': '+last.close+' '+(d.currency||'')+' · ספק '+(d.provider||'לא צוין')+' · נשלף '+(d.retrievedAt||'לא צוין')+' · '+(triggered(a,Number(last.close))?'הסף נחצה':'הסף לא נחצה');}).catch(function(){return a.symbol+': בדיקה נכשלה';});})).then(function(rows){out.innerHTML=rows.map(function(r){return '<div>'+esc(r)+'</div>';}).join('')||'אין התראות לבדיקה.';});
  });
  render();
}
var api={triggered:triggered};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.FinanceAlerts=api;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
