/* Batch 46: world clock from device clock and Intl time zones. */
(function(){
'use strict';
var ZONES=[['ירושלים','Asia/Jerusalem'],['לונדון','Europe/London'],['ניו יורק','America/New_York'],['לוס אנג׳לס','America/Los_Angeles'],['טוקיו','Asia/Tokyo'],['UTC','UTC']];
function fmt(date,tz){try{return new Intl.DateTimeFormat('he-IL',{timeZone:tz,dateStyle:'medium',timeStyle:'medium'}).format(date);}catch(e){return 'אזור זמן לא נתמך בדפדפן זה';}}
function init(){
  if(document.getElementById('worldClock'))return;
  var box=document.createElement('section');box.id='worldClock';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">שעון עולמי</h3><div id="wcList"></div><p style="opacity:.8">מבוסס על שעון המכשיר; אם שעון המכשיר שגוי, גם התצוגה שגויה.</p>';
  document.body.appendChild(box);
  function render(){var now=new Date();box.querySelector('#wcList').innerHTML=ZONES.map(function(z){return '<div><strong>'+z[0]+'</strong>: '+fmt(now,z[1])+'</div>';}).join('');}
  render();setInterval(render,1000);
}
var api={fmt:fmt,ZONES:ZONES};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.WorldClock=api;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
