# 🏙️ קמפוס דיגיטלי – מערכת ניהול ופורטפוליו תלת-ממדית

כל האתרים והמערכות כמתחם אחד בתלת-ממד: כל אתר הוא בניין, כל לשונית היא חדר, ובכל חדר יש פעולות אמיתיות.

**כתובת (אחרי הפריסה):** https://devopsdevopshaim-wq.github.io/project-2026-01-19/campus/

## שלוש רמות ניווט
1. **המתחם הראשי** – 8 בניינים סביב רחבה מרכזית. מעבר עכבר: קווי מתאר, שלט הולוגרפי עם סטטוס זמינות אמיתי ותיאור.
2. **בניין** – טיסת מצלמה פנימה, המעטפת נעלמת (חתך "בית בובות") וחושפת את החדרים.
3. **חדר** – קלוז-אפ ופאנל זכוכית עם הפעולות: פתיחת האתר, תצוגה חיה מוטמעת, בדיקת זמינות, מדדים חיים מ-JSON, webhooks.

ניווט: breadcrumb (ימין למעלה), Dock (למטה), מפה קטנה, חיפוש (`Ctrl+K` או `/`), `Esc` לרמה אחת למעלה, וכפתור "אחורה" בדפדפן. לכל חדר יש קישור ישיר, למשל `#/toto/learning`.

## הוספת אתר או חדר
הכל ב-[`src/data/campusData.ts`](src/data/campusData.ts). לא צריך לגעת בקוד התלת-ממד.

```ts
{
  id: 'my-site',                 // אותיות לטיניות קטנות, ספרות ו-"-" (מופיע ב-URL)
  name: 'האתר החדש',
  tagline: 'משפט קצר לשלט',
  url: 'https://…',              // ריק = "לא מחובר" (אפור)
  color: '#38bdf8',
  archetype: 'tower',            // tower | hall | dome | terraces | lab
  icon: 'Building2',
  rooms: [ /* RoomDef[] */ ],    // או standardRooms(url)
}
```
- בלי `position` הבניין מקבל מקום אוטומטית על הטבעת. הבניין גדל לפי מספר החדרים.
- `kind` של חדר קובע את הריהוט: `dashboard`, `analytics`, `clients`, `admin`, `data`, `preview`, `lab`.
- פעולות: `open-url`, `embed`, `status`, `json-metrics` (שדות בנתיב מנוקד כמו `eval.combined.acc`), `webhook`.
- לפני כל build רצה בדיקה (`npm run validate`) שעוצרת על מזהה כפול, צבע לא תקין, כתובת לא-https או webhook שנראה כמו סוד.

## מה אמיתי ומה לא (חשוב)
- **האתר סטטי.** כל כתובת בקובץ, כולל webhooks, גלויה לכל גולש. אסור לשים שם טוקנים. webhook עובד רק אם השרת מאפשר CORS.
- **סטטוס "פעיל"** = השרת ענה לבקשה מהדפדפן, וזמן התגובה. זה לא קוד HTTP ולא מדד עסקי.
- **מדדים** מוצגים רק ממקור JSON ציבורי אמיתי (כרגע: טוטו חכם מ-`toto-data`). איפה שאין מקור לא מוצג מספר.
- **תצוגה מוטמעת**: אתר שחוסם iframe יופיע ריק; יש כפתור "פתח בלשונית חדשה" והודעה אחרי 6 שניות.
- **ארבעה אתרים ממתינים לכתובת**: עוזר משרד חכם, פריים מגנטים, פארק-פלאן, מצפן פיננסי (`url: ''`, מסומן `TODO`).

## פיתוח
```bash
cd campus
npm install
npm run dev          # http://localhost:3000
npm run build        # ייצוא סטטי ל-out/ (כולל validate)
npm run lint && npm run typecheck
```
בדיקת קצה לקצה (Playwright): `(cd out && python3 -m http.server 4173) & node scripts/e2e.cjs /tmp/shots`

## פריסה
`.github/workflows/campus-deploy.yml` רץ על כל push ל-main: lint, typecheck, build, ואז מפרסם את כל האתר (index.html, toto/, game/ + campus/) לענף `gh-pages`.
**צעד חד-פעמי:** Settings → Pages → Source: Deploy from a branch → `gh-pages` / root. עד אז האתר הקיים ממשיך לעבוד מ-main.

## ארכיטקטורה
| תיקייה | תפקיד |
|---|---|
| `src/data` | הקונפיג והטיפוסים |
| `src/lib/layout.ts` | חישוב מיקומים, גודל בניין, גריד חדרים |
| `src/store` | מצב ניווט (zustand) |
| `src/three` | הסצנה: רחבה, בניינים, חדרים, ריהוט, מצלמה (GSAP), אפקטים |
| `src/hud` | ממשק RTL: breadcrumb, dock, מפה, חיפוש, פאנלים, פעולות |

ביצועים: גאומטריות וחומרים משותפים, ריהוט חוזר ב-instancing, טעינה עצלה של three.js (209kB בטעינה ראשונה), `PerformanceMonitor` שמוריד אוטומטית ל"מצב חסכוני" (בלי AO, רזולוציה נמוכה יותר), וטלפונים מתחילים במצב חסכוני.
