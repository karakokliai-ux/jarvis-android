'use strict';
(function(root){
var WAKE=['היי ג׳רוויס','היי גראוויס','היי ג׳ארוויס','גראוויס','hey jarvis','hey gravis'];
var MALE=['david','asaf','male','גבר','deep','daniel','yossi','noam','alon','itay','omer','eitan','guy','avi','moshe','uri','nadav'];
var FEMALE=['carmit','hila','female','אישה','tamar','yael','michal','noa','shira','maya','dana','lior','ronit','orit','galit','neta'];
var APPS={'יוטיוב':'https://www.youtube.com','וואטסאפ':'https://wa.me/','מפות':'https://maps.google.com','גימייל':'https://mail.google.com','יומן':'https://calendar.google.com'};
function scoreVoice(v){if(!v)return -999;var n=String(v.name||'').toLowerCase(),l=String(v.lang||'').toLowerCase(),s=0;if(l.indexOf('he')===0)s+=100;else if(l.indexOf('iw')===0)s+=95;MALE.forEach(function(w){if(n.indexOf(w)>=0)s+=30;});FEMALE.forEach(function(w){if(n.indexOf(w)>=0)s-=45;});if(v.localService)s+=8;return s;}
function pickVoice(vs,uri){var l=(vs||[]).slice();if(uri)for(var i=0;i<l.length;i++)if(l[i].voiceURI===uri)return l[i];l.sort(function(a,b){return scoreVoice(b)-scoreVoice(a);});return l[0]||null;}
function cleanForSpeech(t){return String(t||'').replace(/```[\s\S]*?```/g,' ').replace(/!\[[^\]]*\]\([^)]*\)/g,' ').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/https?:\/\/\S+/g,' ').replace(/^#{1,6}\s*/gm,'').replace(/^\s*[-*+]\s+/gm,'').replace(/^\s*\d+[.)]\s+/gm,'').replace(/^>\s*/gm,'').replace(/[*_~`#|>]/g,'').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu,'').replace(/\s+/g,' ').trim();}
var DEFAULTS={rate:0.92,pitch:0.8,engine:'device'};
function norm(t){return String(t||'').toLowerCase().replace(/\s+/g,' ').trim();}
function wakeCommand(t){var n=norm(t);for(var i=0;i<WAKE.length;i++){var at=n.indexOf(norm(WAKE[i]));if(at>=0)return{woke:true,command:n.slice(at+WAKE[i].length).replace(/^[ ,.:;-]+/,'').trim()};}return{woke:false,command:''};}
function classify(t){var n=norm(t),m;if(!n)return{kind:'empty'};if(/חדשות|כותרות/.test(n))return{kind:'news'};if(/שער|דולר|יורו|מטבע/.test(n))return{kind:'currency'};if(/מה השעה/.test(n))return{kind:'time'};if(/מה התאריך|איזה יום/.test(n))return{kind:'date'};m=n.match(/זכור(?: ש)? (.+)/);if(m)return{kind:'remember',text:m[1]};if(/מה אתה זוכר/.test(n))return{kind:'recall'};if(/מחק.*זיכרון|שכח הכל/.test(n))return{kind:'forget-all'};m=n.match(/חייג ל?([0-9+\- ]{7,})/);if(m)return{kind:'draft-call',phone:m[1].replace(/[^0-9+]/g,'')};m=n.match(/(?:שלח הודעה|הודעה ל)(.+)/);if(m)return{kind:'draft-message',text:m[1].trim()};m=n.match(/(?:קבע|הוסף ליומן|תזכיר לי)(.+)/);if(m)return{kind:'draft-calendar',text:m[1].trim()};m=n.match(/פתח (.+)/);if(m){for(var a in APPS)if(m[1].indexOf(a)>=0)return{kind:'draft-app',app:a,url:APPS[a]};return{kind:'denied'};}return{kind:'denied'};}

function chunkText(t,max){max=max||170;var parts=String(t||'').match(/[^.!?\n]+[.!?]?/g)||[];var out=[];parts.forEach(function(part){part=part.trim();while(part.length>max){var cut=part.lastIndexOf(' ',max);if(cut<40)cut=max;out.push(part.slice(0,cut).trim());part=part.slice(cut).trim();}if(part)out.push(part);});return out;}
function cloudTtsUrl(t){return 'https://translate.google.com/translate_tts?ie=UTF-8&tl=iw&client=tw-ob&q='+encodeURIComponent(t);}
function cloudRate(rate,pitch){var r=(+rate||0.92)*((+pitch||0.8)/0.8)*0.84;return Math.max(0.55,Math.min(1.15,r));}
var WAVENET_VOICE='he-IL-Wavenet-B',WAVENET_URL='https://texttospeech.googleapis.com/v1/text:synthesize',KEY_STORE='gravis.gcloud.tts.key.v1';
function wavenetRequest(text,rate,pitch){var p=Math.max(-6,Math.min(2,((+pitch||0.8)-0.8)*12));return{input:{text:String(text||'')},voice:{languageCode:'he-IL',name:WAVENET_VOICE,ssmlGender:'MALE'},audioConfig:{audioEncoding:'MP3',speakingRate:Math.max(0.7,Math.min(1.2,+rate||0.92)),pitch:p}};}
var api={WAKE:WAKE,chunkText:chunkText,cloudTtsUrl:cloudTtsUrl,cloudRate:cloudRate,WAVENET_VOICE:WAVENET_VOICE,WAVENET_URL:WAVENET_URL,wavenetRequest:wavenetRequest,APPS:APPS,DEFAULTS:DEFAULTS,cleanForSpeech:cleanForSpeech,scoreVoice:scoreVoice,pickVoice:pickVoice,wakeCommand:wakeCommand,classify:classify};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
root.GravisVoice=api;if(typeof document==='undefined')return;
function get(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;}}
function set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
var settings=Object.assign({rate:DEFAULTS.rate,pitch:DEFAULTS.pitch,engine:DEFAULTS.engine,greeting:true,wake:true,voiceURI:''},get('gravis.voice.v1',{}),get('gravis-voice-settings',{}));
if(!settings.voiceV24){settings.voiceV24=true;if(!settings.pitch||settings.pitch<=0.62)settings.pitch=DEFAULTS.pitch;if(!settings.rate||settings.rate<0.85)settings.rate=DEFAULTS.rate;if(!settings.engine)settings.engine=DEFAULTS.engine;}
/* Legacy cloud defaults were implicit, not a user choice. Prefer the Android voice until the owner explicitly selects cloud. */
if(!settings.engineExplicit){settings.engine='device';set('gravis-voice-settings',{voiceURI:settings.voiceURI,rate:settings.rate,pitch:settings.pitch,engine:'device',engineExplicit:false,voiceV24:true});}
var memory=get('gravis.memory.v1',[]),prefs=get('gravis.prefs.v1',{commands:{}}),drafts=[],rec=null,listening=false,awaiting=false,greeted=false;
function save(){set('gravis.voice.v1',settings);set('gravis-voice-settings',{voiceURI:settings.voiceURI,rate:settings.rate,pitch:settings.pitch,engine:settings.engine,engineExplicit:!!settings.engineExplicit,voiceV24:true});set('gravis.memory.v1',memory);set('gravis.prefs.v1',prefs);}
var currentAudio=null,speakSeq=0;
function stopSpeak(){speakSeq++;if(currentAudio){try{currentAudio.pause();currentAudio.removeAttribute('src');}catch(e){}currentAudio=null;}try{if(root.speechSynthesis)speechSynthesis.cancel();}catch(e){}document.body.classList.remove('speaking');}
function deviceSpeak(text,done){try{var bridge=root.AndroidGravis;if(bridge){if(bridge.isTtsReady&&!bridge.isTtsReady())return false;if(bridge.speakTextWithVoiceSettings&&bridge.speakTextWithVoiceSettings(text,settings.rate,1,settings.pitch)){setTimeout(done,Math.max(1200,text.length*110));return true;}if(bridge.speakText&&bridge.speakText(text)){setTimeout(done,Math.max(1200,text.length*110));return true;}}if(root.GravisAndroid&&root.GravisAndroid.speak){root.GravisAndroid.speak(text);setTimeout(done,Math.max(1200,text.length*110));return true;}if(!root.speechSynthesis)return false;speechSynthesis.cancel();var v=pickVoice(speechSynthesis.getVoices(),settings.voiceURI);var parts=chunkText(text,220);parts.forEach(function(part,i){var u=new SpeechSynthesisUtterance(part);u.lang='he-IL';u.rate=settings.rate;u.pitch=settings.pitch;if(v)u.voice=v;if(i===parts.length-1){u.onend=done;u.onerror=done;}speechSynthesis.speak(u);});return true;}catch(e){return false;}}
function cloudSpeak(text,done,seq){var chunks=chunkText(text,170);var i=0;function next(){if(seq!==speakSeq)return;if(i>=chunks.length){done();return;}var a=new Audio(cloudTtsUrl(chunks[i++]));currentAudio=a;a.playbackRate=cloudRate(settings.rate,settings.pitch);try{a.preservesPitch=false;a.mozPreservesPitch=false;a.webkitPreservesPitch=false;}catch(e){}a.onended=next;a.onerror=function(){if(seq!==speakSeq)return;currentAudio=null;if(!deviceSpeak(text,done))done();};var pr=a.play();if(pr&&pr.catch)pr.catch(function(){if(seq!==speakSeq)return;currentAudio=null;if(!deviceSpeak(text,done))done();});}next();}
function getKey(){try{return localStorage.getItem(KEY_STORE)||'';}catch(e){return '';}}
function wavenetSpeak(text,done,seq){var key=getKey();if(!key||typeof fetch==='undefined'){cloudSpeak(text,done,seq);return;}
var chunks=chunkText(text,600),i=0;
function fail(){if(seq!==speakSeq)return;currentAudio=null;cloudSpeak(text,done,seq);}
function next(){if(seq!==speakSeq)return;if(i>=chunks.length){done();return;}
fetch(WAVENET_URL,{method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':key},body:JSON.stringify(wavenetRequest(chunks[i++],settings.rate,settings.pitch))})
.then(function(res){if(!res.ok)throw new Error('HTTP '+res.status);return res.json();})
.then(function(j){if(seq!==speakSeq)return;if(!j||!j.audioContent)throw new Error('no audio');
var a=new Audio('data:audio/mp3;base64,'+j.audioContent);currentAudio=a;a.onended=next;a.onerror=fail;
var pr=a.play();if(pr&&pr.catch)pr.catch(fail);}).catch(fail);}
next();}
function speak(text){text=cleanForSpeech(text);if(!text)return false;stopSpeak();var seq=speakSeq;document.body.classList.add('speaking');var done=function(){if(seq===speakSeq){currentAudio=null;document.body.classList.remove('speaking');}};
if(settings.engine==='wavenet'&&typeof Audio!=='undefined'){wavenetSpeak(text,done,seq);return true;}
if(settings.engine==='cloud'&&typeof Audio!=='undefined'){cloudSpeak(text,done,seq);return true;}
if(!deviceSpeak(text,done)){done();return false;}return true;}
api.hasCloudKey=function(){return !!getKey();};
api.setCloudKey=function(k){try{k=String(k||'').trim();if(k)localStorage.setItem(KEY_STORE,k);else localStorage.removeItem(KEY_STORE);return !!k;}catch(e){return false;}};
api.setEngine=function(e){if(['cloud','wavenet','device'].indexOf(e)>=0){settings.engine=e;settings.engineExplicit=true;save();}return settings.engine;};
api.stop=stopSpeak;api.settings=function(){return settings;};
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
panel.innerHTML='<h2>GRAVIS — קול</h2><div id="gv-status" role="status"></div><label>מנוע קול <select id="gv-engine"><option value="wavenet">Google Wavenet-B גברי (מפתח שלך)</option><option value="cloud">ענן חינמי</option><option value="device">קול המכשיר</option></select></label><br><label>מפתח Google Cloud TTS <input id="gv-key" type="password" autocomplete="off" placeholder="הדבק כאן — נשמר במכשיר בלבד" style="max-width:100%"></label> <button id="gv-key-save">שמור מפתח</button> <button id="gv-key-clear">מחק מפתח</button><div id="gv-key-status"></div><p>המפתח נשמר רק במכשיר זה, לא בקוד ולא נשלח לאף שרת חוץ מ־Google. הגבל אותו ב־Google Cloud ל־Text-to-Speech API בלבד. בלי מפתח/בשגיאה: נפילה אוטומטית לקול החינמי.</p><label>קול עברי גברי עמוק <select id="gv-voice" style="max-width:100%"></select></label><br><label>מהירות <input id="gv-rate" type="range" min="0.7" max="1.2" step="0.01"></label> <label>גובה <input id="gv-pitch" type="range" min="0.4" max="1.1" step="0.01"></label><br><label><input id="gv-greet" type="checkbox"> ברכה בפתיחה</label> <label><input id="gv-wake" type="checkbox"> מילת הפעלה</label><br><button id="gv-test">בדיקת קול</button> <button id="gv-forget">מחק זיכרון מקומי</button><h3>טיוטות לאישור</h3><div id="gv-drafts"></div><h3>זיכרון אישי — במכשיר בלבד</h3><div id="gv-memory"></div><p>allowlist בלבד. שום פעולה חיצונית בלי אישורך.</p>';
document.documentElement.appendChild(btn);document.documentElement.appendChild(panel);statusEl=panel.querySelector('#gv-status');memoryEl=panel.querySelector('#gv-memory');draftsEl=panel.querySelector('#gv-drafts');
btn.onclick=function(){panel.style.display=panel.style.display==='none'?'block':'none';greet();startWake();};
var eng=panel.querySelector('#gv-engine');eng.value=settings.engine||'cloud';eng.onchange=function(){settings.engine=eng.value;settings.engineExplicit=true;save();speak('שלום. אני גראוויס, בקול עמוק ורגוע, לשירותך.');};
var keyStatus=panel.querySelector('#gv-key-status');function showKey(){keyStatus.textContent=api.hasCloudKey()?'✓ מפתח שמור במכשיר (לא מוצג)':'אין מפתח — פועל הקול החינמי';}showKey();
panel.querySelector('#gv-key-save').onclick=function(){var inp=panel.querySelector('#gv-key');if(api.setCloudKey(inp.value)){settings.engine='wavenet';settings.engineExplicit=true;eng.value='wavenet';save();}inp.value='';showKey();speak('שלום. אני גראוויס, בקול גברי עמוק ורגוע, לשירותך.');};
panel.querySelector('#gv-key-clear').onclick=function(){api.setCloudKey('');showKey();};var sel=panel.querySelector('#gv-voice');function fillVoices(){var vs=(root.speechSynthesis?speechSynthesis.getVoices():[]).slice().sort(function(a,b){return scoreVoice(b)-scoreVoice(a);});sel.innerHTML=vs.map(function(v){return '<option value="'+String(v.voiceURI).replace(/"/g,'')+'">'+esc(v.name+' ('+v.lang+')')+'</option>';}).join('')||'<option>אין קולות בדפדפן — קול מערכת</option>';var best=pickVoice(vs,settings.voiceURI);if(best)sel.value=best.voiceURI;}
fillVoices();if(root.speechSynthesis)speechSynthesis.onvoiceschanged=fillVoices;sel.onchange=function(){settings.voiceURI=sel.value;save();speak('שלום. אני גראוויס, בקול עמוק ורגוע, לשירותך.');};
var rate=panel.querySelector('#gv-rate'),pitch=panel.querySelector('#gv-pitch');rate.value=settings.rate;pitch.value=settings.pitch;rate.oninput=function(){settings.rate=+rate.value;save();};pitch.oninput=function(){settings.pitch=+pitch.value;save();};
var gb=panel.querySelector('#gv-greet'),wb=panel.querySelector('#gv-wake');gb.checked=settings.greeting;wb.checked=settings.wake;gb.onchange=function(){settings.greeting=gb.checked;save();};wb.onchange=function(){settings.wake=wb.checked;save();if(settings.wake)startWake();else if(rec)rec.stop();};
panel.querySelector('#gv-test').onclick=function(){speak('שלום. אני גראוויס, בקול עמוק, רגוע וסמכותי, לשירותך.');};
panel.querySelector('#gv-forget').onclick=function(){handle('מחק זיכרון');};
panel.addEventListener('click',function(e){if(e.target.dataset&&e.target.dataset.del!==undefined){memory.splice(+e.target.dataset.del,1);save();render();}if(e.target.dataset&&e.target.dataset.ddel!==undefined){drafts.splice(+e.target.dataset.ddel,1);render();}});
render();document.addEventListener('pointerdown',function once(){greet();startWake();document.removeEventListener('pointerdown',once);});startWake();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
})(typeof window!=='undefined'?window:globalThis);
