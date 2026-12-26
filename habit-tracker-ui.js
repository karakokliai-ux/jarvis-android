/* Batch 47: local habit tracker. Data stays in localStorage on this device. */
(function(){
'use strict';
var KEY='jarvisHabitsV1';
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'[]');}catch(e){return[];}}
function save(v){localStorage.setItem(KEY,JSON.stringify(v));}
function today(){return new Date().toISOString().slice(0,10);}
function streak(days){var s=0,d=new Date();while(days.indexOf(d.toISOString().slice(0,10))>=0){s++;d.setDate(d.getDate()-1);}return s;}
function init(){
  if(document.getElementById('habitTracker'))return;
  var box=document.createElement('section');box.id='habitTracker';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">הרגלים</h3><label>הרגל חדש <input id="hbName"></label> <button type="button" id="hbAdd">הוסף</button><div id="hbList"></div><p style="opacity:.8">נשמר רק במכשיר זה.</p>';
  document.body.appendChild(box);
  function render(){var items=load();box.querySelector('#hbList').innerHTML=items.length?items.map(function(h,i){var done=h.days.indexOf(today())>=0;return '<div>'+h.name.replace(/</g,'&lt;')+' · רצף '+streak(h.days)+' <button type="button" data-i="'+i+'">'+(done?'בוצע היום ✓':'סמן היום')+'</button></div>';}).join(''):'אין הרגלים עדיין.';box.querySelectorAll('button[data-i]').forEach(function(b){b.addEventListener('click',function(){var items=load(),h=items[Number(b.dataset.i)],t=today(),p=h.days.indexOf(t);if(p>=0)h.days.splice(p,1);else h.days.push(t);save(items);render();});});}
  box.querySelector('#hbAdd').addEventListener('click',function(){var name=box.querySelector('#hbName').value.trim();if(!name)return;var items=load();items.push({name:name,days:[]});save(items);box.querySelector('#hbName').value='';render();});
  render();
}
var api={streak:streak};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.HabitTracker=api;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
