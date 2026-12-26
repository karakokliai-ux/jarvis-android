/* Batch 38: accessibility preferences, persisted locally. */
(function(){
'use strict';
var KEY='jarvisA11yPrefsV1';
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'{}');}catch(e){return {};}}
function apply(p){
  document.documentElement.style.fontSize=(16*(p.scale||1))+'px';
  document.documentElement.classList.toggle('a11y-contrast',!!p.contrast);
  document.documentElement.classList.toggle('a11y-reduce-motion',!!p.motion);
  var style=document.getElementById('a11yStyle');
  if(!style){style=document.createElement('style');style.id='a11yStyle';document.head.appendChild(style);}
  style.textContent='.a11y-contrast body{filter:contrast(1.25)} .a11y-reduce-motion *{animation:none!important;transition:none!important;scroll-behavior:auto!important} :focus-visible{outline:3px solid currentColor;outline-offset:2px}';
}
function init(){
  if(document.getElementById('a11yPrefs'))return;
  var prefs=load();apply(prefs);
  var box=document.createElement('section');box.id='a11yPrefs';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">נגישות</h3><label>גודל טקסט <input id="apScale" type="range" min="0.9" max="1.4" step="0.05"></label><br><label><input id="apContrast" type="checkbox"> ניגודיות מוגברת</label><br><label><input id="apMotion" type="checkbox"> הפחתת תנועה</label> <button type="button" id="apReset">איפוס</button>';
  document.body.appendChild(box);
  var scale=box.querySelector('#apScale'),contrast=box.querySelector('#apContrast'),motion=box.querySelector('#apMotion');
  scale.value=prefs.scale||1;contrast.checked=!!prefs.contrast;motion.checked=!!prefs.motion;
  function save(){prefs={scale:Number(scale.value),contrast:contrast.checked,motion:motion.checked};try{localStorage.setItem(KEY,JSON.stringify(prefs));}catch(e){}apply(prefs);}
  [scale,contrast,motion].forEach(function(el){el.addEventListener('change',save);});
  box.querySelector('#apReset').addEventListener('click',function(){scale.value=1;contrast.checked=false;motion.checked=false;save();});
}
if(typeof window!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
