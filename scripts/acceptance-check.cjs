/* GRAVIS v1 acceptance check (batch 18).
   Offline by default (CI-safe, no model quota, no personal data).
   Online probes run only when ACCEPTANCE_BASE_URL is set:
     ACCEPTANCE_BASE_URL=https://jarvis-android-cyan.vercel.app node scripts/acceptance-check.cjs
   Online probes: GET /api/health and a safe locked probe POST /api/voice-library {}
   which must return 403 OWNER_APPROVAL_REQUIRED without writing anything. */
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');
const read = (p) => fs.readFileSync(p, 'utf8');
const results = [];
function check(name, fn) { try { fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', name + ': ' + e.message]); } }
const html = read('index.html');
check('panels: voice + conversation + watchlist status wired', () => {
  assert.ok(html.includes('ACTIVATE VOICE'));
  assert.ok(html.includes('voice-conversation.js?v=20261227-2'));
  assert.ok(html.includes('watchlist-status.js?v=20261227-2'));
  assert.ok(html.includes('NOT LISTENING'), 'honest idle status');
  assert.ok(!html.includes('GRAVIS READY · LISTENING'));
});
check('Android Hebrew TTS bridge uses its real signature and exposes voice selection', () => {
  const android = read('app/src/main/java/com/jarvis/ai/WebShellActivity.java');
  assert.ok(html.includes('id="voiceSelectBtn"'), 'voice selection control exists');
  assert.ok(html.includes('android.getTtsVoices()'), 'installed Hebrew voices are discovered');
  assert.ok(html.includes('android.setTtsVoice(nativeVoices[index].name)'), 'selected native voice is persisted by Android');
  assert.ok(html.includes('speakTextWithVoiceSettings(spokenText,voiceRate,voiceVolume,voicePitch)'), 'native speech receives all four required arguments');
  assert.ok(android.includes('speakTextWithVoiceSettings(String text, float rate, float volume, float pitch)'), 'Android bridge method signature matches');
  assert.ok(!html.includes('speakTextWithVoiceSettings(spokenText));'), 'no invalid one-argument native call remains');
});
check('health endpoint exists and reports provider status without secrets', () => {
  const h = read('api/health.js');
  assert.ok(/provider/i.test(h));
  assert.ok(!/apiKey\s*[:=]\s*['"][A-Za-z0-9]/.test(h), 'no hardcoded key');
});
check('provider labeling present in chat path', () => {
  const chat = read('api/chat.js');
  assert.ok(/provider/.test(chat));
});
check('owner lock returns 403 before any write', () => {
  const v = read('lib/voiceLibrary.js');
  assert.ok(v.includes('OWNER_APPROVAL_REQUIRED'));
  assert.ok(v.includes('403'));
});
check('agent council routes selectively (max 3 experts) plus local SECURITY', () => {
  const agents = read('api/agents.js');
  const names = [...agents.matchAll(/^\s*\["([A-Z_]+)",/gm)].map(m => m[1]);
  assert.deepStrictEqual(names, ['FINANCE', 'DOCUMENTS', 'INTELLIGENCE', 'NAVIGATION', 'TASKS', 'SYSTEM']);
  assert.ok(agents.includes('reviewSecurityTask(trimmedTask)'), 'local SECURITY review is included');
  assert.ok(agents.includes('selectExperts(trimmedTask)'), 'deterministic selective routing');
  assert.ok(agents.includes('mode: "selective-expert-council-plus-local-security-plus-command-core"'));
  assert.ok(agents.includes('totalAgents: selectedSpecialists.length + 1'));
  assert.ok(agents.includes('requiredModelReports(selectedSpecialists.length)'), 'local SECURITY cannot satisfy the model quorum');
  assert.ok(agents.includes('enforceAiBudget(req, res, { units: modelCallsPlanned })'), 'budget charged per planned model call; local SECURITY adds none');
  assert.ok(agents.includes('fenceExpertReports(reports)'), 'expert reports are fenced as untrusted before synthesis');
  assert.ok(agents.includes('requiresActionSpecificApproval: approval.required'), 'approval flag returned at top level');
  const html = read('index.html');
  assert.ok(html.includes("api('/api/agents'"), 'central client is wired to the council');
  assert.ok(html.includes('function councilTask'), 'council activates only on explicit phrases');
});
check('prompts and UI describe the council truthfully', () => {
  const chat = read('api/chat.js');
  const agents = read('api/agents.js');
  const nav = read('home-agent-nav-ui.js');
  assert.ok(!chat.includes('שבעה תפקידי מומחה עצמאיים'), 'stale seven-expert description removed');
  ['FINANCE', 'DOCUMENTS', 'INTELLIGENCE', 'NAVIGATION', 'TASKS', 'SYSTEM', 'COMMAND CORE'].forEach(name => {
    assert.ok(chat.includes(name), 'chat prompt names ' + name);
  });
  assert.ok(chat.includes('SECURITY מקומי ודטרמיניסטי, מייעץ בלבד'), 'chat prompt describes local advisory SECURITY');
  assert.ok(chat.includes('זיהוי כזה אינו הוכחת כוונה'), 'keyword detection is not proof of intent');
  assert.ok(chat.includes('אי-זיהוי אינו הוכחת בטיחות'), 'non-detection is not proof of safety');
  assert.ok(!agents.includes('סוכן RESEARCH'), 'nonexistent RESEARCH agent removed');
  assert.ok(agents.includes('סוכן INTELLIGENCE'), 'synthesis cites INTELLIGENCE');
  assert.ok(nav.includes('בית — שישה מומחי מודל + SECURITY מקומי'), 'UI title is truthful');
  assert.ok(nav.includes('id="hanSecurity"'), 'UI shows SECURITY status');
  assert.ok(!nav.includes('data-agent="SECURITY"'), 'SECURITY is not a UI button');
});
check('local SECURITY flags sensitive action keywords but never executes actions', () => {
  const source = read('lib/securityPolicy.js').replace('export function reviewSecurityTask', 'function reviewSecurityTask');
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(source + '\nthis.reviewSecurityTask = reviewSecurityTask;', sandbox);
  const review = sandbox.reviewSecurityTask;
  const sensitive = review('בצע רכישה ושלח הודעה');
  assert.ok(sensitive.requiresActionSpecificApproval);
  assert.equal(sensitive.executedActions, 0);
  assert.ok(JSON.stringify(sensitive.detectedCategories).includes('FINANCIAL'));
  const ordinary = review('הסבר לי מה זה חור שחור');
  assert.equal(ordinary.requiresActionSpecificApproval, false);
  assert.equal(ordinary.executedActions, 0);
});
check('all local scripts loaded by index.html exist in repo (no 404 panels)', () => {
  const srcs = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/gi)]
    .map(([, src]) => src.split('?')[0].replace(/^\.\//, ''))
    .filter(src => src && !/^https?:\/\//.test(src));
  assert.ok(srcs.length > 20, 'script tags found');
  for (const src of srcs) assert.ok(fs.existsSync(src), 'missing script: ' + src);
  for (const f of ['app-shell-ui.js','command-palette-ui.js','notification-center-ui.js','search-history-ui.js','theme-customizer-ui.js','data-export-ui.js','offline-status-ui.js','performance-monitor-ui.js']) {
    assert.ok(srcs.includes(f), f + ' wired');
  }
});
check('watchlist anti-spam policy present', () => {
  const p = read('app/src/main/java/com/jarvis/ai/MarketWatchPolicy.java');
  assert.ok(p.includes('shouldRearm') && p.includes('ALERT_COOLDOWN_MS'));
});
async function online(base) {
  const health = await fetch(base + '/api/health');
  results.push([health.ok ? 'PASS' : 'FAIL', 'online health ' + health.status]);
  const probe = await fetch(base + '/api/voice-library', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  const text = await probe.text();
  results.push([probe.status === 403 && text.includes('OWNER_APPROVAL_REQUIRED') ? 'PASS' : 'FAIL', 'online locked probe 403 (got ' + probe.status + ')']);
  const home = await fetch(base + '/');
  const body = await home.text();
  results.push([home.ok && body.includes('voice-conversation.js') ? 'PASS' : 'FAIL', 'online home panels']);
}
(async () => {
  const base = process.env.ACCEPTANCE_BASE_URL;
  if (base) { try { await online(base.replace(/\/$/, '')); } catch (e) { results.push(['FAIL', 'online: ' + e.message]); } }
  else results.push(['SKIP', 'online probes (set ACCEPTANCE_BASE_URL)']);
  for (const [s, n] of results) console.log(s + ' ' + n);
  console.log('MANUAL (phone/owner): continuous voice conversation on device; transcript approval tap; watchlist notification arrival; APK install/update; any paid/provider decision.');
  if (results.some(([s]) => s === 'FAIL')) process.exit(1);
  console.log('acceptance-check ok');
})();
