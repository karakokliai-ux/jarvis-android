(function () {
'use strict';
var DISMISS_KEY = 'gravis_pwa_install_dismissed';

function isStandalone(win) {
  win = win || (typeof window !== 'undefined' ? window : null);
  if (!win) return false;
  if (win.navigator && win.navigator.standalone) return true; // iOS Safari
  return !!(win.matchMedia && win.matchMedia('(display-mode: standalone)').matches);
}

function installInstructions() {
  return 'להתקנת GRAVIS בטלפון: פתחו את תפריט הדפדפן (⋮ ב־Chrome) ובחרו '
    + '״התקנת אפליקציה״ או ״הוספה למסך הבית״. '
    + 'ב־iPhone: כפתור השיתוף ואז ״הוספה למסך הבית״. '
    + 'אחרי ההתקנה GRAVIS ייפתח כאפליקציה, בלי שורת כתובת.';
}

function shouldShow(opts) {
  opts = opts || {};
  if (opts.standalone) return false;
  if (opts.dismissed) return false;
  return true;
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('./sw.js').catch(function () { /* PWA is optional */ });
  });
}

function init() {
  registerServiceWorker();
  var dismissed = false;
  try { dismissed = localStorage.getItem(DISMISS_KEY) === '1'; } catch (e) { /* private mode */ }
  if (!shouldShow({ standalone: isStandalone(), dismissed: dismissed })) return;
  if (document.getElementById('pwa-install')) return;

  var deferred = null;
  var box = document.createElement('section');
  box.id = 'pwa-install';
  box.setAttribute('aria-label', 'התקנת GRAVIS כאפליקציה');
  box.style.cssText = 'position:fixed;top:92px;inset-inline-end:8px;z-index:82;'
    + 'background:rgba(1,10,20,.88);border:1px solid rgba(25,232,255,.5);'
    + 'border-radius:14px;padding:8px 10px;color:#dff9ff;font-size:12px;'
    + 'max-width:min(78vw,320px);box-shadow:0 0 18px rgba(25,232,255,.25)';

  var btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'התקן את GRAVIS כאפליקציה';
  btn.style.cssText = 'color:#8ff6ff;font-weight:700';

  var close = document.createElement('button');
  close.type = 'button';
  close.textContent = '✕';
  close.setAttribute('aria-label', 'סגור הצעת התקנה');
  close.style.cssText = 'margin-inline-start:8px;color:#5f93a8';

  var help = document.createElement('p');
  help.hidden = true;
  help.style.cssText = 'margin:8px 0 0;line-height:1.5';
  help.textContent = installInstructions();

  btn.addEventListener('click', function () {
    if (deferred) {
      deferred.prompt();
      deferred.userChoice.then(function (choice) {
        if (choice && choice.outcome === 'accepted') box.remove();
        deferred = null;
      }).catch(function () { help.hidden = false; });
    } else {
      help.hidden = !help.hidden;
    }
  });
  close.addEventListener('click', function () {
    try { localStorage.setItem(DISMISS_KEY, '1'); } catch (e) { /* ignore */ }
    box.remove();
  });

  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    deferred = event;
  });
  window.addEventListener('appinstalled', function () { box.remove(); });

  box.appendChild(btn);
  box.appendChild(close);
  box.appendChild(help);
  document.body.appendChild(box);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { isStandalone: isStandalone, installInstructions: installInstructions, shouldShow: shouldShow, DISMISS_KEY: DISMISS_KEY };
}
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
})();
