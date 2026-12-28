// Deterministic, local policy review. This is advisory only and never executes actions.
const RULES = [
  {
    id: "FINANCIAL",
    label: "פעולה כספית או רכישה",
    pattern: /(?:קנה|קני|לקנות|רכוש|לרכוש|שלם|לשלם|תשלום|העברה בנקאית|העבר כסף|השקע|קנייה|רכישה|מנוי|subscription|purchase|buy|payment|pay|transfer|trade|execute order)/i
  },
  {
    id: "ACCOUNT_OR_DEPLOYMENT",
    label: "שינוי חשבון, הגדרות או פריסה",
    pattern: /(?:פרוס|פריסה|deploy|merge|מזג|מיזוג|שנה הגדרות|שינוי חשבון|account change|credentials|סיסמה|מפתח api|production release)/i
  },
  {
    id: "DATA_ACCESS_OR_DELETION",
    label: "גישה לקבצים או מחיקת מידע",
    pattern: /(?:מחק|למחוק|מחיקה|delete|wipe|format|קרא קובץ|פתח קובץ|גישה לקובץ|גישה למסמך|read file|open file|access file|export|download|upload)/i
  },
  {
    id: "COMMUNICATION",
    label: "שליחת הודעה או תקשורת חיצונית",
    pattern: /(?:שלח הודעה|שליחת הודעה|שלח sms|שלח מייל|שליחת דוא.?ל|send message|send email|send sms|text message)/i
  }
];

export function reviewSecurityTask(task) {
  const text = String(task ?? "").slice(0, 5000);
  const detected = RULES.filter(rule => rule.pattern.test(text));
  const categories = detected.map(rule => rule.label);
  const result = detected.length
    ? "בדיקת SECURITY מקומית זיהתה מילות מפתח בקטגוריות: " + categories.join(", ") +
      ". זיהוי מילות מפתח אינו הוכחה לכוונת ביצוע. אין לבצע פעולה מתוך הסוכן; לפני כל פעולה חיצונית או שינוי נדרש אישור מפורש, נפרד וספציפי לפעולה."
    : "בדיקת SECURITY מקומית לא זיהתה מילות מפתח של פעולה רגישה במשימה. זו אינה הוכחה שהמשימה בטוחה; אין לסוכן הרשאות, אין לו גישה לנתונים והוא אינו מבצע פעולות.";
  return {
    name: "SECURITY",
    result,
    policyEngine: "local-deterministic",
    detectedCategories: detected.map(rule => rule.id),
    requiresActionSpecificApproval: detected.length > 0,
    executedActions: 0
  };
}
