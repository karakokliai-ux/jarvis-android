import { enforceRateLimit } from "../lib/rateLimit.js";

const BASE_URL = "https://finnhub.io/api/v1";
const NEWS_CATEGORIES = new Set(["general", "forex", "crypto", "merger"]);

function validSymbol(value) {
  return typeof value === "string" && /^[A-Za-z0-9._:-]{1,24}$/.test(value);
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!enforceRateLimit(req, res, { scope: "finance", limit: 30, windowMs: 60000 })) return;

  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: "Market intelligence provider is not configured",
      code: "FINNHUB_NOT_CONFIGURED"
    });
  }

  const type = req.query?.type || "news";
  const endpoint = new URL(BASE_URL);

  if (type === "quote") {
    const symbol = String(req.query?.symbol || "").trim().toUpperCase();
    if (!validSymbol(symbol)) return res.status(400).json({ error: "A valid ticker symbol is required" });
    endpoint.pathname += "/quote";
    endpoint.searchParams.set("symbol", symbol);
  } else if (type === "news") {
    const category = String(req.query?.category || "general").toLowerCase();
    if (!NEWS_CATEGORIES.has(category)) {
      return res.status(400).json({ error: "Unsupported news category" });
    }
    endpoint.pathname += "/news";
    endpoint.searchParams.set("category", category);
  } else {
    return res.status(400).json({ error: "type must be quote or news" });
  }

  try {
    const response = await fetch(endpoint, {
      headers: { "X-Finnhub-Token": apiKey, Accept: "application/json" },
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) {
      console.error("Finnhub market request failed:", response.status);
      return res.status(502).json({ error: "Market data provider request failed" });
    }

    const data = await response.json();
    if (type === "quote") {
      const available = Number.isFinite(Number(data?.c)) && Number(data.c) > 0;
      return res.status(200).json({
        type: "quote",
        provider: "Finnhub",
        marketScope: "US-listed real-time quote entitlement; other exchanges may be delayed or unavailable",
        retrievedAt: new Date().toISOString(),
        symbol: String(req.query.symbol).trim().toUpperCase(),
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
      });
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

    return res.status(200).json({
      type: "news",
      provider: "Finnhub",
      category: String(req.query?.category || "general").toLowerCase(),
      retrievedAt: new Date().toISOString(),
      articles
    });
  } catch (error) {
    console.error("GRAVIS finance API error:", error.name || "UnknownError");
    return res.status(502).json({ error: "Market data provider unavailable" });
  }
}
