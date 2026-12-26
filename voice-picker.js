/* Local system voice picker (batch 20). No ElevenLabs, no cloud. */
(function () {
  'use strict';
  var KEY = 'gravis_voice_uri';
  function pickDefault(voices, savedUri) {
    if (!voices || !voices.length) return null;
    var saved = voices.filter(function (v) { return v.voiceURI === savedUri; })[0];
    if (saved) return saved;
    var he = voices.filter(function (v) { return /^he/i.test(v.lang || ''); })[0];
    return he || voices.filter(function (v) { return v.default; })[0] || voices[0];
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { pickDefault, KEY };
  if (typeof document === 'undefined' || !window.speechSynthesis) return;
  function init() {
    if (document.getElementById('voice-picker')) return;
    var wrap = document.createElement('div'); wrap.id = 'voice-picker';
    var label = document.createElement('label'); label.textContent = 'קול מערכת מקומי: ';
    var sel = document.createElement('select'); sel.id = 'voice-picker-select'; sel.setAttribute('aria-label', 'בחירת קול מערכת');
    var test = document.createElement('button'); test.type = 'button'; test.id = 'voice-picker-test'; test.textContent = '▶ ניסיון קצר';
    var note = document.createElement('div'); note.id = 'voice-picker-status'; note.setAttribute('role', 'status');
    label.appendChild(sel); wrap.appendChild(label); wrap.appendChild(test); wrap.appendChild(note);
    var anchor = document.getElementById('conversation-toggle') || document.getElementById('voice-toggle') || document.getElementById('mic');
    if (anchor && anchor.parentNode) anchor.parentNode.appendChild(wrap); else document.body.appendChild(wrap);
    var chosen = null;
    function refresh() {
      var voices = speechSynthesis.getVoices();
      var saved = null; try { saved = localStorage.getItem(KEY); } catch (e) {}
      chosen = pickDefault(voices, saved);
      sel.innerHTML = '';
      voices.forEach(function (v) { var o = document.createElement('option'); o.value = v.voiceURI; o.textContent = v.name + ' (' + v.lang + ')'; sel.appendChild(o); });
      if (chosen) sel.value = chosen.voiceURI;
      note.textContent = voices.length ? ('נבחר: ' + (chosen ? chosen.name : '—') + ' · נשמר מקומית במכשיר בלבד') : 'לא נמצאו קולות מערכת במכשיר זה';
      sel.disabled = !voices.length; test.disabled = !voices.length;
    }
    sel.addEventListener('change', function () {
      chosen = speechSynthesis.getVoices().filter(function (v) { return v.voiceURI === sel.value; })[0] || null;
      try { localStorage.setItem(KEY, sel.value); } catch (e) {}
      note.textContent = 'נבחר ונשמר מקומית: ' + (chosen ? chosen.name : sel.value);
    });
    test.addEventListener('click', function () {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance('שלום, זהו ניסיון קול קצר של GRAVIS.');
      if (chosen) { u.voice = chosen; u.lang = chosen.lang; }
      speechSynthesis.speak(u);
    });
    var origSpeak = speechSynthesis.speak.bind(speechSynthesis);
    speechSynthesis.speak = function (u) { try { if (chosen && !u.voice) { u.voice = chosen; if (!u.lang) u.lang = chosen.lang; } } catch (e) {} return origSpeak(u); };
    if (speechSynthesis.onvoiceschanged !== undefined) speechSynthesis.addEventListener('voiceschanged', refresh);
    refresh(); setTimeout(refresh, 800);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
