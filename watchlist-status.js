/* Honest watchlist alert status (batch 17). No new permissions requested. */
(function () {
  'use strict';
  function statusText(permission, hasAndroidBridge) {
    if (hasAndroidBridge) return 'התראות Watchlist: נבדקות באפליקציית Android (כל ~15 דק׳, cooldown 6 שעות, בלי התראה חוזרת בתנודה סביב היעד)';
    if (permission === 'granted') return 'התראות Watchlist: הרשאת דפדפן מאושרת';
    if (permission === 'denied') return 'התראות Watchlist: חסומות בדפדפן — לא יישלחו התראות מהדפדפן';
    return 'התראות Watchlist: לא אושרו בדפדפן — באפליקציית Android בלבד';
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { statusText };
  if (typeof document === 'undefined') return;
  function init() {
    if (document.getElementById('watchlist-alert-status')) return;
    var el = document.createElement('div');
    el.id = 'watchlist-alert-status'; el.setAttribute('role', 'status');
    var perm = (typeof Notification !== 'undefined') ? Notification.permission : 'unsupported';
    el.textContent = statusText(perm, !!window.JarvisAndroid);
    var panel = document.querySelector('[id*="watch" i], [class*="watch" i]');
    (panel || document.body).appendChild(el);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
