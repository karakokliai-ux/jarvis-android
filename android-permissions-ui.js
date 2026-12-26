/* Batch 31: honest Android permissions + install experience. No permission is requested on load. */
(function(){
'use strict';
var deferredPrompt=null;
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferredPrompt=e;renderInstall();});
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function label(state){return {granted:'אושרה',denied:'נדחתה',prompt:'טרם נשאלה',unknown:'לא ידוע בדפדפן זה'}[state]||'לא ידוע בדפדפן זה';}
function isStandalone(){return window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;}
function isAndroid(){return /Android/i.test(navigator.userAgent||'');}
function queryPerm(name){
  if(!navigator.permissions||!navigator.permissions.query)return Promise.resolve('unknown');
  return navigator.permissions.query({name:name}).then(function(s){return s.state;}).catch(function(){return 'unknown';});
}
var box=null;
function renderInstall(){
  if(!box)return;
  var el=box.querySelector('#apInstall');
  if(isStandalone())el.textContent='האפליקציה רצה במצב מותקן (standalone).';
  else if(deferredPrompt)el.innerHTML='ניתן להתקין מהדפדפן: <button type="button" id="apInstallBtn">התקן</button>';
  else el.textContent=isAndroid()?'לא התקבל אירוע התקנה מהדפדפן. אפשר לנסות מתפריט הדפדפן: הוספה למסך הבית / התקנת אפליקציה. אם מותקן APK ידנית, הדפדפן לא יכול לאשר זאת מכאן.':'לא התקבל אירוע התקנה בדפדפן זה.';
  var btn=box.querySelector('#apInstallBtn');
  if(btn)btn.addEventListener('click',function(){deferredPrompt.prompt();deferredPrompt.userChoice.then(function(){deferredPrompt=null;renderInstall();});});
}
function init(){
  if(document.getElementById('androidPermissions'))return;
  box=document.createElement('section');box.id='androidPermissions';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">Android — הרשאות והתקנה</h3><div id="apInstall" aria-live="polite"></div><ul id="apList"><li>בודק מצב הרשאות בלי לבקש אותן...</li></ul><p>הרשאה תתבקש רק כשתפעילו תכונה שצריכה אותה. דחייה לא חוסמת שימוש בסיסי. גרסת debug APK אינה גרסת חנות ואינה חתומה כגרסת הפצה.</p><button type="button" id="apRefresh">רענן מצב</button>';
  document.body.appendChild(box);renderInstall();
  function refresh(){
    var names=[['microphone','מיקרופון'],['camera','מצלמה'],['geolocation','מיקום'],['notifications','התראות']];
    Promise.all(names.map(function(n){return queryPerm(n[0]).then(function(s){return '<li>'+esc(n[1])+': '+esc(label(s))+'</li>';});})).then(function(rows){
      var notif=('Notification' in window)?Notification.permission:'unknown';
      box.querySelector('#apList').innerHTML=rows.join('')+'<li>התראות (Notification API): '+esc(label(notif==='default'?'prompt':notif))+'</li><li>פלטפורמה: '+(isAndroid()?'Android':'לא Android / לא זוהה')+'</li>';
    });
  }
  box.querySelector('#apRefresh').addEventListener('click',refresh);refresh();
}
var api={label:label,isAndroid:isAndroid};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.AndroidPermissions=api;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
