# GRAVIS voice approval and action security

## Current verified implementation

- Android `WebShellActivity` exposes a JavaScript bridge for sensitive approval requests and allowlisted Android intents.
- Each approval is bound to an action ID and a human-readable description in `ApprovalGate`.
- The Android system `BiometricPrompt` requires strong biometrics or the device credential, with confirmation enabled.
- The approval is one-time and expires according to `ApprovalGate`; the native encrypted audit log must be written before an approved intent is launched.
- App launching, dialing, SMS composition, and calendar drafts are opened only after native approval. SMS is not sent and calendar events are not saved automatically.
- A spoken phrase recognized by Android is currently ordinary speech input. It is not speaker identity verification and must never be treated as proof that the owner spoke.

## Required security invariant

**Voice recognition may request an approval, but must not grant an approval.** A transcript such as "מאשר" is forgeable by replay, another speaker, or synthetic speech. For any sensitive device action, require the Android system biometric/device-credential confirmation bound to the exact action description. Fail closed if the prompt is cancelled, the approval expires, the audit write fails, or the action cannot be validated.

## Approval lifecycle

1. Create a cryptographically unpredictable, single-use action ID on the native side.
2. Validate the requested action against a strict allowlist and validate all arguments.
3. Show the exact action and destination to the user in the native confirmation prompt.
4. Require Android strong biometric or device credential. Do not accept a web-only button or voice transcript as a substitute.
5. Consume the pending approval once, with a short expiry; reject replay, duplicate IDs, mismatched descriptions, and concurrent approvals.
6. Persist an encrypted audit event before launching the approved Android intent. If persistence fails, do not launch.
7. Record success or failure after the intent launch attempt. Do not claim that an SMS was sent or a calendar event saved when only a composer/draft was opened.

## Speaker verification: not yet implemented

A future owner-voice feature must be a separate, optional risk signal, not a replacement for Android authentication. It requires explicit enrollment, liveness and replay defenses, a vetted speaker-verification service or on-device model, secure template storage, threshold calibration, and a fallback path. Do not store raw enrollment audio unless the user explicitly opts in. Never claim anti-spoofing or owner-only voice authorization until those checks are implemented and tested.

## Manual acceptance tests

- Approve an allowlisted action: the matching native prompt appears, the action description is correct, and the action opens only after successful authentication and audit persistence.
- Cancel or fail authentication: no action opens.
- Trigger two approvals at once: the second is rejected.
- Reuse an action ID, change its description, or wait past expiry: approval is rejected.
- Simulate audit storage failure: action is not launched.
- Request an unknown package, malformed phone number, oversized SMS body, or invalid calendar title: request is rejected.
- Say or play a recorded "מאשר" without completing Android authentication: no sensitive action is authorized.

## Release gate

Do not describe GRAVIS as having voice biometrics, speaker enrollment, anti-replay protection, synthetic-voice detection, or continuous background listening until those capabilities exist in code and pass dedicated tests.
