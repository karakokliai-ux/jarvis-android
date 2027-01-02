# APK release diagnosis (2027-01-02)

Checked through the public GitHub Actions API (read-only, no connector):

- Latest `main` runs of `Build JARVIS APK` (`.github/workflows/android.yml`)
  **succeed**, including the runs for `222ed3b` (#176) and `737619c` (#177)
  on 2027-01-02, and the earlier `9b6e042` run on 2026-12-28.
- In each of those runs the step **"Publish installable APK release" is
  `skipped`**, and the only artifact is **`GRAVIS-APK-DEBUG-ONLY`**.
- Latest published release is still **`gravis-apk-579`** (2026-12-26).

## Cause

The workflow publishes a release only when
`GRAVIS_SIGNING_CONFIGURED == 'true'`, which requires the repository signing
secrets (`ANDROID_RELEASE_KEYSTORE_BASE64` and friends). With the base64
secret absent/empty, the prepare step warns, sets
`GRAVIS_SIGNING_CONFIGURED=false`, the APK is debug-signed, uploaded as a
debug-only artifact, and publishing is skipped. This is fail-closed by
design: a debug-signed APK must never be published as a release, and a new
signing key would break in-place upgrades for installed users.

## Fix (owner-only, not in the code batch)

Restore/configure the original persistent signing secrets in the GitHub
repository settings (names only here; never commit values). No workflow
change is needed for publishing once the secrets exist. Workflow file
changes also cannot be pushed through the current GitHub integration
(no workflows permission), so any future workflow edit must be documented
separately from code batches.
