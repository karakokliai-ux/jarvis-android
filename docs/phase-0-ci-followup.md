# GRAVIS Phase 0 — CI, deployment, and specialist-count follow-up

Date: 2026-12-28
Branch: gravis/mark-lviii-evolution-audit-safe

## Verified CI result

For commit `2a3aed7336438665e48277471eed241882eff46d` on `main`:
- GitHub Actions workflow `Build JARVIS APK` completed successfully (run 52238282540).
- JavaScript syntax validation passed.
- Task-aware model routing tests passed.
- Mandatory research browser-search test passed.
- Android voice fallback test passed.
- Official TASE Data Hub integration test passed.
- Android unit tests passed.
- Installable release APK build and artifact upload steps passed.
- The workflow's "Publish installable APK release" step was skipped. Therefore this run does not establish that a public signed release was published.
- Static HTML workflow completed successfully (run 52238282493).

This CI evidence applies to this exact commit and workflow run only. It does not prove device-level playback or production API availability.

## Specialist count — verified and corrected

In `api/agents.js`, the `SPECIALISTS` array contains six entries:
FINANCE, DOCUMENTS, INTELLIGENCE, NAVIGATION, TASKS, SYSTEM.

The API response uses `totalAgents: SPECIALISTS.length`, so its actual total is six. The response `mode` string incorrectly claimed seven. On this audit branch, commit `61900850a46c7151f9dfd137f8288210b29c36f4` corrects that label to `six-independent-specialists-plus-command-core`. No seventh agent has been added; the dedicated SECURITY / PERMISSIONS role remains a proposed next design step, not an implemented feature.

## Vercel deployment diagnosis

The production deployment for main commit `2a3aed7336438665e48277471eed241882eff46d` is in ERROR. Vercel's deployment metadata confirms:
- `errorCode: exceeded_serverless_functions_per_deployment`
- `errorStep: patchBuild`
- Hobby plan limit: no more than 12 Serverless Functions per deployment.

This is a Vercel function-count/plan-limit failure, not a JavaScript compile failure. The build log itself reached "Build Completed" and then failed while deploying outputs.

The audit branch's documentation preview deployment for commit `0ed6a7b63616656dcbab0145cd3147aacfcc6cb2` is READY at:
`https://jarvis-android-7bsregke7-jarvis-ai-bf34.vercel.app`
This is a branch preview, not a production deployment. It proves the documentation-only branch can deploy, not that the main production branch's function count is fixed.

## Guardrails

No production source, production configuration, paid service, merge, or APK distribution was changed by this follow-up. The only application-code change is the truthful agent-count metadata correction on the audit branch.
