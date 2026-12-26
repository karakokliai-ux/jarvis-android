/* Batch 44: focus timer, local only. */
(function(){
'use strict';
function init(){
  if(document.getElementById('focusTimer'))return;
  var box=document.createElement('section');box.id='focusTimer';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">טיימר מיקוד</h3><label>דקות <input id="ftMin" type="number" min="1" max="180" value="25"></label> <button type="button" id="ftStart">התחל</button> <button type="button" id="ftStop" disabled>עצור</button><div id="ftOut" aria-live="polite" style="font-size:2em;margin:8px 0">25:00</div><p style="opacity:.8">הטיימר פועל רק כשהדף פתוח; זו אינה התראת מערכת.</p>';
  document.body.appendChild(box);
  var timer=null,left=0;
  function show(){var m=Math.floor(left/60),s=left%60;box.querySelector('#ftOut').textContent=String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');}
  box.querySelector('#ftStart').addEventListener('click',function(){left=Math.max(1,Number(box.querySelector('#ftMin').value)||25)*60;show();box.querySelector('#ftStop').disabled=false;clearInterval(timer);timer=setInterval(function(){left--;show();if(left<=0){clearInterval(timer);box.querySelector('#ftOut').textContent='הזמן הסתיים';if(navigator.vibrate)navigator.vibrate(300);}},1000);});
  box.querySelector('#ftStop').addEventListener('click',function(){clearInterval(timer);this.disabled=true;});
}
if(typeof window!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
