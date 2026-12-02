const buckets = new Map();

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
