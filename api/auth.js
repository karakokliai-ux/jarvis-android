// GRAVIS is configured for public-information research only.
// Personal accounts and cloud identity are intentionally disabled.
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Allow", "GET, POST");
  if (req.method !== "GET" && req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  return res.status(410).json({
    error: "Personal accounts are disabled by GRAVIS privacy policy",
    code: "PERSONAL_ACCOUNTS_DISABLED",
    publicDataOnly: true
  });
}
