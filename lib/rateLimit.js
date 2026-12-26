const buckets = new Map(); let aiBudgetDay = ""; let aiBudgetUsed = 0;  export function resetAiBudgetForTests() {   aiBudgetDay = "";   aiBudgetUsed = 0; }  export function enforceAiBudget(req, res, options = {}) {   const killSwitch = options.killSwitch ?? (process.env.GRAVIS_AI_KILL_SWITCH === "true");   if (killSwitch) {     res.setHeader("Cache-Control", "no-store");     res.status(503).json({ code: "AI_KILL_SWITCH", error: "קריאות המודל מושבתות כרגע על ידי הבעלים (kill-switch). נסה שוב מאוחר יותר." });     return false;   }   const day = options.day || new Date().toISOString().slice(0, 10);   if (day !== aiBudgetDay) {     aiBudgetDay = day;     aiBudgetUsed = 0;   }   const parsed = Number(options.dailyLimit ?? process.env.GRAVIS_AI_DAILY_LIMIT);   const dailyLimit = Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 500;   const units = Math.max(1, Math.floor(Number(options.units) || 1));   if (aiBudgetUsed + units > dailyLimit) {     res.setHeader("Cache-Control", "no-store");     res.status(429).json({ code: "AI_DAILY_BUDGET_EXCEEDED", error: "תקציב קריאות ה-AI היומי נוצל. נסה שוב מחר.", dailyLimit, used: aiBudgetUsed });     return false;   }   aiBudgetUsed += units;   return true; }

export function enforceRateLimit(req, res, options) {
  const now = Date.now();
  const windowMs = options.windowMs || 60_000;
  const limit = options.limit || 20;
  const forwarded = req.headers?.["x-forwarded-for"];
  const ip = (typeof forwarded === "string" ? forwarded.split(",")[0].trim() : "") ||
    req.headers?.["x-real-ip"] ||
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
