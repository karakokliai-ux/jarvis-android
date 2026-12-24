const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

async function main() {
  const source = fs.readFileSync(path.join(__dirname, "..", "lib", "globalNews.js"), "utf8");
  const moduleUrl = "data:text/javascript;base64," + Buffer.from(source).toString("base64");
  const { mergeGlobalNews } = await import(moduleUrl);

  const ui = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert.match(ui, /id="market-news-ai"/, "The news dashboard must expose an explicit AI-analysis control");
  assert.match(ui, /window\.confirm\(/, "AI analysis must require per-request user confirmation");
  assert.match(ui, /fetch\(\x27\/api\/chat\x27/, "AI analysis must use the existing server-side chat endpoint");
  assert.match(ui, /ניתוח AI מופעל רק בלחיצה ובאישור בכל פעם/, "The UI must disclose that AI analysis is opt-in");

  const result = mergeGlobalNews([
    {
      category: "general",
      provider: "Provider A",
      articles: [
        { headline: "Older global market story", url: "https://news.example/story-1?utm_source=a", publishedAt: 100, source: "Wire A" },
        { headline: "Invalid insecure story", url: "http://news.example/story-2", publishedAt: 300 }
      ]
    },
    {
      category: "forex",
      provider: "Provider B",
      articles: [
        { headline: "Duplicate story", url: "https://news.example/story-1?utm_source=b", publishedAt: 100 },
        { headline: "New currency market story", url: "https://news.example/story-3", publishedAt: 200, summary: "Currency market update" }
      ]
    },
    { category: "crypto", provider: "unavailable", articles: [], error: "provider_unavailable" }
  ], 1700000000000);

  assert.equal(result.type, "global-market-intelligence");
  assert.equal(result.articleCount, 2, "Duplicate URLs and insecure URLs must be excluded");
  assert.equal(result.articles[0].headline, "New currency market story", "Newest stories must be sorted first");
  assert.equal(result.articles[1].feedCategory, "general");
  assert.equal(result.refreshRecommendedSeconds, 300);
  assert.equal(result.analysisStatus, "not_analyzed", "Collection must not be represented as AI analysis");
  assert.equal(result.errors.length, 1, "Partial provider failures must be reported");
  assert.match(result.provider, /Provider A/);
  assert.match(result.provider, /Provider B/);
  assert.equal(result.retrievedAt, new Date(1700000000000).toISOString());

  const oversized = mergeGlobalNews([{
    category: "general",
    articles: Array.from({ length: 55 }, (_, index) => ({
      headline: "Story " + index,
      url: "https://news.example/" + index,
      publishedAt: index + 1
    }))
  }], 1700000000000);
  assert.equal(oversized.articles.length, 40, "Response must be bounded to 40 articles");
  console.log("GRAVIS global news aggregation tests passed.");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
