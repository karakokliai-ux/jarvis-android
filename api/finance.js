import { enforceRateLimit } from "../lib/rateLimit.js";

const BASE_URL = "https://finnhub.io/api/v1";
const NEWS_CATEGORIES = new Set(["general", "forex", "crypto", "merger"]);

export function validFinnhubSymbol(value) {
  return typeof value === "string" && /^\^?[A-Za-z0-9._:-]{1,24}$/.test(value);
}

async function finnhubRequest(path, params = {}) {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) {
    const error = new Error("Finnhub is not configured");
    error.code = "FINNHUB_NOT_CONFIGURED";
    throw error;
  }
  const endpoint = new URL(BASE_URL + path);
  Object.entries(params).forEach(([key, value]) => endpoint.searchParams.set(key, String(value)));
  const response = await fetch(endpoint, {
    headers: { "X-Finnhub-Token": apiKey, Accept: "application/json" },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) {
    const error = new Error("Finnhub request failed");
    error.code = "FINNHUB_REQUEST_FAILED";
    error.status = response.status;
    throw error;
  }
  return response.json();
}

// Unofficial, no-key fallback. Quotes are indicative/delayed and not execution-grade.
export async function fetchYahooQuote(symbol) {
  const normalized = String(symbol || "").trim().toUpperCase();
  if (!validFinnhubSymbol(normalized)) throw new Error("Invalid ticker symbol");
  const endpoint = new URL("https://query1.finance.yahoo.com/v8/finance/chart/" + encodeURIComponent(normalized));
  endpoint.searchParams.set("range", "5d");
  endpoint.searchParams.set("interval", "1d");
  const response = await fetch(endpoint, {
    headers: { "User-Agent": "Mozilla/5.0 GRAVIS market research", Accept: "application/json" },
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) { const error = new Error("Yahoo Finance fallback unavailable"); error.status = response.status; throw error; }
  const payload = await response.json();
  const result = payload?.chart?.result?.[0];
  const meta = result?.meta;
  const quote = result?.indicators?.quote?.[0];
  const closes = Array.isArray(quote?.close) ? quote.close.filter(value => value !== null && value !== undefined && Number.isFinite(Number(value))) : [];
  const current = Number(meta?.regularMarketPrice ?? closes[closes.length - 1]);
  const previousClose = Number(meta?.chartPreviousClose ?? meta?.previousClose ?? closes[closes.length - 2]);
  if (!Number.isFinite(current) || current <= 0) throw new Error("No usable quote returned");
  const timestamps = Array.isArray(result?.timestamp) ? result.timestamp : [];
  const timestamp = Number(meta?.regularMarketTime || timestamps[timestamps.length - 1] || 0);
  return {
    type: "quote", provider: "Yahoo Finance (unofficial public endpoint)",
    marketScope: "Indicative quote; may be delayed. Not suitable for trade execution.",
    retrievedAt: new Date().toISOString(), symbol: normalized, available: true,
    currency: meta?.currency || null,
    exchange: meta?.fullExchangeName || meta?.exchangeName || null,
    marketState: meta?.marketState || null,
    quote: {
      current,
      change: Number.isFinite(previousClose) ? current - previousClose : null,
      changePercent: Number.isFinite(previousClose) && previousClose !== 0 ? ((current - previousClose) / previousClose) * 100 : null,
      high: Number(meta?.regularMarketDayHigh ?? quote?.high?.[quote.high.length - 1]) || null,
      low: Number(meta?.regularMarketDayLow ?? quote?.low?.[quote.low.length - 1]) || null,
      open: Number(meta?.regularMarketOpen ?? quote?.open?.[quote.open.length - 1]) || null,
      previousClose: Number.isFinite(previousClose) ? previousClose : null,
      providerTimestamp: timestamp || null
    },
    dataQuality: "unofficial_delayed_or_indicative"
  };
}
export async function fetchFinnhubQuote(symbol) {
  const normalized = String(symbol || "").trim().toUpperCase();
  if (!validFinnhubSymbol(normalized)) throw new Error("Invalid ticker symbol");
  const data = await finnhubRequest("/quote", { symbol: normalized });
  const available = Number.isFinite(Number(data?.c)) && Number(data.c) > 0;
  return {
    type: "quote",
    provider: "Finnhub",
    marketScope: "US-listed real-time quote entitlement; other exchanges may be delayed or unavailable",
    retrievedAt: new Date().toISOString(),
    symbol: normalized,
    available,
    quote: available ? {
      current: Number(data.c),
      change: Number(data.d),
      changePercent: Number(data.dp),
      high: Number(data.h),
      low: Number(data.l),
      open: Number(data.o),
      previousClose: Number(data.pc),
      providerTimestamp: Number(data.t) || null
    } : null
  };
}


export function calculateTechnicalIndicators(points, interval = "1d") {
  const rows = Array.isArray(points) ? points.filter(point => Number.isFinite(Number(point?.close)) && Number(point.close) > 0) : [];
  const closes = rows.map(point => Number(point.close));
  const latest = closes[closes.length - 1] ?? null;
  const average = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  const movingAverage = period => closes.length >= period ? average(closes.slice(-period)) : null;
  const sma20 = movingAverage(20);
  const sma50 = movingAverage(50);
  const sma200 = movingAverage(200);
  let rsi14 = null;
  if (closes.length >= 15) {
    const recent = closes.slice(-15);
    const changes = recent.slice(1).map((value, index) => value - recent[index]);
    const avgGain = average(changes.map(value => Math.max(value, 0)));
    const avgLoss = average(changes.map(value => Math.max(-value, 0)));
    rsi14 = avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : 100 - (100 / (1 + avgGain / avgLoss));
  }
  const volumes = rows.map(point => Number(point.volume)).filter(value => Number.isFinite(value) && value > 0);
  const averageVolume20 = volumes.length >= 20 ? average(volumes.slice(-20)) : null;
  const latestVolume = volumes.length ? volumes[volumes.length - 1] : null;
  const volumeRatio20 = averageVolume20 && latestVolume ? latestVolume / averageVolume20 : null;
  const periodReturns = closes.slice(1).map((value, index) => Math.log(value / closes[index])).filter(Number.isFinite).slice(-252);
  let annualizedVolatility = null;
  if (periodReturns.length >= 20) {
    const mean = average(periodReturns);
    const variance = periodReturns.reduce((sum, value) => sum + ((value - mean) ** 2), 0) / (periodReturns.length - 1);
    annualizedVolatility = Math.sqrt(variance) * Math.sqrt(interval === "1wk" ? 52 : 252) * 100;
  }
  const trend = sma50 === null ? "insufficient_history"
    : latest > sma50 && (sma200 === null || sma50 > sma200) ? "positive"
    : latest < sma50 && (sma200 === null || sma50 < sma200) ? "negative"
    : "mixed";
  return {
    methodology: "Indicators calculated from provider-supplied closing prices and volumes; descriptive only, not a forecast or investment recommendation.",
    observations: closes.length, latestClose: latest, sma20, sma50, sma200, rsi14,
    rsi14Label: rsi14 === null ? "insufficient_history" : rsi14 >= 70 ? "upper_band_70_plus" : rsi14 <= 30 ? "lower_band_30_minus" : "middle_band",
    averageVolume20, latestVolume, volumeRatio20,
    annualizedVolatilityPercent: annualizedVolatility, trend
  };
}

export async function fetchYahooHistory(symbol, range = "1y") {
  const normalized = String(symbol || "").trim().toUpperCase();
  if (!validFinnhubSymbol(normalized)) throw new Error("Invalid ticker symbol");
  const allowedRanges = new Set(["1mo", "3mo", "6mo", "1y", "2y", "5y"]);
  if (!allowedRanges.has(range)) throw new Error("Unsupported history range");
  const interval = range === "2y" || range === "5y" ? "1wk" : "1d";
  const endpoint = new URL("https://query1.finance.yahoo.com/v8/finance/chart/" + encodeURIComponent(normalized));
  endpoint.searchParams.set("range", range);
  endpoint.searchParams.set("interval", interval);
  endpoint.searchParams.set("events", "div,splits");
  const response = await fetch(endpoint, {
    headers: { "User-Agent": "Mozilla/5.0 GRAVIS public market research", Accept: "application/json" },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error("Yahoo public historical data unavailable");
  const payload = await response.json();
  const result = payload?.chart?.result?.[0];
  if (!result) throw new Error("No historical observations returned");
  const timestamps = Array.isArray(result.timestamp) ? result.timestamp : [];
  const quote = result.indicators?.quote?.[0] || {};
  const points = timestamps.map((timestamp, index) => ({
    date: new Date(timestamp * 1000).toISOString(),
    open: Number.isFinite(quote.open?.[index]) ? quote.open[index] : null,
    high: Number.isFinite(quote.high?.[index]) ? quote.high[index] : null,
    low: Number.isFinite(quote.low?.[index]) ? quote.low[index] : null,
    close: Number.isFinite(quote.close?.[index]) ? quote.close[index] : null,
    volume: Number.isFinite(quote.volume?.[index]) ? quote.volume[index] : null
  })).filter(point => point.close !== null).slice(-260);
  if (!points.length) throw new Error("No usable historical observations returned");
  return {
    type: "historical-prices",
    provider: "Yahoo Finance (unofficial public endpoint)",
    dataQuality: "unofficial_historical_market_data",
    marketScope: "Historical observations; may be delayed, adjusted or revised by provider. Not for trade execution.",
    symbol: normalized,
    currency: result.meta?.currency || null,
    exchange: result.meta?.fullExchangeName || result.meta?.exchangeName || null,
    range,
    interval,
    retrievedAt: new Date().toISOString(),
    technical: calculateTechnicalIndicators(points, interval),
    points
  };
}

export async function searchYahooSymbols(query) {
  const normalized = String(query || "").trim().slice(0, 100);
  if (!normalized) throw new Error("Search query is required");
  const endpoint = new URL("https://query1.finance.yahoo.com/v1/finance/search");
  endpoint.searchParams.set("q", normalized);
  endpoint.searchParams.set("quotesCount", "12");
  endpoint.searchParams.set("newsCount", "0");
  const response = await fetch(endpoint, {
    headers: { "User-Agent": "Mozilla/5.0 GRAVIS public market research", Accept: "application/json" },
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error("Yahoo public symbol search unavailable");
  const data = await response.json();
  const results = Array.isArray(data?.quotes) ? data.quotes.slice(0, 12).map(item => ({
    symbol: String(item.symbol || ""),
    displaySymbol: String(item.symbol || ""),
    description: String(item.shortname || item.longname || item.symbol || ""),
    exchange: String(item.exchange || ""),
    type: String(item.quoteType || "")
  })).filter(item => item.symbol && item.description) : [];
  return { type: "symbol-search", provider: "Yahoo Finance (unofficial public endpoint)", query: normalized, count: results.length, results, retrievedAt: new Date().toISOString(), dataQuality: "unofficial_public_search" };
}

export async function searchFinnhubSymbols(query) {
  const normalized = String(query || "").trim().slice(0, 100);
  if (!normalized) throw new Error("Search query is required");
  try {
    const data = await finnhubRequest("/search", { q: normalized });
    const results = Array.isArray(data?.result) ? data.result.slice(0, 12).map(item => ({
      symbol: String(item.symbol || ""),
      displaySymbol: String(item.displaySymbol || item.symbol || ""),
      description: String(item.description || ""),
      type: String(item.type || "")
    })).filter(item => item.symbol && item.description) : [];
    if (results.length) {
      return { type: "symbol-search", provider: "Finnhub", query: normalized, count: results.length, results, retrievedAt: new Date().toISOString() };
    }
    return { ...(await searchYahooSymbols(normalized)), fallbackReason: "primary_provider_returned_no_matches" };
  } catch (error) {
    return { ...(await searchYahooSymbols(normalized)), fallbackReason: error.status === 401 ? "primary_provider_auth_rejected" : "primary_provider_unavailable" };
  }
}

export async function fetchFinnhubCompanyAnalysis(symbol) {
  const normalized = String(symbol || "").trim().toUpperCase();
  if (!validFinnhubSymbol(normalized)) throw new Error("Invalid ticker symbol");
  const settled = await Promise.allSettled([
    finnhubRequest("/stock/profile2", { symbol: normalized }),
    finnhubRequest("/stock/metric", { symbol: normalized, metric: "all" })
  ]);
  const profile = settled[0].status === "fulfilled" && settled[0].value && Object.keys(settled[0].value).length
    ? settled[0].value : null;
  const financials = settled[1].status === "fulfilled" ? settled[1].value : null;
  let quote = null;
  let quoteStatus = "not_requested_for_non_us_or_unverified_listing";
  if (profile?.country === "US") {
    try {
      const result = await fetchFinnhubQuote(normalized);
      quote = result.available ? result : null;
      quoteStatus = result.available ? "available" : "not_available_from_provider";
    } catch {
      quoteStatus = "provider_unavailable_or_not_entitled";
    }
  }

  // Free public fallback: Yahoo's chart endpoint needs no API key. It is
  // unofficial and may be delayed; never label it real-time or execution-grade.
  if (!quote) {
    try {
      quote = await fetchYahooQuote(normalized);
      quoteStatus = "available_unofficial_delayed_or_indicative";
    } catch {
      if (quoteStatus === "not_requested_for_non_us_or_unverified_listing") {
        quoteStatus = "no_free_quote_available";
      }
    }
  }
  return {
    type: "company-analysis-data",
    provider: profile || financials ? "Finnhub" : (quote?.provider || "Finnhub"),
    quoteProvider: quote?.provider || null,
    symbol: normalized,
    retrievedAt: new Date().toISOString(),
    profile,
    basicFinancials: financials?.metric || null,
    quote,
    quoteStatus,
    availability: {
      profile: Boolean(profile),
      basicFinancials: Boolean(financials?.metric && Object.keys(financials.metric).length),
      quote: Boolean(quote)
    },
    note: "Finnhub profile and financial metrics require provider entitlement. If Finnhub quote is unavailable, Yahoo public chart data may be returned as unofficial delayed or indicative data. Missing fields must not be inferred."
  };
}

export async function fetchYahooNews(category = "general") {
  const normalized = String(category || "general").toLowerCase();
  if (!NEWS_CATEGORIES.has(normalized)) throw new Error("Unsupported news category");
  const queries = {
    general: "global stock market economy business news",
    forex: "foreign exchange currency markets news",
    crypto: "cryptocurrency markets news",
    merger: "mergers acquisitions corporate deals news"
  };
  const endpoint = new URL("https://query1.finance.yahoo.com/v1/finance/search");
  endpoint.searchParams.set("q", queries[normalized]);
  endpoint.searchParams.set("quotesCount", "0");
  endpoint.searchParams.set("newsCount", "20");
  const response = await fetch(endpoint, {
    headers: { "User-Agent": "Mozilla/5.0 GRAVIS public market research", Accept: "application/json" },
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error("Yahoo public news search unavailable");
  const data = await response.json();
  const articles = Array.isArray(data?.news) ? data.news.slice(0, 20).map(item => ({
    headline: String(item.title || "").slice(0, 500),
    summary: String(item.summary || "").slice(0, 2500),
    source: String(item.publisher || "Yahoo Finance").slice(0, 120),
    url: typeof item.link === "string" && item.link.startsWith("https://") ? item.link : "",
    publishedAt: Number(item.providerPublishTime) || null,
    category: normalized,
    related: ""
  })).filter(item => item.headline && item.url) : [];
  return {
    type: "news",
    provider: "Yahoo Finance (unofficial public search)",
    category: normalized,
    retrievedAt: new Date().toISOString(),
    dataQuality: "unofficial_public_news",
    articles
  };
}

export async function fetchGoogleNewsRss(category = "general") {
  const normalized = String(category || "general").toLowerCase();
  if (!NEWS_CATEGORIES.has(normalized)) throw new Error("Unsupported news category");
  const queries = {
    general: "global stock market economy business finance",
    forex: "foreign exchange currency markets",
    crypto: "cryptocurrency markets",
    merger: "mergers acquisitions corporate deals"
  };
  const endpoint = new URL("https://news.google.com/rss/search");
  endpoint.searchParams.set("q", queries[normalized]);
  endpoint.searchParams.set("hl", "en-US");
  endpoint.searchParams.set("gl", "US");
  endpoint.searchParams.set("ceid", "US:en");
  const response = await fetch(endpoint, {
    headers: { "User-Agent": "GRAVIS public news research", Accept: "application/rss+xml, application/xml, text/xml" },
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error("Google News public RSS unavailable");
  const xml = await response.text();
  const decode = value => String(value || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .trim();
  const readTag = (block, tag) => {
    const match = block.match(new RegExp("<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + tag + ">","i"));
    return match ? decode(match[1]) : "";
  };
  const items = [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].slice(0, 20);
  const articles = items.map(([_, block]) => {
    const link = readTag(block, "link");
    const source = readTag(block, "source");
    const published = Date.parse(readTag(block, "pubDate"));
    return {
      headline: readTag(block, "title").slice(0, 500),
      summary: "",
      source: source || "Google News RSS",
      url: link.startsWith("https://") ? link : "",
      publishedAt: Number.isFinite(published) ? Math.floor(published / 1000) : null,
      category: normalized,
      related: ""
    };
  }).filter(item => item.headline && item.url);
  return {
    type: "news",
    provider: "Google News public RSS",
    category: normalized,
    retrievedAt: new Date().toISOString(),
    dataQuality: "public_news_aggregator_feed",
    articles
  };
}

export async function fetchFinnhubNews(category = "general") {
  const normalized = String(category || "general").toLowerCase();
  if (!NEWS_CATEGORIES.has(normalized)) throw new Error("Unsupported news category");
  let data;
  try {
    data = await finnhubRequest("/news", { category: normalized });
  } catch (error) {
    try {
      const fallback = await fetchGoogleNewsRss(normalized);
      return { ...fallback, fallbackReason: error.status === 401 ? "primary_provider_auth_rejected" : "primary_provider_unavailable" };
    } catch {
      const fallback = await fetchYahooNews(normalized);
      return { ...fallback, fallbackReason: error.status === 401 ? "primary_provider_auth_rejected" : "primary_provider_unavailable" };
    }
  }
  const articles = Array.isArray(data) ? data.slice(0, 25).map(item => ({
    headline: String(item.headline || "").slice(0, 500),
    summary: String(item.summary || "").slice(0, 2500),
    source: String(item.source || "").slice(0, 120),
    url: typeof item.url === "string" ? item.url : "",
    publishedAt: Number(item.datetime) || null,
    category: String(item.category || ""),
    related: String(item.related || "").slice(0, 300)
  })).filter(item => item.headline && item.url.startsWith("https://")) : [];
  if (articles.length) {
    return {
      type: "news",
      provider: "Finnhub",
      category: normalized,
      retrievedAt: new Date().toISOString(),
      articles,
      dataQuality: "provider_news_feed"
    };
  }
  try {
    return { ...(await fetchGoogleNewsRss(normalized)), fallbackReason: "primary_provider_returned_no_articles" };
  } catch {
    return { ...(await fetchYahooNews(normalized)), fallbackReason: "primary_provider_returned_no_articles" };
  }
}

// Compare up to five listed equities using the same provider and observation window.
export async function compareYahooStocks(symbols, range = "1y") {
  const requested = (Array.isArray(symbols) ? symbols : [])
    .map(value => String(value || "").trim().toUpperCase())
    .filter(Boolean);
  if (requested.length > 5) throw new Error("No more than five ticker symbols can be compared");
  if (requested.length < 2) throw new Error("At least two valid ticker symbols are required");
  if (requested.some(symbol => !validFinnhubSymbol(symbol))) throw new Error("Invalid ticker symbol");
  const normalized = [...new Set(requested)];
  if (normalized.length < 2) throw new Error("At least two valid ticker symbols are required");
  const settled = await Promise.allSettled(normalized.map(symbol => fetchYahooHistory(symbol, range)));
  const comparisons = settled.map((item, index) => {
    if (item.status !== "fulfilled") {
      return { symbol: normalized[index], available: false, error: "Historical data unavailable from the public provider" };
    }
    const history = item.value;
    const points = history.points || [];
    const first = points[0]?.close;
    const last = points[points.length - 1]?.close;
    const valid = Number.isFinite(first) && first > 0 && Number.isFinite(last);
    let peak = -Infinity;
    let maxDrawdownPercent = null;
    if (points.length) {
      let worst = 0;
      for (const point of points) {
        const close = Number(point.close);
        if (!Number.isFinite(close) || close <= 0) continue;
        peak = Math.max(peak, close);
        if (peak > 0) worst = Math.min(worst, ((close / peak) - 1) * 100);
      }
      maxDrawdownPercent = worst;
    }
    return {
      symbol: normalized[index],
      available: valid,
      currency: history.currency || null,
      exchange: history.exchange || null,
      observations: points.length,
      startDate: points[0]?.date || null,
      endDate: points[points.length - 1]?.date || null,
      firstClose: valid ? first : null,
      latestClose: valid ? last : null,
      periodReturnPercent: valid ? ((last / first) - 1) * 100 : null,
      maxDrawdownPercent,
      annualizedVolatilityPercent: history.technical?.annualizedVolatilityPercent ?? null,
      technicalTrend: history.technical?.trend || "unavailable",
      provider: history.provider,
      dataQuality: history.dataQuality
    };
  });
  return {
    type: "equity-comparison",
    provider: "Yahoo Finance (unofficial public historical endpoint)",
    range,
    retrievedAt: new Date().toISOString(),
    dataQuality: "unofficial_historical_market_data",
    methodology: "Return is calculated from first and last available closes in the requested range. Maximum drawdown is calculated from observed closing-price peaks. Volatility is provider-series historical estimate. Descriptive only; not a forecast or investment recommendation.",
    comparisons
  };
}

const TASE_BASE_URL = process.env.TASE_BASE_URL || "https://datawise.tase.co.il";

async function taseRequest(path, params = {}, lang = "he-IL") {
  const apiKey = process.env.TASE_API_KEY;
  if (!apiKey) {
    const error = new Error("TASE API key is not configured");
    error.code = "TASE_NOT_CONFIGURED";
    throw error;
  }
  const endpoint = new URL(path, TASE_BASE_URL);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      endpoint.searchParams.set(key, String(value));
    }
  });
  const response = await fetch(endpoint, {
    method: "GET",
    headers: {
      accept: "application/json",
      "accept-language": lang,
      apikey: apiKey
    },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) {
    const error = new Error("TASE Data Hub request failed");
    error.status = response.status;
    error.code = response.status === 401 ? "TASE_AUTH_REJECTED"
      : response.status === 403 ? "TASE_PRODUCT_NOT_APPROVED"
      : response.status === 429 ? "TASE_RATE_LIMIT"
      : "TASE_PROVIDER_UNAVAILABLE";
    throw error;
  }
  return response.json();
}

function filterTaseRecords(value, query, depth = 0) {
  if (!query || depth > 8) return value;
  if (Array.isArray(value)) {
    return value.filter(item => {
      if (item && typeof item === "object") {
        return JSON.stringify(item).toLocaleLowerCase().includes(query.toLocaleLowerCase());
      }
      return String(item ?? "").toLocaleLowerCase().includes(query.toLocaleLowerCase());
    });
  }
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [
    key,
    Array.isArray(item) ? filterTaseRecords(item, query, depth + 1)
      : item && typeof item === "object" ? filterTaseRecords(item, query, depth + 1)
      : item
  ]));
}

// Free, no-key fallback for headline TASE indices when the official Data Hub
// key is missing or rejected. Yahoo symbols verified live: ^TA125.TA, TA35.TA.
export async function fetchFreeTaseIndexFallback() {
  const indices = [
    { index: "TA-125", symbol: "^TA125.TA" },
    { index: "TA-35", symbol: "TA35.TA" }
  ];
  const settled = await Promise.allSettled(indices.map(item => fetchYahooQuote(item.symbol)));
  const quotes = settled.map((item, i) => item.status === "fulfilled"
    ? { index: indices[i].index, symbol: indices[i].symbol, available: true, currency: item.value.currency, exchange: item.value.exchange, quote: item.value.quote, retrievedAt: item.value.retrievedAt }
    : { index: indices[i].index, symbol: indices[i].symbol, available: false, error: "Free public index quote unavailable" });
  return {
    provider: "Yahoo Finance (unofficial public endpoint)",
    dataQuality: "unofficial_delayed_or_indicative",
    retrievedAt: new Date().toISOString(),
    available: quotes.some(quote => quote.available),
    indices: quotes,
    note: "Indicative index levels from a free public source; not official TASE data and not suitable for trade execution."
  };
}

export async function fetchTaseMarketSnapshot(query = "", indexId = undefined, lang = "he-IL", includeDirectory = true) {
  const normalizedQuery = String(query || "").trim().slice(0, 100);
  const normalizedIndexId = indexId === undefined || indexId === null || indexId === ""
    ? undefined
    : Number(indexId);
  if (normalizedIndexId !== undefined && (!Number.isSafeInteger(normalizedIndexId) || normalizedIndexId <= 0)) {
    throw new Error("Invalid TASE index ID");
  }
  const directoryRequests = [
    ["securitiesBasicCompanies", "/v1/basic-securities/companies-list", {}],
    ["securitiesBasicTradingCodes", "/v1/basic-securities/trading-code-list", {}]
  ];
  const indexRequests = [
    ["indicesBasic", "/api/v2/basic-indices/indices-list", {}],
    ["indicesOnlineLastRates", "/v1/tase-indices-online-data/last-rate", { indexId: normalizedIndexId }]
  ];
  const requests = includeDirectory ? [...directoryRequests, ...indexRequests] : indexRequests;
  const products = {};
  const errors = {};
  for (let i = 0; i < requests.length; i++) {
    const [key, path, params] = requests[i];
    try {
      if (!process.env.TASE_API_KEY) {
        const error = new Error("TASE API key is not configured");
        error.code = "TASE_NOT_CONFIGURED";
        throw error;
      }
      products[key] = await taseRequest(path, params, lang);
    } catch (error) {
      errors[key] = {
        code: error.code || "TASE_PROVIDER_UNAVAILABLE",
        providerStatus: Number.isInteger(error.status) ? error.status : null
      };
    }
    if (i < requests.length - 1) await new Promise(resolve => setTimeout(resolve, 250));
  }
  const directoryKeys = ["securitiesBasicCompanies", "securitiesBasicTradingCodes"];
  if (normalizedQuery && includeDirectory) {
    for (const key of directoryKeys) {
      if (products[key] !== undefined) products[key] = filterTaseRecords(products[key], normalizedQuery);
    }
  }
  const availableProducts = Object.keys(products);
  const availability = {
    securitiesDirectory: availableProducts.includes("securitiesBasicCompanies") || availableProducts.includes("securitiesBasicTradingCodes"),
    indexDirectory: availableProducts.includes("indicesBasic"),
    onlineIndexRates: availableProducts.includes("indicesOnlineLastRates"),
    freeFallbackIndexRates: false
  };
  let freeFallback = null;
  if (!availability.onlineIndexRates) {
    try {
      freeFallback = await fetchFreeTaseIndexFallback();
      availability.freeFallbackIndexRates = freeFallback.available;
    } catch {
      freeFallback = { provider: "Yahoo Finance (unofficial public endpoint)", available: false, retrievedAt: new Date().toISOString(), indices: [] };
    }
  }
  const officialAvailable = availableProducts.length > 0;
  return {
    type: "tase-market-snapshot",
    provider: officialAvailable ? "Tel Aviv Stock Exchange Data Hub" : "Yahoo Finance (unofficial public endpoint)",
    retrievedAt: new Date().toISOString(),
    query: normalizedQuery || null,
    indexId: normalizedIndexId ?? null,
    dataScope: "Official TASE directory and index data when the Data Hub key is accepted. Securities lists are reference data, not individual share quotes. When official index rates are unavailable, freeFallback carries indicative TA-125/TA-35 levels from a public source, clearly tagged as unofficial.",
    dataQuality: officialAvailable ? "official_exchange_api" : "unofficial_delayed_or_indicative",
    fallbackReason: availability.onlineIndexRates ? null
      : errors.indicesOnlineLastRates?.code === "TASE_NOT_CONFIGURED" ? "official_provider_not_configured"
      : errors.indicesOnlineLastRates?.providerStatus === 401 ? "official_provider_auth_rejected"
      : "official_provider_unavailable",
    availability,
    products,
    errors,
    freeFallback
  };
}

export default async function handler(req, res) { const _o = (req.headers||{}).origin; if (_o === 'https://karakokliai-ux.github.io') { res.setHeader('Access-Control-Allow-Origin', _o); res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization'); res.setHeader('Vary', 'Origin'); } if (req.method === 'OPTIONS') return res.status(204).end();
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!enforceRateLimit(req, res, { scope: "finance", limit: 30, windowMs: 60000 })) return;

  try {
    const type = req.query?.type || "news";
    if (type === "tase") {
      const result = await fetchTaseMarketSnapshot(req.query?.q, req.query?.indexId, req.query?.lang || "he-IL");
      const available = Object.values(result.availability).some(Boolean) || Boolean(result.freeFallback?.available);
      return res.status(available ? 200 : 502).json(result);
    }
    if (type === "quote") {
      try {
        const result = await fetchFinnhubQuote(req.query?.symbol);
        if (result.available) return res.status(200).json(result);
        try {
          const fallback = await fetchYahooQuote(req.query?.symbol);
          return res.status(200).json({ ...fallback, fallbackReason: "primary_provider_returned_no_quote" });
        } catch {
          return res.status(200).json(result);
        }
      } catch (primaryError) {
        if (primaryError.message === "Invalid ticker symbol") throw primaryError;
        try {
          const fallback = await fetchYahooQuote(req.query?.symbol);
          return res.status(200).json({ ...fallback, fallbackReason: primaryError.status === 401 ? "primary_provider_auth_rejected" : "primary_provider_unavailable" });
        } catch (fallbackError) {
          console.error("GRAVIS public quote fallback unavailable:", fallbackError.status || fallbackError.name || "UnknownError");
          throw primaryError;
        }
      }
    }
    if (type === "history") {
      const range = typeof req.query?.range === "string" ? req.query.range : "1y";
      const result = await fetchYahooHistory(req.query?.symbol, range);
      return res.status(200).json(result);
    }
    if (type === "compare") {
      const rawSymbols = req.query?.symbols ?? req.query?.symbol;
      const symbols = Array.isArray(rawSymbols)
        ? rawSymbols
        : typeof rawSymbols === "string" ? rawSymbols.split(",") : [];
      const range = typeof req.query?.range === "string" ? req.query.range : "1y";
      const result = await compareYahooStocks(symbols, range);
      return res.status(200).json(result);
    }
    if (type === "search") {
      const result = await searchFinnhubSymbols(req.query?.q);
      return res.status(200).json(result);
    }
    if (type === "analysis") {
      const result = await fetchFinnhubCompanyAnalysis(req.query?.symbol);
      return res.status(200).json(result);
    }
    if (type === "news") {
      const result = await fetchFinnhubNews(req.query?.category || "general");
      return res.status(200).json(result);
    }
    return res.status(400).json({ error: "type must be quote, history, compare, search, analysis, news or tase" });
  } catch (error) {
    if (error.code === "TASE_NOT_CONFIGURED") {
      return res.status(503).json({ error: "TASE Data Hub is not configured", code: "TASE_NOT_CONFIGURED" });
    }
    if (error.message === "Invalid TASE index ID") {
      return res.status(400).json({ error: error.message });
    }
    if (error.code === "TASE_AUTH_REJECTED" || error.code === "TASE_PRODUCT_NOT_APPROVED" || error.code === "TASE_RATE_LIMIT") {
      const status = error.code === "TASE_RATE_LIMIT" ? 429 : error.code === "TASE_PRODUCT_NOT_APPROVED" ? 403 : 502;
      return res.status(status).json({ error: "TASE Data Hub request was rejected", code: error.code, providerStatus: error.status });
    }
    if (error.code === "FINNHUB_NOT_CONFIGURED") {
      return res.status(503).json({
        error: "Market intelligence provider is not configured",
        code: "FINNHUB_NOT_CONFIGURED"
      });
    }
    if (error.message === "Invalid ticker symbol" || error.message === "Unsupported news category" || error.message === "Unsupported history range" || error.message === "At least two valid ticker symbols are required" || error.message === "No more than five ticker symbols can be compared") {
      return res.status(400).json({ error: error.message });
    }
    console.error("GRAVIS finance API error:", error.code || error.name || "UnknownError", error.status || "");
    if (error.status === 401) {
      return res.status(502).json({
        error: "Finnhub rejected the API key",
        code: "FINNHUB_AUTH_REJECTED",
        providerStatus: 401
      });
    }
    if (error.status === 403) {
      return res.status(403).json({
        error: "Finnhub denied access to this endpoint or data entitlement",
        code: "FINNHUB_FORBIDDEN",
        providerStatus: 403
      });
    }
    if (error.status === 429) {
      return res.status(429).json({
        error: "Finnhub rate limit reached",
        code: "FINNHUB_RATE_LIMIT",
        providerStatus: 429
      });
    }
    return res.status(502).json({
      error: "Market data provider unavailable",
      code: "FINNHUB_PROVIDER_UNAVAILABLE",
      providerStatus: Number.isInteger(error.status) ? error.status : null
    });
  }
}
