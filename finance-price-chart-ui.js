/* Batch 29: FINANCE basic price chart from existing /api/finance history source. No recommendation. */
(function(){
'use strict';
function normalizePoints(points){
  if(!Array.isArray(points)) return [];
  return points.map(function(p){return {date:String(p&&p.date||''),close:Number(p&&p.close)};}).filter(function(p){return p.date&&Number.isFinite(p.close)&&p.close>0;});
}
function buildPath(points,width,height,pad){
  var pts=normalizePoints(points); if(pts.length<2) return '';
  var closes=pts.map(function(p){return p.close;});
  var min=Math.min.apply(null,closes),max=Math.max.apply(null,closes),span=(max-min)||1;
  return pts.map(function(p,i){
    var x=pad+(width-2*pad)*i/(pts.length-1);
    var y=height-pad-(height-2*pad)*(p.close-min)/span;
    return (i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1);
  }).join(' ');
}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function init(){
  if(document.getElementById('financePriceChart')) return;
  var host=document.getElementById('financeWatchlist')||document.body;
  var box=document.createElement('section'); box.id='financePriceChart'; box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">גרף מחיר בסיסי</h3>'+
    '<label>סימול <input id="fpcSymbol" value="AAPL" maxlength="12" style="text-transform:uppercase"></label> '+
    '<label>טווח <select id="fpcRange"><option>1mo</option><option selected>3mo</option><option>6mo</option><option>1y</option></select></label> '+
    '<button type="button" id="fpcLoad">טען גרף</button>'+
    '<div id="fpcMeta" aria-live="polite" style="margin:8px 0">טרם נטענו נתונים.</div>'+
    '<svg id="fpcSvg" viewBox="0 0 640 220" width="100%" height="220" role="img" aria-label="גרף מחיר"></svg>'+
    '<p style="opacity:.8">מידע בלבד ממקור קיים; אינו המלצת קנייה, מכירה או החזקה.</p>';
  if(host===document.body) document.body.appendChild(box); else host.insertAdjacentElement('afterend',box);
  var meta=box.querySelector('#fpcMeta'),svg=box.querySelector('#fpcSvg');
  function load(){
    var symbol=box.querySelector('#fpcSymbol').value.trim().toUpperCase();
    var range=box.querySelector('#fpcRange').value;
    if(!/^[A-Z0-9.\-]{1,12}$/.test(symbol)){meta.textContent='סימול לא תקין.';return;}
    meta.textContent='טוען נתונים...'; svg.innerHTML='';
    fetch('/api/finance?type=history&symbol='+encodeURIComponent(symbol)+'&range='+encodeURIComponent(range),{headers:(function(){try{var t=localStorage.getItem('gravis_owner_token');return t?{Authorization:'Bearer '+t}:{};}catch(e){return {};}})()})
      .then(function(r){return r.json();})
      .then(function(d){
        var pts=normalizePoints(d&&d.points);
        if(!d||!d.ok||pts.length<2){meta.textContent='אין מספיק נתוני מחיר זמינים כרגע.';return;}
        var first=pts[0],last=pts[pts.length-1];
        svg.innerHTML='<path d="'+buildPath(pts,640,220,18)+'" fill="none" stroke="currentColor" stroke-width="2"/>';
        meta.innerHTML='<strong>'+esc(d.symbol||symbol)+'</strong> · '+esc(first.date)+' עד '+esc(last.date)+'<br>סגירה אחרונה: '+esc(last.close)+' '+esc(d.currency||'')+'<br>ספק: '+esc(d.provider||'לא צוין')+' · נשלף: '+esc(d.retrievedAt||'לא צוין');
      })
      .catch(function(){meta.textContent='טעינת הנתונים נכשלה. נסו שוב מאוחר יותר.';});
  }
  box.querySelector('#fpcLoad').addEventListener('click',load);
}
var api={normalizePoints:normalizePoints,buildPath:buildPath};
if(typeof module!=='undefined'&&module.exports) module.exports=api;
if(typeof window!=='undefined'){window.FinancePriceChart=api;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
