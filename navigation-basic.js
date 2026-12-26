/* Basic free navigation (batch 24). External maps only on user click. No location tracking or automatic location permission. */
(function () {
  'use strict';
  function buildLinks(destination) {
    var q = encodeURIComponent(String(destination || '').trim());
    if (!q) return null;
    return { google: 'https://www.google.com/maps/dir/?api=1&destination=' + q, waze: 'https://waze.com/ul?q=' + q + '&navigate=yes' };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { buildLinks };
  if (typeof document === 'undefined') return;
  function panelByText(word) { var els = document.querySelectorAll('section,div,aside,button'); for (var i = 0; i < els.length; i++) if ((els[i].textContent || '').indexOf(word) !== -1) return els[i]; return null; }
  function init() {
    if (document.getElementById('navigation-basic')) return;
    var wrap = document.createElement('div'); wrap.id = 'navigation-basic';
    var input = document.createElement('input'); input.id = 'navigation-destination'; input.placeholder = 'יעד (כתובת או מקום)'; input.setAttribute('aria-label', 'יעד ניווט');
    var g = document.createElement('a'); g.id = 'navigation-google'; g.textContent = '🧭 פתח ב-Google Maps'; g.target = '_blank'; g.rel = 'noopener noreferrer';
    var w = document.createElement('a'); w.id = 'navigation-waze'; w.textContent = '🧭 פתח ב-Waze (אם קיים)'; w.target = '_blank'; w.rel = 'noopener noreferrer';
    var note = document.createElement('div'); note.id = 'navigation-status'; note.setAttribute('role', 'status');
    note.textContent = 'זה אינו ניווט פנימי: הקישור נפתח במפות חיצוניות רק בלחיצתך. אין מעקב מיקום ואין בקשת הרשאת מיקום אוטומטית.';
    function refresh() { var links = buildLinks(input.value); [g, w].forEach(function (a) { a.style.pointerEvents = links ? '' : 'none'; a.style.opacity = links ? '' : '0.5'; }); if (links) { g.href = links.google; w.href = links.waze; } else { g.removeAttribute('href'); w.removeAttribute('href'); } }
    input.addEventListener('input', refresh);
    [input, g, w, note].forEach(function (el) { wrap.appendChild(el); });
    (panelByText('NAVIGATION') || document.body).appendChild(wrap); refresh();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
