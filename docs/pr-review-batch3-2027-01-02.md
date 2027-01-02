# בחינת 7 ה־PRים לבחינה — אצווה 3 (2027-01-02, קריאה בלבד)

נבדק מול `main` (`a52dca0`, כולל #176–#179) דרך GitHub API ציבורי.
שום PR לא נסגר ולא מוזג; חולץ רק מה שחסר, בטוח וחינמי.

| PR | ממצא | החלטה |
|---|---|---|
| #64 multi-stock comparison | כבר ב־main: `compareYahooStocks` ב־`api/finance.js` (2–5 סימולים, תשואה/ירידה מקסימלית/תנודתיות, מתויג לא־רשמי) + חיווט בצ׳אט (`asksStockComparison`) | אין מה לחלץ |
| #56 capability & privacy charter | מסמך מדיניות + הרחבת פרומפט; ב־main יש `docs/PUBLIC_DATA_SECURITY_BOUNDARY.md` וגבולות בפרומפט | לא חולץ — כפילות מדיניות בלי יכולת חדשה |
| #25 VRT portfolio watchlist | תוכנית אישית קשיחה ($1,500 VRT) בתוך `index.html` + תלות Finnhub (401) | לא חולץ — נתון אישי קשיח; watchlist גנרי קיים (`finance-watchlist-ui.js`) |
| #20 biometric-gated Android actions | `ApprovalGate` + ביומטרי כבר ב־main; ה־allowlist ל־dialer/SMS דורש שינויי Android + workflow ובדיקת מכשיר | לא חולץ באצווה זו — סיכון בלי אימות מכשיר |
| #19 spoken challenge before biometric | תלוי ב־#20, שינויי Android + workflow | לא חולץ — כנ״ל |
| #7 security foundation docs | תיעוד בלבד; ב־main `docs/SECURITY_IMPLEMENTATION_STATUS.md` + `security-permissions-agent-design.md` | אין מה לחלץ |
| #2 owner voice security architecture | תיעוד בלבד; ב־main `docs/voice-approval-security.md` | אין מה לחלץ |

## מה כן בוצע באצווה 3
- ייבוא גיבוי מקומי (`local-backup-ui.js`): הייצוא כיסה רק מפתחות `jarvis*`
  ולא היה שחזור כלל. עכשיו ייצוא+ייבוא של `gravis*`/`jarvis*` בלבד, עם
  אימות (מפתחות זרים/לא־מחרוזת מדולגים, תקרה 500 מפתחות / 2M תווים),
  אישור משתמש לפני החלפה, הכול במכשיר בלי ענן/DB. בדיקות ב־
  `scripts/test-local-backup.mjs`.
- README יושר למצב אמת: אין APK חתום מפורסם כרגע, ניתוב מומחים ב־`main`,
  הפניה למסמכי הטריאז׳.
