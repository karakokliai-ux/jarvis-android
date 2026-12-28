'use strict';
/* GRAVIS layout, stage 3, full HUD shell with connector lines, radar, gauges.
   Original implementation. Layout patterns (central arc core, modular side
   panels, one open panel on small screens, round-button dock) are inspired by
   Mark LVIII by FatihMakes, https://github.com/FatihMakes/Mark-LVIII
   (CC BY-NC 4.0 per project brief). No code, assets, or text copied.
   Visual layer only: it mirrors existing DOM state, forwards expert clicks to
   the existing agent buttons, and forwards push-to-talk to the existing
   #micBtn. It never touches voice/TTS/recognition code itself. */
(function (root) {
  var STATE_LABEL = { idle: 'מוכן', listening: 'מקשיב', thinking: 'חושב', speaking: 'מדבר' };
  function stateOf(classes) {
    var c = classes || [];
    if (c.indexOf('speaking') >= 0) return 'speaking';
    if (c.indexOf('listening') >= 0) return 'listening';
    if (c.indexOf('thinking') >= 0) return 'thinking';
    return 'idle';
  }
  function taskList(value, limit) {
    if (!Array.isArray(value)) return [];
    return value.filter(function (t) { return typeof t === 'string' && t.trim(); })
      .slice(0, limit || 5).map(function (t) { return t.trim(); });
  }
  var api = { stateOf: stateOf, taskList: taskList, STATE_LABEL: STATE_LABEL };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.GravisLayout = api;
  if (typeof document === 'undefined') return;

  var CSS = [
    '#gravis-layout{font-family:Heebo,system-ui,sans-serif;color:#dff9ff}',
    /* Full HUD shell (original CSS): dark frame, corner brackets, top bar */
    'body{background:linear-gradient(rgba(25,232,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(25,232,255,.05) 1px,transparent 1px),radial-gradient(ellipse 70% 55% at 50% 42%,rgba(0,80,150,.32),transparent 62%),radial-gradient(circle at 50% 42%,#04182b 0,#010a16 52%,#00040a 82%)!important;background-size:44px 44px,44px 44px,100% 100%,100% 100%!important}',
    '#gl-frame{position:fixed;inset:8px;z-index:3;pointer-events:none;border:1px solid rgba(25,232,255,.16)}',
    '#gl-frame i{position:absolute;width:22px;height:22px;border:2px solid rgba(25,232,255,.75)}',
    '#gl-frame i:nth-child(1){top:-2px;right:-2px;border-left:0;border-bottom:0}',
    '#gl-frame i:nth-child(2){top:-2px;left:-2px;border-right:0;border-bottom:0}',
    '#gl-frame i:nth-child(3){bottom:-2px;right:-2px;border-left:0;border-top:0}',
    '#gl-frame i:nth-child(4){bottom:-2px;left:-2px;border-right:0;border-top:0}',
    '#hud{grid-template-columns:minmax(0,1fr)}#hud header{width:auto!important;max-width:100%;border-bottom:1px solid rgba(25,232,255,.28);padding:2px 6px 10px;background:linear-gradient(180deg,rgba(2,18,34,.75),transparent)}',
    '.brand{font-size:clamp(17px,2.4vw,26px)!important}',
    '#versionStamp2{top:auto!important;bottom:8px;inset-inline-start:14px!important;opacity:.75}',
    '#hudToggle2{top:64px!important}',
    /* Central orb stage, larger */
    '#stage{width:min(88vw,56dvh,620px)!important;--r:min(36vw,230px)!important}',
    '#core{width:40%!important}',
    '.tele{font-size:10px!important;color:#7fb8cc!important}',
    '#gl-state{position:absolute;left:50%;bottom:-40px;transform:translateX(-50%);direction:rtl;letter-spacing:0;font-weight:700;font-size:12px;color:var(--cy2,#8ff6ff);text-shadow:0 0 12px rgba(25,232,255,.8);white-space:nowrap}',
    'body.listening #gl-state{color:#34d399}body.thinking #gl-state{color:#a78bfa}body.speaking #gl-state{color:#ffb84d}',
    '.gl-arc{position:absolute;inset:-4%;width:108%;height:108%;pointer-events:none;overflow:visible}',
    '.gl-arc circle{fill:none;stroke:var(--cy,#19e8ff);transform-origin:50% 50%;transform-box:fill-box;transition:stroke .35s}',
    '.gl-arc .gl-r1{stroke-width:.7;stroke-dasharray:14 5 3 5;opacity:.7;animation:gl-spin 46s linear infinite}',
    '.gl-arc .gl-r2{stroke-width:1.8;stroke-dasharray:52 18 10 18;opacity:.9;animation:gl-spinr 28s linear infinite;filter:drop-shadow(0 0 5px rgba(25,232,255,.65))}',
    '.gl-arc .gl-r3{stroke-width:.5;stroke-dasharray:1.5 4.5;opacity:.5;animation:gl-spin 80s linear infinite}',
    '@keyframes gl-spin{to{transform:rotate(360deg)}}@keyframes gl-spinr{to{transform:rotate(-360deg)}}',
    'body.listening .gl-arc circle{stroke:#34d399}body.listening .gl-arc .gl-r2{animation-duration:7s}',
    'body.thinking .gl-arc circle{stroke:#a78bfa}body.thinking .gl-arc .gl-r2{animation-duration:12s;opacity:.65}',
    'body.speaking .gl-arc circle{stroke:#ffb84d}body.speaking .gl-arc .gl-r2{animation-duration:5s}',
    /* Fixed side columns, cut-corner panels */
    '.gl-panel{position:fixed;z-index:4;width:276px;max-height:42dvh;overflow:auto;background:linear-gradient(160deg,rgba(4,22,40,.92),rgba(1,8,18,.94));border:1px solid rgba(25,232,255,.38);padding:0 0 10px;backdrop-filter:blur(8px);box-shadow:0 10px 34px rgba(0,0,0,.55),inset 0 0 24px rgba(0,90,150,.12);clip-path:polygon(0 0,calc(100% - 16px) 0,100% 16px,100% 100%,16px 100%,0 calc(100% - 16px))}',
    '.gl-panel h3{margin:0 0 8px;padding:9px 14px;font-size:12px;letter-spacing:3px;color:var(--cy2,#8ff6ff);display:flex;justify-content:space-between;background:linear-gradient(90deg,rgba(25,232,255,.16),transparent);border-bottom:1px solid rgba(25,232,255,.3)}',
    '.gl-panel h3 small{color:var(--dim,#5f93a8);letter-spacing:1px;font-family:Orbitron,sans-serif}',
    '.gl-row{display:flex;justify-content:space-between;gap:10px;font-size:13px;padding:5px 14px;border-top:1px solid rgba(25,232,255,.1)}',
    '.gl-row span{color:#8fc3d8}.gl-row b{font-weight:600;color:#eaffff;text-align:end;overflow-wrap:anywhere;font-family:Orbitron,sans-serif;font-size:11px;letter-spacing:1px}',
    '.gl-experts{display:flex;flex-direction:column;gap:5px;padding:2px 10px}',
    '.gl-experts button{display:flex;align-items:center;gap:10px;border:1px solid rgba(25,232,255,.28);padding:9px 12px;font-size:12px;letter-spacing:2px;color:#bdf3ff;background:rgba(0,50,80,.28);text-align:start;clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,0 100%)}',
    '.gl-experts button i{width:9px;height:9px;border-radius:50%;border:2px solid var(--cy,#19e8ff);flex:none;box-shadow:0 0 8px rgba(25,232,255,.7)}',
    '.gl-experts button small{margin-inline-start:auto;color:var(--dim,#5f93a8);letter-spacing:0;font-size:11px}',
    '.gl-experts button:hover,.gl-experts button:focus-visible{background:rgba(25,232,255,.2)}',
    '.gl-tasks{margin:0;padding:2px 30px 2px 14px;font-size:13px;line-height:1.7}',
    '.gl-empty{font-size:13px;color:var(--dim,#5f93a8);padding:2px 14px}',
    '.gl-activity{font-size:13px;line-height:1.65;padding:2px 14px;color:#cfeffb;min-height:44px}',
    '#gl-system{inset-inline-start:16px;top:92px}#gl-tasks{inset-inline-start:16px;top:min(430px,58dvh)}',
    '#gl-experts{inset-inline-end:16px;top:92px}#gl-activity{inset-inline-end:16px;top:min(470px,62dvh)}',
    /* Bottom command console, centered column on desktop */
    '#readout{font-size:15px!important}',
    '#chat{background:linear-gradient(180deg,rgba(3,18,34,.88),rgba(1,7,16,.96))!important;border:1px solid rgba(25,232,255,.35)!important;padding:10px 14px 8px!important;clip-path:polygon(0 0,calc(100% - 18px) 0,100% 18px,100% 100%,18px 100%,0 calc(100% - 18px))}',
    '#composer input{border-radius:4px!important;background:rgba(0,30,55,.6)!important;border-color:rgba(25,232,255,.45)!important}',
    '#voicebar{font-size:11px!important;letter-spacing:.5px;flex-wrap:wrap;gap:4px 14px!important}',
    '@media (min-width:1180px){#chat,#readout{margin-inline:308px}.gl-panel{display:block}#messages{max-height:12dvh!important}}',
    /* Icon dock */
    '#gl-dock{position:fixed;z-index:5;left:50%;transform:translateX(-50%);bottom:172px;display:flex;flex-direction:row;gap:8px;background:rgba(2,14,26,.82);border:1px solid rgba(25,232,255,.35);border-radius:999px;padding:6px 10px}',
    '#gl-dock button{width:44px;height:44px;border-radius:50%;border:1px solid rgba(25,232,255,.55);background:rgba(2,16,28,.9);color:#dff9ff;font-size:17px;display:grid;place-items:center;box-shadow:0 0 14px rgba(25,232,255,.25);touch-action:none;user-select:none;-webkit-user-select:none}',
    '#gl-dock button[aria-expanded="true"]{background:rgba(25,232,255,.3)}',
    '#gl-ptt{width:54px!important;height:54px!important;font-size:21px!important;border-width:2px!important}',
    '#gl-ptt.gl-held{background:rgba(52,211,153,.35)!important;box-shadow:0 0 26px rgba(52,211,153,.8)!important}',
    'body.listening #gl-ptt{border-color:#34d399}',
    '@media (max-width:1179px){.gl-panel{display:none;width:min(88vw,340px);max-height:46dvh;top:84px;bottom:auto;inset-inline-start:12px;inset-inline-end:auto}',
    '#gravis-layout[data-open="system"] #gl-system,#gravis-layout[data-open="experts"] #gl-experts,#gravis-layout[data-open="tasks"] #gl-tasks,#gravis-layout[data-open="activity"] #gl-activity{display:block}',
    '#stage{width:min(94vw,47dvh)!important}#gl-state{bottom:-30px;font-size:11px}',
    '#gl-dock{bottom:212px}#hud{padding-inline:18px!important}.brand{letter-spacing:3px!important}',
    '#gl-dock button{width:42px;height:42px}#gl-ptt{width:50px!important;height:50px!important}',
    '.tele{display:none}#chat{margin-inline:0}#messages{max-height:13dvh!important}}',
    /* Stage 3: connector lines, radar, voice line, gauges, dock labels */
    '#gl-links{position:fixed;inset:0;width:100%;height:100%;z-index:2;pointer-events:none}',
    '#gl-links line{stroke:rgba(25,232,255,.35);stroke-width:1;stroke-dasharray:3 5}',
    '#gl-links circle{fill:#8ff6ff;filter:drop-shadow(0 0 6px rgba(25,232,255,.9))}',
    '@media (max-width:1179px){#gl-links{display:none}}',
    '.gl-tick{stroke:rgba(143,246,255,.55);stroke-width:.35}',
    '.gl-deg{fill:rgba(143,246,255,.75);font-size:3.2px;font-family:Orbitron,sans-serif;text-anchor:middle}',
    '.gl-radar{transform-origin:50% 50%;transform-box:fill-box;animation:gl-spin 9s linear infinite}',
    '.gl-radar path{fill:rgba(25,232,255,.13)}',
    'body.listening .gl-radar path{fill:rgba(52,211,153,.16)}body.speaking .gl-radar path{fill:rgba(255,184,77,.16)}',
    '.gl-voice{fill:none;stroke:#8ff6ff;stroke-width:.7;opacity:.85;filter:drop-shadow(0 0 4px rgba(25,232,255,.8))}',
    'body.listening .gl-voice{stroke:#34d399}body.speaking .gl-voice{stroke:#ffb84d}body.thinking .gl-voice{stroke:#a78bfa}',
    '.gl-gauges{display:flex;justify-content:space-around;padding:8px 6px 2px}',
    '.gl-gauge{width:64px;text-align:center;font-size:10px;color:#8fc3d8}',
    '.gl-gauge svg{width:56px;height:56px;transform:rotate(-90deg)}',
    '.gl-gauge .bg{fill:none;stroke:rgba(25,232,255,.15);stroke-width:5}',
    '.gl-gauge .fg{fill:none;stroke:#19e8ff;stroke-width:5;stroke-linecap:round;filter:drop-shadow(0 0 5px rgba(25,232,255,.7))}',
    '.gl-gauge b{display:block;color:#eaffff;font-size:11px;font-family:Orbitron,sans-serif;margin-top:-40px;height:24px}',
    '#gl-dock button{flex-direction:column;gap:0}',
    '.gl-dock-item{display:flex;flex-direction:column;align-items:center;gap:2px}',
    '.gl-dock-item small{font-size:9px;letter-spacing:1px;color:#8fc3d8}',
    '.gl-panel.gl-closed{display:none!important}',
    /* Override old orbit clutter: agents become small nodes on the rings */
    '.agent span,.agent small{display:none!important}',
    '.tele{display:none!important}',
    '@media (prefers-reduced-motion:reduce){.gl-arc circle{animation:none!important}}'
  ].join('');

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function textOf(id) {
    var n = document.getElementById(id);
    return n ? (n.textContent || '').trim() : '—';
  }

  function build() {
    if (document.getElementById('gravis-layout')) return;
    var hud = document.getElementById('hud');
    if (!hud) return; /* never append to <body>: index.html relocate() moves body children into #modules */
    var style = el('style'); style.textContent = CSS; document.head.appendChild(style);

    /* Arc Core rings around the existing #core (original SVG, visual only). */
    var stage = document.getElementById('stage');
    var core = document.getElementById('core');
    if (stage && core && !document.getElementById('gl-arc')) {
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('id', 'gl-arc'); svg.setAttribute('class', 'gl-arc');
      svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('aria-hidden', 'true');
      var NS = 'http://www.w3.org/2000/svg';
      var radar = document.createElementNS(NS, 'g');
      radar.setAttribute('class', 'gl-radar');
      var sweep = document.createElementNS(NS, 'path');
      sweep.setAttribute('d', 'M50 50 L50 7 A43 43 0 0 1 80.4 19.6 Z');
      radar.appendChild(sweep); svg.appendChild(radar);
      for (var ti = 0; ti < 72; ti++) {
        var ang = ti * 5 * Math.PI / 180, long = ti % 6 === 0;
        var tick = document.createElementNS(NS, 'line');
        tick.setAttribute('class', 'gl-tick');
        tick.setAttribute('x1', String(50 + 45.5 * Math.cos(ang)));
        tick.setAttribute('y1', String(50 + 45.5 * Math.sin(ang)));
        tick.setAttribute('x2', String(50 + (long ? 49 : 47.5) * Math.cos(ang)));
        tick.setAttribute('y2', String(50 + (long ? 49 : 47.5) * Math.sin(ang)));
        svg.appendChild(tick);
      }
      [['0', 50, 3.5], ['90', 97.5, 51], ['180', 50, 99], ['270', 2.5, 51]].forEach(function (d) {
        var t = document.createElementNS(NS, 'text');
        t.setAttribute('class', 'gl-deg'); t.setAttribute('x', String(d[1]));
        t.setAttribute('y', String(d[2])); t.textContent = d[0];
        svg.appendChild(t);
      });
      [['gl-r1', 48], ['gl-r2', 43.5], ['gl-r3', 38]].forEach(function (r) {
        var c = document.createElementNS(NS, 'circle');
        c.setAttribute('class', r[0]); c.setAttribute('cx', '50');
        c.setAttribute('cy', '50'); c.setAttribute('r', String(r[1]));
        svg.appendChild(c);
      });
      var voice = document.createElementNS(NS, 'polyline');
      voice.setAttribute('class', 'gl-voice'); voice.id = 'gl-voice';
      svg.appendChild(voice);
      stage.insertBefore(svg, core);
    }

    var frame = el('div'); frame.id = 'gl-frame'; frame.setAttribute('aria-hidden', 'true');
    for (var fi = 0; fi < 4; fi++) frame.appendChild(el('i'));
    hud.appendChild(frame);
    var stateLabel = el('div', null, 'מוכן'); stateLabel.id = 'gl-state';
    if (stage) stage.appendChild(stateLabel);
    var wrap = el('section'); wrap.id = 'gravis-layout'; wrap.dir = 'rtl';
    wrap.setAttribute('aria-label', 'פאנלים מודולריים');
    wrap.dataset.open = '';

    function panel(id, num, title) {
      var p = el('section', 'gl-panel'); p.id = id;
      var h = el('h3'); h.appendChild(el('span', null, title));
      h.appendChild(el('small', null, num)); p.appendChild(h);
      wrap.appendChild(p); return p;
    }

    /* 01 system: mirrors existing readouts only, invents nothing. */
    var system = panel('gl-system', '01', 'מצב מערכת');
    var rows = {};
    [['api', 'חיבור'], ['mode', 'מצב'], ['core', 'ליבה'], ['net', 'רשת'], ['pwr', 'סוללה'], ['clock', 'שעון']]
      .forEach(function (r) {
        var row = el('div', 'gl-row');
        row.appendChild(el('span', null, r[1]));
        rows[r[0]] = el('b', null, '—'); row.appendChild(rows[r[0]]);
        system.appendChild(row);
      });

    /* Circular gauges: real browser values only, else unavailable. */
    var gauges = el('div', 'gl-gauges'); system.appendChild(gauges);
    var gaugeRefs = {};
    [['battery', 'סוללה'], ['cores', 'ליבות'], ['memory', 'זיכרון']].forEach(function (g) {
      var box = el('div', 'gl-gauge');
      box.innerHTML = '<svg viewBox="0 0 60 60"><circle class="bg" cx="30" cy="30" r="25"/>' +
        '<circle class="fg" cx="30" cy="30" r="25" stroke-dasharray="157" stroke-dashoffset="157"/></svg>';
      var val = el('b', null, 'לא זמין'); box.appendChild(val);
      box.appendChild(el('span', null, g[1]));
      gaugeRefs[g[0]] = { fg: box.querySelector('.fg'), val: val };
      gauges.appendChild(box);
    });
    function setGauge(key, frac, label) {
      var g = gaugeRefs[key]; if (!g) return;
      g.val.textContent = label;
      g.fg.setAttribute('stroke-dashoffset',
        String(frac == null ? 157 : Math.round(157 * (1 - Math.max(0, Math.min(1, frac))))));
    }
    if (navigator.hardwareConcurrency) {
      setGauge('cores', navigator.hardwareConcurrency / 16, String(navigator.hardwareConcurrency));
    }
    if (navigator.deviceMemory) {
      setGauge('memory', navigator.deviceMemory / 8, navigator.deviceMemory + 'GB');
    }
    if (navigator.getBattery) {
      navigator.getBattery().then(function (bat) {
        function upd() { setGauge('battery', bat.level, Math.round(bat.level * 100) + '%'); }
        upd(); bat.addEventListener('levelchange', upd);
      }).catch(function () {});
    }

    /* 02 experts: forwards to the existing .agent buttons. */
    var experts = panel('gl-experts', '02', 'מומחים');
    var grid = el('div', 'gl-experts'); experts.appendChild(grid);
    document.querySelectorAll('.agent').forEach(function (agent) {
      var label = agent.querySelector('span');
      var he = agent.querySelector('small');
      var b = el('button');
      b.appendChild(el('i'));
      b.appendChild(el('span', null, label ? label.textContent : agent.dataset.agent));
      if (he) b.appendChild(el('small', null, he.textContent));
      b.type = 'button';
      b.setAttribute('aria-label', agent.getAttribute('aria-label') || (label ? label.textContent : ''));
      b.addEventListener('click', function () { agent.click(); });
      grid.appendChild(b);
    });

    /* 03 tasks: read-only view of the existing local chat tasks key. */
    var tasksPanel = panel('gl-tasks', '03', 'משימות');
    var tasksBody = el('div'); tasksPanel.appendChild(tasksBody);

    /* 04 activity: mirrors the existing readout line only. */
    var activity = panel('gl-activity', '04', 'פעילות');
    var activityBody = el('div', 'gl-activity', '—'); activity.appendChild(activityBody);

    /* Dock: panel toggles (one open at a time on small screens) + PTT. */
    var dock = el('nav'); dock.id = 'gl-dock'; dock.setAttribute('aria-label', 'פאנלים ודיבור');
    var toggles = {};
    [['system', '⚙', 'מערכת'], ['experts', '⬡', 'מומחים'], ['tasks', '☰', 'משימות'], ['activity', '◈', 'פעילות']].forEach(function (t) {
      var b = el('button', null, t[1]); b.type = 'button'; b.setAttribute('aria-label', t[2]); b.title = t[2];
      b.setAttribute('aria-expanded', 'false');
      b.setAttribute('aria-controls', 'gl-' + t[0]);
      b.addEventListener('click', function () {
        var open = wrap.dataset.open === t[0] ? '' : t[0];
        wrap.dataset.open = open;
        if (window.innerWidth >= 1180) {
          var panelEl = document.getElementById('gl-' + t[0]);
          if (panelEl) panelEl.classList.toggle('gl-closed', open !== t[0] && wrap.dataset.open === '');
          if (panelEl && open === t[0]) panelEl.classList.remove('gl-closed');
        }
        Object.keys(toggles).forEach(function (k) {
          toggles[k].setAttribute('aria-expanded', String(k === open));
        });
      });
      toggles[t[0]] = b;
      var item = el('span', 'gl-dock-item');
      item.appendChild(b); item.appendChild(el('small', null, t[2]));
      dock.appendChild(item);
    });

    var ptt = el('button', null, '🎙'); ptt.type = 'button'; ptt.id = 'gl-ptt';
    ptt.setAttribute('aria-label', 'לחץ והחזק כדי לדבר');
    ptt.setAttribute('aria-pressed', 'false');
    var pttItem = el('span', 'gl-dock-item');
    pttItem.appendChild(ptt); pttItem.appendChild(el('small', null, 'דבר'));
    dock.appendChild(pttItem);
    wrap.appendChild(dock);
    hud.appendChild(wrap);

    /* Push-to-talk: hold = start existing mic, release = stop it.
       Existing #micBtn click toggles recognition; no voice code changed. */
    var held = false, startedByPtt = false;
    function setHeld(on) {
      if (held === on) return; held = on;
      ptt.classList.toggle('gl-held', on);
      ptt.setAttribute('aria-pressed', String(on));
      var mic = document.getElementById('micBtn');
      if (!mic) return;
      var listening = document.body.classList.contains('listening');
      if (on && !listening) { startedByPtt = true; mic.click(); }
      if (!on && startedByPtt) {
        if (listening) { startedByPtt = false; mic.click(); }
        else setTimeout(function () {
          /* Quick release: body.listening is added async in recognition
             onstart, so stop late if it appears; if recognition already
             ended on its own, do nothing (never restart on release). */
          if (!held && startedByPtt && document.body.classList.contains('listening')) mic.click();
          if (!held) startedByPtt = false;
        }, 700);
      }
    }
    ptt.addEventListener('pointerdown', function (e) { e.preventDefault(); ptt.setPointerCapture(e.pointerId); setHeld(true); });
    ['pointerup', 'pointercancel'].forEach(function (ev) {
      ptt.addEventListener(ev, function () { setHeld(false); });
    });
    ptt.addEventListener('keydown', function (e) {
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); setHeld(true); }
    });
    ptt.addEventListener('keyup', function (e) {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setHeld(false); }
    });
    ptt.addEventListener('blur', function () { setHeld(false); });

    function refreshTasks() {
      var list = [];
      try { list = taskList(JSON.parse(localStorage.getItem('gravis_tasks') || '[]'), 5); } catch (e) { list = []; }
      tasksBody.textContent = '';
      if (!list.length) {
        tasksBody.appendChild(el('div', 'gl-empty', 'לא נמצאו משימות מקומיות במכשיר זה.'));
        return;
      }
      var ul = el('ul', 'gl-tasks');
      list.forEach(function (t) { ul.appendChild(el('li', null, t)); });
      tasksBody.appendChild(ul);
    }
    /* Connector lines from panels to the core, with travelling pulses. */
    var links = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    links.id = 'gl-links'; links.setAttribute('aria-hidden', 'true');
    hud.appendChild(links);
    function drawLinks() {
      while (links.firstChild) links.removeChild(links.firstChild);
      if (window.innerWidth < 1180 || !core) return;
      var cr = core.getBoundingClientRect();
      var cx = cr.left + cr.width / 2, cy = cr.top + cr.height / 2;
      ['gl-system', 'gl-experts', 'gl-tasks', 'gl-activity'].forEach(function (id, idx) {
        var panelEl = document.getElementById(id);
        if (!panelEl || panelEl.classList.contains('gl-closed')) return;
        var r = panelEl.getBoundingClientRect();
        var x = (r.left + r.width / 2 < cx) ? r.right : r.left;
        var y = r.top + r.height / 2;
        var line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', String(x)); line.setAttribute('y1', String(y));
        line.setAttribute('x2', String(cx)); line.setAttribute('y2', String(cy));
        links.appendChild(line);
        var pulse = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        pulse.setAttribute('r', '2.6');
        var motion = document.createElementNS('http://www.w3.org/2000/svg', 'animateMotion');
        motion.setAttribute('dur', (3.2 + idx * 0.7) + 's');
        motion.setAttribute('repeatCount', 'indefinite');
        motion.setAttribute('path', 'M' + x + ' ' + y + ' L' + cx + ' ' + cy);
        pulse.appendChild(motion); links.appendChild(pulse);
      });
    }
    drawLinks();
    window.addEventListener('resize', drawLinks);
    setInterval(drawLinks, 4000);

    /* Voice line: amplitude follows state only (not real audio levels). */
    var voiceLine = document.getElementById('gl-voice');
    var voiceTick = 0;
    setInterval(function () {
      if (!voiceLine) return;
      var st = stateOf(Array.prototype.slice.call(document.body.classList));
      var amp = st === 'speaking' ? 5 : st === 'listening' ? 3.4 : st === 'thinking' ? 1.6 : 0.7;
      voiceTick += 0.55;
      var pts = [];
      for (var i = 0; i <= 24; i++) {
        var x = 26 + i * 2;
        var y = 84 + Math.sin(voiceTick + i * 0.9) * amp * Math.sin(i / 24 * Math.PI);
        pts.push(x.toFixed(1) + ',' + y.toFixed(1));
      }
      voiceLine.setAttribute('points', pts.join(' '));
    }, 90);

    function refresh() {
      var st = stateOf(Array.prototype.slice.call(document.body.classList));
      rows.api.textContent = textOf('apiState');
      rows.mode.textContent = STATE_LABEL[st];
      rows.core.textContent = textOf('coreState');
      rows.net.textContent = textOf('teleNet');
      rows.pwr.textContent = textOf('telePwr');
      rows.clock.textContent = textOf('clock');
      stateLabel.textContent = STATE_LABEL[st];
      activityBody.textContent = textOf('readout');
      if (!held) ptt.setAttribute('aria-pressed', String(st === 'listening'));
      refreshTasks();
    }
    refresh();
    new MutationObserver(refresh).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    setInterval(refresh, 2000);
    window.addEventListener('storage', refreshTasks);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})(typeof window !== 'undefined' ? window : globalThis);
