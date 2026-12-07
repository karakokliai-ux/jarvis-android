# GRAVIS security implementation status

Last reviewed: 2026-12-07

## Implemented in the Android application

- `WebShellActivity` requests Android system authentication with `BIOMETRIC_STRONG` or `DEVICE_CREDENTIAL` before the supported external intents are launched.
- The approval request is bound to an action ID and its displayed description, expires after 60 seconds, and is consumed once.
- Every consume attempt burns the request, including an expired request, an action/description mismatch, or an incorrect confirmation value.
- The approval gate is synchronized and in-memory only. Pending requests are cleared when the activity is destroyed.
- Approval events are written through `ApprovalAuditLog`, which uses Android Keystore and AES/GCM. The action is not launched if the required approval/audit writes fail.
- If the biometric prompt cannot be started, the pending request is cancelled, an audit event is attempted, and the action is rejected.
- The WebView bridge restricts app launches to an allowlist. Phone, SMS and calendar requests open system UI drafts; SMS is not sent automatically and calendar events are not saved automatically.
- Unit tests cover one-time use, action binding, description binding, incorrect confirmation, expiry, cancellation, pending-request limits, clearing, and timestamp overflow.

## Explicit limitations

- No owner-specific voice enrollment or speaker verification is implemented.
- No liveness, anti-replay, or synthetic-voice detection is implemented. A voice phrase must never be treated as proof of identity.
- Android device authentication proves that the device's configured authentication method was satisfied; it does not independently identify a particular voice speaker.
- Approval requests are in memory and do not survive process death.
- The general-purpose `requestSensitiveApproval` bridge records approval but intentionally performs no external action. Only the separately implemented allowlisted Android intent adapters launch their corresponding system UI.
- SMS sending, placing calls, saving calendar events, payments, file deletion, and other high-impact actions are not implemented.
- Audit logging is local to the device; it is not a remote tamper-proof audit service.

## Next security milestones

1. Add an explicit native confirmation screen that shows the exact target, content, and consequences before the biometric prompt.
2. Bind each supported action to a canonical immutable payload and revalidate the payload immediately before launch.
3. Add owner voice enrollment only as a secondary signal, with a separate device-authentication step for sensitive actions.
4. Evaluate a maintained liveness/anti-spoofing solution before claiming protection against recordings or synthetic speech.
5. Add Android instrumentation tests for biometric success, cancellation, unavailable authenticators, prompt-start failure, audit failure, and actual intent behavior.
6. Keep all new action adapters disabled until their confirmation, audit, and test requirements are met.

## Build verification

GitHub Actions runs are triggered for the commits that modify the approval gate, its tests, and the Android prompt failure path. Their final status must be checked before treating this phase as build-verified.
