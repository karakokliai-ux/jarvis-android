import { enforceRateLimit } from "../lib/rateLimit.js";
import {
  clearSessionCookies,
  getAuthenticatedSession,
  getSupabaseConfig,
  setSessionCookies
} from "../lib/supabaseAuth.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const config = getSupabaseConfig();
  if (!config) {
    return res.status(503).json({
      error: "Cloud memory is not configured",
      code: "SUPABASE_NOT_CONFIGURED"
    });
  }

  if (req.method === "GET") {
    try {
      const session = await getAuthenticatedSession(req, res, config);
      if (!session) return res.status(401).json({ authenticated: false });
      return res.status(200).json({
        authenticated: true,
        user: { id: session.user.id, email: session.user.email || null }
      });
    } catch (error) {
      console.error("GRAVIS auth session check failed:", error.name || "UnknownError");
      return res.status(502).json({ error: "Authentication provider unavailable" });
    }
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!enforceRateLimit(req, res, { scope: "auth", limit: 8, windowMs: 300000 })) return;

  const action = req.body?.action;
  if (action === "logout") {
    clearSessionCookies(res);
    return res.status(200).json({ authenticated: false });
  }

  if (!["signup", "login"].includes(action)) {
    return res.status(400).json({ error: "action must be signup, login or logout" });
  }

  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 256) {
    return res.status(400).json({ error: "Enter a valid email and a password of at least 8 characters" });
  }

  const endpoint = action === "signup"
    ? `${config.url}/auth/v1/signup`
    : `${config.url}/auth/v1/token?grant_type=password`;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email, password }),
      signal: AbortSignal.timeout(15000)
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const message = response.status === 400 || response.status === 422
        ? "Email or password was rejected by the authentication provider"
        : "Authentication provider unavailable";
      return res.status(response.status === 400 || response.status === 422 ? 400 : 502)
        .json({ error: message });
    }

    if (data.access_token && data.refresh_token && data.user?.id) {
      setSessionCookies(res, data);
      return res.status(200).json({
        authenticated: true,
        user: { id: data.user.id, email: data.user.email || email }
      });
    }

    return res.status(200).json({
      authenticated: false,
      requiresEmailConfirmation: action === "signup",
      message: action === "signup"
        ? "Check your email to confirm the account, then sign in."
        : "No active session was returned."
    });
  } catch (error) {
    console.error("GRAVIS auth request failed:", error.name || "UnknownError");
    return res.status(502).json({ error: "Authentication provider unavailable" });
  }
}
