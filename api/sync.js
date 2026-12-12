// Personal cloud sync is intentionally disabled. GRAVIS must not upload chat
// history, tasks, profiles, or preferences to a cloud account.
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Allow", "GET, PUT");
  if (req.method !== "GET" && req.method !== "PUT") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  return res.status(410).json({
    error: "Personal cloud sync is disabled by GRAVIS privacy policy",
    code: "PERSONAL_CLOUD_SYNC_DISABLED",
    localOnly: true
  });
}
