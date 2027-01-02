/* Performance monitor: navigation timing, resources, optional FPS/memory. */
(function(){
'use strict';
function summarize(nav,resourceCount){
  nav=nav||{};
  var loadMs=(nav.loadEventEnd&&nav.startTime!==undefined)?Math.round(nav.loadEventEnd-nav.startTime):null;
  var domMs=(nav.domContentLoadedEventEnd&&nav.startTime!==undefined)?Math.round(nav.domContentLoadedEventEnd-nav.startTime):null;
  return {loadMs:loadMs,domMs:domMs,resources:resourceCount||0};
}
function init(){
  if(document.getElementById('performanceMonitor'))return;
  var box=document.createElement('section');box.id='performanceMonitor';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">ניטור ביצועים</h3><div id="pmOut" aria-live="polite"></div>'+
    '<button type="button" id="pmRefresh">רענן מדידה</button> '+
    '<button type="button" id="pmFps">מדוד FPS</button>';
  document.body.appendChild(box);
  var out=box.querySelector('#pmOut');
  function render(extra){
    var nav=(performance.getEntriesByType&&performance.getEntriesByType('navigation')[0])||{};
    var resources=performance.getEntriesByType?performance.getEntriesByType('resource').length:0;
    var s=summarize(nav,resources);
    var mem=(performance.memory&&performance.memory.usedJSHeapSize)?
      ' · זיכרון JS: '+Math.round(performance.memory.usedJSHeapSize/1048576)+'MB':'';
    out.textContent='טעינה: '+(s.loadMs===null?'לא זמין':s.loadMs+'ms')+
      ' · DOM: '+(s.domMs===null?'לא זמין':s.domMs+'ms')+
      ' · משאבים: '+s.resources+mem+(extra?' · '+extra:'');
  }
  box.querySelector('#pmRefresh').addEventListener('click',function(){render();});
  box.querySelector('#pmFps').addEventListener('click',function(){
    var frames=0,start=performance.now();
    function tick(now){frames++;if(now-start<1000)requestAnimationFrame(tick);
      else render('FPS: '+Math.round(frames*1000/(now-start)));}
    requestAnimationFrame(tick);
  });
  render();
}
var api={summarize:summarize};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.GravisPerformance=api;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
