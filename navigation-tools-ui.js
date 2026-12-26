/* Batch 37: NAVIGATION. Location is requested only after explicit click. */
(function(){
'use strict';
var KEY='jarvisSavedPlacesV1';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'[]');}catch(e){return [];}}
function init(){
  if(document.getElementById('navigationTools'))return;
  var box=document.createElement('section');box.id='navigationTools';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">NAVIGATION</h3><button type="button" id="ntLocate">מצא את המיקום שלי</button><div id="ntOut" aria-live="polite" style="margin:8px 0">המיקום לא יתבקש עד שתלחצו.</div><label>חיפוש מקום <input id="ntQ" maxlength="100"></label> <button type="button" id="ntSearch">פתח במפה</button> <button type="button" id="ntSave">שמור מקום</button><ul id="ntSaved"></ul>';
  document.body.appendChild(box);
  var places=load();
  function render(){box.querySelector('#ntSaved').innerHTML=places.map(function(p,i){return '<li><a target="_blank" rel="noopener noreferrer" href="https://www.openstreetmap.org/search?query='+encodeURIComponent(p)+'">'+esc(p)+'</a> <button type="button" data-del="'+i+'">מחק</button></li>';}).join('');box.querySelectorAll('[data-del]').forEach(function(b){b.addEventListener('click',function(){places.splice(Number(b.getAttribute('data-del')),1);localStorage.setItem(KEY,JSON.stringify(places));render();});});}
  box.querySelector('#ntLocate').addEventListener('click',function(){
    var out=box.querySelector('#ntOut');
    if(!navigator.geolocation){out.textContent='מיקום לא נתמך בדפדפן זה.';return;}
    out.textContent='מבקש מיקום...';
    navigator.geolocation.getCurrentPosition(function(pos){
      var lat=pos.coords.latitude.toFixed(6),lon=pos.coords.longitude.toFixed(6);
      out.innerHTML='קואורדינטות: '+lat+', '+lon+' · דיוק כ־'+Math.round(pos.coords.accuracy)+' מ׳<br><a target="_blank" rel="noopener noreferrer" href="https://www.openstreetmap.org/?mlat='+lat+'&mlon='+lon+'#map=16/'+lat+'/'+lon+'">פתח ב-OpenStreetMap</a>';
    },function(err){out.textContent='לא התקבל מיקום: '+(err.message||'נדחה או לא זמין');},{enableHighAccuracy:true,timeout:10000});
  });
  box.querySelector('#ntSearch').addEventListener('click',function(){var q=box.querySelector('#ntQ').value.trim();if(q)window.open('https://www.openstreetmap.org/search?query='+encodeURIComponent(q),'_blank','noopener');});
  box.querySelector('#ntSave').addEventListener('click',function(){var q=box.querySelector('#ntQ').value.trim();if(!q)return;places.push(q);localStorage.setItem(KEY,JSON.stringify(places));render();});
  render();
}
if(typeof window!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
