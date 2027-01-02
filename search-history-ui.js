/* Search/chat history: recent queries, local only, click to reuse. */
(function(){
'use strict';
var KEY='gravis_search_history',MAX=30;
function addQuery(list,query){
  var q=String(query||'').trim();if(!q)return (list||[]).slice();
  return [q].concat((list||[]).filter(function(x){return x!==q;})).slice(0,MAX);
}
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'[]');}catch(e){return[];}}
function save(list){try{localStorage.setItem(KEY,JSON.stringify(list));}catch(e){}}
function init(){
  if(document.getElementById('searchHistory'))return;
  var box=document.createElement('section');box.id='searchHistory';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">היסטוריית חיפושים</h3><div id="shList"></div>'+
    '<button type="button" id="shClear">נקה היסטוריה</button>'+
    '<p style="opacity:.8">נשמר במכשיר בלבד. לחיצה על פריט ממלאת את הצ׳אט בלי לשלוח.</p>';
  document.body.appendChild(box);
  var listEl=box.querySelector('#shList');
  function render(){
    var list=load();listEl.innerHTML='';
    if(!list.length){listEl.textContent='אין חיפושים קודמים.';return;}
    list.forEach(function(q){
      var b=document.createElement('button');b.type='button';b.textContent=q;
      b.style.cssText='display:block;width:100%;text-align:start;padding:8px;margin-top:4px';
      b.addEventListener('click',function(){
        var i=document.getElementById('chatInput');
        if(i){i.value=q;i.scrollIntoView({behavior:'smooth'});i.focus();}
      });
      listEl.appendChild(b);
    });
  }
  var input=document.getElementById('chatInput');
  if(input){
    var record=function(){if(input.value.trim()){save(addQuery(load(),input.value));setTimeout(render,300);}};
    input.addEventListener('keydown',function(e){if(e.key==='Enter')record();});
    var form=input.closest?input.closest('form'):null;
    if(form)form.addEventListener('submit',record);
  }
  box.querySelector('#shClear').addEventListener('click',function(){save([]);render();});
  render();
}
var api={addQuery:addQuery};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.GravisSearchHistory=api;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
