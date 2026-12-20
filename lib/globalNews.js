const CATEGORIES = ["general", "forex", "merger", "crypto"];
const MAX_ARTICLES = 40;

function normalizeArticle(article, feedCategory) {
  const headline = String(article?.headline || "").trim().slice(0, 500);
  const url = typeof article?.url === "string" && /^https:\/\//i.test(article.url) ? article.url : "";
  if (!headline || !url) return null;
  const publishedAt = Number(article?.publishedAt);
  return {
    headline,
    summary: String(article?.summary || "").slice(0, 1800),
    source: String(article?.source || "Unknown source").slice(0, 120),
    url,
    publishedAt: Number.isFinite(publishedAt) && publishedAt > 0 ? publishedAt : null,
    category: String(article?.category || feedCategory).slice(0, 40),
    related: String(article?.related || "").slice(0, 200),
    feedCategory
  };
}

export function mergeGlobalNews(feeds, now = Date.now()) {
  const seen = new Set();
  const articles = [];
  const providers = new Set();
  const errors = [];
  for (const feed of Array.isArray(feeds) ? feeds : []) {
    if (feed?.provider) providers.add(String(feed.provider));
    if (feed?.error) errors.push({ category: feed.category, error: String(feed.error).slice(0, 120) });
    for (const raw of Array.isArray(feed?.articles) ? feed.articles : []) {
      const article = normalizeArticle(raw, feed.category || "general");
      if (!article) continue;
      const key = article.url.toLowerCase().replace(/[?#].*$/, "");
      const headlineKey = article.headline.toLowerCase().replace(/[^a-z0-9\u0590-\u05ff]+/g, " ").trim();
      const dedupeKey = key || headlineKey;
      if (!dedupeKey || seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      articles.push(article);
    }
  }
  articles.sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0));
  return {
    type: "global-market-intelligence",
    retrievedAt: new Date(now).toISOString(),
    refreshRecommendedSeconds: 300,
    provider: [...providers].join(" + ") || "No provider available",
    categories: CATEGORIES,
    articleCount: Math.min(articles.length, MAX_ARTICLES),
    articles: articles.slice(0, MAX_ARTICLES),
    errors,
    dataQuality: "aggregated_public_news_feeds",
    analysisStatus: "not_analyzed",
    note: "Headlines are collected and deduplicated only. They have not been assessed by an AI model and do not constitute investment advice."
  };
}
