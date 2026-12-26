const assert = require('node:assert');
const fs = require('node:fs');
const { buildReport } = require('../system-diagnostics.js');
const r = buildReport({version:'1.0', health:{ok:true, providerReachable:true, apiKey:'SECRET'}, blockers:['x'], voiceCount:3});
assert.match(r, /health\.ok: true/);
assert.ok(!r.includes('SECRET'), 'no secrets in report');
assert.match(r, /blockers: x/);
assert.ok(fs.readFileSync('index.html','utf8').includes('/system-diagnostics.js'));
console.log('system-diagnostics ok');
