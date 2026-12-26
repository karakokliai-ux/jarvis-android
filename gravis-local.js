'use strict';
/* GRAVIS local brain: free CORS sources only, no chat proxy.
   News: GDELT. Currency/market: Frankfurter (ECB). Research: he.wikipedia + GDELT. */
(function(root){
function routeAgent(t){var n=String(t||'').toLowerCase();
if(/חדשות|כותרות/.test(n))return{agent:'news',label:'סוכן חדשות'};
if(/שער|דולר|יורו|מטבע|שוק|בורסה|מניה/.test(n))return{agent:'market',label:'סוכן שוק ומטבע'};
if(/חייג|הודעה|יומן|פתח/.test(n))return{agent:'phone',label:'סוכן טלפון — אישור בלבד'};
if(/זכור|זיכרון|העדפ/.test(n))return{agent:'memory',label:'סוכן זיכרון מקומי'};
if(/חקר|מחקר|בדוק|מה ידוע|השווה/.test(n))return{agent:'research',label:'סוכן מחקר רב־מקורות'};
return{agent:'core',label:'מוח מרכזי'};}
function ilsPerUnit(rates,code){if(!rates||!rates.ILS||!rates[code])return null;return rates.ILS/rates[code];}
function fmt(n,d){return n===null||n===undefined||isNaN(n)?'—':Number(n).toLocaleString('he-IL',{minimumFractionDigits:d||3,maximumFractionDigits:d||3});}
function gdeltDate(s){var m=String(s||'').match(/(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z/);if(!m)return String(s||'');return m[3]+'/'+m[2]+'/'+m[1]+' '+m[4]+':'+m[5]+' UTC';}
var api={routeAgent:routeAgent,ilsPerUnit:ilsPerUnit,fmt:fmt,gdeltDate:gdeltDate};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
root.GravisLocal=api;if(typeof document==='undefined')return;
var win,out;
function esc(s){return String(s||'').replace(/</g,'&lt;');}
function show(html){win.style.display='block';out.innerHTML=html;}
function speak(t){if(root.GravisVoice&&root.GravisVoice.speak)root.GravisVoice.speak(t);}
function cacheGet(k,maxMs){try{var v=JSON.parse(localStorage.getItem(k)||'null');if(v&&Date.now()-v.at<maxMs)return v.data;}catch(e){}return null;}
function cacheSet(k,data){try{localStorage.setItem(k,JSON.stringify({at:Date.now(),data:data}));}catch(e){}}
function fetchJson(url){return fetch(url,{headers:{Accept:'application/json'}}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json();});}
function news(){
var cached=cacheGet('gravis.news.v1',10*60*1000);
var render=function(data,fromCache){var arts=(data&&data.articles)||[];var seen={},rows=[];
arts.forEach(function(a){var t=(a.title||'').trim();if(t&&!seen[t]){seen[t]=1;rows.push(a);}});
if(!rows.length){show('<strong>חדשות</strong><p>לא התקבלו כותרות כרגע מהמקור. לא מציג כרטיס ריק ולא ממציא חדשות.</p>');return;}
show('<strong>חדשות אחרונות</strong> <small>מקור: GDELT'+(fromCache?' (מטמון מקומי)':'')+' · נשלף '+new Date().toLocaleTimeString('he-IL')+'</small>'+rows.slice(0,8).map(function(a){return '<div style="margin:8px 0"><a href="'+esc(a.url)+'" target="_blank" rel="noopener" style="color:var(--gravis-soft,#67e8f9)">'+esc(a.title)+'</a><br><small>'+esc(a.domain||'')+' · '+esc(gdeltDate(a.seendate))+'</small></div>';}).join(''));
speak('הכותרת הראשונה: '+rows[0].title);};
if(cached){render(cached,true);return;}
show('<strong>חדשות</strong><p>טוען מ-GDELT…</p>');document.body.classList.add('thinking');
fetchJson('https://api.gdeltproject.org/api/v2/doc/doc?query=sourcelang:heb&mode=artlist&maxrecords=12&format=json&sort=datedesc')
.then(function(d){cacheSet('gravis.news.v1',d);render(d,false);})
.catch(function(e){show('<strong>חדשות</strong><p>המקור החינמי לא זמין כרגע ('+esc(e.message)+'). נסה שוב בעוד דקה — GDELT מגביל קצב.</p>');})
.finally(function(){document.body.classList.remove('thinking');});}
function currency(){
show('<strong>שערי מטבע ושוק</strong><p>טוען מ-Frankfurter…</p>');document.body.classList.add('thinking');
fetchJson('https://api.frankfurter.dev/v1/latest?base=USD&symbols=ILS,EUR,GBP,JPY,CHF,CAD,AUD,CNY')
.then(function(d){var r=d.rates||{};var codes=['ILS','EUR','GBP','CHF','JPY','CAD','AUD','CNY'];var names={ILS:'דולר',EUR:'אירו',GBP:'לירה שטרלינג',CHF:'פרנק שווייצרי',JPY:'ין',CAD:'דולר קנדי',AUD:'דולר אוסטרלי',CNY:'יואן'};
var rows=codes.map(function(c){var v=c==='ILS'?r.ILS:ilsPerUnit(r,c);var unit=c==='JPY'?'100 יחידות':'יחידה';var val=c==='JPY'&&v?v*100:v;return '<div>'+names[c]+' ('+c+'): <strong>'+fmt(val,c==='JPY'?2:3)+' ₪</strong> ל'+unit+'</div>';}).join('');
show('<strong>שערי מטבע — שוק רחב</strong>'+rows+'<small>מקור: Frankfurter / ECB · תאריך שער: '+esc(d.date||'')+' · נשלף '+new Date().toLocaleString('he-IL')+' · חינמי, בלי פרוקסי צ׳אט. אין כאן נתוני מניות — לא ממציא מחירי בורסה.</small>');
speak('שער הדולר '+fmt(r.ILS,3)+' שקלים, לפי Frankfurter, נכון ל-'+(d.date||'היום')+'.');})
.catch(function(e){show('<strong>שערי מטבע</strong><p>המקור לא זמין ('+esc(e.message)+').</p>');})
.finally(function(){document.body.classList.remove('thinking');});}
function research(q){
q=(q||'').trim();if(!q){show('<strong>מחקר</strong><p>הקלד נושא לחקירה.</p>');return;}
show('<strong>מחקר: '+esc(q)+'</strong><p>אוסף מקורות חינמיים…</p>');document.body.classList.add('thinking');
var wiki=fetchJson('https://he.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&format=json&origin=*&titles='+encodeURIComponent(q)).catch(function(){return null;});
var gd=fetchJson('https://api.gdeltproject.org/api/v2/doc/doc?query='+encodeURIComponent(q)+'&mode=artlist&maxrecords=5&format=json&sort=datedesc').catch(function(){return null;});
Promise.all([wiki,gd]).then(function(res){var fact='',sources=0;
try{var pages=res[0].query.pages;for(var id in pages){if(pages[id].extract){fact='<p>'+esc(pages[id].extract.slice(0,700))+'</p><small>מקור: ויקיפדיה העברית</small>';sources++;}}}catch(e){}
var arts=(res[1]&&res[1].articles)||[];if(arts.length)sources++;
var headlines=arts.slice(0,5).map(function(a){return '<div><a href="'+esc(a.url)+'" target="_blank" rel="noopener" style="color:var(--gravis-soft,#67e8f9)">'+esc(a.title)+'</a> <small>'+esc(a.domain||'')+' · '+esc(gdeltDate(a.seendate))+'</small></div>';}).join('');
show('<strong>מחקר: '+esc(q)+'</strong><h4>עובדה (עם מקור)</h4>'+(fact||'<p>לא נמצא תקציר ויקיפדיה לנושא.</p>')+(headlines?'<h4>כותרות מקור</h4>'+headlines:'')+'<h4>הערכה</h4><p>'+(sources>=2?'שני מקורות בלתי תלויים נמצאו — עדיין יש לאמת טענות ספציפיות במקור הראשוני.':'מקור אחד או אף מקור — ההערכה חלשה, לא מסיק מסקנות.')+'</p><h4>חסר</h4><p>אין אימות חי, אין נתוני זמן־אמת מעבר למקורות שלמעלה, ולא בוצע שימוש בפרוקסי צ׳אט.</p>');})
.finally(function(){document.body.classList.remove('thinking');});}
api.news=news;api.currency=currency;api.research=research;
function build(){win=document.createElement('section');win.className='gravis-window';win.dir='rtl';
win.style.cssText='display:none;position:fixed;top:14px;inset-inline-start:14px;z-index:9997;background:rgba(3,18,28,.96);color:#e8fbff;border:1px solid var(--gravis-accent,#22d3ee);border-radius:16px;padding:12px;max-width:min(92vw,440px);max-height:80vh;overflow:auto;font-family:system-ui';
win.innerHTML='<strong>GRAVIS — מוח מקומי</strong> <button id="gl-close">סגור</button><div><button id="gl-news">חדשות</button> <button id="gl-cur">שערים ושוק</button></div><div><input id="gl-q" placeholder="נושא למחקר רב־מקורות" style="width:65%"> <button id="gl-res">חקור</button></div><div id="gl-out"></div>';
document.documentElement.appendChild(win);out=win.querySelector('#gl-out');
win.querySelector('#gl-close').onclick=function(){win.style.display='none';};
win.querySelector('#gl-news').onclick=news;win.querySelector('#gl-cur').onclick=currency;
win.querySelector('#gl-res').onclick=function(){research(win.querySelector('#gl-q').value);};
var btn=document.createElement('button');btn.textContent='🧠 חדשות · שערים · מחקר';
btn.style.cssText='position:fixed;bottom:14px;left:50%;transform:translateX(-50%);z-index:9998;background:#062a3a;color:#bffcff;border:1px solid var(--gravis-accent,#22d3ee);border-radius:999px;padding:10px 14px;font-weight:700';
btn.onclick=function(){win.style.display=win.style.display==='none'?'block':'none';};document.documentElement.appendChild(btn);
document.addEventListener('gravis:news',news);document.addEventListener('gravis:currency',currency);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
})(typeof window!=='undefined'?window:globalThis);
