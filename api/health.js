const MODEL = "openai/gpt-oss-120b";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  res.setHeader("Cache-Control", "no-store");

  const apiKey = process.env.GROQ_API_KEY;
  // The TTS endpoint has a Hebrew-capable fallback voice ID, so a custom
  // ELEVENLABS_VOICE_ID is optional. Verify the API credential instead of
  // incorrectly reporting voice as unavailable when only the custom ID is absent.
  let voiceConfigured = false;
  if (process.env.ELEVENLABS_API_KEY) {
    try {
      const voiceProbe = await fetch("https://api.elevenlabs.io/v2/voices?page_size=1", {
        method: "GET",
        headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY, Accept: "application/json" },
        signal: AbortSignal.timeout(7000)
      });
      voiceConfigured = voiceProbe.ok;
    } catch {
      voiceConfigured = false;
    }
  }
  const cloudMemoryConfigured = Boolean(
    process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY
  );
  const marketNewsConfigured = Boolean(process.env.FINNHUB_API_KEY);
  const taseConfigured = Boolean(process.env.TASE_API_KEY);
  const secUserAgent = process.env.SEC_USER_AGENT || "";
  const secConfigured = /\S+\s+\S+@\S+\.\S+/.test(secUserAgent);

  if (!apiKey) {
    return res.status(503).json({
      ok: false,
      service: "gravis-chat",
      configured: false,
      providerReachable: false,
      modelAvailable: false,
      voiceConfigured,
      cloudMemoryConfigured,
      marketNewsConfigured,
      taseConfigured,
      secConfigured
    });
  }

  try {
    const response = await fetch("https://api.groq.com/openai/v1/models", {
      method: "GET",
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(8000)
    });

    if (!response.ok) {
      console.error("Groq health probe failed:", response.status);
      return res.status(503).json({
        ok: false,
        service: "gravis-chat",
        configured: true,
        providerReachable: response.status !== 401 && response.status !== 403,
        modelAvailable: false,
        voiceConfigured,
        cloudMemoryConfigured,
          marketNewsConfigured,
        taseConfigured,
        secConfigured
      });
    }

    const data = await response.json();
    const modelAvailable = Array.isArray(data.data) &&
      data.data.some((model) => model.id === MODEL);

    return res.status(modelAvailable ? 200 : 503).json({
      ok: modelAvailable,
      service: "gravis-chat",
      configured: true,
      providerReachable: true,
      modelAvailable,
      voiceConfigured,
      cloudMemoryConfigured,
      marketNewsConfigured,
      taseConfigured,
      secConfigured
    });
  } catch (error) {
    console.error("Groq health probe error:", error.name || "UnknownError");
    return res.status(503).json({
      ok: false,
      service: "gravis-chat",
      configured: true,
      providerReachable: false,
      modelAvailable: false,
      voiceConfigured,
      cloudMemoryConfigured,
      marketNewsConfigured,
      taseConfigured,
      secConfigured
    });
  }
}
