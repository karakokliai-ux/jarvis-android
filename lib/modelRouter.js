// Provider-neutral model routing policy. Only the Groq adapter is currently
// enabled; additional providers must be explicitly configured and tested.
export const DEFAULT_MODEL = "openai/gpt-oss-120b";

const DEEP_PATTERNS = [
  /חוזה|הסכם|משפטי|משכנתא|ביטוח|מיסוי|רגולציה|סיכון מהותי/i,
  /אסטרטגיה|תוכנית עסקית|מחקר מעמיק|השוואה מקיפה|ניתוח מעמיק|ניתוח פונדמנטלי|ניתוח טכני|תוכנית השקעה|השוואת מניות|תכנון ארוך טווח/i,
  /דוחות כספיים|תזרים|valuation|due diligence|portfolio|portfolio analysis/i,
  /ארכיטקטורה|אבטחה|threat model|root cause|debug complex/i
];

export function classifyTask(input = "") {
  const text = typeof input === "string" ? input : "";
  return DEEP_PATTERNS.some(pattern => pattern.test(text)) ? "reasoning" : "fast";
}

export function selectModel(taskType = "fast") {
  const normalized = taskType === "reasoning" ? "reasoning" : "fast";
  const model = normalized === "reasoning"
    ? (process.env.GRAVIS_REASONING_MODEL || process.env.GROQ_CHAT_MODEL || DEFAULT_MODEL)
    : (process.env.GRAVIS_FAST_MODEL || process.env.GROQ_CHAT_MODEL || DEFAULT_MODEL);
  return {
    taskType: normalized,
    provider: "groq",
    model,
    temperature: normalized === "reasoning" ? 0.25 : 0.6,
    maxCompletionTokens: normalized === "reasoning" ? 4096 : 2048,
    reasoningEffort: model.includes("gpt-oss") ? "medium" : null,
    fallback: normalized === "reasoning" && !process.env.GRAVIS_REASONING_MODEL
      ? "fast-model-same-provider"
      : null,
    multimodalLiveAvailable: false
  };
}

export function routingHealth() {
  const fast = selectModel("fast");
  const reasoning = selectModel("reasoning");
  return {
    provider: "groq",
    fastModel: fast.model,
    reasoningModel: reasoning.model,
    separateReasoningModelConfigured: Boolean(process.env.GRAVIS_REASONING_MODEL),
    multimodalLiveAvailable: false,
    note: "Task classification and model selection are active. A second provider and live multimodal voice are not connected."
  };
}
