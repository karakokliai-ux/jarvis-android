'use strict';
/* GRAVIS layout, stage 1.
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
    '.gl-arc{position:absolute;inset:1.5%;width:97%;height:97%;pointer-events:none;overflow:visible}',
    '.gl-arc circle{fill:none;stroke:var(--cy,#19e8ff);transform-origin:50% 50%;transform-box:fill-box;transition:stroke .35s}',
    '.gl-arc .gl-r1{stroke-width:1.1;stroke-dasharray:14 5 3 5;opacity:.75;animation:gl-spin 46s linear infinite}',
    '.gl-arc .gl-r2{stroke-width:2.6;stroke-dasharray:52 18 10 18;opacity:.9;animation:gl-spinr 28s linear infinite;filter:drop-shadow(0 0 5px rgba(25,232,255,.65))}',
    '.gl-arc .gl-r3{stroke-width:.8;stroke-dasharray:1.5 4.5;opacity:.55;animation:gl-spin 80s linear infinite}',
    '@keyframes gl-spin{to{transform:rotate(360deg)}}@keyframes gl-spinr{to{transform:rotate(-360deg)}}',
    'body.listening .gl-arc circle{stroke:#34d399}body.listening .gl-arc .gl-r2{animation-duration:7s}',
    'body.thinking .gl-arc circle{stroke:#a78bfa}body.thinking .gl-arc .gl-r2{animation-duration:12s;opacity:.65}',
    'body.speaking .gl-arc circle{stroke:#ffb84d}body.speaking .gl-arc .gl-r2{animation-duration:5s}',
    '.gl-panel{position:fixed;z-index:4;width:232px;max-height:36dvh;overflow:auto;background:rgba(2,16,28,.82);border:1px solid rgba(25,232,255,.4);border-inline-start:3px solid var(--cy,#19e8ff);border-radius:12px;padding:10px 12px;backdrop-filter:blur(6px);box-shadow:0 8px 28px rgba(0,0,0,.45)}',
    '.gl-panel h3{margin:0 0 8px;font-size:12px;letter-spacing:2px;color:var(--cy2,#8ff6ff);display:flex;justify-content:space-between}',
    '.gl-panel h3 small{color:var(--dim,#5f93a8);letter-spacing:0}',
    '.gl-row{display:flex;justify-content:space-between;gap:10px;font-size:13px;padding:3px 0;border-top:1px solid rgba(25,232,255,.14)}',
    '.gl-row b{font-weight:600;color:#eaffff;text-align:end;overflow-wrap:anywhere}',
    '.gl-experts{display:grid;grid-template-columns:1fr 1fr;gap:6px}',
    '.gl-experts button{border:1px solid rgba(25,232,255,.4);border-radius:9px;padding:8px 4px;font-size:11px;letter-spacing:1px;color:#bdf3ff;background:rgba(0,50,80,.35)}',
    '.gl-experts button:hover,.gl-experts button:focus-visible{background:rgba(25,232,255,.2)}',
    '.gl-tasks{margin:0;padding-inline-start:18px;font-size:13px;line-height:1.6}',
    '.gl-empty{font-size:13px;color:var(--dim,#5f93a8)}',
    '#gl-system{inset-inline-start:14px;top:96px}#gl-tasks{inset-inline-start:14px;bottom:158px}',
    '#gl-experts{inset-inline-end:66px;top:96px}',
    '#gl-dock{position:fixed;z-index:4;inset-inline-end:10px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:8px}',
    '#gl-dock button{width:46px;height:46px;border-radius:50%;border:1px solid rgba(25,232,255,.55);background:rgba(2,16,28,.85);color:#dff9ff;font-size:10px;display:grid;place-items:center;box-shadow:0 0 14px rgba(25,232,255,.25);touch-action:none;user-select:none;-webkit-user-select:none}',
    '#gl-dock button[aria-expanded="true"]{background:rgba(25,232,255,.28)}',
    '#gl-ptt{width:54px!important;height:54px!important;font-size:20px!important;border-width:2px!important}',
    '#gl-ptt.gl-held{background:rgba(52,211,153,.35)!important;box-shadow:0 0 26px rgba(52,211,153,.8)!important}',
    'body.listening #gl-ptt{border-color:#34d399}',
    '@media (max-width:1179px){.gl-panel{display:none;width:min(88vw,340px);max-height:44dvh;top:92px;bottom:auto;inset-inline-start:12px;inset-inline-end:auto}',
    '#gravis-layout[data-open="system"] #gl-system,#gravis-layout[data-open="experts"] #gl-experts,#gravis-layout[data-open="tasks"] #gl-tasks{display:block}}',
    '@media (min-width:1180px){.gl-panel{display:block}}',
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
      [['gl-r1', 48], ['gl-r2', 43.5], ['gl-r3', 38]].forEach(function (r) {
        var c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('class', r[0]); c.setAttribute('cx', '50');
        c.setAttribute('cy', '50'); c.setAttribute('r', String(r[1]));
        svg.appendChild(c);
      });
      stage.insertBefore(svg, core);
    }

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

    /* 02 experts: forwards to the existing .agent buttons. */
    var experts = panel('gl-experts', '02', 'מומחים');
    var grid = el('div', 'gl-experts'); experts.appendChild(grid);
    document.querySelectorAll('.agent').forEach(function (agent) {
      var label = agent.querySelector('span');
      var b = el('button', null, label ? label.textContent : agent.dataset.agent);
      b.type = 'button';
      b.setAttribute('aria-label', agent.getAttribute('aria-label') || b.textContent);
      b.addEventListener('click', function () { agent.click(); });
      grid.appendChild(b);
    });

    /* 03 tasks: read-only view of the existing local chat tasks key. */
    var tasksPanel = panel('gl-tasks', '03', 'משימות');
    var tasksBody = el('div'); tasksPanel.appendChild(tasksBody);

    /* Dock: panel toggles (one open at a time on small screens) + PTT. */
    var dock = el('nav'); dock.id = 'gl-dock'; dock.setAttribute('aria-label', 'פאנלים ודיבור');
    var toggles = {};
    [['system', 'מערכת'], ['experts', 'מומחים'], ['tasks', 'משימות']].forEach(function (t) {
      var b = el('button', null, t[1]); b.type = 'button';
      b.setAttribute('aria-expanded', 'false');
      b.setAttribute('aria-controls', 'gl-' + t[0]);
      b.addEventListener('click', function () {
        var open = wrap.dataset.open === t[0] ? '' : t[0];
        wrap.dataset.open = open;
        Object.keys(toggles).forEach(function (k) {
          toggles[k].setAttribute('aria-expanded', String(k === open));
        });
      });
      toggles[t[0]] = b; dock.appendChild(b);
    });

    var ptt = el('button', null, '🎙'); ptt.type = 'button'; ptt.id = 'gl-ptt';
    ptt.setAttribute('aria-label', 'לחץ והחזק כדי לדבר');
    ptt.setAttribute('aria-pressed', 'false');
    dock.appendChild(ptt);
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
    function refresh() {
      var st = stateOf(Array.prototype.slice.call(document.body.classList));
      rows.api.textContent = textOf('apiState');
      rows.mode.textContent = STATE_LABEL[st];
      rows.core.textContent = textOf('coreState');
      rows.net.textContent = textOf('teleNet');
      rows.pwr.textContent = textOf('telePwr');
      rows.clock.textContent = textOf('clock');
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
