# GRAVIS Phase 0 — Verified repository inventory

Date: 2026-12-28
Branch: gravis/mark-lviii-evolution-audit-safe
Base line: fix/vercel-hobby-function-limit
Scope: read-only repository audit. No application source or production configuration changed.

## Confirmed from the checked-out branch

### Web/API architecture
- Hebrew-first web application served from `index.html`.
- Vercel serverless API with central chat at `POST /api/chat`, specialist council at `POST /api/agents`, health at `GET /api/health`, voice output at `POST /api/tts`, voice discovery at `GET /api/voices`, market/finance/TASE endpoints, and auth/sync scaffolding.
- `vercel.json` explicitly configures 11 function entries: agents, chat, tts, health, market, voices, auth, sync, finance, intelligence, and tase. The syntax validation list also includes `api/sec.js`; verify whether it is routable/deployed and counted by the platform before making a function-count change.
- A `package.json` was not found at the repository root on this branch; do not assume npm scripts exist. The documented validation scripts are direct Node scripts.

### Model routing and agents
- `lib/modelRouter.js` is the current routing module. Existing provider is Groq; routine and reasoning tasks select different Groq model IDs.
- `api/agents.js` implements the specialist council. The checked-in README describes six specialist roles plus a coordinator; a prompt excerpt in `api/chat.js` describes seven role labels. This is a real documentation/implementation consistency issue to reconcile by reading the exact role definitions before changing UI or API behavior.
- The council is request-triggered/on-demand, not a persistent background agent team.

### Voice and Android
- `app/src/main/java/com/jarvis/ai/WebShellActivity.java` contains native Android `SpeechRecognizer` and `TextToSpeech` integration.
- Speech recognition requests Hebrew locale `he-IL`; installed Hebrew TTS voices can be selected and applied natively.
- Browser code can use local/native speech and optional cloud TTS. The README reports ElevenLabs production TTS returned HTTP 402; device TTS is the fallback.
- No always-on wake word, speaker identity verification, anti-replay protection, or true real-time multimodal voice is established by this audit.
- Android actions are constrained by an approval/biometric flow; SMS, phone, and calendar intents open system review surfaces rather than automatically sending/saving.

### Privacy, memory, finance and integrations
- README describes browser-local chat/task/preferences state. Supabase auth/sync and semantic-memory migrations are scaffolded but not active until project configuration and migrations are completed.
- Finnhub and TASE production probes are documented as HTTP 401 blockers; do not describe those feeds as currently live. Yahoo fallback is explicitly labeled when used.
- SEC integration requires a configured `SEC_USER_AGENT`.
- No broker/trading execution is present.

### Validation available
- `scripts/validate-syntax.cjs`: parses inline scripts and checks a fixed list of server modules.
- `scripts/test-model-router.cjs`: exercises task classification and provider/model selection.
- `scripts/acceptance-check.cjs`: offline source assertions by default; optional online probes only when `ACCEPTANCE_BASE_URL` is supplied.
- Android workflow documentation says CI runs JavaScript checks and Android unit/build steps. A signed release requires owner signing secrets; otherwise CI should only emit a debug APK artifact.
- These scripts were inspected but not executed in this audit environment. No claim is made that current tests pass.

## Risks / mismatches to resolve before feature work
1. Verify exact branch HEAD and compare it to the last known working Vercel deployment; branch naming alone does not prove the correct base was used.
2. Reconcile six-versus-seven specialist definitions and update docs/UI only after the actual API contract is confirmed.
3. Confirm the complete `api/` route inventory, especially `api/sec.js`, against Vercel's deployed function count. Do not consolidate routes blindly.
4. Run syntax, model-router, finance, Android unit, and acceptance checks in CI. This audit only inspected their source.
5. Voice quality is device-TTS-dependent today. A new paid cloud voice provider must not be enabled without explicit approval; no billing plan or paid credits are assumed.
6. Mark-LVIII's CC BY-NC 4.0 license means no direct code copying/adaptation into GRAVIS without a legal basis or separate author permission. Reimplement general architectural ideas independently.

## Recommended next engineering batch
- First create a verified route/role/permission matrix from the source, then add regression tests for it.
- Add a provider interface only around the existing Groq implementation initially; no second provider, new secret, or billing exposure.
- Add a voice diagnostics surface that reports recognition engine, selected Hebrew TTS voice, playback success/failure, and fallback reason without collecting audio or personal data.
- Preserve current Android approval gates and local-first defaults.
- Keep changes on this branch and require CI + preview smoke tests before any merge or production deploy.
