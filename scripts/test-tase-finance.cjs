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
    global.fetch = async url => {
      const parsed = new URL(url);
      assert.match(parsed.hostname, /yahoo\.com$/, "no-key snapshot must only call the free fallback");
      const now = Math.floor(Date.now() / 1000);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          chart: { result: [{
            meta: { currency: "ILS", fullExchangeName: "Tel Aviv", regularMarketPrice: 4094.89, chartPreviousClose: 4090.81, regularMarketTime: now },
            timestamp: [now - 86400, now],
            indicators: { quote: [{ open: [4080, 4091], high: [4095, 4096], low: [4070, 4088], close: [4090.81, 4094.89], volume: [1000, 1100] }] }
          }] }
        })
      };
    };
    const noKey = await finance.fetchTaseMarketSnapshot();
    assert.equal(noKey.provider, "Yahoo Finance (unofficial public endpoint)");
    assert.equal(noKey.dataQuality, "unofficial_delayed_or_indicative");
    assert.equal(noKey.fallbackReason, "official_provider_not_configured");
    assert.equal(noKey.availability.onlineIndexRates, false);
    assert.equal(noKey.availability.freeFallbackIndexRates, true);
    assert.equal(noKey.errors.indicesOnlineLastRates.code, "TASE_NOT_CONFIGURED");
    assert.equal(noKey.freeFallback.indices.length, 2);
    assert.equal(noKey.freeFallback.indices[0].index, "TA-125");
    assert.equal(noKey.freeFallback.indices[0].available, true);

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

    global.fetch = async url => {
      const parsed = new URL(url);
      assert.match(parsed.hostname, /yahoo\.com$/);
      const now = Math.floor(Date.now() / 1000);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          chart: {
            result: [{
              meta: { currency: "USD", fullExchangeName: "NASDAQ", regularMarketPrice: 110, chartPreviousClose: 100 },
              timestamp: [now - 172800, now - 86400, now],
              indicators: { quote: [{ open: [99, 101, 106], high: [101, 106, 111], low: [98, 100, 105], close: [100, 105, 110], volume: [1000, 1200, 1400] }] }
            }]
          }
        })
      };
    };
    const comparison = await finance.compareYahooStocks(["AAPL", "AAPL", "MSFT"], "1mo");
    assert.equal(comparison.type, "equity-comparison");
    assert.equal(comparison.comparisons.length, 2, "duplicate tickers must be de-duplicated");
    assert.equal(comparison.comparisons[0].available, true);
    assert.ok(Math.abs(comparison.comparisons[0].periodReturnPercent - 10) < 1e-9, "period return should be approximately 10 percent");
    assert.equal(comparison.dataQuality, "unofficial_historical_market_data");
    await assert.rejects(
      () => finance.compareYahooStocks(["AAPL", "not a ticker"], "1mo"),
      error => error.message === "Invalid ticker symbol"
    );
    await assert.rejects(
      () => finance.compareYahooStocks(["AAPL", "not a ticker", "MSFT"], "1mo"),
      error => error.message === "Invalid ticker symbol"
    );
    await assert.rejects(
      () => finance.compareYahooStocks(["AAPL", "MSFT", "NVDA", "AMZN", "META", "GOOGL"], "1mo"),
      error => error.message === "No more than five ticker symbols can be compared"
    );
    await assert.rejects(
      () => finance.compareYahooStocks(["AAPL", "AAPL"], "1mo"),
      error => error.message === "At least two valid ticker symbols are required"
    );

    let comparisonStatus = 0;
    let comparisonPayload = null;
    const responseStub = {
      setHeader() { return this; },
      status(code) { comparisonStatus = code; return this; },
      json(payload) { comparisonPayload = payload; return payload; }
    };
    await finance.default({
      method: "GET",
      query: { type: "compare", symbols: "AAPL,MSFT,NVDA,AMZN,META,GOOGL", range: "1mo" }
    }, responseStub);
    assert.equal(comparisonStatus, 400, "oversized comparison input should be a client error");
    assert.equal(comparisonPayload.error, "No more than five ticker symbols can be compared");

    const htmlPath = path.join(__dirname, "..", "index.html");
    const html = fs.readFileSync(htmlPath, "utf8");
    assert.match(html, /id="market-compare-symbols"/, "finance screen should expose comparison symbol input");
    assert.match(html, /id="market-compare"/, "finance screen should expose comparison action");
    assert.match(html, /type:'compare'/, "finance screen should call the equity comparison endpoint");
    assert.match(html, /השווה מניות/, "comparison control should be labeled in Hebrew");

    console.log("GRAVIS TASE Data Hub and equity comparison tests passed.");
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
