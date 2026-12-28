import { enforceRateLimit, enforceExternalBudget } from "../lib/rateLimit.js";
import { enforceOwnerGate } from "../lib/ownerAuth.js";

const SEC_BASE = "https://data.sec.gov";
const TICKERS_URL = "https://www.sec.gov/files/company_tickers.json";
const FINANCIAL_TAGS = [
  ["Revenue", ["RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues", "SalesRevenueNet"]],
  ["Net income", ["NetIncomeLoss"]],
  ["Operating income", ["OperatingIncomeLoss"]],
  ["Total assets", ["Assets"]],
  ["Total liabilities", ["Liabilities"]],
  ["Shareholders' equity", ["StockholdersEquity"]],
  ["Cash and equivalents", ["CashAndCashEquivalentsAtCarryingValue"]],
  ["Diluted EPS", ["EarningsPerShareDiluted"]]
];

function getHeaders() {
  const userAgent = process.env.SEC_USER_AGENT;
  if (!userAgent || !/\S+\s+\S+@\S+\.\S+/.test(userAgent)) {
    const error = new Error("SEC_USER_AGENT must identify GRAVIS and include a valid contact email");
    error.code = "SEC_USER_AGENT_REQUIRED";
    throw error;
  }
  return { "User-Agent": userAgent, "Accept-Encoding": "gzip, deflate", Accept: "application/json" };
}

async function secJson(url) {
  const response = await fetch(url, {
    headers: getHeaders(),
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) {
    const error = new Error("SEC request failed");
    error.code = "SEC_REQUEST_FAILED";
    error.status = response.status;
    throw error;
  }
  return response.json();
}

async function findCik(symbol) {
  const normalized = String(symbol || "").trim().toUpperCase();
  if (!/^[A-Z0-9.-]{1,12}$/.test(normalized)) throw new Error("Invalid ticker");
  const directory = await secJson(TICKERS_URL);
  const match = Object.values(directory).find(row => String(row.ticker || "").toUpperCase() === normalized);
  return match ? { cik: String(match.cik_str).padStart(10, "0"), name: match.title, ticker: normalized } : null;
}

function latestFact(facts, tags) {
  for (const tag of tags) {
    const entry = facts?.["us-gaap"]?.[tag];
    if (!entry || !Array.isArray(entry.units)) continue;
    const units = Object.entries(entry.units);
    const candidates = units.flatMap(([unit, values]) => values
      .filter(item => item && item.val !== undefined && item.form && ["10-K", "10-Q", "20-F", "40-F"].includes(item.form))
      .map(item => ({ value: item.val, unit, filed: item.filed || null, end: item.end || null, form: item.form })));
    candidates.sort((a, b) => String(b.filed || "").localeCompare(String(a.filed || "")));
    if (candidates.length) return { tag, ...candidates[0] };
  }
  return null;
}

export async function fetchSecCompanyFacts(symbol) {
  const company = await findCik(symbol);
  if (!company) return { provider: "SEC EDGAR", symbol: String(symbol).toUpperCase(), found: false, facts: {} };
  const data = await secJson(`${SEC_BASE}/api/xbrl/companyfacts/CIK${company.cik}.json`);
  const facts = {};
  for (const [label, tags] of FINANCIAL_TAGS) {
    const value = latestFact(data.facts, tags);
    if (value) facts[label] = value;
  }
  return {
    provider: "SEC EDGAR",
    symbol: company.ticker,
    company: company.name,
    cik: company.cik,
    found: true,
    retrievedAt: new Date().toISOString(),
    facts,
    source: `https://data.sec.gov/api/xbrl/companyfacts/CIK${company.cik}.json`,
    note: "Reported facts from SEC company filings; periods, units and filing dates are preserved. Missing tags are not inferred. Not a live market-price feed."
  };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!enforceOwnerGate(req, res)) return;
  if (!enforceRateLimit(req, res, { scope: "sec", limit: 10, windowMs: 60000 })) return;
  // Validate before charging the external budget or calling SEC.
  if (typeof req.query?.symbol !== "string" || !/^[A-Za-z0-9.-]{1,12}$/.test(req.query.symbol.trim())) {
    return res.status(400).json({ error: "symbol must be a valid ticker" });
  }
  if (!enforceExternalBudget(req, res, { units: 2 })) return;
  try {
    const result = await fetchSecCompanyFacts(req.query?.symbol);
    return res.status(200).json(result);
  } catch (error) {
    if (error.code === "SEC_USER_AGENT_REQUIRED") {
      return res.status(503).json({ error: "SEC integration requires SEC_USER_AGENT with a valid contact email", code: error.code });
    }
    console.error("GRAVIS SEC API error:", error.code || error.name || "UnknownError");
    return res.status(502).json({ error: "SEC EDGAR data unavailable" });
  }
}
