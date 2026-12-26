/* Document follow-up actions (batch 22). Same local file, source cited, existing PDF limits unchanged. */
(function () {
  'use strict';
  function buildPrompt(action, fileName) {
    var src = fileName ? ('הקובץ המקומי "' + fileName + '"') : 'הקובץ המקומי שנותח';
    var base = 'בהתבסס רק על ' + src + ' (מקור: ' + (fileName || 'קובץ מקומי') + '), בלי להוסיף מידע חיצוני: ';
    if (action === 'summary') return base + 'סכם את המסמך בקצרה.';
    if (action === 'keypoints') return base + 'חלץ את נקודות המפתח כרשימה.';
    if (action === 'questions') return base + 'הצע שאלות המשך שכדאי לשאול על המסמך.';
    return base;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { buildPrompt };
  if (typeof document === 'undefined') return;
  function panelByText(word) {
    var els = document.querySelectorAll('section,div,aside,button');
    for (var i = 0; i < els.length; i++) if ((els[i].textContent || '').indexOf(word) !== -1 && els[i].querySelector('input[type="file"],button')) return els[i];
    return null;
  }
  function chatInput() {
    return document.querySelector('textarea[placeholder], input[type="text"][placeholder]');
  }
  function init() {
    if (document.getElementById('document-actions')) return;
    var wrap = document.createElement('div'); wrap.id = 'document-actions';
    var note = document.createElement('div'); note.id = 'document-actions-status'; note.setAttribute('role', 'status');
    note.textContent = 'פעולות מסמך: בחר קובץ מקומי ונתח אותו תחילה (הגבלת ה-PDF הקיימת נשארת).';
    wrap.appendChild(note);
    var fileName = '';
    [['summary','📝 סיכום'],['keypoints','🔑 נקודות מפתח'],['questions','❓ שאלות המשך']].forEach(function (pair) {
      var b = document.createElement('button'); b.type = 'button'; b.id = 'document-action-' + pair[0]; b.textContent = pair[1]; b.disabled = true;
      b.addEventListener('click', function () {
        var input = chatInput();
        if (!input) { note.textContent = 'לא נמצא שדה צ׳אט למילוי הפעולה.'; return; }
        input.focus(); input.value = buildPrompt(pair[0], fileName);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        note.textContent = 'הפעולה מולאה בצ׳אט על אותו קובץ מקומי (מקור: ' + fileName + '). שלח כשתהיה מוכן.';
      });
      wrap.appendChild(b);
    });
    (panelByText('DOCUMENTS') || document.body).appendChild(wrap);
    document.addEventListener('change', function (ev) {
      var t = ev.target;
      if (t && t.type === 'file' && t.files && t.files[0]) {
        fileName = t.files[0].name;
        wrap.querySelectorAll('button').forEach(function (b) { b.disabled = false; });
        note.textContent = 'קובץ מקומי נבחר: ' + fileName + ' — אחרי הניתוח אפשר להשתמש בפעולות על אותו קובץ.';
      }
    }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
