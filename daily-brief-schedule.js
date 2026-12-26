(function(){
'use strict';
var KEY='gravis_daily_brief_schedule_v1';
function isValidTime(t){return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t||''));}
function shouldRun(now,settings){
 if(!settings||!settings.enabled||!isValidTime(settings.time))return false;
 var hh=String(now.getHours()).padStart(2,'0');var mm=String(now.getMinutes()).padStart(2,'0');
 if(hh+':'+mm!==settings.time)return false;
 var today=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
 return settings.lastRunDate!==today;
}
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'{"enabled":false,"time":"08:00"}');}catch(e){return {enabled:false,time:'08:00'};}}
function save(s){try{localStorage.setItem(KEY,JSON.stringify(s));}catch(e){}}
function init(){
 if(document.getElementById('daily-brief-schedule'))return;
 var box=document.createElement('section');box.id='daily-brief-schedule';box.setAttribute('aria-label','תקציר יומי');
 box.innerHTML='<h3>תקציר יומי (INTELLIGENCE)</h3><label><input type="checkbox" id="daily-brief-enabled"> הפעלת תקציר יומי</label> <label>שעה <input type="time" id="daily-brief-time" value="08:00"></label><p id="daily-brief-status"></p><p id="daily-brief-due" hidden>הגיע זמן התקציר היומי. לחצו על כפתור התקציר הקיים כדי להפיק אותו — לא נשלחה בקשה אוטומטית.</p>';
 var anchor=document.querySelector('[id*="intelligence" i], [id*="brief" i]');
 if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(box,anchor.nextSibling);else document.body.appendChild(box);
 var s=load();var en=document.getElementById('daily-brief-enabled');var ti=document.getElementById('daily-brief-time');var st=document.getElementById('daily-brief-status');
 en.checked=!!s.enabled;if(isValidTime(s.time))ti.value=s.time;
 function status(){st.textContent=en.checked?('התקציר יופיע בשעה '+ti.value+' רק כשהאפליקציה פתוחה. בלי שרת זה לא רץ ברקע כשהאפליקציה סגורה.'):'התקציר היומי כבוי. בלי שרת זה לא רץ ברקע כשהאפליקציה סגורה.';}
 function persist(){s={enabled:en.checked,time:ti.value,lastRunDate:s.lastRunDate||null};save(s);status();}
 en.addEventListener('change',persist);ti.addEventListener('change',persist);status();
 setInterval(function(){var cur=load();if(shouldRun(new Date(),cur)){document.getElementById('daily-brief-due').hidden=false;cur.lastRunDate=new Date().toISOString().slice(0,10);save(cur);}},30000);
}
if(typeof module!=='undefined'&&module.exports){module.exports={isValidTime:isValidTime,shouldRun:shouldRun};}
if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
