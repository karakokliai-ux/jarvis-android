const ACCESS_COOKIE = "gravis_access";
const REFRESH_COOKIE = "gravis_refresh";
const REFRESH_MAX_AGE = 60 * 60 * 24 * 30;

export function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const anonKey = process.env.SUPABASE_ANON_KEY || "";
  return url && anonKey ? { url, anonKey } : null;
}

function parseCookies(header = "") {
  const cookies = {};
  for (const part of String(header).split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (name) cookies[name] = value;
  }
  return cookies;
}

function cookieOptions(maxAge) {
  return `Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

export function clearSessionCookies(res) {
  res.setHeader("Set-Cookie", [
    `${ACCESS_COOKIE}=; ${cookieOptions(0)}`,
    `${REFRESH_COOKIE}=; ${cookieOptions(0)}`
  ]);
}

export function setSessionCookies(res, session) {
  if (!session?.access_token || !session?.refresh_token) return;
  const accessAge = Math.max(60, Math.min(Number(session.expires_in) || 3600, 3600));
  res.setHeader("Set-Cookie", [
    `${ACCESS_COOKIE}=${session.access_token}; ${cookieOptions(accessAge)}`,
    `${REFRESH_COOKIE}=${session.refresh_token}; ${cookieOptions(REFRESH_MAX_AGE)}`
  ]);
}

async function fetchUser(config, accessToken) {
  const response = await fetch(`${config.url}/auth/v1/user`, {
    headers: {
      apikey: config.anonKey,
      Authorization: `Bearer ${accessToken}`
    },
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) return null;
  const user = await response.json();
  return user?.id ? user : null;
}

export async function getAuthenticatedSession(req, res, config) {
  const cookies = parseCookies(req.headers.cookie || "");
  const accessToken = cookies[ACCESS_COOKIE];
  const refreshToken = cookies[REFRESH_COOKIE];

  if (accessToken) {
    const user = await fetchUser(config, accessToken);
    if (user) return { user, accessToken };
  }

  if (refreshToken) {
    const response = await fetch(`${config.url}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
      signal: AbortSignal.timeout(10000)
    });

    if (response.ok) {
      const session = await response.json();
      if (session?.access_token && session?.refresh_token && session?.user?.id) {
        setSessionCookies(res, session);
        return { user: session.user, accessToken: session.access_token };
      }
    }
  }

  clearSessionCookies(res);
  return null;
}
