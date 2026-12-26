/* GRAVIS continuous voice conversation (batch 16).
   Starts only from an explicit tap. No wake word, no auto transcript approval.
   Status text is derived from observed phases, never claims LISTENING while idle. */
(function () {
  'use strict';
  function shouldRelisten(s) {
    return !!(s && s.conversationOn && s.wasSpeaking && !s.speaking && !s.listening && !s.awaitingTranscript);
  }
  function honestStatus(s) {
    if (!s.conversationOn) return 'שיחה רציפה כבויה · לא מאזין';
    if (s.awaitingTranscript) return 'ממתין לאישור תמלול · לא מאזין';
    if (s.listening) return 'מאזין…';
    if (s.speaking) return 'מקריא תשובה · לא מאזין';
    if (s.thinking) return 'חושב · לא מאזין';
    return 'שיחה רציפה פעילה · לא מאזין כרגע';
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { shouldRelisten, honestStatus };
  if (typeof document === 'undefined') return;
  function init() {
    var mic = document.getElementById('mic');
    var voiceToggle = document.getElementById('voice-toggle') || document.getElementById('voiceToggle');
    var orbState = document.getElementById('orb-state') || document.getElementById('voiceStatus');
    var status = document.getElementById('voiceStatus');
    if (!mic || document.getElementById('conversation-toggle')) return;
    var on = false, wasSpeaking = false, relistenTimer = null;
    var btn = document.createElement('button');
    btn.id = 'conversation-toggle'; btn.type = 'button';
    btn.setAttribute('aria-pressed', 'false');
    btn.textContent = '🎙 שיחה רציפה: כבוי';
    var note = document.createElement('div');
    note.id = 'conversation-status'; note.setAttribute('role', 'status');
    note.setAttribute('aria-live', 'polite');
    (voiceToggle && voiceToggle.parentNode ? voiceToggle.parentNode : mic.parentNode).appendChild(btn);
    btn.parentNode.appendChild(note);
    function isListening() { return !!(orbState && /LISTENING|מאזין/.test(orbState.textContent || '') && mic.classList.contains('active')); }
    function awaiting() { var c = document.getElementById('transcript-confirm'); return !!(c && !c.hidden && c.offsetParent !== null); }
    function render() {
      var speaking = !!(window.speechSynthesis && speechSynthesis.speaking);
      var thinking = !!(orbState && /THINKING|חושב/.test(orbState.textContent || ''));
      note.textContent = honestStatus({ conversationOn: on, listening: isListening(), speaking: speaking, thinking: thinking, awaitingTranscript: awaiting() });
      btn.textContent = on ? '⏹ שיחה רציפה: פעיל — לחץ לכיבוי' : '🎙 שיחה רציפה: כבוי';
      btn.setAttribute('aria-pressed', String(on));
      if (status && !on && /LISTENING/.test(status.textContent || '') && !isListening()) status.textContent = 'GRAVIS READY · NOT LISTENING';
      if (orbState && !on && (orbState.textContent || '').trim() === 'LISTENING' && !isListening()) orbState.textContent = 'IDLE · NOT LISTENING';
      return speaking;
    }
    function stopAll() {
      on = false; wasSpeaking = false;
      if (relistenTimer) { clearTimeout(relistenTimer); relistenTimer = null; }
      if (window.speechSynthesis) speechSynthesis.cancel();
      if (isListening()) mic.click();
      render();
    }
    btn.addEventListener('click', function () {
      if (on) { stopAll(); return; }
      on = true; render();
      if (voiceToggle && /OFF|כבוי/.test(voiceToggle.textContent || '')) voiceToggle.click();
      if (!isListening()) mic.click();
      render();
    });
    var stopVoice = document.getElementById('stop-voice');
    if (stopVoice) stopVoice.addEventListener('click', function () { wasSpeaking = false; render(); });
    setInterval(function () {
      var speaking = render();
      var state = { conversationOn: on, wasSpeaking: wasSpeaking, speaking: speaking, listening: isListening(), awaitingTranscript: awaiting() };
      if (shouldRelisten(state) && !relistenTimer) {
        relistenTimer = setTimeout(function () { relistenTimer = null; if (on && !isListening() && !awaiting()) mic.click(); }, 700);
      }
      wasSpeaking = speaking;
    }, 500);
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
