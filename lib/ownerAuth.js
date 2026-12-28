// Owner authentication for expensive / external endpoints. Fail-closed:
// without a strong GRAVIS_OWNER_TOKEN configured on the server, gated
// endpoints refuse every request instead of serving anonymous traffic that
// would consume provider quota (zero-budget policy).
// The token is accepted only as an Authorization: Bearer header, never as a
// query parameter (URLs leak into logs and history).

export const OWNER_TOKEN_MIN_LENGTH = 32;

function constantTimeEqual(a, b) {
  const left = String(a);
  const right = String(b);
  const length = Math.max(left.length, right.length);
  let diff = left.length ^ right.length;
  for (let i = 0; i < length; i++) {
    diff |= (left.charCodeAt(i) || 0) ^ (right.charCodeAt(i) || 0);
  }
  return diff === 0;
}

export function ownerTokenConfigured(env = process.env) {
  const token = env?.GRAVIS_OWNER_TOKEN;
  return typeof token === "string" && token.length >= OWNER_TOKEN_MIN_LENGTH;
}

export function isOwnerAuthorized(req, env = process.env) {
  if (!ownerTokenConfigured(env)) return false;
  const header = req?.headers?.authorization || req?.headers?.Authorization || "";
  const match = /^Bearer\s+(\S+)$/.exec(String(header).trim());
  if (!match) return false;
  return constantTimeEqual(match[1], env.GRAVIS_OWNER_TOKEN);
}

// Returns true when the request may proceed. Otherwise writes the refusal
// response (503 when the owner token is not configured, 401 when it does not
// match, 503 when the external kill switch is on) and returns false.
export function enforceOwnerGate(req, res, env = process.env) {
  res.setHeader("Cache-Control", "no-store");
  if (!ownerTokenConfigured(env)) {
    res.status(503).json({
      code: "OWNER_AUTH_NOT_CONFIGURED",
      error: "אימות הבעלים אינו מוגדר בשרת, ולכן נקודת הקצה סגורה (fail-closed). יש להגדיר GRAVIS_OWNER_TOKEN באישור הבעלים."
    });
    return false;
  }
  if (!isOwnerAuthorized(req, env)) {
    res.setHeader("WWW-Authenticate", "Bearer");
    res.status(401).json({
      code: "OWNER_AUTH_REQUIRED",
      error: "נדרש אימות בעלים כדי להשתמש בנקודת קצה זו."
    });
    return false;
  }
  if (env?.GRAVIS_EXTERNAL_KILL_SWITCH === "true") {
    res.status(503).json({
      code: "EXTERNAL_KILL_SWITCH",
      error: "קריאות חיצוניות מושבתות כרגע על ידי הבעלים (kill-switch). נסה שוב מאוחר יותר."
    });
    return false;
  }
  return true;
}
