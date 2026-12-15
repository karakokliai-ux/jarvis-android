const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const html = fs.readFileSync("index.html", "utf8");
const start = html.indexOf("async function speak(text){");
const end = html.indexOf("\n\n// Spoken conversational greeting", start);
assert.ok(start >= 0 && end > start, "Could not locate the production speak() function");
const speakSource = html.slice(start, end);
async function runCase(status) {
  const state = { statusText: "", nativeCalls: [] };
  const context = {
    Math, Number, JSON, console,
    cleanTextForSpeech: value => String(value || "").trim(),
    $: () => ({ set textContent(value) { state.statusText = value; } }),
    localStorage: { getItem: () => null },
    fetch: async () => ({ ok: false, status }),
    window: { AndroidGravis: {
      speakTextWithSettings: (...args) => { state.nativeCalls.push(args); return true; }
    }},
    navigator: { userAgent: "Android wv" }
  };
  const speak = vm.runInNewContext(`(function(){ ${speakSource}; return speak; })()`, context);
  await speak("שלום, אני GRAVIS");
  return state;
}
(async () => {
  const billing = await runCase(402);
  assert.equal(billing.nativeCalls.length, 1, "HTTP 402 must fall back to native Android TTS");
  assert.equal(billing.statusText, "קול מקומי · שירות הענן דורש קרדיטים", "HTTP 402 must explain why local voice is active");
  const unavailable = await runCase(503);
  assert.equal(unavailable.nativeCalls.length, 1, "Other cloud failures must also fall back to native Android TTS");
  const unauthorized = await runCase(401);
  assert.equal(unauthorized.nativeCalls.length, 1, "Credential failures must still fall back locally");
  assert.equal(unauthorized.statusText, "DEVICE VOICE · API PERMISSION");
  console.log("GRAVIS Android voice fallback regression tests passed.");
})().catch(error => { console.error(error); process.exitCode = 1; });
