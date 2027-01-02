import { enforceRateLimit } from "../lib/rateLimit.js";
import { enforceOwnerGate } from "../lib/ownerAuth.js";

function cleanTextForSpeech(input) {
  let text = String(input ?? "");
  text = text.replace(/```[\s\S]*?```/g, " ");
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1");
  text = text.replace(/\[([^\]]+)\]\((?:https?:\/\/|mailto:)[^)]*\)/g, "$1");
  text = text.replace(/`([^`]+)`/g, "$1");
  text = text.replace(/^\s{0,3}#{1,6}\s+/gm, "");
  text = text.replace(/^\s*>+\s?/gm, "");
  text = text.replace(/^\s*(?:[-+*]\s+|\d+[.)]\s+)/gm, "");
  text = text.replace(/\*{1,3}([^*]+?)\*{1,3}/g, "$1");
  text = text.replace(/_{1,3}([^_]+?)_{1,3}/g, "$1");
  text = text.replace(/~~([^~]+?)~~/g, "$1");
  text = text.replace(/^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/gm, " ");
  text = text.replace(/[|*_~]{1,3}/g, " ");
  text = text.replace(/<[^>]*>/g, " ");
  text = text.replace(/https?:\/\/\S+/g, " ");
  return text.replace(/[\t ]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

const MAX_TEXT_CHARS = 3000;

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  res.setHeader("Cache-Control", "no-store");
  if (!enforceRateLimit(req, res, { scope: "tts", limit: 12, windowMs: 60000 })) return;
  // Paid cloud TTS: covered by the safe-off owner gate (no-op until enabled).
  if (!enforceOwnerGate(req, res)) return;

  // Cloud TTS is opt-in only. Do not consume third-party credits unless the owner
  // explicitly enables this server-side feature after approving its usage.
  if (process.env.ELEVENLABS_TTS_ENABLED !== "true") {
    return res.status(503).json({
      code: "CLOUD_TTS_DISABLED",
      error: "Cloud voice generation is disabled until explicitly approved."
    });
  }

  const apiKey = process.env.ELEVENLABS_API_KEY;
  const configuredVoiceId = process.env.ELEVENLABS_VOICE_ID;
  // Temporary Hebrew-capable default: Brian is featured by ElevenLabs on its Hebrew TTS page.
  const defaultHebrewVoiceId = "nPczCjzI2devNBz1zQrb";
  const requestedVoiceId = req.body?.voiceId;
  if (requestedVoiceId !== undefined &&
      (typeof requestedVoiceId !== "string" || !/^[A-Za-z0-9_-]{1,100}$/.test(requestedVoiceId))) {
    return res.status(400).json({ error: "voiceId is invalid" });
  }
  const voiceId = requestedVoiceId || configuredVoiceId || defaultHebrewVoiceId;
  if (!apiKey) {
    return res.status(503).json({
      code: "ELEVENLABS_KEY_MISSING",
      error: "ElevenLabs API key is not configured"
    });
  }
  if (!voiceId) {
    return res.status(503).json({
      code: "VOICE_NOT_CONFIGURED",
      error: "ElevenLabs voice is not configured"
    });
  }

  const rawText = req.body?.text;
  if (typeof rawText !== "string" || !rawText.trim() || rawText.length > MAX_TEXT_CHARS) {
    return res.status(400).json({ error: "text must be a non-empty string (maximum 3000 characters)" });
  }
  const text = cleanTextForSpeech(rawText);
  if (!text) return res.status(400).json({ error: "No speakable text remains after cleanup" });

  try {
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          "Accept": "audio/mpeg"
        },
        body: JSON.stringify({
          text,
          model_id: "eleven_v3",
          language_code: "he",
          voice_settings: {
            stability: 0.58,
            similarity_boost: 0.82,
            style: 0.18,
            use_speaker_boost: true
          }
        }),
        signal: AbortSignal.timeout(45000)
      }
    );

    if (!response.ok) {
      console.error("ElevenLabs TTS request failed:", response.status);
      if (response.status === 402) {
        return res.status(402).json({
          code: "ELEVENLABS_BILLING_REQUIRED",
          error: "ElevenLabs accepted the API credential, but voice generation requires available credits or an eligible plan."
        });
      }
      if (response.status === 401 || response.status === 403) {
        return res.status(502).json({
          code: "ELEVENLABS_AUTH_REJECTED",
          error: "ElevenLabs rejected the API credential or its permissions."
        });
      }
      return res.status(502).json({ error: "Voice provider request failed" });
    }

    const audio = Buffer.from(await response.arrayBuffer());
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Content-Length", String(audio.length));
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).send(audio);
  } catch (error) {
    console.error("ElevenLabs TTS error:", error.name || "UnknownError");
    return res.status(502).json({ error: "Voice generation failed" });
  }
}
