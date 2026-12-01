# GRAVIS safety foundation

## Implemented in this phase
- An in-memory, action-bound approval gate (ApprovalGate).
- Approval requests expire after 60 seconds.
- Approval requires the exact Hebrew confirmation phrase מאשר.
- A request can be consumed only once; unknown, expired, or mismatched requests fail closed.

## Explicit limitations
- This class is not yet wired to Android actions.
- It does not authenticate the speaker or prove that the device owner is present.
- It does not provide anti-replay or synthetic-voice detection.
- Pending approvals are in memory only and are lost when the process exits.
- No call, SMS, calendar, payment, file, or other Android action is implemented by this class.

## Required next security milestones
1. Add a confirmation UI that shows the exact action, target, and consequences.
2. Bind each approval to an immutable action payload and verify it again at execution.
3. Add owner authentication and step-up verification for high-risk actions.
4. Add replay-resistant audit logging without storing raw voice recordings.
5. Add automated tests for expiry, cancellation, wrong phrase, replay, and one-time consumption.
6. Keep all action adapters disabled until the above checks are complete.
