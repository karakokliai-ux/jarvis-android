import { enforceRateLimit } from "../lib/rateLimit.js";
import { fetchFreeTaseIndexFallback } from "./finance.js";

// Production gateway documented by the TASE Data Hub integration ecosystem.
// Product-specific endpoint access is controlled by the API key's TASE subscription.
const BASE_URL = "https://datawise.tase.co.il";

const ROUTES = {
  companies: "/v1/basic-securities/companies-list",
  "trading-codes": "/v1/basic-securities/trading-code-list",
  "security-types": "/v1/basic-securities/securities-types",
  "illiquid-securities": "/v1/basic-securities/illiquid-maintenance-suspension-list",
  indices: "/api/v2/basic-indices/indices-list",
  "index-rate": "/v1/tase-indices-online-data/last-rate",
  "index-intraday": "/v1/tase-indices-online-data/intraday",
  "index-components": "/api/v2/basic-indices/index-components-basic"
};

const REQUIRED_PRODUCTS = {
  companies: "Securities - Basic",
  "trading-codes": "Securities - Basic",
  "security-types": "Securities - Basic",
  "illiquid-securities": "Securities - Basic",
  "traded-securities": "Securities - Basic",
  "delisted-securities": "Securities - Basic",
  indices: "Indices - Basic",
  "index-rate": "TASE Indices Online Data",
  "index-intraday": "TASE Indices Online Data",
  "index-components": "Indices - Basic"
};

function invalid(message) {
  const error = new Error(message);
  error.code = "TASE_INVALID_REQUEST";
  return error;
}

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function buildRequest(type, params = {}) {
  const normalizedType = type === "market" ? "index-rate" : type;
  let route = ROUTES[normalizedType];
  if (normalizedType === "traded-securities") {
    if (!validDate(params.date)) throw invalid("date must be YYYY-MM-DD");
    const [year, month, day] = params.date.split("-");
    route = `/v1/basic-securities/trade-securities-list/${year}/${month}/${day}`;
  }
  if (normalizedType === "delisted-securities") {
    if (!/^\d{4}$/.test(String(params.year ?? ""))) throw invalid("year must be YYYY");
    if (!/^(0?[1-9]|1[0-2])$/.test(String(params.month ?? ""))) throw invalid("month must be 1–12");
    route = `/v1/basic-securities/delisted-securities-list/${params.year}/${String(params.month).padStart(2, "0")}`;
  }
  if (!route) throw invalid("Unsupported TASE data type");

  const url = new URL(route, BASE_URL);
  const query = {};

  if (normalizedType === "index-rate") {
    if (params.indexId !== undefined) {
      if (!/^\d{1,10}$/.test(String(params.indexId))) throw invalid("Invalid indexId");
      query.indexId = String(params.indexId);
    }
  } else if (normalizedType === "index-intraday") {
    if (params.indexId !== undefined) {
      if (!/^\d{1,10}$/.test(String(params.indexId))) throw invalid("Invalid indexId");
      query.indexId = String(params.indexId);
    }
    if (params.startTime !== undefined) {
      const time = String(params.startTime);
      if (time.length > 40 || Number.isNaN(Date.parse(time))) throw invalid("Invalid startTime");
      query.startTime = time;
    }
  } else if (normalizedType === "index-components") {
    if (!/^\d{1,10}$/.test(String(params.indexId ?? ""))) throw invalid("indexId is required");
    if (!validDate(params.tradeDate)) throw invalid("tradeDate must be YYYY-MM-DD");
    query.IndexId = String(params.indexId);
    query.TradeDate = params.tradeDate;
  }

  for (const [key, value] of Object.entries(query)) {
    url.searchParams.set(key, value);
  }
  return { url, normalizedType };
}

export async function fetchTaseData(type = "market", params = {}) {
  const apiKey = process.env.TASE_API_KEY;
  if (!apiKey) {
    const error = new Error("TASE API key is not configured");
    error.code = "TASE_NOT_CONFIGURED";
    throw error;
  }

  const { url, normalizedType } = buildRequest(type, params);
  const response = await fetch(url, {
    method: "GET",
    headers: {
      apikey: apiKey,
      Accept: "application/json",
      "accept-language": "he-IL"
    },
    signal: AbortSignal.timeout(15000)
  });

  if (!response.ok) {
    const providerBody = await response.text().catch(() => "");
    let providerCode = "";
    try {
      const parsed = JSON.parse(providerBody);
      const candidate = parsed?.detail?.code || parsed?.code || parsed?.error?.code;
      if (typeof candidate === "string") providerCode = candidate.slice(0, 80);
    } catch {
      // Do not expose provider response bodies; retain only a bounded error code.
    }
    const error = new Error("TASE Data Hub request failed");
    error.code = "TASE_REQUEST_FAILED";
    error.status = response.status;
    error.providerCode = providerCode;
    throw error;
  }

  const data = await response.json();
  return {
    provider: "Tel Aviv Stock Exchange Data Hub",
    dataType: normalizedType,
    retrievedAt: new Date().toISOString(),
    data
  };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!enforceRateLimit(req, res, { scope: "tase", limit: 20, windowMs: 60000 })) return;

  const requestedType = String(req.query?.type || "market");
  try {
    const params = {};
    for (const key of ["indexId", "tradeDate", "startTime", "date", "year", "month"]) {
      const value = req.query?.[key];
      if (typeof value === "string" && value.length <= 40) params[key] = value;
    }
    const result = await fetchTaseData(requestedType, params);
    return res.status(200).json(result);
  } catch (error) {
    const normalizedType = requestedType === "market" ? "index-rate" : requestedType;
    const indexFallbackApplies = normalizedType === "index-rate" &&
      (error.code === "TASE_NOT_CONFIGURED" || error.status === 401 || error.status === 403);
    if (indexFallbackApplies) {
      try {
        const freeFallback = await fetchFreeTaseIndexFallback();
        if (freeFallback.available) {
          return res.status(200).json({
            provider: freeFallback.provider,
            dataType: normalizedType,
            retrievedAt: freeFallback.retrievedAt,
            dataQuality: freeFallback.dataQuality,
            fallbackReason: error.code === "TASE_NOT_CONFIGURED" ? "official_provider_not_configured" : "official_provider_auth_rejected",
            officialProvider: "Tel Aviv Stock Exchange Data Hub",
            officialProviderStatus: error.status || null,
            indices: freeFallback.indices,
            note: freeFallback.note
          });
        }
      } catch {
        // Fall through to the honest official-provider error below.
      }
    }
    if (error.code === "TASE_NOT_CONFIGURED") {
      return res.status(503).json({
        error: "TASE Data Hub API key is not configured",
        code: "TASE_NOT_CONFIGURED",
        required: ["TASE_API_KEY", "TASE product registration for the requested endpoint"]
      });
    }
    if (error.code === "TASE_INVALID_REQUEST") {
      return res.status(400).json({ error: error.message, code: error.code });
    }
    if (error.status === 401 || error.status === 403 || error.status === 429) {
      console.error("GRAVIS TASE API access issue:", error.status, normalizedType);
      // 401/403 describe the server-side provider key, not the caller, so
      // surface them as 502 instead of implying client authentication failed.
      return res.status(error.status === 429 ? 429 : 502).json({
        error: error.status === 403
          ? "TASE API key is not authorized for this data product"
          : error.status === 401
            ? "TASE API key was rejected"
            : "TASE API rate limit reached",
        code: "TASE_REQUEST_FAILED",
        providerStatus: error.status,
        dataType: normalizedType,
        requiredProduct: REQUIRED_PRODUCTS[normalizedType] || null,
        providerCode: error.providerCode || null
      });
    }
    console.error("GRAVIS TASE API error:", error.code || error.name || "UnknownError", error.status || "");
    return res.status(502).json({
      error: "TASE Data Hub is temporarily unavailable",
      code: "TASE_REQUEST_FAILED",
      dataType: requestedType,
      providerStatus: error.status || null,
      providerCode: error.providerCode || null,
      requiredProduct: REQUIRED_PRODUCTS[requestedType] || null
    });
  }
}
