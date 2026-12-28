/* Offline tests for owner authentication, kill switches and budget caps.
   No network, no provider quota, no real secrets (test token only). */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadLib(file, names) {
  const source = fs.readFileSync(path.join(__dirname, '..', 'lib', file), 'utf8')
    .replace(/export function/g, 'function')
    .replace(/export const/g, 'const');
  const sandbox = { process: { env: {} }, Map, Date, Number, String, Math, Object };
  vm.createContext(sandbox);
  vm.runInContext(source + '\n' + names.map(n => `this.${n} = ${n};`).join(' '), sandbox);
  return sandbox;
}

function mockRes() {
  return { headers: {}, statusCode: 0, body: null,
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; } };
}

const TOKEN = 'test-owner-token-0123456789abcdef'; // 34 chars, test only
const auth = loadLib('ownerAuth.js', ['enforceOwnerGate', 'isOwnerAuthorized', 'ownerTokenConfigured']);
const reqWith = token => ({ headers: token ? { authorization: 'Bearer ' + token } : {} });

// Fail-closed when the server token is missing or too short.
let res = mockRes();
assert.equal(auth.enforceOwnerGate(reqWith(TOKEN), res, {}), false);
assert.equal(res.statusCode, 503);
assert.equal(res.body.code, 'OWNER_AUTH_NOT_CONFIGURED');
res = mockRes();
assert.equal(auth.enforceOwnerGate(reqWith('short'), res, { GRAVIS_OWNER_TOKEN: 'short' }), false);
assert.equal(res.statusCode, 503);

// Wrong or missing token -> 401; query-string tokens are never accepted.
res = mockRes();
assert.equal(auth.enforceOwnerGate(reqWith('wrong-token-0123456789abcdefghij'), res, { GRAVIS_OWNER_TOKEN: TOKEN }), false);
assert.equal(res.statusCode, 401);
assert.equal(res.body.code, 'OWNER_AUTH_REQUIRED');
assert.equal(auth.isOwnerAuthorized({ headers: {}, query: { token: TOKEN } }, { GRAVIS_OWNER_TOKEN: TOKEN }), false);
assert.equal(auth.isOwnerAuthorized(reqWith(TOKEN + 'x'), { GRAVIS_OWNER_TOKEN: TOKEN }), false);

// Correct token passes; external kill switch blocks even the owner.
res = mockRes();
assert.equal(auth.enforceOwnerGate(reqWith(TOKEN), res, { GRAVIS_OWNER_TOKEN: TOKEN }), true);
res = mockRes();
assert.equal(auth.enforceOwnerGate(reqWith(TOKEN), res, { GRAVIS_OWNER_TOKEN: TOKEN, GRAVIS_EXTERNAL_KILL_SWITCH: 'true' }), false);
assert.equal(res.statusCode, 503);
assert.equal(res.body.code, 'EXTERNAL_KILL_SWITCH');

// Budget caps: env may lower but never raise; invalid env fails closed.
const rl = loadLib('rateLimit.js', ['enforceAiBudget', 'enforceExternalBudget', 'resetAiBudgetForTests', 'getBudgetUsedForTests']);
rl.resetAiBudgetForTests();
res = mockRes();
assert.equal(rl.enforceAiBudget({}, res, { dailyLimit: 999999, units: 501, day: '2026-12-28' }), false, 'hard cap 500 cannot be raised by env');
assert.equal(res.body.code, 'AI_DAILY_BUDGET_EXCEEDED');
assert.equal(res.body.dailyLimit, 500);
assert.equal(rl.getBudgetUsedForTests().ai, 0, 'rejected charge does not consume budget');
res = mockRes();
assert.equal(rl.enforceAiBudget({}, res, { dailyLimit: 'not-a-number', units: 1, day: '2026-12-28' }), false);
assert.equal(res.statusCode, 503);
assert.equal(res.body.code, 'AI_BUDGET_MISCONFIGURED');
res = mockRes();
assert.equal(rl.enforceExternalBudget({}, res, { dailyLimit: 2, units: 3, day: '2026-12-28' }), false);
assert.equal(res.body.code, 'EXTERNAL_DAILY_BUDGET_EXCEEDED');
assert.equal(rl.enforceExternalBudget({}, mockRes(), { dailyLimit: 2, units: 2, day: '2026-12-28' }), true);
assert.equal(rl.getBudgetUsedForTests().external, 2);

// Wiring: every gated endpoint checks owner auth before budget/provider use,
// and validation precedes the budget charge where input is validated.
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
for (const file of ['api/chat.js', 'api/agents.js', 'api/finance.js', 'api/market.js', 'api/sec.js', 'api/tase.js', 'api/intelligence.js']) {
  const src = read(file);
  assert.ok(src.includes('enforceOwnerGate(req, res)'), file + ' is owner-gated');
}
const chat = read('api/chat.js');
assert.ok(chat.indexOf('enforceOwnerGate(req, res)') < chat.indexOf('enforceAiBudget(req, res'), 'chat: auth before budget');
assert.ok(chat.indexOf('Invalid message format') < chat.indexOf('enforceAiBudget(req, res'), 'chat: validation before budget');
assert.ok(chat.includes('enforceAiBudget(req, res, { units: 2 })'), 'chat counts main + review calls');
const agents = read('api/agents.js');
assert.ok(agents.indexOf('task must be a non-empty string') < agents.indexOf('enforceAiBudget(req, res'), 'agents: validation before budget');
assert.ok(agents.includes('enforceAiBudget(req, res, { units: 7 })'), 'agents counts 6 specialists + synthesis');
const finance = read('api/finance.js');
assert.ok(finance.indexOf('knownTypes') < finance.indexOf('enforceExternalBudget(req, res'), 'finance: validation before budget');
const health = read('api/health.js');
assert.ok(health.includes('isOwnerAuthorized(req)'), 'health detail requires owner auth');
assert.ok(health.indexOf('public: true') < health.indexOf('probe("https://api.groq.com'), 'health: anonymous answer before any provider probe');

console.log('owner auth tests passed');
