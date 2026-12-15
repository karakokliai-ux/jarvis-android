const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

async function main() {
  const financePath = path.join(__dirname, "..", "api", "finance.js");
  const source = fs.readFileSync(financePath, "utf8")
    .replace(/^import\s+\{\s*enforceRateLimit\s*\}\s+from\s+["']\.\.\/lib\/rateLimit\.js["'];\s*/m,
      "const enforceRateLimit = () => true;\n");
  assert.ok(!source.startsWith("import "), "finance module import should be stubbed for isolated tests");
  const moduleUrl = "data:text/javascript;base64," + Buffer.from(source).toString("base64");
  const finance = await import(moduleUrl);
  assert.equal(typeof finance.fetchTaseMarketSnapshot, "function");

  const originalKey = process.env.TASE_API_KEY;
  const originalFetch = global.fetch;
  try {
    delete process.env.TASE_API_KEY;
    await assert.rejects(
      () => finance.fetchTaseMarketSnapshot(),
      error => error.code === "TASE_NOT_CONFIGURED"
    );

    process.env.TASE_API_KEY = "test-only-not-a-real-key";
    const calls = [];
    global.fetch = async (url, options) => {
      const parsed = new URL(url);
      calls.push({ url: parsed, options });
      let payload;
      if (parsed.pathname.endsWith("/companies-list")) {
        payload = { data: [{ name: "NICE", issuerId: 1 }, { name: "Bank Leumi", issuerId: 2 }] };
      } else if (parsed.pathname.endsWith("/trading-code-list")) {
        payload = { data: [{ code: "NICE" }, { code: "LUMI" }] };
      } else if (parsed.pathname.endsWith("/indices-list")) {
        payload = { data: [{ indexId: 35, name: "TA-35" }, { indexId: 125, name: "TA-125" }] };
      } else if (parsed.pathname.endsWith("/last-rate")) {
        payload = { data: [{ indexId: 35, rate: 2200.5 }] };
      } else {
        throw new Error("Unexpected TASE path: " + parsed.pathname);
      }
      return { ok: true, status: 200, json: async () => payload };
    };

    const filtered = await finance.fetchTaseMarketSnapshot("NICE");
    assert.equal(filtered.provider, "Tel Aviv Stock Exchange Data Hub");
    assert.equal(filtered.dataQuality, "official_exchange_api");
    assert.equal(filtered.products.securitiesBasicCompanies.data.length, 1);
    assert.equal(filtered.products.securitiesBasicCompanies.data[0].name, "NICE");
    assert.equal(filtered.products.securitiesBasicTradingCodes.data.length, 1);
    assert.equal(filtered.availability.onlineIndexRates, true);
    assert.equal(calls.length, 4);
    for (const call of calls) {
      assert.equal(call.options.method, "GET");
      assert.equal(call.options.headers.apikey, "test-only-not-a-real-key");
      assert.equal(call.options.headers["accept-language"], "he-IL");
    }
    assert.ok(!JSON.stringify(filtered).includes("test-only-not-a-real-key"));

    calls.length = 0;
    const indicesOnly = await finance.fetchTaseMarketSnapshot("", 35, "en-US", false);
    assert.equal(calls.length, 2);
    assert.equal(indicesOnly.indexId, 35);
    assert.equal(indicesOnly.availability.securitiesDirectory, false);
    assert.equal(indicesOnly.availability.indexDirectory, true);
    assert.equal(calls[1].url.searchParams.get("indexId"), "35");
    assert.equal(calls[0].options.headers["accept-language"], "en-US");

    global.fetch = async url => {
      const parsed = new URL(url);
      if (parsed.pathname.endsWith("/last-rate")) return { ok: false, status: 403 };
      return { ok: true, status: 200, json: async () => ({ data: [] }) };
    };
    const partial = await finance.fetchTaseMarketSnapshot("", undefined, "he-IL", false);
    assert.equal(partial.availability.indexDirectory, true);
    assert.equal(partial.availability.onlineIndexRates, false);
    assert.equal(partial.errors.indicesOnlineLastRates.code, "TASE_PRODUCT_NOT_APPROVED");

    await assert.rejects(
      () => finance.fetchTaseMarketSnapshot("", "not-an-index", "he-IL", false),
      error => error.message === "Invalid TASE index ID"
    );

    console.log("GRAVIS TASE Data Hub integration tests passed.");
  } finally {
    global.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.TASE_API_KEY;
    else process.env.TASE_API_KEY = originalKey;
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
