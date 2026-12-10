import { enforceRateLimit } from "../lib/rateLimit.js";

const ENDPOINTS = {
  securities: "TASE_SECURITIES_ENDPOINT",
  indices: "TASE_INDICES_ENDPOINT",
  market: "TASE_MARKET_ENDPOINT"
};

function getConfig(type) {
  const apiKey = process.env.TASE_API_KEY;
  const endpointEnv = ENDPOINTS[type];
  const endpoint = endpointEnv ? process.env[endpointEnv] : null;
  if (!apiKey || !endpoint) {
    const error = new Error("TASE API credentials or endpoint are not configured");
    error.code = "TASE_NOT_CONFIGURED";
    throw error;
  }
  let url;
  try { url = new URL(endpoint); } catch {
    throw new Error("Invalid TASE endpoint configuration");
  }
  if (url.protocol !== "https:" || !/(^|\.)tase\.co\.il$/i.test(url.hostname)) {
    throw new Error("TASE endpoint must use an official HTTPS TASE host");
  }
  return { apiKey, url };
}

export async function fetchTaseData(type = "market", params = {}) {
  if (!Object.hasOwn(ENDPOINTS, type)) throw new Error("Unsupported TASE data type");
  const { apiKey, url } = getConfig(type);
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" || typeof value === "number") {
      url.searchParams.set(key, String(value).slice(0, 120));
    }
  }
  const response = await fetch(url, {
    headers: {
      apikey: apiKey,
      Accept: "application/json",
      "accept-language": "he-IL"
    },
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) {
    const error = new Error("TASE Data Hub request failed");
    error.code = "TASE_REQUEST_FAILED";
    error.status = response.status;
    throw error;
  }
  const data = await response.json();
  return {
    provider: "Tel Aviv Stock Exchange Data Hub",
    dataType: type,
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
  try {
    const type = String(req.query?.type || "market");
    const params = {};
    for (const key of ["symbol", "issuerId", "securityId", "indexId"]) {
      const value = req.query?.[key];
      if (typeof value === "string" && value.length <= 120) params[key] = value;
    }
    const result = await fetchTaseData(type, params);
    return res.status(200).json(result);
  } catch (error) {
    if (error.code === "TASE_NOT_CONFIGURED") {
      return res.status(503).json({
        error: "TASE Data Hub is not fully configured",
        code: "TASE_NOT_CONFIGURED",
        required: ["TASE_API_KEY", "TASE_MARKET_ENDPOINT"]
      });
    }
    console.error("GRAVIS TASE API error:", error.code || error.name || "UnknownError");
    return res.status(502).json({ error: "TASE Data Hub is temporarily unavailable" });
  }
}
