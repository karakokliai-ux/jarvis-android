import { enforceRateLimit } from "../lib/rateLimit.js";
import voiceLibraryHandler from "../lib/voiceLibrary.js";

export default async function handler(req, res) {
  // Preserve /api/voice-library through a rewrite while keeping one Vercel function.
  if (req.query?.library === "1") return voiceLibraryHandler(req, res);
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  res.setHeader("Cache-Control", "no-store");
  if (!enforceRateLimit(req, res, { scope: "voices", limit: 12, windowMs: 60000 })) return;

  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ code: "ELEVENLABS_KEY_MISSING", error: "ElevenLabs API key is not configured" });
  }

  const search = typeof req.query?.search === "string"
    ? req.query.search.trim().slice(0, 80)
    : "";

  try {
    const url = new URL("https://api.elevenlabs.io/v2/voices");
    url.searchParams.set("page_size", "50");
    if (search) url.searchParams.set("search", search);
    const pageToken = typeof req.query?.page_token === "string"
      ? req.query.page_token.trim().slice(0, 500)
      : "";
    if (pageToken) url.searchParams.set("next_page_token", pageToken);

    const response = await fetch(url, {
      method: "GET",
      headers: { "xi-api-key": apiKey, Accept: "application/json" },
      signal: AbortSignal.timeout(12000)
    });

    if (!response.ok) {
      const providerBody = await response.text().catch(() => "");
      let providerCode = "";
      try {
        const providerError = JSON.parse(providerBody);
        providerCode = typeof providerError?.detail?.code === "string"
          ? providerError.detail.code.slice(0, 80)
          : "";
      } catch {
        // Keep provider diagnostics generic when its error body is not JSON.
      }
      // Never log request headers or API credentials.
      console.error("ElevenLabs voice discovery failed:", response.status, providerCode || "provider_error");
      return res.status(502).json({
        code: "ELEVENLABS_VOICE_DISCOVERY_FAILED",
        error: "ElevenLabs rejected the voice-library request",
        providerStatus: response.status,
        providerCode
      });
    }

    const data = await response.json();
    const voices = Array.isArray(data.voices) ? data.voices : [];

    return res.status(200).json({
      voices: voices.map(voice => ({
        voiceId: typeof voice.voice_id === "string" ? voice.voice_id : "",
        name: typeof voice.name === "string" ? voice.name : "Unnamed voice",
        category: typeof voice.category === "string" ? voice.category : "",
        labels: voice.labels && typeof voice.labels === "object" ? voice.labels : {},
        description: typeof voice.description === "string" ? voice.description.slice(0, 240) : "",
        previewUrl: typeof voice.preview_url === "string" ? voice.preview_url : ""
      })).filter(voice => voice.voiceId),
      hasMore: Boolean(data.has_more),
      nextPageToken: typeof data.next_page_token === "string" ? data.next_page_token : null
    });
  } catch (error) {
    console.error("ElevenLabs voice discovery error:", error.name || "UnknownError");
    return res.status(502).json({
      code: error.name === "TimeoutError" || error.name === "AbortError"
        ? "ELEVENLABS_VOICE_DISCOVERY_TIMEOUT"
        : "ELEVENLABS_VOICE_DISCOVERY_UNAVAILABLE",
      error: "Voice discovery request failed"
    });
  }
}
