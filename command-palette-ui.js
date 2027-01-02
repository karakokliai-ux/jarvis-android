/* Command palette: Ctrl/Cmd+K, filter and jump to panels/actions. */
(function(){
'use strict';
function filterCommands(commands,query){
  var q=String(query||'').trim().toLowerCase();
  if(!q)return commands.slice();
  return commands.filter(function(c){return c.label.toLowerCase().indexOf(q)>=0;});
}
function collectCommands(){
  var cmds=[
    {label:'מוקד לצ׳אט',run:function(){var i=document.getElementById('chatInput');if(i){i.scrollIntoView({behavior:'smooth'});i.focus();}}},
    {label:'הצג/הסתר HUD',run:function(){var b=document.getElementById('hudToggle');if(b)b.click();}},
    {label:'גלול למעלה',run:function(){window.scrollTo({top:0,behavior:'smooth'});}}
  ];
  document.querySelectorAll('section[id]').forEach(function(s){
    var h=s.querySelector('h3');if(!h)return;
    cmds.push({label:'פאנל: '+h.textContent.trim(),run:function(){s.style.display='';s.scrollIntoView({behavior:'smooth',block:'start'});}});
  });
  return cmds;
}
function init(){
  if(document.getElementById('commandPalette'))return;
  var box=document.createElement('section');box.id='commandPalette';box.dir='rtl';
  box.style.cssText='margin:12px;padding:14px;border:1px solid rgba(255,255,255,.18);border-radius:14px';
  box.innerHTML='<h3 style="margin:0 0 8px">פלטת פקודות</h3>'+
    '<button type="button" id="cpOpen">פתח (Ctrl+K)</button>'+
    '<div id="cpOverlay" hidden role="dialog" aria-label="פלטת פקודות" style="margin-top:10px">'+
    '<input id="cpInput" type="search" placeholder="חפש פקודה או פאנל…" style="width:100%;padding:10px">'+
    '<div id="cpList" role="listbox"></div></div>';
  document.body.appendChild(box);
  var overlay=box.querySelector('#cpOverlay'),input=box.querySelector('#cpInput'),list=box.querySelector('#cpList');
  function render(){
    var cmds=filterCommands(collectCommands(),input.value);
    list.innerHTML='';
    cmds.slice(0,30).forEach(function(c){
      var b=document.createElement('button');b.type='button';b.textContent=c.label;
      b.style.cssText='display:block;width:100%;text-align:start;padding:8px;margin-top:4px';
      b.addEventListener('click',function(){overlay.hidden=true;c.run();});
      list.appendChild(b);
    });
    if(!cmds.length)list.textContent='אין פקודה תואמת.';
  }
  function open(){overlay.hidden=false;input.value='';render();input.focus();}
  box.querySelector('#cpOpen').addEventListener('click',open);
  input.addEventListener('input',render);
  input.addEventListener('keydown',function(e){
    if(e.key==='Enter'){var first=list.querySelector('button');if(first)first.click();}
    if(e.key==='Escape')overlay.hidden=true;
  });
  document.addEventListener('keydown',function(e){
    if((e.ctrlKey||e.metaKey)&&String(e.key).toLowerCase()==='k'){e.preventDefault();open();}
  });
}
var api={filterCommands:filterCommands};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined'){window.GravisCommandPalette=api;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
