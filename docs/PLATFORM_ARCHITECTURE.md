# GRAVIS Platform Architecture

Status: approved product direction; implementation is phased. This document is an architecture decision record, not a claim that every integration is already live.

## Product objective

Evolve GRAVIS from a chat UI with specialist endpoints into a personal assistant platform with model routing, user-controlled memory, evidence-backed retrieval, permissioned tools, and event-driven workflows. Keep the existing Android app and Vercel web/API as the first interface and control plane.

## 1. Model routing

Introduce a provider-neutral model gateway behind the existing chat API. Application features call task capabilities, never hard-code a vendor model in business logic.

Initial task classes:
- `fast`: classification, extraction, short summaries and routine turns.
- `reasoning`: multi-step analysis, contracts, complex planning and investment research.
- `multimodal_live`: low-latency speech / audio interaction, with optional image or camera input when supported by the selected provider.
- `embedding`: document and memory vectorization.

Router inputs: task type, complexity estimate, latency target, privacy class, provider availability, and configured budget. Router output: provider/model, reason, fallback path, and usage metadata. Use explicit allowlists and per-task ceilings. Never silently send sensitive documents to a new provider.

Start with the existing Groq integration as the fast provider. Add a second provider only after credentials, billing, data-retention terms, and an end-to-end test are verified. Reasoning and live-audio are separate capabilities; do not imply that a text model provides realtime voice.

## 2. Memory and personal data

Use three distinct stores with different retention and access rules:

### Session state
- Short-lived conversation state, pending tasks, and workflow checkpoints.
- Redis-compatible managed store (for example Upstash) with TTLs.
- Do not treat browser local storage as durable cloud memory.

### Semantic memory
- PostgreSQL with pgvector, preferably within the same Supabase project used for authentication and row-level security.
- Store document metadata, chunk text, embeddings, source, owner, sensitivity label, retention policy, and deletion lineage.
- Retrieval must enforce user ownership and permissions before vector similarity search.
- Ingestion is opt-in by source and collection. Support deletion of source document, chunks, embeddings, and derived summaries.

### Knowledge graph
- Begin with relational entity and relationship tables in PostgreSQL; this is easier to secure and operate than introducing a separate graph cluster on day one.
- Add Graphiti/Zep or Neo4j only when graph traversal requirements justify the operational cost.
- Store provenance and timestamps on facts. Distinguish user-confirmed facts from inferred or stale facts.

No email, calendar, contacts, family, vehicle, financial account, or document corpus is imported until the user connects that source and selects what GRAVIS may retain. Sensitive categories require granular consent.

## 3. Real-time knowledge and RAG

Create source adapters with a common result format: source, URL or record ID, retrieved-at timestamp, publication/update timestamp, excerpt/data, license/entitlement notes, and confidence.

- Web/news: begin with the existing search capability and add a dedicated provider only after comparing coverage, price, rate limits, and licensing.
- US markets: retain provider adapters (Finnhub and other permitted feeds); distinguish delayed, realtime, indicative, and historical data.
- Israel markets: keep TASE Data Hub as a separate adapter; verify each product entitlement and security-price endpoint before claiming coverage.
- SEC: use official EDGAR submissions and company-facts data with a compliant identifying User-Agent.
- Israeli public data / real estate: add government open-data and land/transaction/GIS adapters individually. Record source limitations and update times.

RAG answer policy:
1. Retrieve evidence relevant to the question.
2. Prefer primary sources and corroborate material claims.
3. Show citations and timestamps.
4. Label verified facts, estimates, hypotheses, and unknowns separately.
5. If evidence is missing or contradictory, say so instead of filling gaps.

## 4. Tools, MCP, and action permissions

Build a server-side tool registry with typed schemas, scopes, audit events, and explicit risk levels. MCP is a transport/integration protocol, not an authorization system by itself.

Initial tool groups:
- Read-only: search, market data, user-approved document search, calendar availability.
- Draft-only: email/message/calendar drafts and form preparation.
- Write actions: send, submit, edit, delete, trade, or make purchases; disabled by default and require a fresh, action-specific approval.

For high-risk actions require a preview of the exact target and payload, owner verification, one-time approval bound to that payload, replay protection, expiry, and an immutable audit record. Provider credentials remain server-side. Use OAuth least-privilege scopes and revocation. Do not store passwords or ask the user to paste API secrets into chat.

## 5. Proactive event engine

Start with Vercel Cron and signed webhooks for a small set of explicit workflows. Keep schedules and event subscriptions disabled until the user configures them.

Each workflow has: trigger, data scope, allowed tools, quiet hours, rate limit, budget, retry policy, deduplication/idempotency key, approval requirement, audit trail, and a kill switch.

Examples for later opt-in:
- Morning briefing from selected calendar, weather/traffic, and subscribed news.
- Price/market threshold alerts using user-defined rules.
- Incoming invoice or insurer email detection followed by a comparison summary and a draft response; never auto-send by default.

Use a durable workflow engine (Temporal or equivalent) only when retries, long-running state, and multi-step orchestration outgrow scheduled functions. n8n can be an optional integration layer, not a mandatory second control plane. Avoid operating a separate VPS before the first workflows prove the need.

## 6. Security and privacy baseline

- Supabase Auth + per-user Row Level Security for cloud identity and user data.
- Encrypt transport; encrypt sensitive stored data and keep keys/secrets in managed secret stores.
- Separate user data by tenant and enforce authorization server-side on every read/write.
- Minimize retained content; define TTL and deletion propagation for source files, chunks, embeddings, summaries, and graph facts.
- Keep provider secrets out of Android and browser code.
- Maintain append-only security/audit events for approvals and tool execution.
- No training use or zero-retention claim unless the selected provider contract and account settings explicitly establish it.
- External actions remain draft-only until the user explicitly enables the relevant connector and action scope.

## 7. Delivery plan

### Phase 0 — foundation and current reliability
- Keep central chat stable and add provider health diagnostics.
- Fix and verify current Groq, Finnhub, TASE, and voice credentials separately; a configured environment variable is not proof that a provider accepts it.
- Add typed configuration validation, safe errors, request IDs, usage/cost telemetry, and tests.
- No production release of new architecture without passing CI and end-to-end smoke tests.

### Phase 1 — model gateway
- Add provider adapters, task router, policy-based fallback, budget ceilings, and trace metadata.
- Ship fast + reasoning routing first; live multimodal voice follows as a separate integration.

### Phase 2 — secure personal memory
- Connect Supabase, apply reviewed migrations, enforce RLS, and add session state.
- Add opt-in document ingestion, pgvector retrieval, source citations, export and deletion.
- Add structured entity/relationship tables with provenance.

### Phase 3 — live knowledge and tools
- Normalize web, SEC, market, TASE and government data sources.
- Add MCP/tool registry with read-only and draft-only scopes first.
- Add connectors one at a time with explicit OAuth and user approval.

### Phase 4 — proactive workflows
- Add opt-in schedules, webhooks, notifications, quiet hours, and a workflow dashboard.
- Start with read-only alerts and drafts. Enable write actions only with action-bound approval.

## Definition of done

A capability is not "implemented" merely because code or an environment variable exists. Mark it working only after automated tests and a production-safe end-to-end check prove the complete path, including authorization, source provenance, error handling, and user-visible status.


## Implementation status — 2026-12-12

Implemented in the current feature branch (not yet merged or production-deployed):
- Task classification and two Groq model routes: GPT-OSS 20B for routine requests and GPT-OSS 120B for complex reasoning.
- Health endpoint reports the selected fast/reasoning model IDs and checks model availability.
- The seven-agent council uses the reasoning route.
- Consent-gated Supabase schema migration for semantic memory chunks and provenance-aware entity/relationship tables, with per-user RLS.

Still blocked or not enabled:
- No second model provider, live multimodal voice, or independent embedding provider is connected.
- Supabase is not connected, so migrations are not applied and cloud memory is not active.
- Personal document/email/calendar ingestion and all external write actions remain disabled pending explicit connector setup and scoped approval.
- Preview deployment is currently blocked by the Vercel build-rate limit; no production smoke test has been completed.
