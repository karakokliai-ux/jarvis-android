/* Owner gate must be safe-off by default (never locks the owner out on merge),
   and fail-closed only after explicit enablement. */
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('lib/ownerAuth.js', 'utf8')
  .replace(/export const /g, 'const ')
  .replace(/export function /g, 'function ');
const sandbox = { process: { env: {} } };
vm.createContext(sandbox);
vm.runInContext(source + '\nthis.api = { ownerAuthEnabled, ownerTokenConfigured, isOwnerAuthorized, enforceOwnerGate };', sandbox);
const api = sandbox.api;
function fakeRes() {
  return { statusCode: null, body: null, headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; } };
}
const token = 'x'.repeat(40);
// Default (disabled): everything proceeds, even with no token configured.
assert.equal(api.enforceOwnerGate({ headers: {} }, fakeRes(), {}), true);
assert.equal(api.enforceOwnerGate({ headers: {} }, fakeRes(), { GRAVIS_OWNER_TOKEN: token }), true);
// Enabled but token missing/short: fail-closed 503.
let res = fakeRes();
assert.equal(api.enforceOwnerGate({ headers: {} }, res, { GRAVIS_OWNER_AUTH_ENABLED: 'true' }), false);
assert.equal(res.statusCode, 503);
assert.equal(res.body.code, 'OWNER_AUTH_NOT_CONFIGURED');
// Enabled with token: wrong/missing bearer -> 401, correct -> proceeds.
const env = { GRAVIS_OWNER_AUTH_ENABLED: 'true', GRAVIS_OWNER_TOKEN: token };
res = fakeRes();
assert.equal(api.enforceOwnerGate({ headers: {} }, res, env), false);
assert.equal(res.statusCode, 401);
res = fakeRes();
assert.equal(api.enforceOwnerGate({ headers: { authorization: 'Bearer wrong' } }, res, env), false);
assert.equal(res.statusCode, 401);
assert.equal(api.enforceOwnerGate({ headers: { authorization: 'Bearer ' + token } }, fakeRes(), env), true);
// Query-string tokens are never accepted.
assert.equal(api.isOwnerAuthorized({ headers: {}, url: '/?token=' + token }, env), false);
console.log('owner auth gate ok (safe-off by default)');
// Coverage: every expensive endpoint must sit behind the safe-off gate.
for (const f of ['api/chat.js', 'api/agents.js', 'api/tts.js']) {
  assert.match(fs.readFileSync(f, 'utf8'), /enforceOwnerGate\(req, res\)/, f + ' gated');
}
console.log('owner gate endpoint coverage ok (chat, agents, tts)');
