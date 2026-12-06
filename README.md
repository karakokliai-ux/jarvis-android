# GRAVIS AI / JARVIS

Hebrew-first personal assistant with a Vercel-hosted web interface and an Android WebView shell.

## Verified architecture and current status

### Working / implemented
- Vercel server-side chat endpoint using Groq. Client-supplied system messages are discarded; the server owns the assistant policy.
- Official Bank of Israel representative USD/ILS and EUR/ILS rates via `/api/market`. The chat endpoint attempts to fetch these rates when the latest user message asks about exchange rates. These are representative rates, not live trading quotes.
- Seven specialist roles plus a coordinator through `POST /api/agents`. This is an on-demand workflow exposed in the agent-council UI, not a continuously running background team.
- Android launcher is `WebShellActivity`, loading the production web app in a restricted WebView.
- Android native Hebrew speech recognition and device text-to-speech bridge.
- Android `BiometricPrompt` using strong biometrics or device credential for a one-time, action-description-bound approval request.
- Encrypted local Android approval audit events using Android Keystore and AES-GCM.
- Browser chat history and task list are persisted locally in browser storage. A local clear-history control is available. This is not cloud sync.

### Not implemented / blocked
- No user account system or cloud database is currently connected. Conversations, tasks and profile data do not synchronize between devices.
- The biometric approval flow is a confirmation test only. It does not execute SMS, calls, app launches, calendar changes or other Android actions.
- No enrolled speaker identity verification, anti-replay or synthetic-voice detection.
- No always-listening wake word or clap activation.
- No live market-news feed or live stock-price provider. The current finance feed is limited to official Bank of Israel representative FX rates.
- ElevenLabs cloud TTS is unavailable until both `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` are configured. Android device TTS is the fallback.
- Gesture controls are currently browser-panel pointer gestures; they are not camera-based hand tracking.

## Important endpoints

- `POST /api/chat` — central chat
- `POST /api/agents` — on-demand seven-agent council
- `GET /api/market` — Bank of Israel representative FX rates
- `GET /api/health` — server/provider health
- `POST /api/tts` — optional ElevenLabs TTS
- `GET /api/voices` — optional ElevenLabs voice discovery

## Production

- Web app: https://jarvis-android-cyan.vercel.app
- Source: https://github.com/karakokliai-ux/jarvis-android

## Build and release

The `.github/workflows/android.yml` workflow validates JavaScript syntax, runs Android unit tests, builds a debug APK, uploads it as an artifact, and publishes it as a GitHub release on pushes to `main`.

Always check the workflow run and release asset before telling the user an APK is ready.
