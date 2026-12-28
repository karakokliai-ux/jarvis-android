import { enforceRateLimit, enforceExternalBudget } from "../lib/rateLimit.js";
import { enforceOwnerGate } from "../lib/ownerAuth.js";

const SERIES = {
  RER_USD_ILS: { symbol: "USD/ILS", label: "דולר / שקל" },
  RER_EUR_ILS: { symbol: "EUR/ILS", label: "אירו / שקל" }
};

function parseCsvLine(line) {
  const fields = [];
  let value = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        value += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      fields.push(value);
      value = "";
    } else {
      value += char;
    }
  }
  fields.push(value);
  return fields;
}

function parseRepresentativeRates(csv) {
  const lines = csv.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2 || /Exceeded|error/i.test(lines[0])) {
    throw new Error("Bank of Israel returned no exchange-rate observations");
  }

  const headers = parseCsvLine(lines[0]).map(value => value.trim().replace(/^\uFEFF/, "").toUpperCase());
  const seriesIndex = headers.indexOf("SERIES_CODE");
  const dateIndex = headers.indexOf("TIME_PERIOD");
  const valueIndex = headers.indexOf("OBS_VALUE");
  if (seriesIndex < 0 || dateIndex < 0 || valueIndex < 0) {
    throw new Error("Unexpected Bank of Israel CSV format");
  }

  const grouped = new Map();
  for (const line of lines.slice(1)) {
    const row = parseCsvLine(line);
    const code = row[seriesIndex];
    const date = row[dateIndex];
    const value = Number(row[valueIndex]);
    if (!SERIES[code] || !date || !Number.isFinite(value)) continue;
    if (!grouped.has(code)) grouped.set(code, []);
    grouped.get(code).push({ date, value });
  }

  return Object.entries(SERIES).map(([code, meta]) => {
    const observations = (grouped.get(code) || []).sort((a, b) => a.date.localeCompare(b.date));
    if (!observations.length) {
      return { code, ...meta, available: false };
    }
    const latest = observations[observations.length - 1];
    const previous = observations.length > 1 ? observations[observations.length - 2] : null;
    const change = previous ? latest.value - previous.value : null;
    return {
      code,
      ...meta,
      available: true,
      date: latest.date,
      value: latest.value,
      previous: previous ? previous.value : null,
      change,
      changePct: previous && previous.value !== 0 ? change / previous.value * 100 : null,
      history: observations.slice(-30)
    };
  });
}

export async function fetchMarketSnapshot() {
  const url = new URL(
    "https://edge.boi.gov.il/FusionEdgeServer/sdmx/v2/data/dataflow/BOI.STATISTICS/EXR/1.0/"
  );
  url.searchParams.set("c[SERIES_CODE]", "RER_USD_ILS,RER_EUR_ILS");
  url.searchParams.set("format", "csv");
  url.searchParams.set("lastNObservations", "30");

  const response = await fetch(url, {
    headers: { Accept: "text/csv" },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) {
    console.error("Bank of Israel market feed failed:", response.status);
    throw new Error("Bank of Israel data feed is temporarily unavailable");
  }

  const csv = await response.text();
  const rates = parseRepresentativeRates(csv);
  return {
    source: "Bank of Israel",
    sourceType: "official representative exchange rates",
    retrievedAt: new Date().toISOString(),
    available: rates.filter(rate => rate.available).length,
    rates
  };
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  res.setHeader("Cache-Control", "no-store");
  if (!enforceOwnerGate(req, res)) return;
  if (!enforceRateLimit(req, res, { scope: "market", limit: 20, windowMs: 60000 })) return;
  if (!enforceExternalBudget(req, res, { units: 1 })) return;
  try {
    const snapshot = await fetchMarketSnapshot();
    return res.status(200).json(snapshot);
  } catch (error) {
    console.error("GRAVIS market feed error:", error.name || "UnknownError");
    return res.status(502).json({ error: "Unable to retrieve Israeli representative exchange rates" });
  }
}
