/* Theme customizer: accent color + font scale, persisted locally. */
(function(){
'use strict';
var KEY='gravis_theme';
var PRESETS={cyan:'#19e8ff',green:'#2dff8f',amber:'#ffb020',violet:'#b26bff'};
function normalize(theme){
  theme=theme||{};
  return {
    accent:PRESETS[theme.accent]?theme.accent:'cyan',
    fontScale:Math.min(1.3,Math.max(0.85,Number(theme.fontScale)||1))
  };
}
function load(){try{return normalize(JSON.parse(localStorage.getItem(KEY)||'{}'));}catch(e){return normalize({});}}
function apply(theme){
  var t=normalize(theme);
  document.documentElement.style.setProperty('--gravis-accent',PRESETS[t.accent]);
  document.documentElement.style.fontSize=(16*t.fontScale)+'px';
  document.body.dataset.gravisAccent=t.accent;
  try{localStorage.setItem(KEY,JSON.stringify(t));}catch(e){}
  return t;
}
function init(){
  if(document.getElementById('themeCustomizer'))return;
  var box=document.createElement('section');box.id='themeCustomizer';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  var buttons=Object.keys(PRESETS).map(function(name){
    return '<button type="button" data-accent="'+name+'" style="border:2px solid '+PRESETS[name]+'">'+name+'</button>';
  }).join(' ');
  box.innerHTML='<h3 style="margin:0 0 8px">התאמת ערכת נושא</h3>'+buttons+
    ' <label>גודל טקסט <input id="tcFont" type="range" min="0.85" max="1.3" step="0.05"></label>'+
    ' <button type="button" id="tcReset">איפוס</button><div id="tcOut" aria-live="polite"></div>';
  document.body.appendChild(box);
  var current=apply(load()),range=box.querySelector('#tcFont'),out=box.querySelector('#tcOut');
  range.value=current.fontScale;
  function show(t){out.textContent='צבע: '+t.accent+' · גודל טקסט: '+Math.round(t.fontScale*100)+'%';}
  show(current);
  box.querySelectorAll('[data-accent]').forEach(function(b){
    b.addEventListener('click',function(){current=apply({accent:b.dataset.accent,fontScale:current.fontScale});show(current);});
  });
  range.addEventListener('input',function(){current=apply({accent:current.accent,fontScale:Number(range.value)});show(current);});
  box.querySelector('#tcReset').addEventListener('click',function(){
    current=apply({accent:'cyan',fontScale:1});range.value=1;show(current);});
}
var api={PRESETS:PRESETS,normalize:normalize};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.GravisTheme=api;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
