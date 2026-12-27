'use strict';
(function(root){
var WAKE=['היי ג׳רוויס','היי גראוויס','היי ג׳ארוויס','גראוויס','hey jarvis','hey gravis'];
var MALE=['david','asaf','male','גבר','deep','daniel','yossi','noam','alon','itay','omer','eitan','guy','avi','moshe','uri','nadav'];
var FEMALE=['carmit','hila','female','אישה','tamar','yael','michal','noa','shira','maya','dana','lior','ronit','orit','galit','neta'];
var APPS={'יוטיוב':'https://www.youtube.com','וואטסאפ':'https://wa.me/','מפות':'https://maps.google.com','גימייל':'https://mail.google.com','יומן':'https://calendar.google.com'};
function scoreVoice(v){if(!v)return -999;var n=String(v.name||'').toLowerCase(),l=String(v.lang||'').toLowerCase(),s=0;if(l.indexOf('he')===0)s+=100;else if(l.indexOf('iw')===0)s+=95;MALE.forEach(function(w){if(n.indexOf(w)>=0)s+=30;});FEMALE.forEach(function(w){if(n.indexOf(w)>=0)s-=45;});if(v.localService)s+=8;return s;}
function pickVoice(vs,uri){var l=(vs||[]).slice();if(uri)for(var i=0;i<l.length;i++)if(l[i].voiceURI===uri)return l[i];l.sort(function(a,b){return scoreVoice(b)-scoreVoice(a);});return l[0]||null;}
function cleanForSpeech(t){return String(t||'').replace(/```[\s\S]*?```/g,' ').replace(/!\[[^\]]*\]\([^)]*\)/g,' ').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/https?:\/\/\S+/g,' ').replace(/^#{1,6}\s*/gm,'').replace(/^\s*[-*+]\s+/gm,'').replace(/^\s*\d+[.)]\s+/gm,'').replace(/^>\s*/gm,'').replace(/[*_~`#|>]/g,'').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu,'').replace(/\s+/g,' ').trim();}
var DEFAULTS={rate:0.88,pitch:0.58};
function norm(t){return String(t||'').toLowerCase().replace(/\s+/g,' ').trim();}
function wakeCommand(t){var n=norm(t);for(var i=0;i<WAKE.length;i++){var at=n.indexOf(norm(WAKE[i]));if(at>=0)return{woke:true,command:n.slice(at+WAKE[i].length).replace(/^[ ,.:;-]+/,'').trim()};}return{woke:false,command:''};}
function classify(t){var n=norm(t),m;if(!n)return{kind:'empty'};if(/חדשות|כותרות/.test(n))return{kind:'news'};if(/שער|דולר|יורו|מטבע/.test(n))return{kind:'currency'};if(/מה השעה/.test(n))return{kind:'time'};if(/מה התאריך|איזה יום/.test(n))return{kind:'date'};m=n.match(/זכור(?: ש)? (.+)/);if(m)return{kind:'remember',text:m[1]};if(/מה אתה זוכר/.test(n))return{kind:'recall'};if(/מחק.*זיכרון|שכח הכל/.test(n))return{kind:'forget-all'};m=n.match(/חייג ל?([0-9+\- ]{7,})/);if(m)return{kind:'draft-call',phone:m[1].replace(/[^0-9+]/g,'')};m=n.match(/(?:שלח הודעה|הודעה ל)(.+)/);if(m)return{kind:'draft-message',text:m[1].trim()};m=n.match(/(?:קבע|הוסף ליומן|תזכיר לי)(.+)/);if(m)return{kind:'draft-calendar',text:m[1].trim()};m=n.match(/פתח (.+)/);if(m){for(var a in APPS)if(m[1].indexOf(a)>=0)return{kind:'draft-app',app:a,url:APPS[a]};return{kind:'denied'};}return{kind:'denied'};}
var api={WAKE:WAKE,APPS:APPS,DEFAULTS:DEFAULTS,cleanForSpeech:cleanForSpeech,scoreVoice:scoreVoice,pickVoice:pickVoice,wakeCommand:wakeCommand,classify:classify};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
root.GravisVoice=api;if(typeof document==='undefined')return;
function get(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;}}
function set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
var settings=Object.assign({rate:DEFAULTS.rate,pitch:DEFAULTS.pitch,greeting:true,wake:true,voiceURI:''},get('gravis.voice.v1',{}),get('gravis-voice-settings',{}));
var memory=get('gravis.memory.v1',[]),prefs=get('gravis.prefs.v1',{commands:{}}),drafts=[],rec=null,listening=false,awaiting=false,greeted=false;
function save(){set('gravis.voice.v1',settings);set('gravis-voice-settings',{voiceURI:settings.voiceURI,rate:settings.rate,pitch:settings.pitch});set('gravis.memory.v1',memory);set('gravis.prefs.v1',prefs);}
function speak(text){text=cleanForSpeech(text);if(!text)return;document.body.classList.add('speaking');var done=function(){document.body.classList.remove('speaking');};try{if(root.GravisAndroid&&root.GravisAndroid.speak){root.GravisAndroid.speak(text);setTimeout(done,Math.max(1200,text.length*110));return;}speechSynthesis.cancel();var v=pickVoice(speechSynthesis.getVoices(),settings.voiceURI);var parts=text.match(/[^.!?]+[.!?]?/g)||[text];parts.forEach(function(part,i){var u=new SpeechSynthesisUtterance(part.trim());u.lang='he-IL';u.rate=settings.rate;u.pitch=settings.pitch;if(v)u.voice=v;if(i===parts.length-1){u.onend=done;u.onerror=done;}speechSynthesis.speak(u);});}catch(e){done();}}
api.speak=speak;
var panel,statusEl,memoryEl,draftsEl;
function esc(s){return String(s).replace(/</g,'&lt;');}
function render(){if(memoryEl)memoryEl.innerHTML=memory.length?memory.map(function(m,i){return '<div>'+esc(m.text)+' <button data-del="'+i+'">מחק</button></div>';}).join(''):'אין זיכרונות במכשיר.';if(draftsEl)draftsEl.innerHTML=drafts.length?drafts.map(function(d,i){return '<div>'+esc(d.label)+' <a href="'+d.url+'" target="_blank" rel="noopener">אישור וביצוע</a> <button data-ddel="'+i+'">בטל</button></div>';}).join(''):'אין טיוטות. חיוג/SMS/יומן/אפליקציות כטיוטה בלבד.';}
function draft(label,url){drafts.push({label:label,url:url});render();panel.style.display='block';}
function handle(text){var c=classify(text);prefs.commands[c.kind]=(prefs.commands[c.kind]||0)+1;save();
if(c.kind==='news'){document.dispatchEvent(new CustomEvent('gravis:news'));speak('מביא כותרות אחרונות.');}
else if(c.kind==='currency'){document.dispatchEvent(new CustomEvent('gravis:currency'));speak('בודק שערי מטבע.');}
else if(c.kind==='time')speak('השעה '+new Date().toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit'})+'.');
else if(c.kind==='date')speak('היום '+new Date().toLocaleDateString('he-IL',{weekday:'long',day:'numeric',month:'long'})+'.');
else if(c.kind==='remember'){memory.push({text:c.text,at:Date.now()});save();render();speak('נשמר בזיכרון המקומי במכשיר בלבד.');}
else if(c.kind==='recall')speak(memory.length?'אני זוכר: '+memory.map(function(m){return m.text;}).join('; '):'אין זיכרונות שמורים.');
else if(c.kind==='forget-all'){memory=[];prefs={commands:{}};save();render();speak('הזיכרון המקומי נמחק.');}
else if(c.kind==='draft-call'){draft('טיוטת חיוג ל-'+c.phone,'tel:'+c.phone);speak('הכנתי טיוטת חיוג לאישורך.');}
else if(c.kind==='draft-message'){draft('טיוטת הודעה: '+c.text,'sms:?&body='+encodeURIComponent(c.text));speak('הכנתי טיוטת הודעה. לא נשלח דבר בלי אישורך.');}
else if(c.kind==='draft-calendar'){draft('טיוטת יומן: '+c.text,'https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent(c.text));speak('הכנתי טיוטת יומן לאישורך.');}
else if(c.kind==='draft-app'){draft('פתיחת '+c.app,c.url);speak('הכנתי פתיחת '+c.app+' לאישורך.');}
else if(c.kind==='empty')speak('כן, אני מקשיב.');
else speak('הפקודה אינה ברשימת הפעולות המאושרות. אפשר חדשות, שערים, שעה, זיכרון, או טיוטות מאושרות.');return c;}
api.handleCommand=handle;
function greet(){if(greeted||!settings.greeting)return;greeted=true;var h=new Date().getHours();speak((h<5?'לילה טוב':h<12?'בוקר טוב':h<18?'צהריים טובים':'ערב טוב')+'. גראוויס לשירותך. אמור היי ג׳רוויס או היי גראוויס, ואז פקודה.');}
function setStatus(s){if(statusEl)statusEl.textContent=s;}
function startWake(){var SR=root.SpeechRecognition||root.webkitSpeechRecognition;if(!settings.wake){setStatus('מילת הפעלה: כבויה.');return;}if(!SR){setStatus('מילת הפעלה: לא נתמכת בדפדפן/מעטפת זו — השתמש במיקרופון. לא ממציא האזנה.');return;}if(listening)return;rec=new SR();rec.lang='he-IL';rec.continuous=true;
rec.onresult=function(ev){var t=ev.results[ev.results.length-1][0].transcript,w=wakeCommand(t);if(w.woke){document.body.classList.add('listening');if(w.command)handle(w.command);else{awaiting=true;speak('כן, אני מקשיב.');}}else if(awaiting){awaiting=false;handle(t);}};
rec.onerror=function(e){listening=false;setStatus('מילת הפעלה: שגיאה '+e.error+' — בדוק הרשאת מיקרופון.');};
rec.onend=function(){listening=false;document.body.classList.remove('listening');if(settings.wake&&!document.hidden)setTimeout(startWake,800);};
try{rec.start();listening=true;setStatus('מילת הפעלה פעילה כשהאפליקציה פתוחה: היי ג׳רוויס / היי גראוויס.');}catch(e){setStatus('מילת הפעלה ממתינה למגע/אישור ראשון.');}}
function build(){var btn=document.createElement('button');btn.textContent='🎙 GRAVIS קול וזיכרון';btn.style.cssText='position:fixed;bottom:14px;inset-inline-start:14px;z-index:9998;background:#062a3a;color:#bffcff;border:1px solid #22d3ee;border-radius:999px;padding:10px 14px;font-weight:700';
panel=document.createElement('section');panel.dir='rtl';panel.style.cssText='display:none;position:fixed;bottom:64px;inset-inline-start:14px;z-index:9998;max-width:min(92vw,420px);max-height:78vh;overflow:auto;background:rgba(3,18,28,.97);color:#e0fbff;border:1px solid #22d3ee;border-radius:16px;padding:14px;font-family:system-ui';
panel.innerHTML='<h2>GRAVIS — קול מקומי</h2><div id="gv-status" role="status"></div><label>קול עברי גברי עמוק <select id="gv-voice" style="max-width:100%"></select></label><br><label>מהירות <input id="gv-rate" type="range" min="0.7" max="1.2" step="0.01"></label> <label>גובה <input id="gv-pitch" type="range" min="0.4" max="1.1" step="0.01"></label><br><label><input id="gv-greet" type="checkbox"> ברכה בפתיחה</label> <label><input id="gv-wake" type="checkbox"> מילת הפעלה</label><br><button id="gv-test">בדיקת קול</button> <button id="gv-forget">מחק זיכרון מקומי</button><h3>טיוטות לאישור</h3><div id="gv-drafts"></div><h3>זיכרון אישי — במכשיר בלבד</h3><div id="gv-memory"></div><p>allowlist בלבד. שום פעולה חיצונית בלי אישורך.</p>';
document.documentElement.appendChild(btn);document.documentElement.appendChild(panel);statusEl=panel.querySelector('#gv-status');memoryEl=panel.querySelector('#gv-memory');draftsEl=panel.querySelector('#gv-drafts');
btn.onclick=function(){panel.style.display=panel.style.display==='none'?'block':'none';greet();startWake();};
var sel=panel.querySelector('#gv-voice');function fillVoices(){var vs=(root.speechSynthesis?speechSynthesis.getVoices():[]).slice().sort(function(a,b){return scoreVoice(b)-scoreVoice(a);});sel.innerHTML=vs.map(function(v){return '<option value="'+String(v.voiceURI).replace(/"/g,'')+'">'+esc(v.name+' ('+v.lang+')')+'</option>';}).join('')||'<option>אין קולות בדפדפן — קול מערכת</option>';var best=pickVoice(vs,settings.voiceURI);if(best)sel.value=best.voiceURI;}
fillVoices();if(root.speechSynthesis)speechSynthesis.onvoiceschanged=fillVoices;sel.onchange=function(){settings.voiceURI=sel.value;save();speak('שלום. אני גראוויס, בקול עמוק ורגוע, לשירותך.');};
var rate=panel.querySelector('#gv-rate'),pitch=panel.querySelector('#gv-pitch');rate.value=settings.rate;pitch.value=settings.pitch;rate.oninput=function(){settings.rate=+rate.value;save();};pitch.oninput=function(){settings.pitch=+pitch.value;save();};
var gb=panel.querySelector('#gv-greet'),wb=panel.querySelector('#gv-wake');gb.checked=settings.greeting;wb.checked=settings.wake;gb.onchange=function(){settings.greeting=gb.checked;save();};wb.onchange=function(){settings.wake=wb.checked;save();if(settings.wake)startWake();else if(rec)rec.stop();};
panel.querySelector('#gv-test').onclick=function(){speak('שלום. אני גראוויס, בקול עמוק, רגוע וסמכותי, לשירותך.');};
panel.querySelector('#gv-forget').onclick=function(){handle('מחק זיכרון');};
panel.addEventListener('click',function(e){if(e.target.dataset&&e.target.dataset.del!==undefined){memory.splice(+e.target.dataset.del,1);save();render();}if(e.target.dataset&&e.target.dataset.ddel!==undefined){drafts.splice(+e.target.dataset.ddel,1);render();}});
render();document.addEventListener('pointerdown',function once(){greet();startWake();document.removeEventListener('pointerdown',once);});startWake();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
})(typeof window!=='undefined'?window:globalThis);
