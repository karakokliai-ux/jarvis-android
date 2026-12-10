# GRAVIS security implementation status

Last reviewed: 2026-12-09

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

1. Bind each supported action to a canonical immutable payload and revalidate the payload immediately before launch.
2. Add owner voice enrollment only as a secondary signal, with a separate device-authentication step for sensitive actions.
3. Evaluate a maintained liveness/anti-spoofing solution before claiming protection against recordings or synthetic speech.
4. Add Android instrumentation tests for biometric success, cancellation, unavailable authenticators, prompt-start failure, audit failure, and actual intent behavior.
5. Keep all new action adapters disabled until their confirmation, audit, and test requirements are met.

## Build verification

- 2026-12-09: PR #22 adds a native pre-authentication review dialog. The user can inspect the action description and cancel before device authentication; cancellation invalidates the pending one-time request and records an audit outcome.
- GitHub Actions run 48364357210 completed successfully: JavaScript syntax validation, Android unit tests, debug APK build, and artifact upload all passed.
- The resulting `JARVIS-APK` artifact belongs to the PR branch and is a debug APK. It is not a signed production release and has not been installed or device-tested.
- Vercel preview deployment for the branch completed successfully. Production was not changed.
