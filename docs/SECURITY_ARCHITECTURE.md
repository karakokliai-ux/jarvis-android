# GRAVIS Security Architecture

Status: design baseline; this document does not claim that voice authentication is implemented.

## Goals

- Enroll one owner voice profile on the device.
- Verify the speaker before allowing owner-only commands.
- Treat voice recognition as one signal, never as sufficient proof for high-risk actions.
- Require explicit, one-time approval bound to the exact action and its parameters.
- Keep an auditable record of approvals and denials.

## Enrollment

1. Explain what audio is collected and obtain explicit consent.
2. Capture multiple prompted phrases in a quiet environment.
3. Generate a speaker representation using a dedicated speaker-verification model.
4. Store only the minimum required representation, encrypted with a key protected by Android Keystore.
5. Do not retain raw enrollment recordings by default; provide a reset/re-enrollment path.
6. Require device-owner confirmation before replacing the enrolled profile.

## Verification and replay resistance

- Use a fresh, unpredictable spoken challenge for each sensitive session.
- Check speaker similarity and challenge correctness.
- Reject stale, repeated, incomplete, or low-confidence attempts.
- Treat replay/deepfake detection as risk reduction, not a guarantee.
- Never describe voice matching as impossible to spoof.

## Action authorization

- Classify actions by risk.
- Low-risk actions may use the configured voice policy.
- Sensitive actions require a separate Android BiometricPrompt or another strong device credential check.
- Show/read back the exact action and important parameters.
- Approval is single-use, short-lived, and cryptographically or logically bound to that action.
- Any change to recipient, amount, target, or operation invalidates the approval.

## Audit and privacy

- Record timestamp, action category, decision, and verification outcome.
- Do not log passwords, API keys, raw audio, or unnecessary personal content.
- Protect local records and profile material at rest.
- Provide a clear way to disable voice authorization and erase the enrolled profile.

## Implementation sequence

1. Add a dedicated Security screen and enrollment state machine.
2. Add runtime microphone permission handling and secure enrollment UX.
3. Integrate and evaluate a speaker-verification model; do not ship a placeholder as authentication.
4. Add Android BiometricPrompt for step-up verification.
5. Add action-bound, one-time approval tokens and an audit log.
6. Add tests for replay attempts, wrong speaker, expired approvals, parameter changes, and permission denial.

## Current repository findings

The current app is a small native Android Java activity with a basic chat UI. The manifest currently declares INTERNET only; there is no microphone permission, enrollment flow, speaker model, BiometricPrompt flow, or approval log. The chat activity also points at 127.0.0.1:8080, which addresses the Android device itself rather than a remote cloud API unless a local service is intentionally running on the phone.
