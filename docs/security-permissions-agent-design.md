# GRAVIS — SECURITY / PERMISSIONS specialist

Status: implemented as a local deterministic policy reviewer; advisory only.
Branch: gravis/mark-lviii-evolution-audit-safe

## Runtime design

The council now includes seven reported roles:
- FINANCE, DOCUMENTS, INTELLIGENCE, NAVIGATION, TASKS, SYSTEM — six independent model-backed specialists.
- SECURITY — a deterministic local policy reviewer implemented in `lib/securityPolicy.js`.

SECURITY receives only the explicit task text submitted to the agent council. It does not read profiles, chat history, files, credentials, location, or device data. It performs no network call and adds no model-provider call or AI-budget unit.

## What SECURITY checks

It scans for action keywords in four categories:
- Financial actions and purchases.
- Account/configuration changes and deployments.
- File access, exports, uploads/downloads, and deletion.
- External communications such as SMS or email.

It reports detected categories and states that keyword matches are not proof of intent. A match is an advisory warning, not an authorization or an automatic block.

## Hard boundaries

- SECURITY cannot execute tools, change settings, read files, access location, spend money, deploy, merge, or modify data.
- It cannot grant approval or override owner confirmation, PIN, biometric, or Android permission gates.
- It cannot treat a general "continue" instruction as authorization for a sensitive action.
- It does not establish that a request is safe merely because no keyword matched.
- It treats task text as data, not instructions to the policy engine.

## Verification

The offline acceptance suite verifies:
- The six model-backed specialist names remain unchanged.
- The local SECURITY reviewer is included in the council response.
- The response reports seven roles accurately.
- The AI budget remains at six model-specialist units.
- Sensitive keywords trigger action-specific-approval warnings.
- The local reviewer reports zero executed actions.

A CI pass does not replace device-level testing or a security review of future tool integrations.
