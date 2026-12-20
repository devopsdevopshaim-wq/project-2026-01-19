# CRISPIN · Software Home — קריספין, בית לתוכנה

מתקין־על ל-Windows בסגנון Adobe: בוחרים מרשימה אילו תוכנות להתקין, והוא מתקין את כולן בשקט, אחת אחרי השנייה.
ברשימה שני חלקים:

- **התוכנות שלי (58)**: מה שנמצא בסריקת GitHub שלך. שתי תוכנות Windows (Frame Studio, Harat CAD), שתי אפליקציות אנדרואיד ו-54 אתרים מתיק SPIDER. אתרי הלוטו והטוטו אישיים ולא מוצעים להתקנה (`EXCLUDED_CATEGORIES` ב-`tools/build-catalog.mjs`).
- **מומלצות למפתחים (60)**: VS Code, Git, Node.js, Docker וכו'. כל מזהה winget נבדק מול המאגר הרשמי של Microsoft.

## ⬇️ הורדה והתקנה

**[הורדת Crispin-Software-Home-Setup.exe](https://github.com/devopsdevopshaim-wq/project-2026-01-19/releases/download/crispin-latest/Crispin-Software-Home-Setup.exe)** · Windows 10/11, ‏64 ביט

1. מורידים את הקובץ ומפעילים אותו.
2. ההתקנה עוד לא חתומה דיגיטלית, ולכן Windows עלול להציג "Windows protected your PC". לוחצים **More info** ואז **Run anyway**.
3. בוחרים שפה ותיקייה (לא צריך הרשאות מנהל), ומסיימים.
4. פותחים את **Crispin Software Home** מהתפריט Start או משולחן העבודה.

הקישור קבוע: כל בנייה חדשה ב-GitHub Actions מחליפה את הקובץ בגרסה האחרונה.

![Welcome](docs/screenshots/01-welcome-he-dark.png)

| בחירה | התקנה (כשל וניסיון חוזר) | English · Light |
|---|---|---|
| ![](docs/screenshots/03-choose-recommended.png) | ![](docs/screenshots/08-install-failed-log.png) | ![](docs/screenshots/11-choose-en-light.png) |

## מה יש בו

- **אשף:** ברוכים הבאים ← בחירה ← סקירה ← התקנה ← סיום.
- **בחירה:**
  - חיפוש, סינון לפי קטגוריה, "בחירת המומלצות", "בחירת הכול".
  - תוכנה שכבר מותקנת מסומנת "מותקן". אם יש לה גרסה חדשה מופיע "עדכון ל-X", והיא נבחרת כעדכון.
- **התקנה:**
  - winget בשקט (`--silent --exact --accept-*-agreements --disable-interactivity`).
  - אם winget נכשל: הורדה ישירה מהקישור הרשמי שבמניפסט, ובדיקה לפני ההרצה. בדיקת SHA-256 מול המניפסט, ובדיקת חתימה דיגיטלית (Authenticode) שחייבת להיות `Valid`. רק אחרי זה מריצים את המתקין עם מתגי השקט שלו.
  - לכל תוכנה: פס התקדמות, סטטוס, יומן, "לנסות שוב", "דילוג". בנוסף כפתור "עצירת השאר".
- **התוכנות שלך:**

  | סוג | מה ההתקנה עושה |
  |---|---|
  | `exe` | מוריד את ה-Setup מ-GitHub Releases ומריץ `/S` |
  | אתר | יוצר קיצור דרך בתפריט Start ועל שולחן העבודה, שפותח את האתר בחלון אפליקציה משלו (`msedge --app=URL`) |
  | `apk` | שומר את הקובץ בתיקיית ההורדות, להעברה לטלפון |

- **זיהוי מה מותקן:**
  - `winget export` לגרסאות.
  - `winget upgrade` לעדכונים. הפענוח לפי מזהה ולא לפי כותרות העמודות, אז הוא עובד גם ב-Windows בעברית.
  - מפתחות ה-Uninstall ברג'יסטרי.
  - קיצורי הדרך של Crispin.
- **עברית (RTL) ואנגלית**, ערכה כהה ובהירה. הבחירה נשמרת.
- **הוספת תוכנות דרך הממשק:** מזהה winget, קישור למתקין (‎.exe/.msi‎, ‏https בלבד) או אתר. נשמר ב-`%APPDATA%\Crispin Software Home\custom-programs.json`.
- **אבטחה:**
  - `contextIsolation` ו-`sandbox`, בלי `nodeIntegration`.
  - כתובות מהקטלוג עוברות ל-PowerShell רק דרך משתני סביבה, אף פעם לא בתוך טקסט הסקריפט.
  - קישורים נפתחים בדפדפן ולא בחלון המתקין.

## הרצה

```bash
cd crispin
npm install
npm run dev        # Vite + Electron עם טעינה חיה
npm start          # בנייה והרצה
npm test           # 13 בדיקות: winget, קטלוג, הוספת תוכנות
```

מחוץ ל-Windows, או עם `CRISPIN_MOCK=1`, ההתקנות מדומות כדי לפתח ולצלם (Docker "נכשל" בניסיון הראשון כדי להדגים "לנסות שוב").
גם `npx vite` לבד עובד בדפדפן רגיל, עם API מדומה.

## בנייה: Setup.exe אחד

```bash
npm run dist:win   # release/Crispin-Software-Home-Setup.exe  (על Windows)
```

הדרך המומלצת היא ה-workflow ‏`.github/workflows/crispin-build.yml`. הוא בונה על `windows-latest` בכל שינוי ב-`crispin/`, ושומר את ה-Setup.exe כ-artifact (בלשונית Actions, בהרצה, תחת Artifacts).
מתקין NSIS: לכל משתמש, בלי הרשאות מנהל, עם אפשרות לבחור תיקייה, בעברית ובאנגלית.

### חתימת קוד (placeholder)

`build/sign.cjs` מחובר ל-`win.signtoolOptions.sign`. כל עוד אין תעודה, הוא מדלג ומדפיס אזהרה.
- **חתימה מקומית:** מגדירים `CRISPIN_CERT_FILE` (קובץ ‎.pfx‎) ו-`CRISPIN_CERT_PASSWORD`.
- **חתימה ב-CI:** מוסיפים את ה-secrets ‏`CRISPIN_CERT_FILE_B64` (ה-pfx ב-base64) ו-`CRISPIN_CERT_PASSWORD`.
- **Azure Trusted Signing:** מחליפים את גוף הפונקציה בפקודה של השירות.

בלי חתימה, Windows SmartScreen יציג "Windows protected your PC" (‏More info ← Run anyway).

## הוספת תוכנות

| איפה | איך |
|---|---|
| בממשק | "הוספת תוכנה" במסך הבחירה. נשמר רק אצל המשתמש. |
| לכולם (תוכנה צד שלישי) | מוסיפים רשומה ל-`tools/essentials.json`, מאמתים ובונים מחדש (למטה). |
| לכולם (תוכנה/אתר שלך) | מוסיפים ל-SPIDER ‏(`devops-hub/portfolio/projects.json`) או לרשימת `programs`/`extras` ב-`tools/scan-github.mjs`, וסורקים מחדש. |

```bash
# 1) סריקת GitHub ← data/inventory.json
git clone --depth 1 https://github.com/devopsdevopshaim-wq/devops-hub ../../devops-hub
NODE_USE_ENV_PROXY=1 npm run scan:github -- --hub ../../devops-hub

# 2) אימות מזהי winget מול המאגר הרשמי ← data/winget-verified.json
git clone --depth 1 --filter=blob:none --sparse --no-checkout https://github.com/microsoft/winget-pkgs ../.cache/winget-pkgs
npm run verify:winget -- --repo ../.cache/winget-pkgs

# 3) מיזוג ← data/catalog.json
npm run catalog
```

מזהה winget שלא נמצא במאגר לא נכנס לקטלוג, ונרשם בפלט.

## מיתוג

`npm run brand` מייצר הכול מגאומטריה אחת שכתובה בקוד (`tools/build-brand.mjs`) לתוך `assets/brand/`:

| קובץ | מה |
|---|---|
| `logo-full.svg`, `logo-full-light.svg` | לוגו מלא, כהה ובהיר. ה-wordmark הומר לקווי מתאר, כך שלא צריך גופן. |
| `icon.svg`, `icon-transparent.svg` | אייקון בלבד |
| `logo-mono.svg`, `icon-mono.svg` | מונוכרום (`currentColor`) |
| `icon-small.svg` | גרסה מפושטת ל-16 ו-32px (בלי רווחי האריחים) |
| `png/icon-{16,32,64,128,256,512}.png`, `icon.ico` | ‏PNG בכל הגדלים, ו-ICO בגדלים 16 עד 256 |

![brand](docs/screenshots/brand-sheet.png)

מערכת עיצוב: Inter (ו-Heebo לעברית, כי ל-Inter אין אותיות עבריות), פינות 12px, כרטיסי זכוכית עדינים, צללים רכים, אנימציות שמכבדות `prefers-reduced-motion`.

## מבנה

```
crispin/
  data/          catalog.json, inventory.json, winget-verified.json
  tools/         scan-github, verify-winget, build-catalog, build-brand, essentials.json
  electron/      main, preload, installer (תור ההתקנות), system (זיהוי), winget (פענוח), catalog-store
  src/           React: App, steps/ (5 המסכים), components/, i18n, styles.css
  assets/brand/  הלוגו והאייקונים
  build/         icon.ico/png ו-sign.cjs ל-electron-builder
  tests/         node:test
```

## מגבלות

- **לא נבדק על Windows אמיתי.** הקוד נבנה ונבדק על Linux במצב מדומה: הממשק כולו, הלוגיקה, האריזה, ו-13 בדיקות. הרצת winget, יצירת קיצורי הדרך ובדיקת החתימה ייבדקו בפעם הראשונה ב-CI של Windows ועל המחשב.
- **6 אתרים לא אומתו** (Vercel, Render, Rork, Gamma). הרשת שממנה נסרק לא הגיעה אליהם. הם בקטלוג עם תג "האתר לא נבדק".
- **התוכנות שלך לא חתומות.** לכן לגביהן מותר `NotSigned`. לתוכנות של צד שלישי החתימה חייבת להיות `Valid`.
- **8 חבילות בלי התקנה שקטה חלופית.** הן מסוג MSIX או portable: Brave, Windows Terminal, PowerShell, kubectl, Terraform, Sysinternals, Discord, Teams. מותקנות רק דרך winget, ואם winget נכשל, מוצג קישור לעמוד ההורדה.
