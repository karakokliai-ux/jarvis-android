'use strict';
/* GRAVIS Console: version stamp, agent HUD windows, voice test/confirm,
   free local FINANCE/INTELLIGENCE sources with source+time. No invented data:
   every value below is rendered only from a fetched response, errors are shown. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) { root.GravisConsole = api; if (root.document) api.init(root); }
})(typeof window !== 'undefined' ? window : null, function () {
  const VERSION = '2.6.0';
  const BUILD = '2026-12-27';
  const API_BASE = 'https://jarvis-android-cyan.vercel.app';
  const PALETTES = { cyan: '#22d3ee', amber: '#f59e0b', violet: '#a78bfa', green: '#34d399' };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function confirmDecision(text) {
    const t = String(text || '').trim().toLowerCase();
    if (/^(כן|אשר|מאשר|בצע|yes|ok|confirm)/.test(t)) return true;
    if (/^(לא|בטל|עצור|no|cancel|stop)/.test(t)) return false;
    return null;
  }
  function parseFx(j) {
    if (!j || !j.rates) return [];
    return Object.keys(j.rates).sort().map(k => ({ pair: (j.base || 'USD') + '/' + k, value: j.rates[k], date: j.date || '' }));
  }
  function parseCrypto(j) {
    const out = [];
    for (const id of ['bitcoin', 'ethereum']) {
      const c = j && j[id];
      if (c && typeof c.usd === 'number') out.push({ id, usd: c.usd, ils: c.ils, updated: c.last_updated_at ? new Date(c.last_updated_at * 1000).toISOString() : '' });
    }
    return out;
  }
  function parseWeather(j) {
    const c = j && j.current;
    if (!c || typeof c.temperature_2m !== 'number') return null;
    return { temp: c.temperature_2m, wind: c.wind_speed_10m, time: c.time || '' };
  }
  function parseHN(j) {
    return ((j && j.hits) || []).filter(h => h && h.title).slice(0, 5)
      .map(h => ({ title: h.title, url: h.url || ('https://news.ycombinator.com/item?id=' + h.objectID), time: h.created_at || '', points: h.points }));
  }
  function parseGdelt(j) {
    return ((j && j.articles) || []).filter(a => a && a.title).slice(0, 4)
      .map(a => ({ title: a.title, url: a.url || '', time: a.seendate || '', domain: a.domain || '' }));
  }
  const SOURCES = {
    fx: 'https://api.frankfurter.dev/v1/latest?base=USD&symbols=ILS,EUR,GBP,JPY',
    crypto: 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd,ils&include_last_updated_at=true',
    weather: 'https://api.open-meteo.com/v1/forecast?latitude=32.08&longitude=34.78&current=temperature_2m,wind_speed_10m&timezone=Asia%2FJerusalem',
    hn: 'https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=5',
    gdelt: 'https://api.gdeltproject.org/api/v2/doc/doc?query=(Israel%20OR%20technology)&mode=ArtList&maxrecords=4&format=json&sort=DateDesc',
    health: API_BASE + '/api/health'
  };
  function init(win) {
    const doc = win.document;
    const store = {
      get(k, d) { try { const v = win.localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
      set(k, v) { try { win.localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
    };
    let palette = PALETTES[store.get('gravis-palette', 'cyan')] || PALETTES.cyan;
    const style = doc.createElement('style');
    style.textContent = '.gc-stamp{position:fixed;top:64px;left:8px;z-index:9998;background:rgba(2,12,20,.88);color:#e0f7ff;border:1px solid var(--gc,#22d3ee);border-radius:999px;padding:5px 11px;font:700 12px system-ui;cursor:pointer}'
      + '.gc-win{position:fixed;z-index:9997;width:min(46vw,250px);background:rgba(2,12,20,.92);color:#e0f7ff;border:1px solid var(--gc,#22d3ee);border-radius:14px;font:12px system-ui;box-shadow:0 8px 30px rgba(0,0,0,.45)}'
      + '.gc-head{cursor:move;touch-action:none;padding:7px 10px;font-weight:800;letter-spacing:.08em;display:flex;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,.14)}'
      + '.gc-body{padding:8px 10px;max-height:32vh;overflow:auto;line-height:1.55}.gc-body a{color:var(--gc,#22d3ee)}'
      + '.gc-src{opacity:.65;font-size:10px}.gc-btn{background:rgba(255,255,255,.08);color:inherit;border:1px solid var(--gc,#22d3ee);border-radius:8px;padding:4px 9px;margin:2px;cursor:pointer}'
      + '.gc-win select{max-width:100%;background:#06202e;color:#e0f7ff;border-radius:6px;padding:3px}';
    doc.head.appendChild(style);
    doc.documentElement.style.setProperty('--gc', palette);
    const stamp = doc.createElement('button');
    stamp.className = 'gc-stamp'; stamp.id = 'gravis-version-stamp';
    stamp.textContent = '◈ GRAVIS v' + VERSION + ' · build ' + BUILD + ' · API …';
    stamp.title = 'הצג/הסתר חלונות סוכנים';
    doc.body.appendChild(stamp);
    const layout = store.get('gravis-agent-layout-v1', {});
    const defaults = { finance: [8, 108], intel: [8, 330], voice: null, system: null };
    const wins = {};
    function makeWin(id, title) {
      const el = doc.createElement('section');
      el.className = 'gc-win'; el.id = 'gravis-agent-' + id; el.setAttribute('aria-label', title);
      const w = Math.min(win.innerWidth * 0.46, 250);
      const pos = layout[id] || defaults[id] || [Math.max(8, win.innerWidth - w - 8), id === 'voice' ? 108 : 330];
      el.style.left = clamp(pos[0], 0, Math.max(0, win.innerWidth - 90)) + 'px';
      el.style.top = clamp(pos[1], 56, Math.max(56, win.innerHeight - 90)) + 'px';
      el.innerHTML = '<div class="gc-head"><span>' + title + '</span><button class="gc-btn" data-min="1" aria-label="מזער">–</button></div><div class="gc-body">טוען…</div>';
      doc.body.appendChild(el);
      const head = el.querySelector('.gc-head'), body = el.querySelector('.gc-body');
      el.querySelector('[data-min]').onclick = () => { body.style.display = body.style.display === 'none' ? '' : 'none'; };
      head.addEventListener('pointerdown', ev => {
        if (ev.target.tagName === 'BUTTON') return;
        const dx = ev.clientX - el.offsetLeft, dy = ev.clientY - el.offsetTop;
        const move = e => { el.style.left = clamp(e.clientX - dx, 0, win.innerWidth - 70) + 'px'; el.style.top = clamp(e.clientY - dy, 48, win.innerHeight - 60) + 'px'; };
        const up = () => { win.removeEventListener('pointermove', move); win.removeEventListener('pointerup', up); layout[id] = [el.offsetLeft, el.offsetTop]; store.set('gravis-agent-layout-v1', layout); };
        win.addEventListener('pointermove', move); win.addEventListener('pointerup', up);
      });
      wins[id] = { el, body };
      return wins[id];
    }
    makeWin('finance', '💹 FINANCE'); makeWin('intel', '🛰 INTELLIGENCE');
    makeWin('voice', '🎙 VOICE'); makeWin('system', '⚙ SYSTEM');
    let shown = store.get('gravis-agents-shown', true);
    const applyShown = () => Object.values(wins).forEach(w => { w.el.style.display = shown ? '' : 'none'; });
    applyShown();
    stamp.onclick = () => { shown = !shown; store.set('gravis-agents-shown', shown); applyShown(); };
    const now = () => new Date().toLocaleTimeString('he-IL');
    async function getJson(url, ms) {
      let lastErr;
      for (let attempt = 0; attempt < 3; attempt++) {
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms || 12000);
        try { const r = await fetch(url, { signal: ctl.signal, cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
        catch (e) { lastErr = e; if (attempt < 2) await new Promise(res => setTimeout(res, 600 * (attempt + 1))); }
        finally { clearTimeout(t); }
      }
      throw lastErr;
    }
    const srcLine = (name, extra) => '<div class="gc-src">מקור: ' + esc(name) + ' · נשלף ' + now() + (extra ? ' · ' + esc(extra) : '') + '</div>';
    async function loadFinance() {
      const b = wins.finance.body; let html = '';
      try { const fx = parseFx(await getJson(SOURCES.fx)); html += fx.map(r => '1 ' + esc(r.pair.split('/')[0]) + ' = <b>' + esc(r.value) + '</b> ' + esc(r.pair.split('/')[1])).join('<br>') + srcLine('Frankfurter (ECB)', fx[0] && ('תאריך שער ' + fx[0].date)); }
      catch (e) { html += 'שערי מטבע לא זמינים כעת (' + esc(e.message) + ')' + srcLine('Frankfurter'); }
      try { const cr = parseCrypto(await getJson(SOURCES.crypto)); html += cr.map(c => '<br>' + esc(c.id) + ': <b>$' + esc(c.usd) + '</b> / ₪' + esc(c.ils)).join('') + srcLine('CoinGecko', cr[0] && ('עודכן ' + cr[0].updated)); }
      catch (e) { html += '<br>קריפטו לא זמין כעת (' + esc(e.message) + ')' + srcLine('CoinGecko'); }
      b.innerHTML = html;
    }
    async function loadIntel() {
      const b = wins.intel.body; let html = '';
      try { const items = parseGdelt(await getJson(SOURCES.gdelt)); html += items.length ? items.map(a => '• <a target="_blank" rel="noopener" href="' + esc(a.url) + '">' + esc(a.title) + '</a> <span class="gc-src">' + esc(a.domain) + ' ' + esc(a.time) + '</span>').join('<br>') : 'אין כותרות כעת'; html += srcLine('GDELT'); }
      catch (e) { html += 'GDELT לא זמין כעת (' + esc(e.message) + ')' + srcLine('GDELT'); }
      try { const hn = parseHN(await getJson(SOURCES.hn)); html += '<hr>' + hn.map(a => '• <a target="_blank" rel="noopener" href="' + esc(a.url) + '">' + esc(a.title) + '</a> <span class="gc-src">' + esc(a.time) + '</span>').join('<br>') + srcLine('Hacker News (Algolia)'); }
      catch (e) { html += '<hr>Hacker News לא זמין כעת (' + esc(e.message) + ')' + srcLine('Hacker News'); }
      b.innerHTML = html;
    }
    /* Voice: picker + one-click test + spoken confirmation for actions. */
    const voiceSettings = () => store.get('gravis-voice-settings', {});
    function speak(text) {
      if (win.GravisVoice && win.GravisVoice.speak) return win.GravisVoice.speak(text);
      if (!win.speechSynthesis) return false;
      const clean = win.GravisVoice ? win.GravisVoice.cleanForSpeech(text) : String(text||'').replace(/[*#`_>]/g,'');
      if (!clean) return false;
      const s = voiceSettings();
      const v = win.GravisVoice ? win.GravisVoice.pickVoice(win.speechSynthesis.getVoices(), s.voiceURI) : win.speechSynthesis.getVoices().find(x => x.voiceURI === s.voiceURI);
      win.speechSynthesis.cancel();
      (clean.match(/[^.!?]+[.!?]?/g)||[clean]).forEach(part=>{const u=new SpeechSynthesisUtterance(part.trim());u.lang='he-IL';u.rate=s.rate||0.9;u.pitch=s.pitch||0.72;if(v)u.voice=v;win.speechSynthesis.speak(u);});
      return true;
    }
    let confirmOn = store.get('gravis-voice-confirm', true);
    function confirmAction(label, fn) {
      if (!confirmOn) { fn(); return; }
      const b = wins.voice.body; const box = doc.createElement('div');
      box.innerHTML = '<b>נדרש אישור:</b> ' + esc(label) + '<br><button class="gc-btn" data-y="1">✓ אישור</button><button class="gc-btn" data-n="1">✕ ביטול</button><div class="gc-src">או אמור: כן / לא</div>';
      b.appendChild(box);
      let done = false;
      const finish = ok => { if (done) return; done = true; box.remove(); speak(ok ? 'אושר, מבצע' : 'בוטל'); if (ok) fn(); };
      box.querySelector('[data-y]').onclick = () => finish(true);
      box.querySelector('[data-n]').onclick = () => finish(false);
      speak('נדרש אישור: ' + label + '. אמור כן או לא, או לחץ אישור.');
      const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (Rec) { try { const r = new Rec(); r.lang = 'he-IL'; r.onresult = e => { const d = confirmDecision(e.results[0][0].transcript); if (d !== null) finish(d); }; r.start(); } catch (e) {} }
    }
    function renderVoice() {
      const b = wins.voice.body;
      const voices = (win.speechSynthesis ? win.speechSynthesis.getVoices() : []).slice().sort((a,b)=>(win.GravisVoice?win.GravisVoice.scoreVoice(b)-win.GravisVoice.scoreVoice(a):0));
      const s = Object.assign({rate:0.9,pitch:0.72}, voiceSettings());
      b.innerHTML = '<label>קול: <select id="gc-voice-sel">' + (voices.length ? voices.map(v => '<option value="' + esc(v.voiceURI) + '"' + (v.voiceURI === s.voiceURI ? ' selected' : '') + '>' + esc(v.name) + ' (' + esc(v.lang) + ')</option>').join('') : '<option>אין קולות בדפדפן זה</option>') + '</select></label>'
        + '<br><label>מהירות <input type="range" id="gc-voice-rate" min="0.7" max="1.15" step="0.01" value="'+s.rate+'"></label> <label>עומק <input type="range" id="gc-voice-pitch" min="0.35" max="1" step="0.01" value="'+s.pitch+'"></label>'
        + '<br><label>מנוע: <select id="gc-voice-engine"><option value="wavenet">Wavenet-B גברי (מפתח שלך)</option><option value="cloud">ענן חינמי</option><option value="device">קול המכשיר</option></select></label>'
        + '<br><input type="password" id="gc-voice-key" autocomplete="off" placeholder="מפתח Google Cloud — במכשיר בלבד" style="max-width:100%">'
        + '<button class="gc-btn" id="gc-voice-key-save">שמור מפתח</button><button class="gc-btn" id="gc-voice-key-clear">מחק</button>'
        + '<div class="gc-src" id="gc-voice-key-status"></div>'
        + '<br><button class="gc-btn" id="gc-voice-test">🔊 מבחן קול</button><button class="gc-btn" id="gc-voice-stop">⏹ עצור קול</button>'
        + '<label><input type="checkbox" id="gc-voice-confirm"' + (confirmOn ? ' checked' : '') + '> אישור קולי לפעולות</label>'
        + '<div class="gc-src" id="gc-voice-status">בחירת הקול נשמרת במכשיר</div>';
      const sel = b.querySelector('#gc-voice-sel');
      const saveVoice=()=>{const cur=Object.assign({rate:0.9,pitch:0.72},voiceSettings());cur.voiceURI=sel.value;cur.rate=+b.querySelector('#gc-voice-rate').value;cur.pitch=+b.querySelector('#gc-voice-pitch').value;store.set('gravis-voice-settings',cur);try{const old=JSON.parse(localStorage.getItem('gravis.voice.v1')||'{}');localStorage.setItem('gravis.voice.v1',JSON.stringify(Object.assign(old,cur)));}catch(e){}};
      sel.onchange = () => { saveVoice(); speak('שלום. אני גראוויס, בקול עמוק ורגוע, לשירותך.'); };
      b.querySelector('#gc-voice-rate').oninput = saveVoice;
      b.querySelector('#gc-voice-pitch').oninput = saveVoice;
      b.querySelector('#gc-voice-test').onclick = () => {
        const ok = speak('שלום, כאן גרביס. מערכת הקול פועלת. גרסה ' + VERSION);
        b.querySelector('#gc-voice-status').textContent = ok ? 'מנגן מבחן קול · ' + now() : 'הדפדפן לא תומך בהקראה';
      };
      b.querySelector('#gc-voice-stop').onclick=()=>{if(win.GravisVoice&&win.GravisVoice.stop)win.GravisVoice.stop();if(win.speechSynthesis)win.speechSynthesis.cancel();};
      b.querySelector('#gc-voice-confirm').onchange = e => { confirmOn = e.target.checked; store.set('gravis-voice-confirm', confirmOn); };
      const engSel=b.querySelector('#gc-voice-engine'); engSel.value=s.engine||'cloud';
      const keyStatus=b.querySelector('#gc-voice-key-status');
      const showKey=()=>{keyStatus.textContent=(win.GravisVoice&&win.GravisVoice.hasCloudKey&&win.GravisVoice.hasCloudKey())?'✓ מפתח שמור במכשיר (לא מוצג)':'אין מפתח — קול חינמי';};
      showKey();
      engSel.onchange=()=>{const cur=Object.assign({},voiceSettings());cur.engine=engSel.value;store.set('gravis-voice-settings',cur);if(win.GravisVoice&&win.GravisVoice.setEngine)win.GravisVoice.setEngine(engSel.value);speak('שלום. אני גראוויס, בקול עמוק ורגוע, לשירותך.');};
      b.querySelector('#gc-voice-key-save').onclick=()=>{const inp=b.querySelector('#gc-voice-key');if(win.GravisVoice&&win.GravisVoice.setCloudKey&&win.GravisVoice.setCloudKey(inp.value)){engSel.value='wavenet';engSel.onchange();}inp.value='';showKey();};
      b.querySelector('#gc-voice-key-clear').onclick=()=>{if(win.GravisVoice&&win.GravisVoice.setCloudKey)win.GravisVoice.setCloudKey('');showKey();};
    }
    renderVoice();
    if (win.speechSynthesis) win.speechSynthesis.onvoiceschanged = renderVoice;
    async function loadSystem() {
      const b = wins.system.body;
      let api = 'בודק API…';
      try {
        const h = await getJson(SOURCES.health, 15000);
        api = h && h.ok ? '🟢 API ONLINE' : '🟠 API הגיב בלי ok';
        stamp.textContent = '◈ GRAVIS v' + VERSION + ' · build ' + BUILD + ' · ' + (h && h.ok ? 'API ONLINE' : 'API ?');
        api += '<br><span class="gc-src">' + esc(API_BASE) + '/api/health · נבדק ' + now() + (h.provider ? ' · provider ' + esc(h.provider) : '') + '</span>';
      } catch (e) {
        api = '🔴 API לא זמין (' + esc(e.message) + ') — מצב מקומי פעיל';
        stamp.textContent = '◈ GRAVIS v' + VERSION + ' · build ' + BUILD + ' · LOCAL';
      }
      let weather = '';
      try { const w = parseWeather(await getJson(SOURCES.weather)); weather = w ? '<br>🌡 תל אביב: <b>' + esc(w.temp) + '°C</b>, רוח ' + esc(w.wind) + ' קמ״ש' + srcLine('Open-Meteo', w.time) : ''; }
      catch (e) { weather = '<br>מזג אוויר לא זמין (' + esc(e.message) + ')' + srcLine('Open-Meteo'); }
      b.innerHTML = api + weather
        + '<br><label>פלטה: <select id="gc-palette">' + Object.keys(PALETTES).map(k => '<option' + (PALETTES[k] === palette ? ' selected' : '') + '>' + k + '</option>').join('') + '</select></label>'
        + '<br><button class="gc-btn" id="gc-refresh">↻ רענן מקורות</button><button class="gc-btn" id="gc-reset">אפס פריסת חלונות</button>'
        + '<div class="gc-src">גרור כותרת חלון כדי להזיז · המיקום נשמר במכשיר</div>';
      b.querySelector('#gc-palette').onchange = e => { palette = PALETTES[e.target.value]; store.set('gravis-palette', e.target.value); doc.documentElement.style.setProperty('--gc', palette); };
      b.querySelector('#gc-refresh').onclick = refreshAll;
      b.querySelector('#gc-reset').onclick = () => confirmAction('איפוס פריסת חלונות הסוכנים', () => { store.set('gravis-agent-layout-v1', {}); win.location.reload(); });
    }
    function refreshAll() { loadFinance(); loadIntel(); loadSystem(); }
    refreshAll();
    let apiRetry=setInterval(async()=>{try{const h=await getJson(SOURCES.health,10000);if(h&&h.ok){stamp.textContent='◈ GRAVIS v'+VERSION+' · build '+BUILD+' · API ONLINE';clearInterval(apiRetry);loadSystem();}}catch(e){}},60000);
  }
  return { VERSION, BUILD, API_BASE, PALETTES, SOURCES, clamp, esc, confirmDecision, parseFx, parseCrypto, parseWeather, parseHN, parseGdelt, init };
});
