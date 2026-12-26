/* GRAVIS redesign: holographic RTL shell. All existing features are preserved
   and relocated behind bottom navigation. Nothing is removed. */
(function(){
'use strict';if(document.getElementById('hud'))return;/* cinematic HUD is the shell now */
var CSS=[
':root{--bg:#020617;--panel:rgba(8,47,73,.55);--line:rgba(34,211,238,.28);--cyan:#22d3ee;--blue:#38bdf8;--txt:#e0f2fe;--mut:#7dd3fc}',
'html,body{background:radial-gradient(900px 600px at 50% -10%,#0c4a6e 0%,#082f49 35%,#020617 75%)!important;color:var(--txt)!important;font-family:system-ui,"Segoe UI",Arial,sans-serif!important}',
'body{padding:0 0 96px!important;margin:0!important}',
'.scanlines,.grid-bg{display:none!important}',
'#gxShell{max-width:860px;margin:0 auto;padding:18px 16px 8px;direction:rtl}',
'#gxTop{display:flex;align-items:center;justify-content:space-between;gap:12px}',
'#gxLogo{font-size:30px;font-weight:900;letter-spacing:3px;background:linear-gradient(90deg,#67e8f9,#38bdf8,#818cf8);-webkit-background-clip:text;background-clip:text;color:transparent}',
'#gxStatus{font-size:13px;color:var(--mut);border:1px solid var(--line);border-radius:999px;padding:6px 12px;background:var(--panel)}',
'#gxHero{text-align:center;padding:26px 8px 10px}',
'#gxCore{position:relative;width:210px;height:210px;margin:0 auto 18px}',
'#gxCore .ring{position:absolute;inset:0;border-radius:50%;border:2px solid rgba(34,211,238,.55);box-shadow:0 0 34px rgba(34,211,238,.35),inset 0 0 34px rgba(34,211,238,.18);animation:gxSpin 14s linear infinite}',
'#gxCore .ring2{inset:24px;border-style:dashed;animation-direction:reverse;animation-duration:9s}',
'#gxCore .ring3{inset:52px;border-color:rgba(129,140,248,.7)}',
'#gxCore .orb{position:absolute;inset:74px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#e0faff,#22d3ee 45%,#0369a1 80%);box-shadow:0 0 60px rgba(34,211,238,.85);animation:gxPulse 2.6s ease-in-out infinite}',
'@keyframes gxSpin{to{transform:rotate(360deg)}}@keyframes gxPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.07)}}',
'#gxHello{font-size:34px;font-weight:900;margin:0 0 6px}',
'#gxSub{font-size:17px;color:var(--mut);margin:0 0 20px}',
'.gxCards{display:grid;grid-template-columns:1fr 1fr;gap:12px}',
'.gxCard{text-align:right;cursor:pointer;color:var(--txt);background:linear-gradient(160deg,rgba(14,116,144,.45),rgba(8,47,73,.65));border:1px solid var(--line);border-radius:20px;padding:18px;font-size:18px;font-weight:800;box-shadow:0 10px 30px rgba(2,132,199,.18)}',
'.gxCard small{display:block;margin-top:6px;font-size:13px;font-weight:500;color:var(--mut)}',
'.gxCard:active{transform:scale(.98)}',
'#gxNav{position:fixed;bottom:0;right:0;left:0;z-index:9999;display:flex;justify-content:space-around;background:rgba(2,6,23,.92);backdrop-filter:blur(14px);border-top:1px solid var(--line);padding:10px 4px calc(10px + env(safe-area-inset-bottom))}',
'#gxNav button{flex:1;background:none;border:0;color:var(--mut);font-size:14px;font-weight:700;cursor:pointer;padding:6px 2px;border-radius:14px}',
'#gxNav button .ic{display:block;font-size:22px;margin-bottom:2px}',
'#gxNav button.on{color:#fff;background:rgba(14,116,144,.55);box-shadow:inset 0 0 0 1px var(--line)}',
'.gxView{display:none}.gxView.on{display:block;animation:gxIn .25s ease}',
'@keyframes gxIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}',
'.gxTitle{font-size:26px;font-weight:900;margin:14px 2px 12px}',
'/* Existing panels become clean glass cards inside views */',
'#gxShell section,#gxShell .panel,#gxShell .card{background:var(--panel)!important;border:1px solid var(--line)!important;border-radius:20px!important;padding:18px!important;margin:0 0 14px!important;box-shadow:0 10px 30px rgba(2,132,199,.15)!important;color:var(--txt)!important}',
'#gxShell h1,#gxShell h2,#gxShell h3{color:#f0f9ff!important}',
'#gxShell button{background:linear-gradient(90deg,#0891b2,#0284c7)!important;color:#fff!important;border:0!important;border-radius:12px!important;padding:10px 16px!important;font-weight:700!important;cursor:pointer}',
'#gxShell input,#gxShell textarea,#gxShell select{background:rgba(2,6,23,.65)!important;color:var(--txt)!important;border:1px solid var(--line)!important;border-radius:12px!important;padding:11px!important;font-size:16px!important;max-width:100%}',
'#gxShell a{color:var(--cyan)!important}',
'@media(max-width:560px){#gxHello{font-size:28px}.gxCards{grid-template-columns:1fr 1fr}#gxCore{width:180px;height:180px}}'
].join('\n');
var VIEWS=[['home','⌂','בית'],['chat','💬','שיחה'],['agents','✦','סוכנים'],['tools','🧰','כלים'],['system','⚙','מערכת']];
function el(tag,id,html){var e=document.createElement(tag);if(id)e.id=id;if(html)e.innerHTML=html;return e;}
function show(name){
  VIEWS.forEach(function(v){var s=document.getElementById('gx-'+v[0]);if(s)s.classList.toggle('on',v[0]===name);});
  document.querySelectorAll('#gxNav button').forEach(function(b){b.classList.toggle('on',b.dataset.view===name);});
  window.scrollTo({top:0});
}
function greeting(){var h=new Date().getHours();return h<5?'לילה טוב':h<12?'בוקר טוב':h<18?'צהריים טובים':'ערב טוב';}
function init(){
  if(document.getElementById('gxShell'))return;
  var st=el('style');st.textContent=CSS;document.head.appendChild(st);
  document.documentElement.lang='he';document.documentElement.dir='rtl';
  var shell=el('div','gxShell');
  var top=el('div','gxTop','<div id="gxLogo">GRAVIS</div><div id="gxStatus">● מחובר</div>');
  shell.appendChild(top);
  var views={};
  VIEWS.forEach(function(v){var s=el('div','gx-'+v[0]);s.className='gxView';views[v[0]]=s;shell.appendChild(s);});
  /* Home hero */
  var hero=el('div','gxHero','<div id="gxCore"><div class="ring"></div><div class="ring ring2"></div><div class="ring ring3"></div><div class="orb"></div></div><h1 id="gxHello">'+greeting()+'</h1><p id="gxSub">אני GRAVIS. במה לעזור היום?</p>');
  views.home.appendChild(hero);
  var cards=el('div');cards.className='gxCards';
  [['chat','💬 שיחה','דבר עם GRAVIS'],['agents','✦ סוכנים','מימון · מודיעין · משימות'],['tools','🧰 כלים','טיימר · הרגלים · מסמכים'],['system','⚙ מערכת','אבחון · הרשאות · גיבוי']].forEach(function(c){
    var b=el('button',null,c[1]+'<small>'+c[2]+'</small>');b.className='gxCard';b.type='button';
    b.addEventListener('click',function(){show(c[0]);});cards.appendChild(b);
  });
  views.home.appendChild(cards);
  [['chat','שיחה עם GRAVIS'],['agents','הסוכנים'],['tools','כלים'],['system','מערכת']].forEach(function(t){views[t[0]].appendChild(el('h2',null,t[1])).className='gxTitle';});
  document.body.insertBefore(shell,document.body.firstChild);
  /* Relocate existing UI: original .app parts and every appended panel */
  function classify(node){
    var t=((node.id||'')+' '+(node.className||'')+' '+(node.textContent||'').slice(0,120)).toLowerCase();
    if(/chat|message|שיחה|הודעה|voice|קול/.test(t))return 'chat';
    if(/agent|command|finance|intelligence|סוכנ|מימון|מודיעין/.test(t))return 'agents';
    if(/system|diagnostic|permission|backup|accessib|מערכת|אבחון|הרשאות|גיבוי|נגישות/.test(t))return 'system';
    return 'tools';
  }
  function sweep(){
    var app=document.querySelector('.app');
    var nodes=[];
    if(app){Array.prototype.slice.call(app.children).forEach(function(n){nodes.push(n);});}
    Array.prototype.slice.call(document.body.children).forEach(function(n){
      if(n===shell||n.id==='gxNav'||n.tagName==='SCRIPT'||n.tagName==='STYLE')return;
      if(n.classList&&(n.classList.contains('scanlines')||n.classList.contains('grid-bg')))return;
      nodes.push(n);
    });
    nodes.forEach(function(n){if(n.parentNode&&n.parentNode.closest&&n.parentNode.closest('#gxShell'))return;views[classify(n)].appendChild(n);});
    if(app&&app.parentNode)app.remove();
  }
  sweep();
  /* Catch panels injected late by other scripts */
  var mo=new MutationObserver(function(){sweep();});
  mo.observe(document.body,{childList:true});
  setTimeout(function(){mo.disconnect();sweep();},8000);
  /* Bottom navigation */
  var nav=el('nav','gxNav');
  VIEWS.forEach(function(v){var b=el('button',null,'<span class="ic">'+v[1]+'</span>'+v[2]);b.type='button';b.dataset.view=v[0];b.addEventListener('click',function(){show(v[0]);});nav.appendChild(b);});
  document.body.appendChild(nav);
  function net(){document.getElementById('gxStatus').textContent=navigator.onLine?'● מחובר':'○ לא מחובר';}
  window.addEventListener('online',net);window.addEventListener('offline',net);net();
  show('home');
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
