import { enforceRateLimit } from "../lib/rateLimit.js";
import { fetchFinnhubNews } from "./finance.js";
import { mergeGlobalNews } from "../lib/globalNews.js";

const CATEGORIES = ["general", "forex", "merger", "crypto"];


export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!enforceRateLimit(req, res, { scope: "market-intelligence", limit: 12, windowMs: 60000 })) return;

  const settled = await Promise.allSettled(CATEGORIES.map(category => fetchFinnhubNews(category)));
  const feeds = settled.map((result, index) => result.status === "fulfilled"
    ? result.value
    : { category: CATEGORIES[index], provider: "unavailable", articles: [], error: result.reason?.code || result.reason?.message || "provider_unavailable" });
  const result = mergeGlobalNews(feeds);
  const hasArticles = result.articles.length > 0;
  const allFailed = feeds.every(feed => feed.error);
  return res.status(allFailed ? 502 : hasArticles ? 200 : 503).json(result);
}
