/* Batch 33: voice experience. Browser speech APIs only, free, no recording stored by this panel. */
(function(){
'use strict';
function init(){
  if(document.getElementById('voiceExperience'))return;
  var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  var box=document.createElement('section');box.id='voiceExperience';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">קול</h3><button type="button" id="vxRec">התחל הקלטה</button> <button type="button" id="vxStop" disabled>עצור</button> <button type="button" id="vxSpeak">הקרא טקסט</button> <button type="button" id="vxMute">השתק הקראה</button><div style="margin:8px 0"><label>מהירות הקראה <input id="vxRate" type="range" min="0.6" max="1.6" step="0.1" value="1"></label></div><textarea id="vxText" rows="3" style="width:100%" placeholder="התמלול יופיע כאן; אפשר גם לכתוב טקסט להקראה"></textarea><div id="vxStatus" aria-live="polite"></div><p style="opacity:.8">הזיהוי וההקראה הם של הדפדפן/המכשיר; ייתכן שעיבוד קול נעשה בשירות הדפדפן. הפאנל לא שומר הקלטות.</p>';
  document.body.appendChild(box);
  var status=box.querySelector('#vxStatus'),text=box.querySelector('#vxText'),rec=null;
  if(!SR){status.textContent='זיהוי דיבור לא נתמך בדפדפן זה; הקראה עדיין עשויה לעבוד.';box.querySelector('#vxRec').disabled=true;}
  box.querySelector('#vxRec').addEventListener('click',function(){
    if(!SR)return;rec=new SR();rec.lang='he-IL';rec.interimResults=true;rec.continuous=true;
    rec.onresult=function(ev){var out='';for(var i=0;i<ev.results.length;i++)out+=ev.results[i][0].transcript;text.value=out;};
    rec.onerror=function(ev){status.textContent='שגיאת זיהוי: '+(ev.error||'לא ידוע');};
    rec.onend=function(){box.querySelector('#vxStop').disabled=true;status.textContent='ההקלטה הסתיימה.';};
    rec.start();box.querySelector('#vxStop').disabled=false;status.textContent='מקשיב...';
  });
  box.querySelector('#vxStop').addEventListener('click',function(){if(rec)rec.stop();});
  box.querySelector('#vxSpeak').addEventListener('click',function(){
    if(!('speechSynthesis' in window)){status.textContent='הקראה לא נתמכת בדפדפן זה.';return;}
    var t=text.value.trim();if(!t){status.textContent='אין טקסט להקראה.';return;}
    speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(t);u.lang='he-IL';u.rate=Number(box.querySelector('#vxRate').value)||1;
    var voices=speechSynthesis.getVoices().filter(function(v){return /^he/i.test(v.lang);});if(voices.length)u.voice=voices[0];
    speechSynthesis.speak(u);status.textContent='מקריא...';
  });
  box.querySelector('#vxMute').addEventListener('click',function(){if('speechSynthesis' in window)speechSynthesis.cancel();status.textContent='ההקראה הופסקה.';});
}
if(typeof window!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
