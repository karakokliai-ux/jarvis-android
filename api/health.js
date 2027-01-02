import { routingHealth } from "../lib/modelRouter.js";
import { ownerAuthEnabled, ownerTokenConfigured } from "../lib/ownerAuth.js";

async function probe(url, headers = {}, timeoutMs = 5000) {
  try {
    const response = await fetch(url, {
      method: "GET",
      headers,
      signal: AbortSignal.timeout(timeoutMs)
    });
    return { reachable: response.ok, status: response.status };
  } catch (error) {
    return {
      reachable: false,
      status: error.name === "TimeoutError" || error.name === "AbortError" ? 0 : null
    };
  }
}

let cachedHealth = null;
let cachedHealthAt = 0;

export default async function handler(req, res) { const _o = (req.headers||{}).origin; if (_o === 'https://karakokliai-ux.github.io') { res.setHeader('Access-Control-Allow-Origin', _o); res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization'); res.setHeader('Vary', 'Origin'); } if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  res.setHeader("Cache-Control", "no-store");
  if (cachedHealth && Date.now() - cachedHealthAt < 60000) {
    return res.status(cachedHealth.status).json(cachedHealth.body);
  }

  const routing = routingHealth();
  const groqKey = process.env.GROQ_API_KEY || "";
  const elevenLabsKey = process.env.ELEVENLABS_API_KEY || "";
  const finnhubKey = process.env.FINNHUB_API_KEY || "";
  const taseKey = process.env.TASE_API_KEY || "";
  const secUserAgent = process.env.SEC_USER_AGENT || "";
  const secConfigured = /\S+\s+\S+@\S+\.\S+/.test(secUserAgent);

  // Probe independent providers in parallel. A configured key is not the same
  // as a credential accepted by the provider or an entitled data subscription.
  const [groqProbe, voiceProbe, finnhubProbe, taseProbe] = await Promise.all([
    groqKey
      ? probe("https://api.groq.com/openai/v1/models", { Authorization: `Bearer ${groqKey}` }, 8000)
      : Promise.resolve({ reachable: false, status: null }),
    elevenLabsKey
      ? probe("https://api.elevenlabs.io/v2/voices?page_size=1", { "xi-api-key": elevenLabsKey, Accept: "application/json" })
      : Promise.resolve({ reachable: false, status: null }),
    finnhubKey
      ? probe("https://finnhub.io/api/v1/quote?symbol=AAPL", { "X-Finnhub-Token": finnhubKey, Accept: "application/json" })
      : Promise.resolve({ reachable: false, status: null }),
    taseKey
      ? probe("https://datawise.tase.co.il/v1/basic-securities/companies-list", { apikey: taseKey, Accept: "application/json", "accept-language": "he-IL" })
      : Promise.resolve({ reachable: false, status: null })
  ]);

  let modelAvailable = false;
  if (groqProbe.reachable) {
    try {
      const response = await fetch("https://api.groq.com/openai/v1/models", {
        method: "GET",
        headers: { Authorization: `Bearer ${groqKey}` },
        signal: AbortSignal.timeout(8000)
      });
      const data = await response.json();
      const availableModels = new Set(Array.isArray(data.data) ? data.data.map(model => model.id) : []);
      modelAvailable = response.ok && availableModels.has(routing.fastModel);
      routing.reasoningModelAvailable = availableModels.has(routing.reasoningModel);
    } catch {
      modelAvailable = false;
    }
  }

  if (routing.reasoningModelAvailable === undefined) routing.reasoningModelAvailable = false;
  const ready = Boolean(groqKey && groqProbe.reachable && modelAvailable);
  const body = {
    ok: ready,
    service: "gravis-chat",
    configured: Boolean(groqKey),
    providerReachable: groqProbe.reachable,
    modelAvailable,
    model: routing.fastModel,
    routing,
    voiceConfigured: voiceProbe.reachable,
    voiceProviderStatus: voiceProbe.status,
    marketNewsConfigured: Boolean(finnhubKey),
    marketProviderReachable: finnhubProbe.reachable,
    marketProviderStatus: finnhubProbe.status,
    taseConfigured: Boolean(taseKey),
    taseProviderReachable: taseProbe.reachable,
    taseProviderStatus: taseProbe.status,
    freeFinanceFallback: {
      provider: "Yahoo Finance (unofficial public endpoint)",
      requiresApiKey: false,
      covers: ["quote", "history", "compare", "search", "news", "tase-indices"],
      note: "Used automatically when Finnhub/TASE keys are missing or rejected; indicative/delayed, tagged in every response. Reachability is not probed here."
    },
    bankOfIsraelFx: { provider: "Bank of Israel", requiresApiKey: false, endpoint: "/api/market" },
    privacyMode: "public-data-only",
    personalAccountConnectorsEnabled: false,
    remoteWriteActionsEnabled: false,
    personalCloudSyncEnabled: false,
    secConfigured,
    ownerAuthEnabled: ownerAuthEnabled(),
    ownerAuthConfigured: ownerTokenConfigured()
  };
  cachedHealth = { status: ready ? 200 : 503, body };
  cachedHealthAt = Date.now();
  return res.status(cachedHealth.status).json(body);
}
