# GRAVIS — Mark-LVIII-inspired evolution plan

Status: audit baseline only. No production behavior is changed by this document.

## Non-negotiable constraints
- Preserve the existing GRAVIS web UI, Android WebView bridge, security approvals, local-first privacy behavior, and working chat.
- No paid plans, purchases, subscriptions, or new metered services without explicit owner approval.
- Never commit API keys, credentials, personal data, or provider secrets.
- Implement and test on this branch first. Do not merge or deploy to production without separate explicit approval.
- Keep sensitive device actions behind explicit, action-specific confirmation and the existing Android biometric boundary where applicable.

## Source reviewed: FatihMakes/Mark-LVIII
Repository: https://github.com/FatihMakes/Mark-LVIII
Reviewed source snapshot: 87ae1c6c50acbbee19020fe646b0f04512a70635
License: CC BY-NC 4.0. The repository's LICENSE explicitly limits the grant to non-commercial purposes. Do not copy, port, adapt, or distribute its source code as part of GRAVIS unless the intended use is confirmed to be permitted or separate permission is obtained from the author. Prefer independent implementations of general ideas and documented protocols; retain attribution when discussing inspiration.

### Useful ideas to evaluate (not a promise that they are ready to port)
- Provider abstraction / engine selector for cloud, local, and speech providers.
- Self-describing tool registry so capabilities can be added as isolated modules.
- Streaming pipeline that emits complete sentences for display and speech.
- Persistent background tasks with checkpoints, cancellation, and resume.
- Confirmation gate that refuses irreversible actions when no UI confirmation surface exists.
- Explicit action outcomes (done / unverified / failed), rather than narrating success.
- HUD ideas: central Arc Core, modular panels, adjustable appearance, and live audio state.

### Important limits
- Mark-LVIII is a Python desktop application using a Qt GUI and desktop event/thread model; GRAVIS is a Vercel-hosted web application with an Android WebView shell. It is not a drop-in replacement.
- The README says some integrations (including messaging/calendar/Face Lock/Gesture Control) are distributed separately and are not in the public repository.
- Its 99–100% tool-selection benchmark is the author's own reported result, not independently verified here.
- Do not assume commercial redistribution or use is permitted under the current public license.

## GRAVIS baseline observed
- Hebrew-first web UI + Android WebView/native bridge.
- Server-side Groq chat, task-aware model routing, and on-demand specialist agents.
- Android speech recognition/TTS bridge and biometric-gated intents.
- Local-first chat/tasks/preferences; cloud sync is intentionally inactive in the latest inspected README snapshot.
- Finance/TASE provider authentication and ElevenLabs TTS have documented production blockers; Android system TTS is the current fallback.
- Repository documentation and code-search snapshots differ on whether the specialist council has six or seven roles. Reconcile the exact checked-out branch before changing agent definitions.
- The current Vercel Hobby failure is confirmed: a deployment from `main` failed with `exceeded_serverless_functions_per_deployment` (more than 12 functions). A separate commit on `fix/vercel-hobby-function-limit` deployed READY. New work must branch from that working fix line, not the failing `main`, until the fix is merged or otherwise established as the correct base.

## Proposed work sequence

### Phase 0 — Verify baseline (no production changes)
1. Pin the exact GRAVIS commit and enumerate API routes, tests, Android bridge interfaces, and deployment settings.
2. Run existing syntax, unit, Android, and workflow checks where available.
3. Verify production health and deployment status without exposing secrets.
4. Reconcile README, code, Vercel function count, and the latest deployment failure.

### Phase 1 — Architecture foundations
1. Define provider-neutral interfaces for text generation, speech recognition, speech synthesis, and real-time voice.
2. Keep the existing Groq provider as the working default; make alternatives opt-in and health-checked.
3. Define a safe tool registry with strict schemas, per-tool permissions, timeouts, and auditable outcomes.
4. Preserve approval boundaries; never let a model self-confirm a sensitive action.

### Phase 2 — Voice
1. Fix and test Hebrew Android speech/TTS selection and playback first, without requiring paid cloud voice.
2. Add sentence-level streaming only after regression tests prove no duplicate, truncated, or malformed Hebrew speech.
3. Evaluate real-time voice providers behind explicit opt-in and budget/availability checks.

### Phase 3 — Agents and tasks
1. Reconcile the existing specialist council with the desired seven-role plan before adding agents.
2. Add durable background tasks only with visible state, cancellation, checkpoints, and no surprise external actions.
3. Keep finance, research, documents, navigation, and system tools separated by permissions and provenance.

### Phase 4 — HUD and device control
1. Evolve the existing GRAVIS HUD in place; do not replace it with the Qt desktop UI.
2. Add desktop-control capabilities only through a separate, authenticated local companion if technically justified.
3. Require explicit confirmation for actions that change files, messages, accounts, settings, or money.

### Phase 5 — Release gate
- All current regression tests pass.
- Android build and device smoke tests pass.
- Provider health reports unavailable integrations honestly.
- No secrets or private user data in commits/logs.
- No new paid dependency or plan.
- Production deployment and APK distribution require owner approval.

## Immediate next task
Complete Phase 0 on the working `fix/vercel-hobby-function-limit` line and produce a verified inventory of routes, providers, tests, deployment constraints, and Android capabilities. Do not modify production code until the inventory is complete.
