const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const html = fs.readFileSync("index.html", "utf8");
const start = html.indexOf("async function speak(text){");
const end = html.indexOf("\n\n// Spoken conversational greeting", start);
assert.ok(start >= 0 && end > start, "Could not locate the production speak() function");
const speakSource = html.slice(start, end);

async function runCase({ status = 503, nativeReady = true, nativeVoiceWorks = false, cloudVoiceEnabled = false, engine = null, gravisVoice = null } = {}) {
  const state = { statusText: "", nativeCalls: [], simpleCalls: [], legacyCalls: [], fetchCalls: 0, readinessChecks: 0, gravisCalls: 0 };
  const context = {
    Math, Number, JSON, console, setTimeout,
    cleanTextForSpeech: value => String(value || "").trim(),
    $: () => ({ set textContent(value) { state.statusText = value; } }),
    localStorage: { getItem: (key) => key === "gravis_cloud_voice_enabled" && cloudVoiceEnabled ? "true" : key === "gravis-voice-settings" && engine ? JSON.stringify({ engine }) : null },
    fetch: async () => {
      state.fetchCalls++;
      return { ok: false, status };
    },
    GravisVoice: gravisVoice ? { speak: (text) => { state.gravisCalls++; return gravisVoice(text); } } : undefined,\n    window: { GravisVoice: gravisVoice ? { speak: (text) => { state.gravisCalls++; return gravisVoice(text); } } : undefined, AndroidGravis: {
      isTtsReady: () => {
        state.readinessChecks++;
        return nativeReady || state.readinessChecks >= 4;
      },
      speakTextWithVoiceSettings: (...args) => {
        state.nativeCalls.push(args);
        return nativeVoiceWorks;
      },
      speakText: (...args) => {
        state.simpleCalls.push(args);
        return true;
      },
      speakTextWithSettings: (...args) => {
        state.legacyCalls.push(args);
        return true;
      }
    }},
    navigator: { userAgent: "Android wv" }
  };
  const speak = vm.runInNewContext(`(function(){ ${speakSource}; return speak; })()`, context);
  await speak("שלום, אני GRAVIS");
  return state;
}

(async () => {
  const nativeFirst = await runCase({ nativeReady: true, nativeVoiceWorks: true });
  assert.equal(nativeFirst.nativeCalls.length, 1, "The selected native voice must be used first");
  assert.equal(nativeFirst.fetchCalls, 0, "Cloud TTS must not be called when native speech succeeds");\n  assert.equal(nativeFirst.gravisCalls, 0, "Implicit legacy cloud defaults must not override the native Android voice");\n\n  const explicitCloud = await runCase({ engine: "cloud", gravisVoice: () => true });\n  assert.equal(explicitCloud.gravisCalls, 1, "An explicitly selected cloud engine must still be honored");\n  assert.equal(explicitCloud.nativeCalls.length, 0, "Explicit cloud selection must not call native TTS first");

  const waitsForInitialization = await runCase({ nativeReady: false, nativeVoiceWorks: true });
  assert.ok(waitsForInitialization.readinessChecks >= 4, "Speech must wait for asynchronous Android TTS initialization");
  assert.equal(waitsForInitialization.nativeCalls.length, 1, "Native speech must run after TTS becomes ready");
  assert.equal(waitsForInitialization.fetchCalls, 0, "Cloud TTS must remain unused after native initialization");

  const localDefault = await runCase({ status: 402 });
  assert.equal(localDefault.fetchCalls, 0, "Cloud TTS must not be called unless the owner explicitly enables it");
  assert.equal(localDefault.simpleCalls.length, 1, "Local default must use the one-argument Android speech bridge when configured native voice declines");
  assert.equal(localDefault.statusText, "קול מקומי", "Local default must show the local voice status");

  const billing = await runCase({ status: 402, cloudVoiceEnabled: true });
  assert.equal(billing.nativeCalls.length, 2, "HTTP 402 must fall back to the selected Android voice");
  assert.equal(billing.simpleCalls.length, 1, "HTTP 402 must use the one-argument Android speech bridge as final fallback");
  assert.equal(billing.statusText, "קול מקומי · שירות הענן דורש קרדיטים", "HTTP 402 must explain why local voice is active");

  const unavailable = await runCase({ status: 503, cloudVoiceEnabled: true });
  assert.equal(unavailable.simpleCalls.length, 1, "Other cloud failures must fall back locally");
  const unauthorized = await runCase({ status: 401, cloudVoiceEnabled: true });
  assert.equal(unauthorized.simpleCalls.length, 1, "Credential failures must still fall back locally");
  assert.equal(unauthorized.statusText, "DEVICE VOICE · API PERMISSION");
  console.log("GRAVIS Android voice readiness and fallback regression tests passed.");
})().catch(error => { console.error(error); process.exitCode = 1; });
