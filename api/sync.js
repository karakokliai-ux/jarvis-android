import { enforceRateLimit } from "../lib/rateLimit.js";
import { getAuthenticatedSession, getSupabaseConfig } from "../lib/supabaseAuth.js";

const DEFAULT_PAYLOAD = {
  profile: {},
  tasks: [],
  conversation: [],
  preferences: {}
};

function validatePayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return false;
  const allowed = new Set(["profile", "tasks", "conversation", "preferences"]);
  if (Object.keys(payload).some(key => !allowed.has(key))) return false;
  if (payload.tasks !== undefined && (!Array.isArray(payload.tasks) || payload.tasks.length > 500)) return false;
  if (payload.conversation !== undefined && (!Array.isArray(payload.conversation) || payload.conversation.length > 100)) return false;
  if (payload.profile !== undefined && (!payload.profile || typeof payload.profile !== "object" || Array.isArray(payload.profile))) return false;
  if (payload.preferences !== undefined && (!payload.preferences || typeof payload.preferences !== "object" || Array.isArray(payload.preferences))) return false;
  try {
    return JSON.stringify(payload).length <= 150000;
  } catch (error) {
    return false;
  }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "PUT"].includes(req.method)) {
    res.setHeader("Allow", "GET, PUT");
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!enforceRateLimit(req, res, { scope: "sync", limit: 60, windowMs: 60000 })) return;

  const config = getSupabaseConfig();
  if (!config) {
    return res.status(503).json({
      error: "Cloud memory is not configured",
      code: "SUPABASE_NOT_CONFIGURED"
    });
  }

  try {
    const session = await getAuthenticatedSession(req, res, config);
    if (!session) return res.status(401).json({ error: "Sign in to use cloud memory" });

    const endpoint = new URL(`${config.url}/rest/v1/gravis_user_state`);
    endpoint.searchParams.set("select", "payload,updated_at");
    endpoint.searchParams.set("user_id", `eq.${session.user.id}`);

    if (req.method === "GET") {
      const response = await fetch(endpoint, {
        headers: {
          apikey: config.anonKey,
          Authorization: `Bearer ${session.accessToken}`
        },
        signal: AbortSignal.timeout(12000)
      });
      if (!response.ok) {
        console.error("GRAVIS cloud memory read failed:", response.status);
        return res.status(502).json({ error: "Could not read cloud memory" });
      }
      const rows = await response.json();
      const row = Array.isArray(rows) ? rows[0] : null;
      return res.status(200).json({
        payload: row?.payload || DEFAULT_PAYLOAD,
        updatedAt: row?.updated_at || null
      });
    }

    const payload = req.body?.payload;
    if (!validatePayload(payload)) {
      return res.status(400).json({ error: "Invalid cloud memory payload" });
    }

    const expectedUpdatedAt = req.body?.expectedUpdatedAt ?? null;
    if (expectedUpdatedAt !== null &&
        (typeof expectedUpdatedAt !== "string" || !Number.isFinite(Date.parse(expectedUpdatedAt)))) {
      return res.status(400).json({ error: "Invalid sync version" });
    }

    const writeUrl = `${config.url}/rest/v1/rpc/save_gravis_user_state`;
    const response = await fetch(writeUrl, {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${session.accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        p_payload: payload,
        p_expected_updated_at: expectedUpdatedAt
      }),
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) {
      console.error("GRAVIS cloud memory write failed:", response.status);
      return res.status(502).json({ error: "Could not save cloud memory" });
    }
    const result = await response.json();
    if (result?.conflict) {
      return res.status(409).json({
        conflict: true,
        payload: result.payload || DEFAULT_PAYLOAD,
        updatedAt: result.updatedAt || null
      });
    }
    return res.status(200).json({
      saved: true,
      updatedAt: result?.updatedAt || null
    });
  } catch (error) {
    console.error("GRAVIS cloud sync failed:", error.name || "UnknownError");
    return res.status(502).json({ error: "Cloud memory provider unavailable" });
  }
}
