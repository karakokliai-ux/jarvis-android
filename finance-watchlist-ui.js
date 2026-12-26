(function(){
'use strict';
var KEY='gravis_us_equity_watchlist_v1';
function distancePercent(price,target){if(price===null||price===undefined||price==='')return null;price=Number(price);target=Number(target);if(!isFinite(price)||!isFinite(target)||target===0)return null;return ((price-target)/target)*100;}
function normalizeSymbol(s){return String(s||'').trim().toUpperCase().replace(/[^A-Z0-9.\-]/g,'').slice(0,12);}
function addItem(items,symbol,target){symbol=normalizeSymbol(symbol);target=Number(target);if(!symbol||!isFinite(target)||target<=0)return items.slice();var out=items.filter(function(i){return i.symbol!==symbol;});out.push({symbol:symbol,targetPrice:target,lastPrice:null,provider:null,retrievedAt:null});return out;}
function removeItem(items,symbol){symbol=normalizeSymbol(symbol);return items.filter(function(i){return i.symbol!==symbol;});}
function load(){try{var v=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(v)?v:[];}catch(e){return[];}}
function save(items){try{localStorage.setItem(KEY,JSON.stringify(items));}catch(e){}}
function init(){
 var host=document.getElementById('market-watch-items');
 if(!host||document.getElementById('finance-watchlist-ui'))return;
 var box=document.createElement('section');box.id='finance-watchlist-ui';box.setAttribute('aria-label','מרחק מיעדי מחיר');
 box.innerHTML='<h3>מרחק מהיעד</h3><div id="finance-watchlist-rows"></div><p>מידע בלבד — אין כאן המלצת קנייה או מכירה. הסמלים והיעדים נשמרים מקומית במכשיר זה.</p><button type="button" id="finance-watchlist-refresh">רענון תצוגה</button>';
 host.parentNode.insertBefore(box,host.nextSibling);
 function render(){
  var rows=document.getElementById('finance-watchlist-rows');var items=load();
  if(!items.length){rows.textContent='אין סמלים במעקב עדיין. הוסיפו סמל ויעד מחיר בטופס למעלה.';return;}
  rows.innerHTML='';
  items.forEach(function(item){
   var d=distancePercent(item.lastPrice,(item.threshold||item.targetPrice));
   var row=document.createElement('div');
   var when=item.retrievedAt?new Date(item.retrievedAt).toLocaleString('he-IL'):'טרם נשלף';
   row.textContent=item.symbol+' · יעד $'+Number((item.threshold||item.targetPrice)).toFixed(2)+' · מחיר אחרון '+(item.lastPrice?'$'+Number(item.lastPrice).toFixed(2):'—')+' · מרחק מהיעד '+(d===null?'—':(d>=0?'+':'')+d.toFixed(2)+'%')+' · ספק: '+(item.provider||'לא צוין')+' · זמן: '+when+' ';
   var del=document.createElement('button');del.type='button';del.textContent='מחיקה';del.setAttribute('aria-label','מחיקת '+item.symbol);
   del.addEventListener('click',function(){save(removeItem(load(),item.symbol));render();var b=document.getElementById('market-watch-refresh');if(b)b.click();});
   row.appendChild(del);rows.appendChild(row);
  });
 }
 document.getElementById('finance-watchlist-refresh').addEventListener('click',render);
 render();setInterval(render,60000);
}
if(typeof module!=='undefined'&&module.exports){module.exports={distancePercent:distancePercent,normalizeSymbol:normalizeSymbol,addItem:addItem,removeItem:removeItem};}
if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
