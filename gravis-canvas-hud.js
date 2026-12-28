'use strict';
/* GRAVIS Canvas HUD, stage 4. One painted scene: depth grid/hex, glowing
   arc core, segmented rings, bearing scale, radar sweep, connector pulses,
   particles, voice line. Original implementation; layout patterns inspired
   by Mark LVIII by FatihMakes (CC BY-NC 4.0 per project brief), no code,
   assets, or text copied. Visual layer only: mirrors body state classes and
   existing panel/core geometry. Never touches voice/TTS/recognition. */
(function (root) {
  var COLORS = {
    idle: [25, 232, 255], listening: [52, 211, 153],
    thinking: [167, 139, 250], speaking: [255, 184, 77]
  };
  function stateOf(classes) {
    var c = classes || [];
    if (c.indexOf('speaking') >= 0) return 'speaking';
    if (c.indexOf('listening') >= 0) return 'listening';
    if (c.indexOf('thinking') >= 0) return 'thinking';
    return 'idle';
  }
  function easeOut(t) { return 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3); }
  var api = { stateOf: stateOf, easeOut: easeOut, COLORS: COLORS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.GravisCanvasHud = api;
  if (typeof document === 'undefined') return;

  var CSS = [
    '#gl-canvas{position:fixed;inset:0;z-index:1;pointer-events:none}',
    '#gl-arc,#gl-links{display:none!important}',
    '#core{background:radial-gradient(circle,rgba(190,250,255,.95) 0,rgba(25,232,255,.55) 34%,rgba(0,90,160,.18) 62%,transparent 72%)!important;border:none!important;box-shadow:none!important}',
    '#core b{letter-spacing:6px!important;color:#eaffff!important;text-shadow:0 0 6px rgba(0,60,90,.9),0 0 22px rgba(0,120,180,.8)!important;position:relative;z-index:2}',
    '.gl-panel{background:linear-gradient(160deg,rgba(6,28,50,.72),rgba(1,8,18,.82))!important;backdrop-filter:blur(14px) saturate(1.4)!important;border-color:rgba(25,232,255,.5)!important;box-shadow:0 18px 44px rgba(0,0,0,.6),inset 0 1px 0 rgba(143,246,255,.35),inset 0 0 32px rgba(0,110,180,.16)!important}',
    '.gl-panel h3{letter-spacing:4px!important;text-shadow:0 0 10px rgba(25,232,255,.7)}',
    '#chat{backdrop-filter:blur(14px) saturate(1.3)}',
    '#gl-dock{backdrop-filter:blur(12px);box-shadow:0 12px 36px rgba(0,0,0,.55),0 0 24px rgba(25,232,255,.18)}',
    '.brand{text-shadow:0 0 16px rgba(25,232,255,.8)!important;letter-spacing:5px!important}'
  ].join('');

  function build() {
    if (document.getElementById('gl-canvas')) return;
    var hud = document.getElementById('hud');
    if (!hud) return;
    var style = document.createElement('style');
    style.textContent = CSS; document.head.appendChild(style);
    var canvas = document.createElement('canvas');
    canvas.id = 'gl-canvas'; canvas.setAttribute('aria-hidden', 'true');
    hud.insertBefore(canvas, hud.firstChild);
    var ctx = canvas.getContext('2d');
    var W = 0, H = 0, DPR = 1;
    var reduced = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var start = performance.now();
    var particles = [];
    for (var i = 0; i < 90; i++) {
      particles.push({ a: Math.random() * Math.PI * 2, r: 0.55 + Math.random() * 1.5,
        s: 0.02 + Math.random() * 0.08, z: 0.3 + Math.random() * 0.7 });
    }
    function resize() {
      DPR = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    }
    resize(); window.addEventListener('resize', resize);

    function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
    function coreGeom() {
      var core = document.getElementById('core');
      if (core) {
        var r = core.getBoundingClientRect();
        if (r.width > 10) return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 };
      }
      return { x: W / 2, y: H * 0.42, r: Math.min(W, H) * 0.16 };
    }
    function panelPoints(cx) {
      var pts = [];
      ['gl-system', 'gl-experts', 'gl-tasks', 'gl-activity'].forEach(function (id) {
        var p = document.getElementById(id);
        if (!p || p.offsetParent === null && getComputedStyle(p).display === 'none') return;
        var r = p.getBoundingClientRect();
        if (r.width < 10) return;
        pts.push({ x: (r.left + r.width / 2 < cx) ? r.right : r.left, y: r.top + r.height / 2 });
      });
      return pts;
    }

    function frame(now) {
      var t = (now - start) / 1000;
      var buildT = reduced ? 1 : easeOut(t / 1.6);
      var state = stateOf(Array.prototype.slice.call(document.body.classList));
      var col = COLORS[state];
      var speed = state === 'speaking' ? 2.6 : state === 'listening' ? 1.7 :
        state === 'thinking' ? 1.1 : 0.55;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);

      /* Depth background: radial glow, perspective grid, hex hints, vignette */
      var g = coreGeom();
      var bg = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, Math.max(W, H) * 0.75);
      bg.addColorStop(0, rgba(col, 0.16 * buildT));
      bg.addColorStop(0.45, 'rgba(0,50,95,0.10)');
      bg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      ctx.lineWidth = 1;
      var step = 46, horizon = g.y;
      for (var x = -step; x < W + step; x += step) {
        var dx = (x - g.x) / Math.max(W, 1);
        ctx.strokeStyle = rgba(col, 0.045);
        ctx.beginPath(); ctx.moveTo(x, 0);
        ctx.lineTo(g.x + dx * W * 1.6, H); ctx.stroke();
      }
      for (var yi = 0; yi < 26; yi++) {
        var yy = horizon + Math.pow(yi / 26, 1.7) * (H - horizon);
        ctx.strokeStyle = rgba(col, 0.03 + 0.05 * (yi / 26));
        ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(W, yy); ctx.stroke();
        var yUp = horizon - Math.pow(yi / 26, 1.7) * horizon;
        ctx.beginPath(); ctx.moveTo(0, yUp); ctx.lineTo(W, yUp); ctx.stroke();
      }
      /* Guide circles around core */
      [1.9, 2.6, 3.4].forEach(function (m, idx) {
        ctx.strokeStyle = rgba(col, 0.07 - idx * 0.018);
        ctx.setLineDash([2, 7]);
        ctx.beginPath(); ctx.arc(g.x, g.y, g.r * m * buildT, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      });

      /* Connector lines with travelling pulses (desktop panels) */
      if (W >= 1180) {
        panelPoints(g.x).forEach(function (p, idx) {
          var mx = (p.x + g.x) / 2;
          ctx.strokeStyle = rgba(col, 0.32); ctx.lineWidth = 1;
          ctx.setLineDash([3, 6]); ctx.lineDashOffset = -t * 22 * speed;
          ctx.beginPath(); ctx.moveTo(p.x, p.y);
          ctx.quadraticCurveTo(mx, p.y, g.x, g.y); ctx.stroke();
          ctx.setLineDash([]);
          for (var k = 0; k < 2; k++) {
            var u = ((t * 0.16 * speed) + idx * 0.23 + k * 0.5) % 1;
            var qx = (1 - u) * (1 - u) * p.x + 2 * (1 - u) * u * mx + u * u * g.x;
            var qy = (1 - u) * (1 - u) * p.y + 2 * (1 - u) * u * p.y + u * u * g.y;
            ctx.fillStyle = rgba(col, 0.95);
            ctx.shadowColor = rgba(col, 0.9); ctx.shadowBlur = 12;
            ctx.beginPath(); ctx.arc(qx, qy, 2.6, 0, Math.PI * 2); ctx.fill();
            ctx.shadowBlur = 0;
          }
          ctx.fillStyle = rgba(col, 0.9);
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        });
      }

      /* Orbiting particles */
      particles.forEach(function (p) {
        var a = p.a + t * p.s * speed;
        var rr = g.r * p.r * 1.55 * buildT;
        var px = g.x + Math.cos(a) * rr, py = g.y + Math.sin(a) * rr * 0.92;
        ctx.fillStyle = rgba(col, 0.14 + 0.4 * p.z * (0.5 + 0.5 * Math.sin(t * 2 + p.a * 7)));
        ctx.beginPath(); ctx.arc(px, py, 0.8 + p.z * 1.5, 0, Math.PI * 2); ctx.fill();
      });

      /* Radar sweep */
      var sweepA = t * 0.7 * speed;
      var grad = ctx.createConicGradient ? null : null;
      ctx.save();
      ctx.translate(g.x, g.y); ctx.rotate(sweepA);
      var rg = ctx.createRadialGradient(0, 0, 0, 0, 0, g.r * 2.35);
      rg.addColorStop(0, rgba(col, 0.20)); rg.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.arc(0, 0, g.r * 2.35 * buildT, -0.5, 0); ctx.closePath(); ctx.fill();
      ctx.restore();

      /* Bearing scale ticks + labels */
      ctx.fillStyle = rgba(col, 0.75);
      ctx.font = '600 10px Orbitron, sans-serif'; ctx.textAlign = 'center';
      for (var ti = 0; ti < 72; ti++) {
        var ang = ti * Math.PI / 36, long = ti % 6 === 0;
        var r1 = g.r * 2.28 * buildT, r2 = g.r * (long ? 2.46 : 2.38) * buildT;
        ctx.strokeStyle = rgba(col, long ? 0.8 : 0.4); ctx.lineWidth = long ? 1.6 : 1;
        ctx.beginPath();
        ctx.moveTo(g.x + Math.cos(ang) * r1, g.y + Math.sin(ang) * r1);
        ctx.lineTo(g.x + Math.cos(ang) * r2, g.y + Math.sin(ang) * r2);
        ctx.stroke();
      }
      [['0', 0, -2.62], ['90', 2.62, 0.04], ['180', 0, 2.72], ['270', -2.62, 0.04]]
        .forEach(function (d) {
          ctx.fillText(d[0], g.x + d[1] * g.r * buildT, g.y + d[2] * g.r * buildT);
        });

      /* Segmented rotating rings with glow */
      var rings = [
        { m: 2.18, w: 2.2, dash: [46, 14, 8, 14], dir: 1, sp: 0.16, a: 0.95 },
        { m: 1.94, w: 5, dash: [90, 26, 18, 26], dir: -1, sp: 0.11, a: 0.9 },
        { m: 1.68, w: 1.4, dash: [3, 7], dir: 1, sp: 0.3, a: 0.65 },
        { m: 1.42, w: 3, dash: [60, 20], dir: -1, sp: 0.2, a: 0.85 },
        { m: 1.2, w: 1.2, dash: [14, 6, 3, 6], dir: 1, sp: 0.42, a: 0.7 }
      ];
      rings.forEach(function (ring) {
        ctx.strokeStyle = rgba(col, ring.a); ctx.lineWidth = ring.w;
        ctx.setLineDash(ring.dash);
        ctx.lineDashOffset = ring.dir * t * 60 * ring.sp * speed * 4;
        ctx.shadowColor = rgba(col, 0.85); ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.arc(g.x, g.y, g.r * ring.m * buildT, 0, Math.PI * 2); ctx.stroke();
        ctx.shadowBlur = 0; ctx.setLineDash([]);
      });

      /* Core glow + breathing inner disc */
      var breathe = 1 + 0.035 * Math.sin(t * 2.1 * speed);
      var cg = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.r * 1.15 * breathe);
      cg.addColorStop(0, 'rgba(235,253,255,0.98)');
      cg.addColorStop(0.32, rgba(col, 0.75));
      cg.addColorStop(0.68, rgba(col, 0.22));
      cg.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(g.x, g.y, g.r * 1.15 * breathe * buildT, 0, Math.PI * 2); ctx.fill();

      /* Voice line under core: amplitude by state, not real audio levels */
      var amp = state === 'speaking' ? 15 : state === 'listening' ? 10 :
        state === 'thinking' ? 5 : 2.2;
      var vy = g.y + g.r * 1.58, vw = g.r * 2.5;
      ctx.strokeStyle = rgba(col, 0.95); ctx.lineWidth = 2;
      ctx.shadowColor = rgba(col, 0.9); ctx.shadowBlur = 10;
      ctx.beginPath();
      for (var vi = 0; vi <= 64; vi++) {
        var u2 = vi / 64;
        var vx = g.x - vw / 2 + u2 * vw;
        var yy2 = vy + Math.sin(t * 7 * speed + vi * 0.55) * amp * Math.sin(u2 * Math.PI);
        if (vi === 0) ctx.moveTo(vx, yy2); else ctx.lineTo(vx, yy2);
      }
      ctx.stroke(); ctx.shadowBlur = 0;

      /* Scanlines + vignette */
      ctx.fillStyle = 'rgba(0,0,0,0.10)';
      for (var sy = 0; sy < H; sy += 4) ctx.fillRect(0, sy, W, 1);
      var vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42,
        W / 2, H / 2, Math.max(W, H) * 0.78);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

      if (!reduced) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    if (reduced) setInterval(function () { frame(performance.now()); }, 2000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})(typeof window !== 'undefined' ? window : globalThis);
