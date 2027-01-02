const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

function loadModule(relPath, stubs) {
  let source = fs.readFileSync(path.join(__dirname, "..", relPath), "utf8");
  for (const [pattern, replacement] of stubs) source = source.replace(pattern, replacement);
  assert.ok(!source.startsWith("import "), relPath + " imports should be stubbed for isolated tests");
  return import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));
}

function yahooPayload(price) {
  const now = Math.floor(Date.now() / 1000);
  return {
    chart: { result: [{
      meta: { currency: "ILS", fullExchangeName: "Tel Aviv", regularMarketPrice: price, chartPreviousClose: price - 4, regularMarketTime: now },
      timestamp: [now - 86400, now],
      indicators: { quote: [{ open: [price - 5, price - 3], high: [price + 1, price + 2], low: [price - 6, price - 4], close: [price - 4, price], volume: [1000, 1100] }] }
    }] }
  };
}

function mockRes() {
  return {
    statusCode: null, body: null, headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    end() { return this; }
  };
}

async function main() {
  const finance = await loadModule("api/finance.js", [
    [/^import\s+\{\s*enforceRateLimit\s*\}\s+from\s+["']\.\.\/lib\/rateLimit\.js["'];\s*/m,
      "const enforceRateLimit = () => true;\n"]
  ]);

  assert.equal(finance.validFinnhubSymbol("^TA125.TA"), true, "index symbols with ^ must be accepted");
  assert.equal(finance.validFinnhubSymbol("TA35.TA"), true);
  assert.equal(finance.validFinnhubSymbol("not a ticker"), false);

  const originalFetch = global.fetch;
  const originalFinnhub = process.env.FINNHUB_API_KEY;
  const originalTase = process.env.TASE_API_KEY;
  try {
    process.env.FINNHUB_API_KEY = "test-only-not-a-real-key";
    process.env.TASE_API_KEY = "test-only-not-a-real-key";

    // Finnhub returns an empty quote (c=0) for an index symbol: handler must
    // fall back to Yahoo instead of returning available:false with no data.
    global.fetch = async url => {
      const parsed = new URL(url);
      if (parsed.hostname === "finnhub.io") {
        return { ok: true, status: 200, json: async () => ({ c: 0, d: 0, dp: 0, h: 0, l: 0, o: 0, pc: 0, t: 0 }) };
      }
      assert.match(parsed.hostname, /yahoo\.com$/);
      return { ok: true, status: 200, json: async () => yahooPayload(4094.89) };
    };
    let res = mockRes();
    await finance.default({ method: "GET", headers: {}, query: { type: "quote", symbol: "^TA125.TA" } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.available, true);
    assert.match(res.body.provider, /Yahoo Finance/);
    assert.equal(res.body.fallbackReason, "primary_provider_returned_no_quote");
    assert.ok(res.body.retrievedAt, "fallback quote must be timestamped");

    // TASE Data Hub rejects the key (401) on every product: snapshot must
    // still return tagged free TA-125/TA-35 index levels with HTTP 200.
    global.fetch = async url => {
      const parsed = new URL(url);
      if (parsed.hostname === "datawise.tase.co.il") {
        return { ok: false, status: 401, json: async () => ({}), text: async () => "{}" };
      }
      assert.match(parsed.hostname, /yahoo\.com$/);
      return { ok: true, status: 200, json: async () => yahooPayload(4094.89) };
    };
    res = mockRes();
    await finance.default({ method: "GET", headers: {}, query: { type: "tase" } }, res);
    assert.equal(res.statusCode, 200, "tase snapshot with free fallback must not 502");
    assert.equal(res.body.fallbackReason, "official_provider_auth_rejected");
    assert.equal(res.body.availability.onlineIndexRates, false);
    assert.equal(res.body.availability.freeFallbackIndexRates, true);
    assert.equal(res.body.freeFallback.indices[0].index, "TA-125");
    assert.equal(res.body.freeFallback.indices[1].index, "TA-35");
    assert.match(res.body.freeFallback.provider, /Yahoo Finance/);
    assert.ok(!JSON.stringify(res.body).includes("test-only-not-a-real-key"));

    // /api/tase?type=market with rejected key: free fallback, not raw 401.
    globalThis.__fetchFreeTaseIndexFallback = finance.fetchFreeTaseIndexFallback;
    const tase2 = await loadModule("api/tase.js", [
      [/^import\s+\{\s*enforceRateLimit\s*\}\s+from\s+["']\.\.\/lib\/rateLimit\.js["'];\s*/m,
        "const enforceRateLimit = () => true;\n"],
      [/^import\s+\{\s*fetchFreeTaseIndexFallback\s*\}\s+from\s+["']\.\/finance\.js["'];\s*/m,
        "const fetchFreeTaseIndexFallback = globalThis.__fetchFreeTaseIndexFallback;\n"]
    ]);
    res = mockRes();
    await tase2.default({ method: "GET", headers: {}, query: { type: "market" } }, res);
    assert.equal(res.statusCode, 200);
    assert.match(res.body.provider, /Yahoo Finance/);
    assert.equal(res.body.officialProviderStatus, 401);
    assert.equal(res.body.indices[0].available, true);

    // Non-index TASE products have no free equivalent: honest 502, not 401.
    res = mockRes();
    await tase2.default({ method: "GET", headers: {}, query: { type: "companies" } }, res);
    assert.equal(res.statusCode, 502);
    assert.equal(res.body.providerStatus, 401);
    assert.equal(res.body.requiredProduct, "Securities - Basic");
  } finally {
    global.fetch = originalFetch;
    if (originalFinnhub === undefined) delete process.env.FINNHUB_API_KEY; else process.env.FINNHUB_API_KEY = originalFinnhub;
    if (originalTase === undefined) delete process.env.TASE_API_KEY; else process.env.TASE_API_KEY = originalTase;
    delete globalThis.__fetchFreeTaseIndexFallback;
  }
  console.log("test-finance-free-fallback: PASS");
}

main().catch(error => { console.error(error); process.exit(1); });
