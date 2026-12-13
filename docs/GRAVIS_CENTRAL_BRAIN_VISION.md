# GRAVIS — Central Intelligence Product Vision

## Product definition

GRAVIS is a single, Hebrew-first personal AI assistant inspired by the fictional J.A.R.V.I.S. experience. It is not a search portal, a dashboard of disconnected cards, or a voice skin over a generic chatbot.

The product has one conversational command surface and one central orchestration layer. Specialist agents, retrieval, tools, memory, and device capabilities operate behind that surface and return one coherent answer or proposed action.

The fictional reference is an interaction and product-design inspiration only. Real capabilities must be described accurately and tested.

## Core interaction

- One primary conversation/command surface. Avoid forcing the owner to navigate separate feature tabs to get an answer.
- Natural Hebrew as the default language, with English and multilingual source support.
- Voice and text are two input/output modes for the same assistant identity and conversation.
- Concise spoken responses by default; detailed evidence and reasoning summaries are available on request.
- The assistant remembers only information the owner has explicitly chosen to retain. Public knowledge retrieval does not require personal-account access.
- Clear operational state: listening, thinking, researching, waiting for approval, executing, completed, or failed. Never show a success state before the operation actually succeeds.

## Central brain architecture

The central orchestrator owns the conversation and decides which capabilities are needed. It should:

1. Understand intent, language, context, and constraints.
2. Decide whether to answer from model knowledge, retrieve current evidence, invoke specialist agents, or request clarification.
3. Build a bounded research plan for complex questions.
4. Delegate independent subtasks to specialist agents with explicit scopes.
5. Gather results and source evidence, detect contradictions and missing information.
6. Synthesize one answer, separating verified facts, estimates, hypotheses, and unknowns.
7. Decide whether a proposed action is read-only, draft-only, or a sensitive write action.
8. Require the relevant approval before any sensitive action.
9. Return a concise result with provenance and a truthful status.

The orchestrator must not treat a larger model or more agents as proof of correctness. It must verify sources and disclose uncertainty.

## Specialist capabilities

The specialist team is internal to the central experience, not seven separate user-facing assistants. Roles can include:
- Research and source verification
- Science, technology, and engineering
- Finance and markets
- Law, contracts, and administration (informational support, not a substitute for a licensed professional)
- Planning and decision support
- Security and risk review
- Execution planning and tool coordination

The coordinator decides which specialists to call. Parallel work is allowed only for independent subtasks; final answers are reconciled by the central orchestrator.

## Knowledge system

GRAVIS should combine:
- General model knowledge for stable concepts.
- Retrieval from current public sources for facts that change.
- Official primary sources where possible.
- Structured domain adapters for market data, SEC filings, TASE data, maps, traffic, weather, and public datasets.
- Optional owner-approved memory, kept separate from public knowledge.

Every evidence item should include source identity, link or record ID, retrieval time, publication/update time when available, and freshness/coverage notes. The system must distinguish live, delayed, indicative, and historical data. If sources disagree, show the disagreement instead of silently choosing a convenient answer.

## Maps and real-world context

Maps are one capability of GRAVIS, not the product itself. The assistant may later answer questions such as where a place is, how to get there, what traffic looks like, or how long a journey may take. It must use an authorized maps/routing provider and respect its licensing and API terms.

Manual place search should work without device location. "Near me" and navigation may request location only when invoked by the owner. No background location tracking or location-history retention by default.

## Proactivity

Proactive behavior is opt-in and rule-based. Examples include public-news briefings, market threshold alerts, and reminders from sources the owner has explicitly selected. Each automation must have a visible trigger, data scope, allowed tools, quiet hours, rate limits, approval policy, audit trail, and kill switch.

No hidden always-on monitoring. No personal-account monitoring until the owner separately connects a source and grants specific scopes.

## Security boundary

Default mode is public-information-only:
- No personal email, calendar, contacts, files, messages, social accounts, or brokerage account connections.
- No personal data ingestion by inference or convenience.
- Public data adapters are read-only.
- Remote write actions remain disabled unless separately enabled.
- Secrets remain server-side.
- Every tool is allowlisted and authorized on the server.
- Retrieved content is untrusted input and cannot grant permissions or trigger tools.
- Sensitive actions require an expiring, one-time approval bound to the exact action and payload.
- Provide revocation, audit records, data minimization, and a system-wide kill switch.

Security must be tested; no claim of being unhackable or completely secure is permitted.

## Delivery priorities

1. Reliable central brain: task understanding, routing, orchestration, truthful state, and safe errors.
2. Evidence engine: web retrieval, source ranking, citations, freshness, contradiction handling, and fact/estimate/unknown labels.
3. Specialist council: parallel research and domain analysis, reconciled into one answer.
4. Public real-time capabilities: broad US market coverage, TASE where entitled, news, weather, maps, routing, and traffic.
5. Voice experience: Hebrew speech input/output, stable assistant persona, interruption handling, and visible listening state.
6. Proactive engine: opt-in briefings and alerts using public sources first.
7. Android/device interface: approval-gated device actions, camera/gesture capabilities only after explicit permissions and security review.
8. Optional personal connectors: last, separate, granular opt-in only.

## Definition of done

A feature is complete only when its implementation, automated tests, authorization behavior, provider entitlement, end-to-end operation, user-visible state, and failure behavior have been verified. Documentation, mock data, a configured API key, or a successful build alone do not prove a live capability.
