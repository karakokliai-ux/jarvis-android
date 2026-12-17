const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const inlineScripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(([, attributes]) => !/\bsrc\s*=/.test(attributes))
  .map(([, , source]) => source)
  .filter(source => source.trim());

if (inlineScripts.length === 0) {
  throw new Error("No inline application scripts were found in index.html");
}

inlineScripts.forEach((source, index) => {
  new vm.Script(source, { filename: `index.html:inline-script-${index + 1}` });
});

const moduleFiles = [
  "api/agents.js",
  "api/chat.js",
  "api/health.js",
  "api/market.js",
  "api/tts.js",
  "api/voice-library.js",
  "api/news-intelligence.js",
  "api/finance.js",
  "api/tase.js",
  "api/sec.js",
  "api/auth.js",
  "api/sync.js",
  "lib/modelRouter.js",
  "lib/researchToolPolicy.js",
  "lib/rateLimit.js",
  "lib/supabaseAuth.js",
  "lib/voiceDiscovery.js",
  "lib/reviewAnswer.js"
];
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "gravis-syntax-"));

try {
  for (const relative of moduleFiles) {
    const sourcePath = path.join(root, relative);
    const tempPath = path.join(temp, path.basename(relative, ".js") + ".mjs");
    fs.writeFileSync(tempPath, fs.readFileSync(sourcePath, "utf8"));
    const result = spawnSync(process.execPath, ["--check", tempPath], { encoding: "utf8" });
    if (result.status !== 0) {
      throw new Error(`Syntax check failed for ${relative}:\n${result.stderr || result.stdout}`);
    }
  }
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}

console.log(`GRAVIS syntax validation passed: ${inlineScripts.length} inline scripts and ${moduleFiles.length} server modules.`);
