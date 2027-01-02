/* SEC must never invent a contact email or data: unconfigured = honest
   "not configured", and health must use the same single source of truth. */
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('api/sec.js', 'utf8')
  .replace(/^import .*$/m, 'const enforceRateLimit = () => true;')
  .replace(/export function /g, 'function ')
  .replace(/export async function /g, 'async function ')
  .replace(/export default async function handler/, 'async function handler');
const sandbox = { process: { env: {} }, console, fetch, AbortSignal, URL };
vm.createContext(sandbox);
vm.runInContext(source + '\nthis.api = { secConfigured, handler };', sandbox);
const api = sandbox.api;
assert.equal(api.secConfigured({}), false);
assert.equal(api.secConfigured({ SEC_USER_AGENT: 'GRAVIS' }), false);
assert.equal(api.secConfigured({ SEC_USER_AGENT: 'GRAVIS owner@example.com' }), true);
function fakeRes() {
  return { statusCode: null, body: null, headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; } };
}
(async () => {
  const res = fakeRes();
  await api.handler({ method: 'GET', query: { symbol: 'AAPL' }, headers: {} }, res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.configured, false);
  assert.equal(res.body.facts, null);
  const health = fs.readFileSync('api/health.js', 'utf8');
  assert.match(health, /from "\.\/sec\.js"/, 'health reuses secConfigured');
  console.log('sec honest-unconfigured ok');
})().catch(e => { console.error(e); process.exit(1); });
