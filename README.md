# GRAVIS AI / JARVIS

Hebrew-first personal assistant with a Vercel-hosted web interface and an Android WebView shell.

## Verified architecture and current status

### Working / implemented
- Vercel server-side chat endpoint using Groq. Client-supplied system messages are discarded; the server owns the assistant policy.
- Official Bank of Israel representative USD/ILS and EUR/ILS rates via `/api/market`. The chat endpoint attempts to fetch these rates when the latest user message asks about exchange rates. These are representative rates, not live trading quotes.
- Optional Finnhub integration for general market news and US stock quotes via `/api/finance`; the chat endpoint can include those snapshots when the user explicitly asks. It remains inactive until `FINNHUB_API_KEY` is configured. Israeli TASE live data is not connected.
- Seven specialist roles plus a coordinator through `POST /api/agents`. This is an on-demand workflow exposed in the agent-council UI, not a continuously running background team.
- Android launcher is `WebShellActivity`, loading the production web app in a restricted WebView.
- Android native Hebrew speech recognition and device text-to-speech bridge.
- Android `BiometricPrompt` using strong biometrics or device credential for a one-time, action-description-bound approval request.
- Allowlisted app launching (Phone, Messages, WhatsApp, Calendar, Maps, Settings) after successful biometric/device-credential approval and audit pre-write.
- Biometric-gated Android intents to open the phone dialer with a validated number, open an SMS composer with a validated recipient/body, and open a calendar event draft with a title. These actions only open Android's own review screen; they do not place calls, send messages, or save events automatically.
- Strict input validation for phone numbers, SMS body length, and calendar titles, with unit tests.
- Encrypted local Android approval audit events using Android Keystore and AES-GCM.
- Browser chat history and task list are persisted locally in browser storage. A local clear-history control is available.
- Supabase Auth and per-user cloud-sync endpoints are scaffolded: `/api/auth` and `/api/sync`. The RLS migration is in `supabase/migrations/001_gravis_user_state.sql`. Cloud sync remains inactive until a Supabase project is connected, the migration is applied, and `SUPABASE_URL` plus `SUPABASE_ANON_KEY` are configured in Vercel.

### Not implemented / blocked
- No Supabase project is currently connected. The account and sync code is prepared, but conversations, tasks and profile data do not synchronize between devices until Supabase setup is completed.
- No direct call placement, automatic SMS/WhatsApp sending, or automatic calendar saving/editing. The new approved Android intents only open the system dialer, SMS composer, or calendar draft screen for the user to review and complete.
- No enrolled speaker identity verification, anti-replay or synthetic-voice detection.
- Explicit in-chat commands such as `הפעל את מועצת שבעת הסוכנים ובדוק...` route to the seven-agent endpoint; ordinary chat messages do not trigger the council.
- No always-listening wake word or clap activation.
- No live market-news feed or live stock-price provider. The current finance feed is limited to official Bank of Israel representative FX rates.
- ElevenLabs cloud TTS is unavailable until both `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` are configured. Android device TTS is the fallback.
- Gesture controls are currently browser-panel pointer gestures; they are not camera-based hand tracking.

## Important endpoints

- `POST /api/chat` — central chat
- `POST /api/agents` — on-demand seven-agent council
- `GET /api/market` — Bank of Israel representative FX rates
- `GET /api/finance?type=news&category=general` — optional Finnhub market news
- `GET /api/finance?type=quote&symbol=AAPL` — optional Finnhub stock quote
- `GET /api/health` — server/provider health and cloud-memory configuration status
- `GET /api/auth`, `POST /api/auth` — account status, signup, login and logout
- `GET /api/sync`, `PUT /api/sync` — authenticated per-user cloud memory
- `POST /api/tts` — optional ElevenLabs TTS
- `GET /api/voices` — optional ElevenLabs voice discovery

## Production

- Web app: https://jarvis-android-cyan.vercel.app
- Source: https://github.com/karakokliai-ux/jarvis-android

## Build and release

The `.github/workflows/android.yml` workflow validates JavaScript syntax, runs Android unit tests, builds a debug APK, uploads it as an artifact, and publishes it as a GitHub release on pushes to `main`.

Always check the workflow run and release asset before telling the user an APK is ready.


## Environment variables

Configure these in Vercel Project Settings → Environment Variables. Never commit secret values to GitHub.

- `GROQ_API_KEY` — required for central chat.
- `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` — optional cloud voice output.
- `FINNHUB_API_KEY` — optional global market news and US stock quote data.
- `SUPABASE_URL` and `SUPABASE_ANON_KEY` — required to activate account login and cloud memory. Apply the SQL migration before enabling sync.

The Supabase sync uses HttpOnly session cookies, authenticated user tokens, row-level security, and an atomic database function to detect concurrent edits. It does not use the Supabase service-role key.


## Voice approval gate (in progress)
- Android approval requests now require a fresh random Hebrew spoken challenge followed by Android BiometricPrompt / device credential.
- The spoken challenge is an explicit-intent/liveness friction step only. It is NOT speaker identity verification and is not claimed to defeat replay or synthetic voice. Owner identity still depends on Android's protected biometric/device credential prompt.
- Approval fails closed if microphone permission is denied, speech recognition is unavailable, the phrase does not match, or biometric approval fails.
- Dedicated enrolled speaker verification and robust anti-replay / synthetic-voice detection remain unimplemented and require a vetted on-device or server-side speaker-verification model with privacy and threat-model review.
