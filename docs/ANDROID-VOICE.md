# GRAVIS Android voice fallback

The hosted interface attempts ElevenLabs first when both server variables are configured:
- `ELEVENLABS_API_KEY`
- `ELEVENLABS_VOICE_ID`

If the cloud voice is unavailable, the Android WebView bridge uses the platform
`TextToSpeech` engine with the Hebrew locale (`he-IL`). If Android TTS is not
ready or does not support Hebrew, the page falls back to the browser's
`speechSynthesis` API.

The native bridge only speaks supplied text. It does not authorize or execute
device actions.

## Device verification

1. Install the APK produced by the Android workflow.
2. Open GRAVIS and send a short Hebrew message.
3. Confirm that a spoken response is heard.
4. Disable network access briefly and verify that the app reports the connection
   problem instead of claiming that cloud AI is available.
5. Restore network access and repeat the voice test.

A successful CI build verifies compilation and unit tests; it does not replace
the on-device audio test.
