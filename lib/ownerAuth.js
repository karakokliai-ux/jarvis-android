// Owner authentication gate for expensive endpoints, adapted from PR #170
// but SAFE-OFF by default: merging this code changes nothing until the owner
// explicitly sets GRAVIS_OWNER_AUTH_ENABLED=true together with a strong
// GRAVIS_OWNER_TOKEN (>=32 chars) on the server. PR #170 as written is
// fail-closed immediately, which would lock the owner out because no token
// is configured and the web UI does not send one yet.
// Once enabled: missing/short token -> 503 (fail-closed), wrong token -> 401.
// Token is accepted only as Authorization: Bearer, never as a query parameter.

export const OWNER_TOKEN_MIN_LENGTH = 32;

export function ownerAuthEnabled(env = process.env) {
  return env?.GRAVIS_OWNER_AUTH_ENABLED === "true";
}

export function ownerTokenConfigured(env = process.env) {
  const token = env?.GRAVIS_OWNER_TOKEN;
  return typeof token === "string" && token.length >= OWNER_TOKEN_MIN_LENGTH;
}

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

export function isOwnerAuthorized(req, env = process.env) {
  if (!ownerTokenConfigured(env)) return false;
  const header = req?.headers?.authorization || req?.headers?.Authorization || "";
  const match = /^Bearer\s+(\S+)$/.exec(String(header).trim());
  if (!match) return false;
  return constantTimeEqual(match[1], env.GRAVIS_OWNER_TOKEN);
}

// Returns true when the request may proceed. When the gate is disabled
// (default) every request proceeds exactly as before this code existed.
export function enforceOwnerGate(req, res, env = process.env) {
  if (!ownerAuthEnabled(env)) return true;
  res.setHeader("Cache-Control", "no-store");
  if (!ownerTokenConfigured(env)) {
    res.status(503).json({
      code: "OWNER_AUTH_NOT_CONFIGURED",
      error: "אימות הבעלים מופעל אך לא מוגדר טוקן בשרת, ולכן נקודת הקצה סגורה (fail-closed)."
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
  return true;
}
