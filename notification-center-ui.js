/* Notification center: local-only list. window.GravisNotify(text) adds an item. */
(function(){
'use strict';
var KEY='gravis_notifications',MAX=50;
function addItem(list,text,now){
  var item={text:String(text||'').slice(0,300),at:now||new Date().toISOString(),read:false};
  return [item].concat(Array.isArray(list)?list:[]).slice(0,MAX);
}
function unreadCount(list){return (list||[]).filter(function(n){return !n.read;}).length;}
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'[]');}catch(e){return[];}}
function save(list){try{localStorage.setItem(KEY,JSON.stringify(list));}catch(e){}}
function init(){
  if(document.getElementById('notificationCenter'))return;
  var box=document.createElement('section');box.id='notificationCenter';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">מרכז התראות <span id="ncBadge"></span></h3>'+
    '<div id="ncList" aria-live="polite"></div>'+
    '<button type="button" id="ncRead">סמן הכל כנקרא</button> '+
    '<button type="button" id="ncClear">נקה</button> '+
    '<button type="button" id="ncPerm">אפשר התראות מערכת</button>'+
    '<p style="opacity:.8">ההתראות נשמרות במכשיר בלבד ואינן נשלחות לשרת.</p>';
  document.body.appendChild(box);
  var listEl=box.querySelector('#ncList'),badge=box.querySelector('#ncBadge');
  function render(){
    var list=load(),n=unreadCount(list);
    badge.textContent=n?'('+n+' חדשות)':'';
    listEl.innerHTML='';
    if(!list.length){listEl.textContent='אין התראות.';return;}
    list.forEach(function(item){
      var d=document.createElement('div');
      d.textContent=(item.read?'':'● ')+item.text+' — '+new Date(item.at).toLocaleString('he-IL');
      d.style.opacity=item.read?'.65':'1';listEl.appendChild(d);
    });
  }
  window.GravisNotify=function(text){save(addItem(load(),text));render();};
  window.addEventListener('offline',function(){window.GravisNotify('החיבור לאינטרנט נותק');});
  window.addEventListener('online',function(){window.GravisNotify('החיבור לאינטרנט חזר');});
  box.querySelector('#ncRead').addEventListener('click',function(){
    save(load().map(function(n){n.read=true;return n;}));render();});
  box.querySelector('#ncClear').addEventListener('click',function(){save([]);render();});
  box.querySelector('#ncPerm').addEventListener('click',function(){
    if(!('Notification' in window)){window.GravisNotify('הדפדפן לא תומך בהתראות מערכת');return;}
    Notification.requestPermission().then(function(p){window.GravisNotify('הרשאת התראות: '+p);});});
  render();
}
var api={addItem:addItem,unreadCount:unreadCount};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.GravisNotificationCenter=api;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
