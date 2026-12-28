const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'lib', 'rateLimit.js'), 'utf8')
  .replace(/export function/g, 'function')
  .replace(/export const/g, 'const');
const sandbox = { process: { env: {} }, Map, Date, Number };
vm.createContext(sandbox);
vm.runInContext(source + '\nthis.enforceAiBudget = enforceAiBudget; this.resetAiBudgetForTests = resetAiBudgetForTests;', sandbox);

function mockRes() {
  return { headers: {}, statusCode: 0, body: null,
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; } };
}

sandbox.resetAiBudgetForTests();
let res = mockRes();
assert.equal(sandbox.enforceAiBudget({}, res, { dailyLimit: 2, units: 1, day: '2026-12-26' }), true);
assert.equal(sandbox.enforceAiBudget({}, res, { dailyLimit: 2, units: 1, day: '2026-12-26' }), true);
res = mockRes();
assert.equal(sandbox.enforceAiBudget({}, res, { dailyLimit: 2, units: 1, day: '2026-12-26' }), false);
assert.equal(res.statusCode, 429);
assert.equal(res.body.code, 'AI_DAILY_BUDGET_EXCEEDED');
assert.match(res.body.error, /תקציב/);
res = mockRes();
assert.equal(sandbox.enforceAiBudget({}, res, { dailyLimit: 2, units: 6, day: '2026-12-27' }), false);
assert.equal(res.statusCode, 429);
res = mockRes();
assert.equal(sandbox.enforceAiBudget({}, res, { killSwitch: true }), false);
assert.equal(res.statusCode, 503);
assert.equal(res.body.code, 'AI_KILL_SWITCH');
console.log('AI budget tests passed');
