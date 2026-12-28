# GRAVIS — Mark-LVIII-inspired evolution plan

Status: audit baseline only. This document does not change production behavior.

## Non-negotiable constraints
- Preserve the existing GRAVIS web UI, Android WebView bridge, security approvals, local-first privacy behavior, and current working chat.
- No paid plans, purchases, subscriptions, or new metered services without explicit owner approval.
- Do not commit API keys, credentials, personal data, or provider secrets.
- Implement and test changes on this branch first. Do not merge or deploy to production without a separate explicit approval.
- Keep all sensitive desktop/device actions behind explicit, action-specific user confirmation and the existing Android biometric boundary where applicable.

## Source project review: FatihMakes/Mark-LVIII
Repository: https://github.com/FatihMakes/Mark-LVIII
Reviewed source snapshot: 87ae1c6c50acbbee19020fe646b0f04512a70635
License file: CC BY-NC 4.0. It expressly limits the licensed use to non-commercial purposes. Do not copy, port, adapt, or distribute its source code as part of GRAVIS unless the owner has confirmed that the intended use is permitted or obtained separate permission from the author. Prefer independent implementations of general ideas and documented protocols; preserve attribution when discussing inspiration.

### Useful ideas to evaluate (not a promise that they are ready to port)
- A provider abstraction / engine selector for cloud, local, and speech providers.
- A self-describing tool registry so capabilities can be added as isolated modules.
- A streaming pipeline that emits complete sentences for both display and speech.
- Persistent background tasks with checkpoints, cancellation, and resume.
- A real confirmation gate that refuses irreversible actions when no UI confirmation surface exists.
- Explicit action result states (done / unverified / failed), rather than narrating success.
- HUD ideas: central Arc Core, modular panels, adjustable appearance, and live audio state.

### Important limits discovered
- Mark-LVIII is a Python desktop application using a Qt GUI and a desktop event/thread model; GRAVIS is a Vercel-hosted web application with an Android WebView shell. It is not a drop-in replacement.
- The README says some integrations (including Academy plugins such as messaging/calendar/Face Lock/Gesture Control) are distributed separately and are not in the public repository.
- Its README's 99–100% tool-selection benchmark is the author's own reported test result, not independently verified here.
- Its current public license is CC BY-NC 4.0; do not assume commercial redistribution or use is permitted.

## GRAVIS baseline observed in the repository
- Hebrew-first web UI + Android WebView/native bridge.
- Server-side Groq chat, task-aware model routing, and an on-demand specialist council.
- Android speech recognition/TTS bridge and biometric-gated intents.
- Local-first chat/tasks/preferences; cloud sync is intentionally inactive in the recent source snapshot.
- Finance/TASE integrations have documented provider-authentication blockers; ElevenLabs TTS has a documented HTTP 402 blocker; Android system TTS remains a fallback.
- The recent README and Vercel config snapshots should be reconciled before any deploy: README describes 6 specialists and 11 configured function routes; a separate recent code-search result showed later prompt text describing 7 specialist roles. Treat branch/commit drift as unresolved until the current branch tree and tests are checked.
- Vercel config currently lists 11 function entries: agents, chat, tts, health, market, voices, auth, sync, finance, intelligence, tase. A previous deployment report described a Hobby 12-function limit failure; inspect the actual deploy/build output and all discovered API routes before deciding how to consolidate.

## Proposed work sequence

### Phase 0 — Verify baseline (no production changes)
1. Pin the exact GRAVIS commit and enumerate all API routes, tests, Android bridge interfaces, and deployment settings.
2. Run existing syntax, unit, Android, and workflow checks where available.
3. Verify current production health endpoints and deployment status without exposing secrets.
4. Reconcile README, code, Vercel function count, and the latest deployment failure.

### Phase 1 — Architecture foundations
1. Define a provider-neutral interface for text generation, speech recognition, speech synthesis, and real-time voice.
2. Keep the existing Groq provider as the working default; make alternative providers opt-in and health-checked.
3. Define a safe tool registry with strict schemas, per-tool permissions, timeouts, and auditable outcomes.
4. Preserve the current approval boundary; never let a model self-confirm a sensitive action.

### Phase 2 — Voice
1. Fix and test Hebrew Android speech/TTS selection and playback first, without requiring paid cloud voice.
2. Add sentence-level streaming only after regression tests prove no duplicate, truncated, or malformed Hebrew speech.
3. Evaluate real-time voice providers behind an explicit opt-in and budget/availability check.

### Phase 3 — Agents and tasks
1. Reconcile the existing specialist council with the desired seven-role plan before adding agents.
2. Add durable background tasks only with visible state, cancellation, checkpoints, and no surprise external actions.
3. Keep finance, research, documents, navigation, and system tools separated by permissions and provenance.

### Phase 4 — HUD and device control
1. Evolve the existing GRAVIS HUD in place; do not replace it with the Qt desktop UI.
2. Add desktop-control capabilities only through a separate, authenticated local companion if technically justified.
3. Require explicit confirmation for app launches and any action that changes files, messages, accounts, settings, or money.

### Phase 5 — Release gate
- All current regression tests pass.
- Android build and device smoke tests pass.
- Provider health is honest and reports unavailable integrations as blocked.
- No secrets or private user data in commits/logs.
- No new paid dependency or plan.
- Production deployment and APK distribution require owner approval.

## Immediate next task
Complete Phase 0 audit and produce a short verified inventory of routes, providers, tests, deployment constraints, and Android capabilities. Do not modify production code until the inventory is complete.
