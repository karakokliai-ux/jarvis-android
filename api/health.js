export default function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const configured = Boolean(process.env.GROQ_API_KEY);
  res.setHeader("Cache-Control", "no-store");
  return res.status(configured ? 200 : 503).json({
    ok: configured,
    service: "gravis-chat",
    configured
  });
}
