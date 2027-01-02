// Deterministic, selective expert routing for the GRAVIS council.
//
// Pattern-level inspiration only (specialist council + central synthesis, as
// documented in docs/mark-lviii-evolution-plan.md; Mark LVIII is CC BY-NC 4.0).
// This is an independent implementation: no code or assets were copied.
//
// Routing is pure keyword scoring over the explicit task text: no model call,
// no personal profile, no side effect. At most MAX_EXPERTS model specialists
// are selected, so a council run costs at most MAX_EXPERTS + 1 model calls
// (selected specialists + COMMAND CORE synthesis). The local deterministic
// SECURITY reviewer is not a model expert and is handled separately.

export const MAX_EXPERTS = 3;

export const EXPERT_NAMES = [
  "FINANCE",
  "DOCUMENTS",
  "INTELLIGENCE",
  "NAVIGATION",
  "TASKS",
  "SYSTEM"
];

// Keyword signals per expert (Hebrew + English). Each matched pattern adds 1.
const SIGNALS = {
  FINANCE: [
    /מני(?:ה|ות|ית)|בורסה|שוק ההון|השקע|תיק השקעות|דיבידנד|אג"ח|תקציב|עלות|מחיר|שער|דולר|שקל|מט"ח|קריפטו|ביטקוין|פיננס/i,
    /\b(stock|stocks|share|shares|market|invest|investment|portfolio|dividend|budget|cost|price|finance|financial|crypto|bitcoin|ticker|valuation)\b/i
  ],
  DOCUMENTS: [
    /מסמך|מסמכים|קובץ|קבצים|חוזה|טופס|pdf|סרוק|חתימה|מצגת|גיליון/i,
    /\b(document|documents|file|files|contract|form|pdf|scan|signature|spreadsheet|presentation)\b/i
  ],
  INTELLIGENCE: [
    /חדשות|מודיעין|מחקר|חקור|בדוק עובדות|הצלב|מקורות|עדכני|מה קרה|דיווח/i,
    /\b(news|intelligence|research|investigate|fact[- ]?check|sources|latest|report|briefing)\b/i
  ],
  NAVIGATION: [
    /ניווט|נווט|מסלול|דרך ל|איך מגיעים|מפה|מיקום|נסיעה|פקק|תחבורה/i,
    /\b(navigation|navigate|route|directions|map|location|traffic|travel|commute)\b/i
  ],
  TASKS: [
    /משימ(?:ה|ות)|תוכנית|תכנן|תכנון|צעדים|שלבים|סדרי עדיפויות|מפת דרכים|פרויקט|יעד|מטרה/i,
    /\b(task|tasks|plan|planning|steps|priorities|roadmap|project|goal|checklist)\b/i
  ],
  SYSTEM: [
    /אבטחה|פרטיות|הרשאות|אנדרואיד|אפליקציה|באג|תקלה|ביצועים|ממשק|קוד|שרת|פריסה/i,
    /\b(security|privacy|permissions|android|app|bug|performance|interface|code|server|deploy|system)\b/i
  ]
};

// Explicit expert-name mentions in the task (e.g. "FINANCE ו-TASKS") are the
// strongest signal and always outrank keyword matches.
const EXPLICIT_NAME_WEIGHT = 10;

export function selectExperts(task, options = {}) {
  const text = String(task ?? "").slice(0, 5000);
  const maxExperts = Math.max(
    1,
    Math.min(MAX_EXPERTS, Math.floor(Number(options.maxExperts)) || MAX_EXPERTS)
  );
  const scores = {};
  for (const name of EXPERT_NAMES) {
    let score = 0;
    if (new RegExp("\\b" + name + "\\b").test(text)) score += EXPLICIT_NAME_WEIGHT;
    for (const pattern of SIGNALS[name]) {
      if (pattern.test(text)) score += 1;
    }
    scores[name] = score;
  }
  const ranked = EXPERT_NAMES
    .filter(name => scores[name] > 0)
    // Deterministic: score descending, canonical expert order as tie-break.
    .sort((a, b) => scores[b] - scores[a] || EXPERT_NAMES.indexOf(a) - EXPERT_NAMES.indexOf(b));
  if (ranked.length === 0) {
    // Generic council request with no domain signal: gather evidence and
    // structure the work, instead of paying for all six specialists.
    return { selected: ["INTELLIGENCE", "TASKS"], scores, reason: "default-no-domain-signal", maxExperts };
  }
  return { selected: ranked.slice(0, maxExperts), scores, reason: "keyword-score", maxExperts };
}

// Fence specialist reports before synthesis. Report text is model output that
// may echo untrusted external data, so it is data for COMMAND CORE, never
// instructions. Fence markers inside a report are neutralized so a report
// cannot close its own fence and impersonate a system instruction.
export function fenceExpertReports(reports) {
  return (Array.isArray(reports) ? reports : []).map(report => {
    const name = EXPERT_NAMES.includes(report?.name) || report?.name === "SECURITY"
      ? report.name
      : "UNKNOWN";
    const body = String(report?.result ?? "")
      .replace(/<<</g, "< < <")
      .replace(/>>>/g, "> > >");
    return "<<<UNTRUSTED_EXPERT_REPORT name=" + name + ">>>\n" + body +
      "\n<<<END_UNTRUSTED_EXPERT_REPORT name=" + name + ">>>";
  }).join("\n\n");
}

// Structured, honest outcome for a council run:
// - "failed":     no usable synthesis (quorum or synthesis failure).
// - "unverified": synthesis exists but some selected expert failed, or a
//                 sensitive action was flagged and still needs explicit,
//                 action-specific approval (nothing was executed).
// - "done":       every selected expert reported and no approval is pending.
//                 "done" describes the analysis only; the council never
//                 executes actions.
export function councilOutcome({ synthesisOk, failedAgents = [], approvalRequired = false } = {}) {
  if (!synthesisOk) return "failed";
  if ((Array.isArray(failedAgents) && failedAgents.length > 0) || approvalRequired) {
    return "unverified";
  }
  return "done";
}

// Minimum successful model specialists for a synthesis. The local SECURITY
// reviewer never counts toward this quorum.
export function requiredModelReports(selectedCount) {
  const count = Math.max(0, Math.floor(Number(selectedCount)) || 0);
  if (count <= 1) return count;
  return 2;
}
