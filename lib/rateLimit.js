// In-memory, per-instance limits. Honest limitation: serverless instances do
// not share these counters and a cold start resets them, so this is a hard
// ceiling per warm instance, not a distributed quota. It still bounds abuse
// and runaway loops; a shared store would be a separate, approved change.

const buckets = new Map();

// Hard ceilings: environment overrides may only lower the daily budgets,
// never raise them above the free-quota ceiling (zero-budget policy).
export const AI_DAILY_LIMIT_DEFAULT = 500;
export const AI_DAILY_LIMIT_MAX = 500;
export const EXTERNAL_DAILY_LIMIT_DEFAULT = 1000;
export const EXTERNAL_DAILY_LIMIT_MAX = 1000;

let aiBudgetDay = "";
let aiBudgetUsed = 0;
let externalBudgetDay = "";
let externalBudgetUsed = 0;

export function resetAiBudgetForTests() {
  aiBudgetDay = "";
  aiBudgetUsed = 0;
  externalBudgetDay = "";
  externalBudgetUsed = 0;
}

export function getBudgetUsedForTests() {
  return { ai: aiBudgetUsed, external: externalBudgetUsed };
}

// Resolves a daily limit. Returns null when an override is present but
// invalid, so callers fail closed instead of silently using a default.
function resolveDailyLimit(rawValue, defaultLimit, maxLimit) {
  if (rawValue === undefined || rawValue === null || rawValue === "") {
    return defaultLimit;
  }
  const parsed = Number(rawValue);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return Math.min(Math.floor(parsed), maxLimit);
}

function chargeDailyBudget(state, units, dailyLimit) {
  if (state.used + units > dailyLimit) return false;
  state.used += units;
  return true;
}

export function enforceAiBudget(req, res, options = {}) {
  const killSwitch = options.killSwitch ?? (process.env.GRAVIS_AI_KILL_SWITCH === "true");
  if (killSwitch) {
    res.setHeader("Cache-Control", "no-store");
    res.status(503).json({ code: "AI_KILL_SWITCH", error: "קריאות המודל מושבתות כרגע על ידי הבעלים (kill-switch). נסה שוב מאוחר יותר." });
    return false;
  }
  const dailyLimit = resolveDailyLimit(
    options.dailyLimit ?? process.env.GRAVIS_AI_DAILY_LIMIT,
    AI_DAILY_LIMIT_DEFAULT,
    AI_DAILY_LIMIT_MAX
  );
  if (dailyLimit === null) {
    res.setHeader("Cache-Control", "no-store");
    res.status(503).json({ code: "AI_BUDGET_MISCONFIGURED", error: "הגדרת תקציב ה-AI היומי אינה תקינה, ולכן קריאות המודל סגורות (fail-closed)." });
    return false;
  }
  const day = options.day || new Date().toISOString().slice(0, 10);
  if (day !== aiBudgetDay) {
    aiBudgetDay = day;
    aiBudgetUsed = 0;
  }
  const units = Math.max(1, Math.floor(Number(options.units) || 1));
  const state = { get used() { return aiBudgetUsed; }, set used(v) { aiBudgetUsed = v; } };
  if (!chargeDailyBudget(state, units, dailyLimit)) {
    res.setHeader("Cache-Control", "no-store");
    res.status(429).json({ code: "AI_DAILY_BUDGET_EXCEEDED", error: "תקציב קריאות ה-AI היומי נוצל. נסה שוב מחר.", dailyLimit, used: aiBudgetUsed });
    return false;
  }
  return true;
}

// Daily budget for non-AI external providers (market data, news, SEC, TASE).
// Call only after request validation, so invalid requests never burn quota.
export function enforceExternalBudget(req, res, options = {}) {
  const dailyLimit = resolveDailyLimit(
    options.dailyLimit ?? process.env.GRAVIS_EXTERNAL_DAILY_LIMIT,
    EXTERNAL_DAILY_LIMIT_DEFAULT,
    EXTERNAL_DAILY_LIMIT_MAX
  );
  if (dailyLimit === null) {
    res.setHeader("Cache-Control", "no-store");
    res.status(503).json({ code: "EXTERNAL_BUDGET_MISCONFIGURED", error: "הגדרת תקציב הקריאות החיצוניות אינה תקינה, ולכן הן סגורות (fail-closed)." });
    return false;
  }
  const day = options.day || new Date().toISOString().slice(0, 10);
  if (day !== externalBudgetDay) {
    externalBudgetDay = day;
    externalBudgetUsed = 0;
  }
  const units = Math.max(1, Math.floor(Number(options.units) || 1));
  const state = { get used() { return externalBudgetUsed; }, set used(v) { externalBudgetUsed = v; } };
  if (!chargeDailyBudget(state, units, dailyLimit)) {
    res.setHeader("Cache-Control", "no-store");
    res.status(429).json({ code: "EXTERNAL_DAILY_BUDGET_EXCEEDED", error: "תקציב הקריאות החיצוניות היומי נוצל. נסה שוב מחר.", dailyLimit, used: externalBudgetUsed });
    return false;
  }
  return true;
}

export function enforceRateLimit(req, res, options) {
  const now = Date.now();
  const windowMs = options.windowMs || 60_000;
  const limit = options.limit || 20;
  // Prefer x-real-ip (set by the platform) over the client-influencable
  // x-forwarded-for chain; fall back to its first entry.
  const forwarded = req.headers?.["x-forwarded-for"];
  const ip = req.headers?.["x-real-ip"] ||
    (typeof forwarded === "string" ? forwarded.split(",")[0].trim() : "") ||
    "unknown";
  const key = options.scope + ":" + ip;
  const current = buckets.get(key);

  if (!current || now - current.startedAt >= windowMs) {
    buckets.set(key, { startedAt: now, count: 1 });
  } else if (current.count >= limit) {
    const retryAfter = Math.max(1, Math.ceil((windowMs - (now - current.startedAt)) / 1000));
    res.setHeader("Retry-After", String(retryAfter));
    res.setHeader("Cache-Control", "no-store");
    res.status(429).json({ error: "Too many requests. Please try again shortly." });
    return false;
  } else {
    current.count += 1;
  }

  // Bound memory use in warm serverless instances.
  if (buckets.size > 5000) {
    for (const [bucketKey, bucket] of buckets) {
      if (now - bucket.startedAt >= windowMs) buckets.delete(bucketKey);
      if (buckets.size <= 4000) break;
    }
  }
  return true;
}
