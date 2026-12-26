import { enforceRateLimit } from "../lib/rateLimit.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const writeEnabled = process.env.ELEVENLABS_VOICE_LIBRARY_WRITE_ENABLED === "true";
  if (req.method === "POST" && !writeEnabled) {
    return res.status(403).json({
      code: "OWNER_APPROVAL_REQUIRED",
      error: "Voice library write actions are locked. The owner must enable them on the server first."
    });
  }
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return res.status(503).json({ error: "ElevenLabs API key is not configured" });

  if (req.method === "GET") {
    if (!enforceRateLimit(req, res, { scope: "voice-library", limit: 20, windowMs: 60000 })) return;
    const page = Math.max(0, Math.min(500, Number.parseInt(req.query?.page || "0", 10) || 0));
    const pageSize = Math.max(1, Math.min(50, Number.parseInt(req.query?.page_size || "30", 10) || 30));
    const profile = typeof req.query?.profile === "string" ? req.query.profile : "";
    const baseParams = new URLSearchParams({ page: String(page), page_size: String(pageSize), sort: "trending" });
    for (const key of ["language", "gender", "accent", "age", "search", "category"]) {
      const value = typeof req.query?.[key] === "string" ? req.query[key].trim().slice(0, 80) : "";
      if (value && value !== "all") baseParams.set(key, key === "language" && value.toLowerCase() === "he" ? "Hebrew" : value);
    }
    // Keep the selected language filter during deep-voice discovery. GRAVIS defaults
    // to Hebrew, so deep JARVIS searches must find male voices verified for Hebrew.
    const deepTerms = ["Hebrew", "baritone", "bass", "deep voice", "authoritative"];
    const searches = profile === "deep"
      ? deepTerms.map(term => {
          const p = new URLSearchParams(baseParams);
          p.delete("language");
          p.set("gender", "male");
          p.set("search", term);
          return p;
        })
      : [baseParams];
    try {
      const responses = await Promise.all(searches.map(params => fetch(
        "https://api.elevenlabs.io/v1/shared-voices?" + params.toString(), {
          headers: { "xi-api-key": apiKey, Accept: "application/json" },
          signal: AbortSignal.timeout(15000)
        }
      )));
      const failed = responses.find(response => !response.ok);
      if (failed) {
        console.error("ElevenLabs shared voice search failed:", failed.status);
        const billingRequired = failed.status === 402;
        return res.status(billingRequired ? 402 : 502).json({
          code: billingRequired ? "ELEVENLABS_BILLING_REQUIRED" : "ELEVENLABS_VOICE_LIBRARY_FAILED",
          error: billingRequired
            ? "ElevenLabs requires available credits or an eligible plan for this request."
            : "ElevenLabs public voice library request failed",
          providerStatus: failed.status
        });
      }
      const pages = await Promise.all(responses.map(response => response.json()));
      const byId = new Map();
      for (const data of pages) {
        for (const v of (Array.isArray(data.voices) ? data.voices : [])) {
          if (v.voice_id && v.public_owner_id && !byId.has(v.voice_id)) byId.set(v.voice_id, v);
        }
      }
      const voices = [...byId.values()].map(v => ({
        voiceId: v.voice_id, publicOwnerId: v.public_owner_id, name: v.name || "Unnamed voice",
        gender: v.gender || "", age: v.age || "", accent: v.accent || "", language: v.language || "",
        category: v.category || "", description: typeof v.description === "string" ? v.description.slice(0, 300) : "",
        previewUrl: typeof v.preview_url === "string" ? v.preview_url : "",
        verifiedLanguages: Array.isArray(v.verified_languages) ? v.verified_languages.map(x => ({
          language: x.language || "", modelId: x.model_id || "", accent: x.accent || "", locale: x.locale || ""
        })) : []
      })).filter(v => profile !== "deep" || (
        String(v.gender).toLowerCase() === "male" &&
        v.verifiedLanguages.some(x => String(x.language).toLowerCase() === "he")
      ));
      return res.status(200).json({
        voices,
        hasMore: profile === "deep" ? pages.some(data => Boolean(data.has_more)) : Boolean(pages[0].has_more),
        totalCount: profile === "deep" ? voices.length : Number(pages[0].total_count) || 0, page
      });
    } catch (error) {
      console.error("ElevenLabs shared voice search error:", error.name || "UnknownError");
      return res.status(502).json({ error: "Public voice library is temporarily unavailable" });
    }
  }

  if (req.method === "POST") {
    const action = req.body?.action;
    const DESCRIPTION = "A natural, native Israeli Hebrew-speaking adult male voice, around 40 years old. Very deep, rich resonant low baritone with a warm chest tone, smooth and confident. Calm, intelligent, composed and quietly authoritative, like a sophisticated personal AI assistant. Clear modern Israeli Hebrew pronunciation with authentic local cadence, not an English accent and not translated-sounding. Measured conversational pace, subtle expression, excellent intelligibility. Human, realistic and polished; never robotic, theatrical, exaggerated, breathy, gravelly or announcer-like.";
    const PREVIEW_TEXT = "שלום. אני גרביס, העוזר האישי שלך. המערכת פעילה ומוכנה לפקודה. אני מנתח את המידע, בודק את המקורות ומציג לך תשובה מדויקת וברורה. אם משהו אינו ודאי, אומר זאת במפורש. איך אפשר לעזור לך היום?";

    if (action === "design") {
      if (!enforceRateLimit(req, res, { scope: "voice-design", limit: 3, windowMs: 60000 })) return;
      try {
        const response = await fetch("https://api.elevenlabs.io/v1/text-to-voice/design", {
          method: "POST",
          headers: { "xi-api-key": apiKey, "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            model_id: "eleven_multilingual_ttv_v2", voice_description: DESCRIPTION,
            text: PREVIEW_TEXT, auto_generate_text: false, guidance_scale: 4, quality: 0.8, loudness: 0.35
          }),
          signal: AbortSignal.timeout(60000)
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          console.error("ElevenLabs voice design failed:", response.status);
          if (response.status === 402) return res.status(402).json({
            code: "ELEVENLABS_BILLING_REQUIRED",
            error: "ElevenLabs requires available credits or an eligible plan to generate GRAVIS voice previews."
          });
          return res.status(502).json({ error: "Voice design request failed", providerStatus: response.status });
        }
        const previews = Array.isArray(data.previews) ? data.previews.slice(0, 3).map(item => ({
          generatedVoiceId: item.generated_voice_id, audioBase64: item.audio_base_64,
          mediaType: item.media_type || "audio/mpeg", language: item.language || ""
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
            voice_name: "GRAVIS — Hebrew Deep", voice_description: DESCRIPTION, generated_voice_id: generatedVoiceId,
            labels: { language: "he", gender: "male", use_case: "personal_ai_assistant" }
          }),
          signal: AbortSignal.timeout(30000)
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          console.error("ElevenLabs voice save failed:", response.status);
          if (response.status === 402) return res.status(402).json({
            code: "ELEVENLABS_BILLING_REQUIRED",
            error: "ElevenLabs requires available credits or an eligible plan to save the designed GRAVIS voice."
          });
          return res.status(502).json({ error: "ElevenLabs could not save the designed voice", providerStatus: response.status });
        }
        return res.status(200).json({ voiceId: data.voice_id, name: data.name || "GRAVIS — Hebrew Deep" });
      } catch (error) {
        console.error("ElevenLabs voice save error:", error.name || "UnknownError");
        return res.status(502).json({ error: "Could not save designed voice" });
      }
    }

    if (!enforceRateLimit(req, res, { scope: "voice-library-add", limit: 10, windowMs: 60000 })) return;
    const { voiceId, publicOwnerId, name } = req.body || {};
    if (typeof voiceId !== "string" || !/^[A-Za-z0-9_-]{1,100}$/.test(voiceId) ||
        typeof publicOwnerId !== "string" || !/^[A-Za-z0-9_-]{1,200}$/.test(publicOwnerId)) {
      return res.status(400).json({ error: "Invalid shared voice reference" });
    }
    const newName = typeof name === "string" ? name.trim().slice(0, 100) : "";
    if (!newName) return res.status(400).json({ error: "Voice name is required" });
    try {
      const response = await fetch("https://api.elevenlabs.io/v1/voices/add/" +
        encodeURIComponent(publicOwnerId) + "/" + encodeURIComponent(voiceId), {
        method: "POST",
        headers: { "xi-api-key": apiKey, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ new_name: newName, bookmarked: true }),
        signal: AbortSignal.timeout(15000)
      });
      if (!response.ok) {
        console.error("ElevenLabs shared voice add failed:", response.status);
        return res.status(502).json({ error: "ElevenLabs could not add this voice to your account", providerStatus: response.status });
      }
      const data = await response.json();
      return res.status(200).json({ voiceId: data.voice_id || voiceId, name: newName, added: true });
    } catch (error) {
      console.error("ElevenLabs shared voice add error:", error.name || "UnknownError");
      return res.status(502).json({ error: "Could not add shared voice" });
    }
  }

  res.setHeader("Allow", "GET, POST");
  return res.status(405).json({ error: "Method not allowed" });
}
