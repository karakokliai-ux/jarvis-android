/* Batch 45: unit converter, exact factors, manual currency rate only. */
(function(){
'use strict';
var FACTORS={km_mile:0.621371,mile_km:1.609344,kg_lb:2.204623,lb_kg:0.453592,c_f:'c_f',f_c:'f_c'};
function convert(kind,v){if(kind==='c_f')return v*9/5+32;if(kind==='f_c')return (v-32)*5/9;return v*FACTORS[kind];}
function init(){
  if(document.getElementById('unitConverter'))return;
  var box=document.createElement('section');box.id='unitConverter';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">מחשבון יחידות</h3><label>ערך <input id="ucVal" type="number" step="any" value="1"></label> <label>המרה <select id="ucKind"><option value="km_mile">ק״מ ← מייל</option><option value="mile_km">מייל ← ק״מ</option><option value="kg_lb">ק״ג ← ליברה</option><option value="lb_kg">ליברה ← ק״ג</option><option value="c_f">צלזיוס ← פרנהייט</option><option value="f_c">פרנהייט ← צלזיוס</option></select></label> <button type="button" id="ucGo">חשב</button><div id="ucOut" aria-live="polite"></div><hr><label>סכום <input id="ucAmt" type="number" step="any"></label> <label>שער ידני <input id="ucRate" type="number" step="any"></label> <button type="button" id="ucMoney">חשב מטבע</button><div id="ucMoneyOut"></div><p style="opacity:.8">שער מטבע מוזן ידנית בלבד; אין כאן שער חי.</p>';
  document.body.appendChild(box);
  box.querySelector('#ucGo').addEventListener('click',function(){var v=Number(box.querySelector('#ucVal').value);box.querySelector('#ucOut').textContent=isFinite(v)?String(convert(box.querySelector('#ucKind').value,v)):'ערך לא תקין';});
  box.querySelector('#ucMoney').addEventListener('click',function(){var a=Number(box.querySelector('#ucAmt').value),r=Number(box.querySelector('#ucRate').value);box.querySelector('#ucMoneyOut').textContent=(isFinite(a)&&isFinite(r))?String(a*r):'ערך או שער לא תקינים';});
}
var api={convert:convert};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.UnitConverter=api;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
