'use strict';
/* GRAVIS HUD: palettes, core/wave by state, draggable floating windows in
   edit mode, double-clap wake while open, no empty cards. */
(function(root){
var PALETTES={cyan:{label:'ציאן JARVIS',accent:'#22d3ee',soft:'#67e8f9',bg:'#02141d'},gold:{label:'זהב',accent:'#f5c542',soft:'#ffe29a',bg:'#1a1202'},violet:{label:'סגול',accent:'#a78bfa',soft:'#ddd6fe',bg:'#120826'},emerald:{label:'אזמרגד',accent:'#34d399',soft:'#a7f3d0',bg:'#021a12'},crimson:{label:'ארגמן',accent:'#fb7185',soft:'#fecdd3',bg:'#1d050a'}};
function stateOf(classes){var c=classes||[];if(c.indexOf('speaking')>=0)return'speaking';if(c.indexOf('listening')>=0)return'listening';if(c.indexOf('thinking')>=0)return'thinking';return'idle';}
var STATE_LABEL={idle:'מוכן',listening:'מקשיב',thinking:'חושב',speaking:'מדבר'};
function clapStep(state,level,now,threshold){var s={lastPeak:state.lastPeak||0,armed:!!state.armed,above:!!state.above};var above=level>=(threshold||0.55);var fired=false;
if(above&&!s.above){if(s.armed&&now-s.lastPeak>=180&&now-s.lastPeak<=1100){fired=true;s.armed=false;}else{s.armed=true;s.lastPeak=now;}}
s.above=above;if(s.armed&&now-s.lastPeak>1100)s.armed=false;return{state:s,fired:fired};}
var api={PALETTES:PALETTES,stateOf:stateOf,STATE_LABEL:STATE_LABEL,clapStep:clapStep};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
root.GravisHud=api;if(typeof document==='undefined')return;
function get(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;}}
function set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
var cfg=Object.assign({palette:'cyan',edit:false,clap:false,pos:{}},get('gravis.hud.v1',{}));
function save(){set('gravis.hud.v1',cfg);}
function applyPalette(){var p=PALETTES[cfg.palette]||PALETTES.cyan;var r=document.documentElement.style;r.setProperty('--gravis-accent',p.accent);r.setProperty('--gravis-soft',p.soft);r.setProperty('--gravis-bg',p.bg);document.body.dataset.gravisPalette=cfg.palette;}
var style=document.createElement('style');style.textContent=
':root{--gravis-accent:#22d3ee;--gravis-soft:#67e8f9;--gravis-bg:#02141d}'+ 
'.gravis-window{position:fixed;z-index:9997;background:rgba(3,18,28,.94);color:#e8fbff;border:1px solid var(--gravis-accent);border-radius:16px;padding:12px;box-shadow:0 0 24px color-mix(in srgb,var(--gravis-accent) 45%,transparent);font-family:system-ui;max-width:min(92vw,430px)}'+ 
'body.gravis-edit .gravis-window{outline:2px dashed var(--gravis-soft);cursor:move;touch-action:none}'+ 
'#gravis-wave{display:flex;gap:3px;align-items:center;height:34px;justify-content:center}'+ 
'#gravis-wave i{display:block;width:4px;height:8px;border-radius:4px;background:var(--gravis-accent);animation:gravis-wave 1.6s ease-in-out infinite}'+ 
'body[data-gravis-state=listening] #gravis-wave i{animation-duration:.7s}body[data-gravis-state=thinking] #gravis-wave i{animation-duration:1.1s;opacity:.75}body[data-gravis-state=speaking] #gravis-wave i{animation-duration:.45s}'+ 
'@keyframes gravis-wave{0%,100%{transform:scaleY(.5)}50%{transform:scaleY(3.2)}}'+ 
'#core,.core{transition:filter .4s,transform .4s}body[data-gravis-state=listening] #core{filter:drop-shadow(0 0 26px var(--gravis-accent))}body[data-gravis-state=thinking] #core{filter:drop-shadow(0 0 14px var(--gravis-soft));transform:scale(.97)}body[data-gravis-state=speaking] #core{filter:drop-shadow(0 0 34px var(--gravis-accent));transform:scale(1.04)}'+ 
'@media (prefers-reduced-motion:reduce){#gravis-wave i{animation:none}}';
document.head.appendChild(style);
var win,statusEl,clapStream=null,clapCtx=null,clapState={};
function setStatus(s){if(statusEl)statusEl.textContent=s;}
function hideEmpty(){document.querySelectorAll('.gravis-window').forEach(function(w){var t=(w.textContent||'').trim();w.style.display=t?'':'none';});}
function makeDraggable(w,id){if(cfg.pos[id]){w.style.left=cfg.pos[id].x+'px';w.style.top=cfg.pos[id].y+'px';w.style.right='auto';w.style.bottom='auto';}
var sx,sy,ox,oy,drag=false;
w.addEventListener('pointerdown',function(e){if(!cfg.edit)return;drag=true;sx=e.clientX;sy=e.clientY;var r=w.getBoundingClientRect();ox=r.left;oy=r.top;w.setPointerCapture(e.pointerId);});
w.addEventListener('pointermove',function(e){if(!drag||!cfg.edit)return;var x=Math.max(0,Math.min(innerWidth-80,ox+e.clientX-sx)),y=Math.max(0,Math.min(innerHeight-60,oy+e.clientY-sy));w.style.left=x+'px';w.style.top=y+'px';w.style.right='auto';w.style.bottom='auto';cfg.pos[id]={x:x,y:y};});
w.addEventListener('pointerup',function(){drag=false;save();});}
function refreshState(){var st=stateOf(Array.prototype.slice.call(document.body.classList));document.body.dataset.gravisState=st;var el=document.getElementById('gravis-state');if(el)el.textContent='מצב: '+STATE_LABEL[st];}
function stopClap(){if(clapStream)clapStream.getTracks().forEach(function(t){t.stop();});clapStream=null;if(clapCtx)clapCtx.close();clapCtx=null;}
function startClap(){if(!cfg.clap){setStatus('מחיאת כף: כבויה.');return;}
if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){setStatus('מחיאת כף: לא נתמכת בדפדפן/מעטפת זו.');return;}
navigator.mediaDevices.getUserMedia({audio:true}).then(function(stream){clapStream=stream;clapCtx=new (window.AudioContext||window.webkitAudioContext)();var src=clapCtx.createMediaStreamSource(stream),an=clapCtx.createAnalyser();an.fftSize=512;src.connect(an);var data=new Uint8Array(an.fftSize);setStatus('מחיאת כף כפולה פעילה כשהאפליקציה פתוחה.');
(function loop(){if(!clapStream)return;an.getByteTimeDomainData(data);var peak=0;for(var i=0;i<data.length;i++)peak=Math.max(peak,Math.abs(data[i]-128)/128);var r=clapStep(clapState,peak,performance.now(),0.55);clapState=r.state;
if(r.fired){document.body.classList.add('listening');document.dispatchEvent(new CustomEvent('gravis:clap'));if(root.GravisVoice&&root.GravisVoice.speak)root.GravisVoice.speak('כן, אני כאן ומקשיב. אמור היי ג׳רוויס ואז פקודה.');setTimeout(function(){document.body.classList.remove('listening');},2500);}
requestAnimationFrame(loop);})();}).catch(function(){setStatus('מחיאת כף: אין הרשאת מיקרופון — לא מאזין.');});}
function build(){applyPalette();
win=document.createElement('section');win.className='gravis-window';win.dir='rtl';win.id='gravis-hud-window';win.style.cssText='bottom:14px;inset-inline-end:14px';
var opts=Object.keys(PALETTES).map(function(k){return '<option value="'+k+'">'+PALETTES[k].label+'</option>';}).join('');
var bars='';for(var i=0;i<21;i++)bars+='<i style="animation-delay:'+(i*0.06)+'s"></i>';
win.innerHTML='<strong>GRAVIS HUD</strong> <span id="gravis-state"></span><div id="gravis-wave" aria-hidden="true">'+bars+'</div><label>פלטה <select id="gh-palette">'+opts+'</select></label> <label><input id="gh-edit" type="checkbox"> מצב עריכה — גרור חלונות</label> <label><input id="gh-clap" type="checkbox"> הפעלה במחיאת כף כפולה</label> <button id="gh-reset">אפס מיקומים</button><div id="gh-status" role="status"></div>';
document.documentElement.appendChild(win);statusEl=win.querySelector('#gh-status');makeDraggable(win,'hud');
var sel=win.querySelector('#gh-palette');sel.value=cfg.palette;sel.onchange=function(){cfg.palette=sel.value;save();applyPalette();};
var edit=win.querySelector('#gh-edit');edit.checked=cfg.edit;document.body.classList.toggle('gravis-edit',cfg.edit);
edit.onchange=function(){cfg.edit=edit.checked;save();document.body.classList.toggle('gravis-edit',cfg.edit);setStatus(cfg.edit?'מצב עריכה: גרור חלונות צפים. המיקום נשמר במכשיר.':'מצב עריכה כבוי.');};
var clap=win.querySelector('#gh-clap');clap.checked=cfg.clap;clap.onchange=function(){cfg.clap=clap.checked;save();if(cfg.clap)startClap();else{stopClap();setStatus('מחיאת כף: כבויה.');}};
win.querySelector('#gh-reset').onclick=function(){cfg.pos={};save();location.reload();};
new MutationObserver(refreshState).observe(document.body,{attributes:true,attributeFilter:['class']});refreshState();hideEmpty();if(cfg.clap)startClap();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
})(typeof window!=='undefined'?window:globalThis);
