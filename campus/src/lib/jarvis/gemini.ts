/**
 * Optional free-form understanding with Google Gemini, using the viewer's own key kept in this
 * browser's localStorage only (the design studio's key on this site is reused when present).
 * Without a key Jarvis still works with its built-in Hebrew commands.
 */
const LS = 'jarvis-settings';
const STUDIO_LS = 'archi-studio-settings';
const BASE = 'https://generativelanguage.googleapis.com/v1beta';
const MODELS = ['gemini-2.5-flash', 'gemini-flash-latest'];

function readJson(k: string): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(k) || '{}');
  } catch {
    return {};
  }
}
export const geminiKey = (): string | null => readJson(LS).apiKey || readJson(STUDIO_LS).apiKey || null;
export const keySource = (): 'own' | 'studio' | null => (readJson(LS).apiKey ? 'own' : readJson(STUDIO_LS).apiKey ? 'studio' : null);
export function setGeminiKey(k: string | null) {
  const s = readJson(LS);
  if (k) s.apiKey = k.trim();
  else delete s.apiKey;
  localStorage.setItem(LS, JSON.stringify(s));
}

export interface Routed {
  intent: 'market' | 'stock' | 'movers' | 'fx' | 'mail_summary' | 'mail_search' | 'go' | 'health' | 'funds' | 'picks' | 'sites' | 'site' | 'answer';
  /** stock name, Gmail query or building name, by intent */
  arg?: string;
  /** a short spoken Hebrew answer, for intent 'answer' */
  answer?: string;
}

/** Asks Gemini which tool fits the request, or for a short answer when none does. */
export async function route(text: string, context: string, history: { who: string; text: string }[], sites = '', mapSites = ''): Promise<Routed> {
  const key = geminiKey();
  if (!key) throw new Error('nokey');
  const prompt = `אתה ג'רוויס, עוזר קולי בעברית בתוך קמפוס דיגיטלי תלת־ממדי של המשתמש.
בחר כלי אחד לבקשה והחזר JSON בלבד: {"intent": ..., "arg": ..., "answer": ...}
כלים:
- market: סקירת הבורסה בתל אביב (מדדים, דולר, מניות).
- stock: מניה או מדד אחד. arg = השם בעברית.
- movers: המניות שעלו או ירדו הכי הרבה היום.
- picks: איזה מניות לקנות / איפה להשקיע / מה יכול להרוויח: סינון המניות לפי מגמה וסיכון. arg = שם מניה אם הוזכרה.
- fx: שערי מטבע.
- mail_summary: מה חדש בדואר, כמה מיילים לא נקראו.
- mail_search: חיפוש בג'ימייל. arg = שאילתת Gmail (למשל from:bank newer_than:7d או מילים).
- go: מעבר לבניין בקמפוס. arg = שם הבניין.
- health: מצב כל האתרים והמערכות.
- funds: קרנות פנסיה, קופות גמל, קרנות השתלמות: השוואת תשואות, דמי ניהול וסיכון. arg = הבקשה במילים פשוטות (סוג הקרן, חברה, מסלול, לפי מה למיין).
- sites: כל שאלה על האתרים והמערכות של המשתמש (מה יש, מה עובד, מה לשפר, איזה אתר חדש כדאי לבנות, רעיונות, השוואה). arg = מזהי הבניינים הרלוונטיים מופרדים בפסיק (מתוך [..] ברשימה), או ריק לכולם.
${
    mapSites
      ? `- site: המשתמש נמצא במפת העיר האמיתית. כל שאלה "איפה אתר X", "איזה אתר אני צריך בשביל Y", "לאן לפנות", "קח אותי ל..." או "מה מקושר ל...": בחר את האתר המתאים ביותר מהרשימה "אתרים במפה". arg = המזהה שלו בדיוק (למשל f:parkomat או b:spider). arg = "__next" לאתר הבא, "__prev" לקודם, "__street" למבט מהרחוב, "__open" לפתיחת האתר הנבחר.
`
      : ''
  }- answer: כל דבר אחר, כולל שיחה, הסבר ושאלות המשך. answer = תשובה בעברית מדוברת וטבעית (עד 5 משפטים), ישרה, ממשית ומבוססת על הנתונים למטה כשהם רלוונטיים. לא תשובה גנרית.
כללים: אל תמציא נתונים; השתמש רק במספרים שבנתונים למטה. מותר ורצוי לנתח, להשוות ולהסביר שיקולים (מגמה, סיכון, פיזור, דמי ניהול), אבל אסור להבטיח רווח או לתת תחזית מחיר, ובשאלה אישית על פנסיה אמור שהבחירה הסופית תלויה בנתונים האישיים.
נתונים עדכניים: ${context}
האתרים של המשתמש (בניינים בקמפוס):
${sites}${mapSites ? `
אתרים במפה (מזהה, שם, מה הוא עושה, קבוצה, אזור):
${mapSites}` : ''}
שיחה אחרונה: ${history.slice(-4).map((h) => `${h.who}: ${h.text}`).join(' | ')}
בקשה: ${text}`;
  const txt = await gen(key, prompt, true, 700);
  try {
    return JSON.parse(txt.replace(/^```(json)?|```$/g, '').trim()) as Routed;
  } catch {
    return { intent: 'answer', answer: txt.slice(0, 600) };
  }
}

async function gen(key: string, prompt: string, json: boolean, maxTokens: number): Promise<string> {
  let last: Error = new Error('gemini');
  for (const model of MODELS) {
    const r = await fetch(`${BASE}/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          ...(json ? { responseMimeType: 'application/json' } : {}),
          temperature: json ? 0.3 : 0.6,
          maxOutputTokens: maxTokens,
          // no hidden "thinking": it would spend the token budget and can leave the answer empty
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    });
    if (r.status === 400 || r.status === 401 || r.status === 403) throw new Error('badkey');
    if (!r.ok) {
      last = new Error(`gemini ${r.status}`);
      continue;
    }
    const j = await r.json();
    return j?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
  }
  throw last;
}

/** A spoken Hebrew answer to the question, from facts Jarvis gathered (the sites, their live state, their pages). */
export async function answerWith(question: string, facts: string, history: { who: string; text: string }[]): Promise<string> {
  const key = geminiKey();
  if (!key) throw new Error('nokey');
  const prompt = `אתה ג'רוויס, העוזר האישי של בעל האתרים, ומדבר איתו בעברית טבעית, ישירה וחמה, כמו יועץ חכם ולא כמו רובוט.
ענה על השאלה שלו באמת, לגופו של עניין, ובהתבסס על העובדות שבדקת למטה (האתרים שלו, מה כתוב בהם והמצב החי שלהם). תן דעה והמלצה ממשית ומנומקת כשהוא מבקש, כולל רעיונות קונקרטיים וצעד ראשון. אם חסר מידע, אמור מה חסר ושאל שאלה אחת ממוקדת. אל תמציא עובדות על האתרים מעבר למה שכתוב. בלי כוכביות ובלי רשימות ארוכות: עד 8 משפטים שנוח לשמוע בקול.
שיחה אחרונה: ${history.slice(-6).map((h) => `${h.who}: ${h.text}`).join(' | ')}
מה בדקתי:
${facts}
השאלה: ${question}`;
  return (await gen(key, prompt, false, 900)).trim();
}
