/* Safe system diagnostics copy (batch 23). Whitelisted fields only: no secrets, no personal content. */
(function () {
  'use strict';
  function buildReport(info) {
    info = info || {};
    var health = info.health || {};
    var lines = [
      'GRAVIS diagnostics',
      'time: ' + (info.time || ''),
      'version: ' + (info.version || 'unknown'),
      'platform: ' + (info.platform || 'unknown'),
      'health.ok: ' + String(!!health.ok),
      'health.providerReachable: ' + String(!!health.providerReachable),
      'notificationPermission: ' + (info.notificationPermission || 'unknown'),
      'systemVoices: ' + String(info.voiceCount == null ? 'unknown' : info.voiceCount),
      'blockers: ' + ((info.blockers && info.blockers.length) ? info.blockers.join('; ') : 'none known'),
      'note: no secrets or personal content included'
    ];
    return lines.join('\n');
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { buildReport };
  if (typeof document === 'undefined') return;
  function panelByText(word) {
    var els = document.querySelectorAll('section,div,aside,button');
    for (var i = 0; i < els.length; i++) if ((els[i].textContent || '').indexOf(word) !== -1) return els[i];
    return null;
  }
  function init() {
    if (document.getElementById('system-diagnostics')) return;
    var wrap = document.createElement('div'); wrap.id = 'system-diagnostics';
    var btn = document.createElement('button'); btn.type = 'button'; btn.id = 'copy-diagnostics'; btn.textContent = '📋 העתק דוח אבחון בטוח';
    var note = document.createElement('div'); note.id = 'diagnostics-status'; note.setAttribute('role', 'status');
    note.textContent = 'הדוח כולל גרסה, health וחסמים בלבד — בלי סודות ובלי תוכן אישי.';
    wrap.appendChild(btn); wrap.appendChild(note);
    (panelByText('SYSTEM') || document.body).appendChild(wrap);
    btn.addEventListener('click', function () {
      var version = (document.querySelector('meta[name="version"]') || {}).content || document.title;
      fetch('/api/health').then(function (r) { return r.json(); }).catch(function () { return {}; }).then(function (health) {
        var blockers = [];
        if (!health.ok) blockers.push('health not ok');
        if (!health.providerReachable) blockers.push('provider not reachable');
        if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') blockers.push('notification permission: ' + Notification.permission);
        var report = buildReport({ time: new Date().toISOString(), version: version, platform: navigator.platform || '', health: health, notificationPermission: (typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'), voiceCount: window.speechSynthesis ? speechSynthesis.getVoices().length : null, blockers: blockers });
        function done() { note.textContent = 'דוח האבחון הבטוח הועתק.'; }
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(report).then(done, function () { fallback(); });
        else fallback();
        function fallback() { var ta = document.createElement('textarea'); ta.value = report; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { note.textContent = report; } ta.remove(); }
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
