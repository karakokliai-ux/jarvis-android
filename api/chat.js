export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!process.env.GROQ_API_KEY) {
    return res.status(503).json({ error: "AI service is not configured" });
  }

  try {
    const messages = req.body?.messages;
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 40) {
      return res.status(400).json({ error: "messages must be a non-empty array (maximum 40)" });
    }

    const safeMessages = messages.map((message) => {
      if (!message || !["system", "user", "assistant"].includes(message.role) ||
          typeof message.content !== "string" || message.content.length > 12000) {
        throw new Error("Invalid message format");
      }
      return { role: message.role, content: message.content };
    });

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        messages: safeMessages,
        temperature: 0.7
      })
    });

    const data = await response.json();
    if (!response.ok) {
      console.error("Groq API request failed:", response.status);
      return res.status(502).json({ error: "AI provider request failed", providerStatus: response.status });
    }

    return res.status(200).json(data);
  } catch (error) {
    if (error.message === "Invalid message format") {
      return res.status(400).json({ error: error.message });
    }
    console.error("Chat API error:", error);
    return res.status(500).json({ error: "Server error" });
  }
}
