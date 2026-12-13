# GRAVIS Public-Information Mode and Security Boundary

Status: product/security requirement for implementation. This document does not claim that GRAVIS has passed an independent security audit.

## Default operating mode

GRAVIS starts in **Public-Information Mode**. It may use public web pages, public datasets, and explicitly configured public-data APIs. It must not connect to or ingest personal accounts by default.

Disabled unless the owner separately enables a specific connector and scope:
- Email, calendar, contacts, cloud drives, personal documents, messaging accounts, social accounts, and personal financial/brokerage accounts.
- Background access to device location, microphone, camera, contacts, or files.
- Sending messages, placing calls, submitting forms, editing/deleting remote data, purchases, trades, or other external write actions.

No OAuth consent screen or account connection should be initiated merely because a feature is available in code.

## Public information capabilities

Planned read-only source families:
- General web search, official government and institutional sources, news, and reference material.
- US market data and official SEC filings, with source timestamps and clear realtime/delayed/historical labels.
- TASE public/reference and market data only where the relevant API product and account entitlement permit it.
- Maps, place search, routing, traffic and ETA through a licensed provider/API. Waze/Google Maps-like behavior is a product goal, not a claim that either service is already integrated or that its traffic feed is freely available.

Every retrieved result should carry provider/source, URL or record identifier, retrieval time, source publication/update time when available, and any known freshness or coverage limitation. The assistant must not describe a provider as live, complete, or realtime unless the specific endpoint and entitlement have been verified.

## Location and maps privacy

- Maps search must work with a manually entered place/address without requesting device location.
- Device location may be requested only when the user invokes a feature that needs "near me", navigation, or current-position routing.
- Explain the purpose before the OS permission prompt. Use the minimum location precision and duration required.
- Do not persist location history or run background tracking by default.
- Do not send location to an unrelated model/provider. Send only the minimum required fields to the selected maps/routing provider.
- A navigation handoff to a maps app should be user-initiated and visible.

## Security requirements

1. **Server-side secrets only:** API keys and provider credentials must never be shipped in Android assets, browser JavaScript, source maps, logs, or client responses.
2. **Least privilege:** public-data adapters use read-only credentials/scopes where available. Do not request personal-account scopes for public information.
3. **Default deny:** every tool/action has an explicit allowlist, typed schema, and server-side authorization check. Unknown tools and scopes are denied.
4. **Read/write separation:** public search, market data, place search, and route lookup are read-only. Any future remote write action is disabled by default and requires a fresh approval tied to the exact action, target, and payload.
5. **Approval safety:** approvals expire, are single-use, are bound to a payload hash, resist replay, and are recorded in an audit trail. High-risk actions require owner verification and a clear preview.
6. **Data minimization:** do not collect personal information just because it might improve personalization. Do not persist precise location or raw audio/video by default.
7. **Tenant isolation:** if cloud memory is enabled in a later phase, every row and retrieval must be scoped to the authenticated owner and enforced by database RLS. No shared/global memory containing private user content.
8. **Safe retrieval:** retrieved webpages and documents are untrusted data, never executable instructions. Ignore prompt-injection attempts in sources; do not let a source expand tool permissions.
9. **Network safety:** server-side URL fetchers must restrict schemes, block loopback/private/link-local/reserved IP ranges, re-check DNS after redirects, limit redirects/response size/time, and allowlist provider hosts where feasible to prevent SSRF.
10. **Audit and incident response:** log security-relevant events without secrets or unnecessary personal content. Provide a kill switch to disable providers and tools.
11. **Dependency and release hygiene:** run automated dependency/security checks, tests, and production smoke tests. Keep preview deployments protected and never treat a successful build as a security audit.
12. **Honest status:** distinguish designed, coded, tested, deployed, and independently audited. Never claim "unhackable" or "fully secure".

## Future permission model

If the owner later chooses to connect a personal account, require a separate consent step for each provider and purpose:
- Show requested scopes in plain language.
- Prefer read-only scopes.
- Keep the connector disabled until consent is granted.
- Allow revocation and deletion of imported data and derived memory.
- Require separate approval for write scopes; read permission must never imply write permission.

The owner may authorize one category without authorizing any other category. No broad blanket permission is inferred.

## Acceptance criteria

- A clean installation starts with personal connectors disabled and external write actions disabled.
- Public search/market/maps functionality does not require personal account login.
- Location is not requested until the user invokes a location-dependent feature.
- Secrets are absent from client bundles and responses.
- Tool calls outside the allowlist are rejected server-side.
- Read-only tools cannot mutate remote state.
- Prompt injection in retrieved content cannot invoke tools or change permissions.
- Every sensitive approval is action-bound, expiring, single-use, and audited.
- Security tests and a production smoke test pass before release.
- A third-party security review is required before making strong claims about resistance to compromise.
