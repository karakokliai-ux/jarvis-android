import { enforceRateLimit } from "../lib/rateLimit.js";

const DESCRIPTION = "A natural, native Israeli Hebrew-speaking adult male voice, around 40 years old. Very deep, rich resonant low baritone with a warm chest tone, smooth and confident. Calm, intelligent, composed and quietly authoritative, like a sophisticated personal AI assistant. Clear modern Israeli Hebrew pronunciation with authentic local cadence, not an English accent and not translated-sounding. Measured conversational pace, subtle expression, excellent intelligibility. Human, realistic and polished; never robotic, theatrical, exaggerated, breathy, gravelly or announcer-like.";
const PREVIEW_TEXT = "שלום. אני גרביס, העוזר האישי שלך. המערכת פעילה ומוכנה לפקודה. אני מנתח את המידע, בודק את המקורות ומציג לך תשובה מדויקת וברורה. אם משהו אינו ודאי, אומר זאת במפורש. איך אפשר לעזור לך היום?";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return res.status(503).json({ error: "ElevenLabs API key is not configured" });
  const action = req.body?.action;
  if (action === "design") {
    if (!enforceRateLimit(req, res, { scope: "voice-design", limit: 3, windowMs: 60000 })) return;
    try {
      const response = await fetch("https://api.elevenlabs.io/v1/text-to-voice/design", {
        method: "POST",
        headers: { "xi-api-key": apiKey, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          model_id: "eleven_multilingual_ttv_v2",
          voice_description: DESCRIPTION,
          text: PREVIEW_TEXT,
          auto_generate_text: false,
          guidance_scale: 4,
          quality: 0.8,
          loudness: 0.35
        }),
        signal: AbortSignal.timeout(60000)
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        console.error("ElevenLabs voice design failed:", response.status);
        return res.status(502).json({ error: "Voice design request failed", providerStatus: response.status });
      }
      const previews = Array.isArray(data.previews) ? data.previews.slice(0, 3).map(item => ({
        generatedVoiceId: item.generated_voice_id,
        audioBase64: item.audio_base_64,
        mediaType: item.media_type || "audio/mpeg",
        language: item.language || ""
      })).filter(item => item.generatedVoiceId && item.audioBase64) : [];
      return res.status(200).json({ previews, text: data.text || PREVIEW_TEXT });
    } catch (error) {
      console.error("ElevenLabs voice design error:", error.name || "UnknownError");
      return res.status(502).json({ error: "Voice design is temporarily unavailable" });
    }
  }
  if (action === "create") {
    if (!enforceRateLimit(req, res, { scope: "voice-design-save", limit: 5, windowMs: 60000 })) return;
    const generatedVoiceId = req.body?.generatedVoiceId;
    if (typeof generatedVoiceId !== "string" || !/^[A-Za-z0-9_-]{1,100}$/.test(generatedVoiceId)) {
      return res.status(400).json({ error: "Invalid generated voice reference" });
    }
    try {
      const response = await fetch("https://api.elevenlabs.io/v1/text-to-voice", {
        method: "POST",
        headers: { "xi-api-key": apiKey, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          voice_name: "GRAVIS — Hebrew Deep",
          voice_description: DESCRIPTION,
          generated_voice_id: generatedVoiceId,
          labels: { language: "he", gender: "male", use_case: "personal_ai_assistant" }
        }),
        signal: AbortSignal.timeout(30000)
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        console.error("ElevenLabs voice save failed:", response.status);
        return res.status(502).json({ error: "ElevenLabs could not save the designed voice", providerStatus: response.status });
      }
      return res.status(200).json({ voiceId: data.voice_id, name: data.name || "GRAVIS — Hebrew Deep" });
    } catch (error) {
      console.error("ElevenLabs voice save error:", error.name || "UnknownError");
      return res.status(502).json({ error: "Could not save designed voice" });
    }
  }
  return res.status(400).json({ error: "Unsupported action" });
}