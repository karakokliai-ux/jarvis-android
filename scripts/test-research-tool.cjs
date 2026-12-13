const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

async function main() {
  const source = fs.readFileSync(path.join(__dirname, "..", "lib", "researchToolPolicy.js"), "utf8");
  const moduleUrl = "data:text/javascript;base64," + Buffer.from(source).toString("base64");
  const policy = await import(moduleUrl);
  assert.deepEqual(policy.researchToolOptions(), {
    citation_options: "enabled",
    tool_choice: "required",
    tools: [{ type: "browser_search" }]
  });
  console.log("GRAVIS mandatory research browser-search policy tests passed.");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
