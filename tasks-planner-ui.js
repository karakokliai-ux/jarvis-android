/* Batch 34: TASKS local planner. Data stays in localStorage on this device. */
(function(){
'use strict';
var KEY='jarvisTasksPlannerV1';
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'[]');}catch(e){return [];}}
function save(t){try{localStorage.setItem(KEY,JSON.stringify(t));}catch(e){}}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function bucket(task,today){if(task.done)return 'הושלמו';if(task.due&&task.due<today)return 'באיחור';if(task.due===today)return 'היום';return 'בהמשך';}
function init(){
  if(document.getElementById('tasksPlanner'))return;
  var box=document.createElement('section');box.id='tasksPlanner';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">TASKS — מתכנן מקומי</h3><label>משימה <input id="tpTitle" maxlength="120"></label> <label>תאריך <input id="tpDue" type="date"></label> <label>עדיפות <select id="tpPri"><option value="רגילה">רגילה</option><option value="גבוהה">גבוהה</option><option value="נמוכה">נמוכה</option></select></label> <button type="button" id="tpAdd">הוסף</button> <button type="button" id="tpExport">ייצוא JSON</button><div id="tpList" style="margin-top:10px"></div><p style="opacity:.8">המשימות נשמרות רק במכשיר זה (localStorage), לא נשלחות לשרת.</p>';
  document.body.appendChild(box);
  var tasks=load();
  function render(){
    var today=new Date().toISOString().slice(0,10),groups={};
    tasks.slice().sort(function(a,b){return String(a.due||'9999').localeCompare(String(b.due||'9999'));}).forEach(function(t){var g=bucket(t,today);(groups[g]=groups[g]||[]).push(t);});
    var html='';['באיחור','היום','בהמשך','הושלמו'].forEach(function(g){
      if(!groups[g])return;html+='<h4>'+g+'</h4><ul>'+groups[g].map(function(t){return '<li><label><input type="checkbox" data-done="'+t.id+'" '+(t.done?'checked':'')+'> '+esc(t.title)+'</label> <small>'+esc(t.due||'ללא תאריך')+' · '+esc(t.priority)+'</small> <button type="button" data-del="'+t.id+'">מחק</button></li>';}).join('')+'</ul>';
    });
    box.querySelector('#tpList').innerHTML=html||'<p>אין משימות עדיין.</p>';
    box.querySelectorAll('[data-done]').forEach(function(c){c.addEventListener('change',function(){var t=tasks.find(function(x){return x.id===c.getAttribute('data-done');});if(t)t.done=c.checked;save(tasks);render();});});
    box.querySelectorAll('[data-del]').forEach(function(b){b.addEventListener('click',function(){tasks=tasks.filter(function(x){return x.id!==b.getAttribute('data-del');});save(tasks);render();});});
  }
  box.querySelector('#tpAdd').addEventListener('click',function(){
    var title=box.querySelector('#tpTitle').value.trim();if(!title)return;
    tasks.push({id:String(Date.now()),title:title,due:box.querySelector('#tpDue').value,priority:box.querySelector('#tpPri').value,done:false});
    box.querySelector('#tpTitle').value='';save(tasks);render();
  });
  box.querySelector('#tpExport').addEventListener('click',function(){
    var blob=new Blob([JSON.stringify(tasks,null,2)],{type:'application/json'}),a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download='jarvis-tasks.json';a.click();setTimeout(function(){URL.revokeObjectURL(a.href);},1000);
  });
  render();
}
var api={bucket:bucket};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.TasksPlanner=api;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
