# GRAVIS AI / JARVIS

Hebrew-first personal assistant with a Vercel-hosted web interface and an Android WebView shell.

## Status snapshot (2027-01-02, verified against code + production health)
- Working: production web app; Groq chat with task-aware routing (fast `openai/gpt-oss-20b`, reasoning `openai/gpt-oss-120b`) and built-in search; six model specialists plus a local deterministic SECURITY reviewer in `POST /api/agents` (DOCUMENTS analyzes only text the user explicitly includes in the task, with local deterministic stats; NAVIGATION builds public Google/Waze/OpenStreetMap links locally from named places, with no location access, live traffic or ETA); HUD; Android local Hebrew TTS with voice selection; biometric action approvals; MarketWatch; APK builds in GitHub Actions (no signed release is currently published — see APK diagnosis below). Local memory/settings can be exported and re-imported as a JSON file on-device (`local-backup-ui.js`); there is no cloud sync. The web app is an installable PWA (`manifest.json`, `sw.js`, `pwa-install-ui.js`): install from the browser menu ("Install app" / "Add to Home screen"); the service worker caches only the static shell and never `/api/*`, so chat/finance/voice stay live. This bypasses the signed-APK blocker for phone use; device install is not yet verified on a real phone. No hardcoded secrets.
- All scripts loaded by `index.html` exist in the repo, including the app-shell, command-palette (Ctrl/Cmd+K), notification-center, search-history, theme-customizer, data-export, offline-status and performance-monitor panels (local-only data; nothing is uploaded). `scripts/validate-syntax.cjs` fails if a loaded script is missing.
- Degraded: Finnhub and TASE production probes return HTTP 401 (expired/invalid keys). Finance falls back to labeled unofficial Yahoo public data; it must never be presented as Finnhub/TASE data. SEC EDGAR is not configured: `SEC_USER_AGENT` must contain an app name and a real contact email, which is an owner decision, so no default is invented in code.
- Disabled on purpose: ElevenLabs cloud TTS is gated off unless `ELEVENLABS_TTS_ENABLED=true` (cost decision; Android device TTS is the working voice). Owner accounts and cloud sync are off: `/api/auth` and `/api/sync` return HTTP 410 under the public-data-only policy, memory is local to the device, and Neon/Supabase are not connected in code (migrations exist but are inactive). Connecting a database with personal data requires an explicit privacy decision first.
- Known risk: API endpoints have no active owner authentication yet (mitigated by a daily AI budget and kill switch). Selective expert routing (PR #171, at most 3 specialists + local SECURITY) is merged into `main` (#176). Owner auth (PR #170) was adapted as a safe-off gate in `lib/ownerAuth.js`: it changes nothing until `GRAVIS_OWNER_AUTH_ENABLED=true` and a strong `GRAVIS_OWNER_TOKEN` (>=32 chars) are set on the server and the client sends it as a Bearer header; PR #170 as written is fail-closed immediately and would lock the owner out, so it was not merged as-is. `/api/health` reports `ownerAuthEnabled`/`ownerAuthConfigured` booleans only. The remaining open PRs predate the current HUD/voice/model-routing work; see `docs/pr-triage-2027-01-02.md` and `docs/pr-review-batch3-2027-01-02.md` for the read-only verdict per PR. None was closed without proof its content is in `main`.
- Not verified on a real device in this snapshot: continuous voice conversation, APK install/update, MarketWatch notification arrival. APK release diagnosis (2027-01-02, public Actions API): `android.yml` runs on `main` succeed, but the publish step is skipped and only a `GRAVIS-APK-DEBUG-ONLY` artifact is uploaded, because the Android signing secrets are not configured (see `docs/apk-release-diagnosis.md`); the latest published release remains `gravis-apk-579` (2026-12-26).

## Verified architecture and current status

### Working / implemented
### Model routing (implementation branch)
- The central chat now classifies incoming requests into fast or reasoning tasks and selects a model from the corresponding environment setting. Both routes currently use Groq with distinct production models: `openai/gpt-oss-20b` for routine requests and `openai/gpt-oss-120b` for complex reasoning.
- Set `GRAVIS_FAST_MODEL` and/or `GRAVIS_REASONING_MODEL` only to model IDs supported by the configured Groq account. The health endpoint reports both selected models and whether the reasoning model is available.
- The six-agent council uses the reasoning route. This is task-aware model selection, not yet multi-provider routing: OpenAI/Claude/Gemini and live multimodal voice are not connected by this change.
- Health endpoint reports routing status at `GET /api/health`.

- Vercel server-side chat endpoint using Groq. Client-supplied system messages are discarded; the server owns the assistant policy.
- Official Bank of Israel representative USD/ILS and EUR/ILS rates via `/api/market`. The chat endpoint attempts to fetch these rates when the latest user message asks about exchange rates. These are representative rates, not live trading quotes.
- Finnhub integration code supports general market news, symbol search, company profiles/basic financial metrics, and US stock quotes via `/api/finance`. Current production provider probe returns HTTP 401 for the configured key, so live finance data is presently blocked until the key is rotated and re-tested. The request uses Finnhub's documented `X-Finnhub-Token` header.
- TASE Data Hub integration code supports company lists, trading-code lists, security types, illiquid/traded/delisted reference data, index lists, index rates, intraday data and index components. Current production probes return HTTP 401 for the configured TASE key, so live TASE data is blocked until a fresh credential is generated and tested. The server uses the documented `apikey` header. Securities - Basic reference lists are not stock-price quotes; individual-security prices require the relevant market-price product.
- Six specialist roles (FINANCE, INTELLIGENCE, DOCUMENTS, NAVIGATION, TASKS, SYSTEM) plus a coordinator through `POST /api/agents`. Complex multi-part prompts are now routed to the council automatically; straightforward chat remains on the central model. The INTELLIGENCE specialist is required to use Groq built-in `browser_search`, with provider citations enabled; the council remains an on-demand workflow, not a continuously running background team.
- Android launcher is `WebShellActivity`, loading the production web app in a restricted WebView.
- Android native Hebrew speech recognition and device text-to-speech bridge, including a selector for installed Hebrew voices with preview and persistent selection.
- Android native pre-authentication review dialog so the user can inspect the exact action description and cancel before the biometric/device-credential prompt.
- Android `BiometricPrompt` using strong biometrics or device credential for a one-time, action-description-bound approval request.
- Allowlisted app launching (Phone, Messages, WhatsApp, Calendar, Maps, Settings) after successful biometric/device-credential approval and audit pre-write.
- Biometric-gated Android intents to open the phone dialer with a validated number, open an SMS composer with a validated recipient/body, and open a calendar event draft with a title. These actions only open Android's own review screen; they do not place calls, send messages, or save events automatically.
- Strict input validation for phone numbers, SMS body length (maximum 350 characters so the complete message can be shown in the biometric confirmation), and calendar titles, with unit tests. The native review dialog and subsequent biometric prompt display the SMS recipient and full message content before opening the draft.
- Encrypted local Android approval audit events using Android Keystore and AES-GCM.
- Browser chat history and task list are persisted locally in browser storage. A local clear-history control is available.
- Android market watchlist can run in the background through WorkManager after the user explicitly enables notifications. It checks public quote data periodically (minimum 15-minute interval; Android may delay execution to preserve battery), sends local threshold notifications, and keeps the watchlist on-device.
- Supabase Auth and per-user cloud-sync code is scaffolded but disabled: `/api/auth` and `/api/sync` currently return HTTP 410 (public-data-only policy). Migration `001_gravis_user_state.sql` provides per-user state sync. Migration `002_gravis_semantic_memory.sql` adds consent-gated vector chunks plus entities/relations with provenance and row-level security. Cloud sync and semantic memory remain inactive until a Supabase project is connected, both migrations are applied, and `SUPABASE_URL` plus `SUPABASE_ANON_KEY` are configured in Vercel; embeddings are not generated until an embedding provider is explicitly configured.

### Not implemented / blocked
- No Supabase project is currently connected. The account and sync code is prepared, but conversations, tasks and profile data do not synchronize between devices until Supabase setup is completed.
- No direct call placement, automatic SMS/WhatsApp sending, or automatic calendar saving/editing. The new approved Android intents only open the system dialer, SMS composer, or calendar draft screen for the user to review and complete.
- No enrolled speaker identity verification, anti-replay or synthetic-voice detection.
- Explicit in-chat commands and sufficiently complex multi-part requests route to the six-agent endpoint; ordinary chat messages stay on the central chat model.
- No always-listening wake word or clap activation.
- Finnhub provides live/entitled US quote and news endpoints; TASE index data is verified, but individual Israeli-security quote coverage is not yet verified. Do not claim full Israeli stock coverage until security-list and quote endpoints pass production tests.
- ElevenLabs API authentication is currently accepted by the voice-list health probe, but production `/api/tts` has returned HTTP 402. The provider is requiring available credits or an eligible plan for voice generation; this is not evidence of an invalid key. Android device TTS is the fallback. The app now distinguishes billing failure from credential failure, automatically loads verified public Hebrew male voices for preview, and lets Android users choose an installed Hebrew system voice. A custom `ELEVENLABS_VOICE_ID` is optional because the server has a fallback voice ID.
- Gesture controls are currently browser-panel pointer gestures; they are not camera-based hand tracking.

## Important endpoints

- `POST /api/chat` — central chat
- `POST /api/agents` — on-demand six-agent council
- `GET /api/market` — Bank of Israel representative FX rates
- `GET /api/finance?type=news&category=general` — optional Finnhub market news
- `GET /api/finance?type=quote&symbol=AAPL` — Finnhub quote with an explicitly labeled unofficial Yahoo fallback
- `GET /api/finance?type=compare&symbols=AAPL,MSFT&range=1y` — compare up to five equities over a shared historical window, including return, drawdown, volatility and trend
- `GET /api/health` — live Groq, ElevenLabs, Finnhub and TASE provider probes plus cloud-memory configuration status
- `GET /api/auth`, `POST /api/auth` — currently disabled (HTTP 410)
- `GET /api/sync`, `PUT /api/sync` — currently disabled (HTTP 410)
- `POST /api/tts` — optional ElevenLabs TTS
- `GET /api/voices` — optional ElevenLabs voice discovery

## Production

- Web app: https://jarvis-android-cyan.vercel.app
- Source: https://github.com/karakokliai-ux/jarvis-android

## Build and release

The `.github/workflows/android.yml` workflow validates JavaScript syntax, runs finance and routing regression tests plus Android unit tests, builds an installable release APK, uploads it as an artifact, and publishes a GitHub release on pushes to `main` only when owner signing secrets are configured; otherwise it uploads only a `GRAVIS-APK-DEBUG-ONLY` artifact and publishes no release.

Always check the workflow run and release asset before telling the user an APK is ready. PR #22's 2026-12-09 workflow run passed unit tests and built a debug APK artifact; it is not a signed production release.


## Current status (2026-12-26, batches 1-14)  Working: honest privacy wording and local-only history/tasks/preferences (chat text is sent to the GRAVIS server and model provider only to answer, and is not stored in the cloud by GRAVIS); local device voice by default with cloud voice opt-in, immediate stop button/Escape, transcript confirmation before sending, and a greeting on/off toggle; truth-protocol chat categories (verified facts, hypothesis, missing info, assessment, recommendation) with external data passed as untrusted context, not instructions; honest SYSTEM status from the real `/api/health` check; six-agent council (FINANCE, INTELLIGENCE, DOCUMENTS, NAVIGATION, TASKS, SYSTEM); FINANCE receives real quote/news data from existing Finnhub/Yahoo sources with provider and time labels, explicit `NO_DATA` when unavailable, and no buy/sell recommendation; INTELLIGENCE news brief from existing sources only, separating facts, assessment and missing info; local TASKS with due date, priority and done state in `gravis_tasks_v2`, without cloud sync of task data; local DOCUMENTS text/PDF analysis with in-browser extraction and explicit approval before anything is sent to the model; daily in-memory AI budget and server kill switch; basic accessibility (aria-live status regions, 44px minimum touch targets, visible cyan focus).  Blocked / not implemented: Finnhub live data is blocked (production probe HTTP 401) with Yahoo Finance public fallback labeled as Yahoo, never as Finnhub; TASE live data is blocked (production probe HTTP 401); SEC EDGAR is not configured (`SEC_USER_AGENT` with a valid contact address is required); NAVIGATION has no live traffic/ETA or location access in the council (public map links only; the local panel requests location only after an explicit click); DOCUMENTS PDF extraction is basic embedded-text only, with no OCR and no full layout/table extraction; Android release signing is fail-closed — without owner-configured signing secrets CI uploads only a `GRAVIS-APK-DEBUG-ONLY` artifact and publishes no release, so a signed release waits for the owner to configure signing secrets.  Owner server switches (names only, no values in this repo): `ELEVENLABS_VOICE_LIBRARY_WRITE_ENABLED` locks voice-library write actions unless set to `true` on the server; `GRAVIS_AI_KILL_SWITCH=true` stops model calls with HTTP 503; `GRAVIS_AI_DAILY_LIMIT` overrides the default daily AI budget of 500 units (chat counts 1, agents count 6).

## Environment variables — Configure these in Vercel Project Settings → Environment Variables. Never commit secret values to GitHub.

- `GROQ_API_KEY` — required for central chat and the specialist council.
- `GRAVIS_FAST_MODEL` — optional Groq model ID for routine requests; defaults to `openai/gpt-oss-20b`.
- `GRAVIS_REASONING_MODEL` — optional Groq model ID for complex requests; defaults to `openai/gpt-oss-120b`.
- `ELEVENLABS_API_KEY` — optional cloud voice output; `ELEVENLABS_VOICE_ID` is optional and falls back to the configured Hebrew default.
- `FINNHUB_API_KEY` — Finnhub market news, symbol search, company analysis and US stock quote data.
- `TASE_API_KEY` — TASE Data Hub index and securities data, subject to the account's product entitlements.
- `SUPABASE_URL` and `SUPABASE_ANON_KEY` — required to activate account login and cloud memory. Apply migrations `001_gravis_user_state.sql` and `002_gravis_semantic_memory.sql` before enabling sync or semantic memory.

The Supabase sync uses HttpOnly session cookies, authenticated user tokens, row-level security, and an atomic database function to detect concurrent edits. It does not use the Supabase service-role key.
