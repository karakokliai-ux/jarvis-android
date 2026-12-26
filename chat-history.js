(function(){
'use strict';
var KEY='gravis_chat_history_v1';var MAX=200;
function cap(list){return list.slice(-MAX);}
function searchMessages(list,q){q=String(q||'').trim().toLowerCase();if(!q)return list.slice();return list.filter(function(m){return String(m.text||'').toLowerCase().includes(q);});}
function exportText(list){return list.map(function(m){return '['+(m.at||'')+'] '+(m.role==='user'?'משתמש':'GRAVIS')+': '+m.text;}).join('\n');}
function load(){try{var v=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(v)?v:[];}catch(e){return[];}}
function save(list){try{localStorage.setItem(KEY,JSON.stringify(cap(list)));}catch(e){}}
function init(){
 var host=document.getElementById('messages');if(!host||document.getElementById('chat-history'))return;
 var history=load();
 if(history.length&&host.children.length<=1){host.innerHTML='';history.forEach(function(m){var d=document.createElement('div');d.className='message '+(m.role==='user'?'user':'ai');d.textContent=m.text;host.appendChild(d);});}
 var box=document.createElement('section');box.id='chat-history';box.setAttribute('aria-label','היסטוריית שיחה');
 box.innerHTML='<h3>היסטוריית שיחה (מקומי בלבד)</h3><p>נשמרת רק במכשיר זה (עד 200 הודעות), לא נשלחת לענן. ייצוא יוצר קובץ טקסט עם תוכן השיחה — שמרו אותו במקום בטוח.</p><input type="search" id="chat-history-search" placeholder="חיפוש בהיסטוריה" aria-label="חיפוש בהיסטוריה"> <button type="button" id="chat-history-export">ייצוא בטוח (.txt)</button> <button type="button" id="chat-history-clear">מחיקת היסטוריה</button><div id="chat-history-results"></div>';
 host.parentNode.insertBefore(box,host.nextSibling);
 var results=document.getElementById('chat-history-results');
 function render(q){var found=searchMessages(load(),q);results.textContent=q?('נמצאו '+found.length+' הודעות: '+found.map(function(m){return m.text;}).join(' | ')):('בהיסטוריה '+found.length+' הודעות.');}
 document.getElementById('chat-history-search').addEventListener('input',function(e){render(e.target.value);});
 document.getElementById('chat-history-clear').addEventListener('click',function(){save([]);render('');});
 document.getElementById('chat-history-export').addEventListener('click',function(){var blob=new Blob([exportText(load())],{type:'text/plain;charset=utf-8'});var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='gravis-chat-history.txt';a.click();setTimeout(function(){URL.revokeObjectURL(a.href);},1000);});
 render('');
 var seen=new WeakSet();Array.prototype.forEach.call(host.children,function(c){seen.add(c);});
 new MutationObserver(function(muts){var changed=false;muts.forEach(function(mu){Array.prototype.forEach.call(mu.addedNodes,function(n){if(n.nodeType===1&&n.classList&&n.classList.contains('message')&&!seen.has(n)){seen.add(n);var text=(n.textContent||'').trim();if(text){history=cap(load().concat([{role:n.classList.contains('user')?'user':'ai',text:text,at:new Date().toISOString()}]));save(history);changed=true;}}});});if(changed)render(document.getElementById('chat-history-search').value);}).observe(host,{childList:true});
}
if(typeof module!=='undefined'&&module.exports){module.exports={cap:cap,searchMessages:searchMessages,exportText:exportText};}
if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
