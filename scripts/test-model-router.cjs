const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

async function main() {
  const source = fs.readFileSync(path.join(__dirname, "..", "lib", "modelRouter.js"), "utf8");
  const moduleUrl = "data:text/javascript;base64," + Buffer.from(source).toString("base64");
  const router = await import(moduleUrl);

  assert.equal(router.classifyTask("מה מזג האוויר?"), "fast");
  assert.equal(router.classifyTask("בצע ניתוח פונדמנטלי והשוואה מקיפה"), "reasoning");
  assert.equal(router.classifyTask("בדוק את החוזה והסיכונים המשפטיים"), "reasoning");
  assert.equal(router.selectModel("fast").provider, "groq");
  assert.equal(router.selectModel("reasoning").taskType, "reasoning");
  assert.equal(router.selectModel("fast").model, "openai/gpt-oss-20b");
  assert.equal(router.selectModel("reasoning").model, "openai/gpt-oss-120b");
  assert.equal(router.selectModel("reasoning").multimodalLiveAvailable, false);

  const oldFast = process.env.GRAVIS_FAST_MODEL;
  const oldReasoning = process.env.GRAVIS_REASONING_MODEL;
  process.env.GRAVIS_FAST_MODEL = "test-fast-model";
  process.env.GRAVIS_REASONING_MODEL = "test-reasoning-model";
  assert.equal(router.selectModel("fast").model, "test-fast-model");
  assert.equal(router.selectModel("reasoning").model, "test-reasoning-model");
  if (oldFast === undefined) delete process.env.GRAVIS_FAST_MODEL;
  else process.env.GRAVIS_FAST_MODEL = oldFast;
  if (oldReasoning === undefined) delete process.env.GRAVIS_REASONING_MODEL;
  else process.env.GRAVIS_REASONING_MODEL = oldReasoning;

  console.log("GRAVIS model routing tests passed.");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
