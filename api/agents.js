const MODEL = "openai/gpt-oss-120b";
const MAX_TASK_CHARS = 5000;

const COUNCIL_PROMPT = `אתה מתזמר מועצת GRAVIS בת שבע נקודות מבט. נתח את המשימה בשבע שכבות:
1. COMMAND: הבנת היעד, תעדוף ותוכנית פעולה.
2. RESEARCH: איזה מידע נדרש, מה ידוע ומה חסר.
3. FINANCE: השלכות כלכליות, עלויות וסיכונים אם רלוונטי.
4. SECURITY: פרטיות, הרשאות, איומים ונקודות כשל.
5. ANDROID: היתכנות טכנית במכשירי Android ובאפליקציות.
6. VOICE & UX: חוויית משתמש, קול, נגישות וזרימת עבודה.
7. MEMORY & QUALITY: מה צריך להישמר, איך לבדוק הצלחה ומה עלול להשתבש.
הצג תשובה בעברית, מסודרת בכותרות קצרות, עם תוכנית ביצוע, חסמים, בדיקות והבחנה ברורה בין עובדות, הנחות והמלצות. אל תטען שביצעת פעולה חיצונית. אל תמציא נתונים או מידע עדכני שלא סופק. אם חסרים נתונים, ציין זאת. אין לבצע פעולות חיצוניות, כספיות או לשנות נתונים.`;

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  res.setHeader("Cache-Control", "no-store");
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return res.status(503).json({ error: "AI service is not configured" });

  const task = req.body?.task;
  if (typeof task !== "string" || !task.trim() || task.length > MAX_TASK_CHARS) {
    return res.status(400).json({ error: "task must be a non-empty string (maximum 5000 characters)" });
  }

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: COUNCIL_PROMPT },
          { role: "user", content: task.trim() }
        ],
        temperature: 0.35,
        max_completion_tokens: 1800
      }),
      signal: AbortSignal.timeout(45000)
    });
    if (!response.ok) {
      console.error("GRAVIS agent council provider failed:", response.status);
      return res.status(502).json({ error: "Agent council provider request failed" });
    }
    const data = await response.json();
    const result = data?.choices?.[0]?.message?.content;
    if (typeof result !== "string" || !result.trim()) {
      return res.status(502).json({ error: "Agent council returned an empty response" });
    }
    return res.status(200).json({ result, mode: "seven-perspective-single-model" });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      return res.status(504).json({ error: "Agent council timed out" });
    }
    console.error("GRAVIS agent council error:", error.name || "UnknownError");
    return res.status(500).json({ error: "Server error" });
  }
}
