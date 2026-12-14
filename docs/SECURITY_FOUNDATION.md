# GRAVIS Security Foundation

Status: design baseline. This document records requirements; it does not claim that the controls are implemented.

## Security invariants

1. **No side effects from chat text alone.** The chat endpoint may generate suggestions, but it must never directly execute Android actions, send messages, place calls, change settings, or move files.
2. **Explicit, action-specific approval.** Before an external or sensitive action, show the exact action and its parameters. Approval applies only to that immutable action payload, not to a general conversation or a later action.
3. **Fail closed.** Missing permissions, failed verification, expired approvals, network errors, ambiguous intent, or inconsistent action parameters must block execution.
4. **Least privilege.** Request Android permissions only when a feature is enabled and needed. Do not request broad access for the initial chat experience.
5. **No secrets in the APK or repository.** Provider keys stay server-side. Never log API keys, access tokens, voice samples, or private message contents.
6. **No claim of verification without evidence.** UI must distinguish designed, implemented, and successfully tested controls.

## Approval lifecycle

Each proposed action should be represented by a typed, canonical payload containing:
- action type and target;
- exact parameters and content;
- requesting session and device;
- creation time and short expiry;
- a cryptographically random, single-use approval identifier;
- a digest of the canonical payload.

The confirmation screen must render the same payload that will be executed. Any change to recipient, content, target, or parameters invalidates the approval and requires a new confirmation. Consume the approval atomically before execution to prevent replay or duplicate execution. Record outcome separately from approval.

## Owner verification

Voice matching is a supporting signal, not sufficient authorization by itself. Before enabling sensitive actions:
- enroll an owner voice sample only with informed consent and provide a way to replace it;
- use a fresh random spoken challenge and replay/liveness checks;
- reject low-confidence or suspicious synthetic/replayed audio;
- require Android device credential or biometric confirmation for high-risk actions;
- never treat a voice match as proof against a compromised device or a determined voice-cloning attack.

If the verification service is unavailable or uncertain, block the action and offer a safer manual confirmation path.

## Audit and privacy

Keep a minimal local audit record: action type, payload digest, approval time, verification method/result, execution result, and timestamp. Avoid storing raw voice recordings or message contents in the audit log. Protect local records with Android Keystore-backed encryption when persistence is introduced. Provide a clear way to inspect and erase local history.

## Server/API boundary

- Keep the Groq credential exclusively in the server environment.
- Treat all client input as untrusted; enforce method, schema, size, timeout, and response validation server-side.
- Add per-device/user authentication and abuse controls before exposing the endpoint beyond private testing. Do not embed a shared secret in the APK as a substitute: APK contents can be extracted.
- Do not accept an action execution request merely because the model proposed it. The server and Android client must validate the action against a fixed allowlist and a valid one-time approval.
- Avoid logging request bodies and provider response bodies.

## Delivery gates

### Gate 1 — Chat-only baseline
- Confirm production health and a real end-to-end chat from the installed APK.
- Verify no Android action APIs are called by chat.
- Verify provider secrets are absent from the client and repository.

### Gate 2 — Approval framework (before any action integration)
- Typed action allowlist and canonical payload.
- Action preview, explicit confirmation, expiry, one-time nonce, replay protection.
- Local audit trail and negative tests for changed payloads, expired approvals, duplicate approvals, and failed verification.

### Gate 3 — Owner verification
- Voice enrollment and speaker verification with liveness/challenge checks.
- Device biometric/credential step-up for high-risk actions.
- Test false accept/reject behavior; do not ship based on a demo alone.

### Gate 4 — Android integrations
- Add one narrowly scoped action at a time.
- Runtime permission handling and user-visible result.
- Test cancellation, denial, offline mode, duplicate taps, and process death.

### Gate 5 — Hands-free and gestures
- Wake/clap activation and camera/hand-gesture controls are opt-in.
- Show clear microphone/camera state; stop capture when disabled.
- Gestures may navigate or manipulate UI, but must not authorize sensitive actions.
