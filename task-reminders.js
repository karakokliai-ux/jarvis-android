/* Local task reminders (batch 21). No cloud. Notification only if user granted permission. */
(function () {
  'use strict';
  var KEY = 'gravis_task_reminders_v1';
  function statusText(permission) {
    if (permission === 'granted') return 'תזכורות מקומיות: התראות מאושרות במכשיר זה';
    if (permission === 'denied') return 'תזכורות מקומיות: אין הרשאת התראות — התזכורת תוצג רק בתוך האפליקציה כשהיא פתוחה';
    return 'תזכורות מקומיות: הרשאת התראות טרם אושרה — בלי אישור לא תישלח התראה';
  }
  function dueReminders(list, now) { return (list || []).filter(function (r) { return r && !r.fired && r.at <= now; }); }
  if (typeof module !== 'undefined' && module.exports) module.exports = { statusText, dueReminders, KEY };
  if (typeof document === 'undefined') return;
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function save(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} }
  function panelByHeading(word) {
    var els = document.querySelectorAll('section,div,aside');
    for (var i = 0; i < els.length; i++) { var h = els[i].querySelector('h1,h2,h3,h4'); if (h && h.textContent.indexOf(word) !== -1) return els[i]; }
    return null;
  }
  function init() {
    if (document.getElementById('task-reminders')) return;
    var wrap = document.createElement('div'); wrap.id = 'task-reminders';
    wrap.innerHTML = '<div>⏰ תזכורת מקומית (אופציונלי, בלי ענן)</div>';
    var title = document.createElement('input'); title.id = 'task-reminder-title'; title.placeholder = 'שם המשימה'; title.setAttribute('aria-label', 'שם משימה לתזכורת');
    var when = document.createElement('input'); when.id = 'task-reminder-at'; when.type = 'datetime-local'; when.setAttribute('aria-label', 'זמן תזכורת');
    var add = document.createElement('button'); add.type = 'button'; add.id = 'task-reminder-add'; add.textContent = 'הוסף תזכורת';
    var enable = document.createElement('button'); enable.type = 'button'; enable.id = 'task-reminder-enable'; enable.textContent = 'אפשר התראות מקומיות';
    var note = document.createElement('div'); note.id = 'task-reminder-status'; note.setAttribute('role', 'status'); note.setAttribute('aria-live', 'polite');
    var listEl = document.createElement('ul'); listEl.id = 'task-reminder-list';
    [title, when, add, enable, note, listEl].forEach(function (el) { wrap.appendChild(el); });
    (panelByHeading('TASKS') || document.body).appendChild(wrap);
    function perm() { return (typeof Notification !== 'undefined') ? Notification.permission : 'unsupported'; }
    function render() {
      note.textContent = statusText(perm());
      listEl.innerHTML = '';
      load().forEach(function (r) { var li = document.createElement('li'); li.textContent = r.title + ' — ' + new Date(r.at).toLocaleString('he-IL') + (r.fired ? ' (הוצגה)' : ''); listEl.appendChild(li); });
    }
    enable.addEventListener('click', function () {
      if (typeof Notification === 'undefined') { note.textContent = statusText('unsupported'); return; }
      Notification.requestPermission().then(render);
    });
    add.addEventListener('click', function () {
      if (!title.value.trim() || !when.value) { note.textContent = 'יש למלא שם משימה וזמן תזכורת (הזמן אופציונלי — בלי זמן לא תיווצר תזכורת)'; return; }
      var list = load(); list.push({ title: title.value.trim(), at: new Date(when.value).getTime(), fired: false }); save(list); title.value = ''; render();
    });
    setInterval(function () {
      var list = load(), due = dueReminders(list, Date.now());
      if (!due.length) return;
      due.forEach(function (r) {
        r.fired = true;
        if (perm() === 'granted') { try { new Notification('תזכורת GRAVIS', { body: r.title }); } catch (e) {} }
        note.textContent = '⏰ תזכורת: ' + r.title + (perm() === 'granted' ? '' : ' (בלי התראת מערכת — אין הרשאה)');
      });
      save(list); render();
    }, 20000);
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
