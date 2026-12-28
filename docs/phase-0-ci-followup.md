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

## Specialist count — updated after Phase 0

The six model-backed specialist roles remain FINANCE, DOCUMENTS, INTELLIGENCE, NAVIGATION, TASKS, and SYSTEM.

A seventh role, SECURITY, is now implemented as a deterministic local policy reviewer in `lib/securityPolicy.js`. It scans only the explicit task text for sensitive-action keywords and returns advisory warnings. It does not make a model-provider call, consume an additional AI-budget unit, access personal data, or execute actions.

The council response now reports seven roles with mode `six-model-specialists-plus-local-security-plus-command-core`. The distinction matters: SECURITY is local and rule-based, not a seventh independent LLM specialist. Offline acceptance coverage verifies the count, the no-extra-provider-call budget, and that SECURITY reports zero executed actions.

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
