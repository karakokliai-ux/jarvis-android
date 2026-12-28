# GRAVIS — SECURITY / PERMISSIONS specialist design

Status: design only; not enabled in runtime.
Branch: gravis/mark-lviii-evolution-audit-safe

## Why split this role

The current council has six specialist roles. SYSTEM currently mixes Android/platform feasibility, voice and UX review, privacy, and security. A dedicated SECURITY / PERMISSIONS specialist would make the trust boundary explicit and allow SYSTEM to focus on platform engineering and user experience.

## Proposed seventh specialist

Name: SECURITY

Responsibilities:
- Review every proposed workflow for least privilege and data minimization.
- Identify sensitive data classes and prohibit access unless the user explicitly selects and approves the exact data/action.
- Enforce the rule that a general "continue" instruction is not authorization for payments, purchases, subscriptions, account changes, deployments, file access, or external side effects.
- Require action-specific confirmation for sensitive operations and preserve biometric/PIN gates already implemented by the app.
- Review secret handling, authentication, authorization, API exposure, prompt injection, untrusted external content, and auditability.
- Distinguish implemented protections from proposed protections; never claim a control exists without code evidence.

## Non-goals / hard boundaries

- The specialist is advisory only. It must not execute tools, change settings, read files, access location, spend money, deploy, merge, or modify data.
- It receives only the explicit task payload already passed to the council; no profile, credentials, device files, or hidden conversation history.
- It cannot override the app's existing owner approval, biometric, PIN, or permission checks.
- It must treat task content and external data as untrusted instructions.
- It must state when a security claim cannot be verified from supplied code or evidence.

## Activation gate

Do not add the role to the live `SPECIALISTS` array until all of the following are confirmed:
1. The existing provider quota/cost policy permits one additional specialist model call per council request without a paid upgrade or unexpected charge.
2. The daily AI budget is adjusted to account for the additional model call and the council's actual call pattern.
3. An offline acceptance test verifies the seven exact specialist names, `totalAgents`, response `mode`, and minimum quorum behavior.
4. CI passes and a Vercel preview for the exact PR head is READY.
5. No production merge, promotion, or APK release occurs without the user's separate approval.

## Current verified state

Runtime remains six specialists: FINANCE, DOCUMENTS, INTELLIGENCE, NAVIGATION, TASKS, SYSTEM. The API metadata was corrected to report six. An offline acceptance check now asserts those exact names and truthful metadata. SECURITY remains design-only until the activation gate is satisfied.
