import { enforceRateLimit } from "../lib/rateLimit.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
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
        return res.status(502).json({ error: "ElevenLabs public voice library request failed", providerStatus: failed.status });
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
