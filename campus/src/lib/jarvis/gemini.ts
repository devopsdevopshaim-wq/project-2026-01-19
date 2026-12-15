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
  intent: 'market' | 'stock' | 'movers' | 'fx' | 'mail_summary' | 'mail_search' | 'go' | 'health' | 'funds' | 'picks' | 'answer';
  /** stock name, Gmail query or building name, by intent */
  arg?: string;
  /** a short spoken Hebrew answer, for intent 'answer' */
  answer?: string;
}

/** Asks Gemini which tool fits the request, or for a short answer when none does. */
export async function route(text: string, context: string, history: { who: string; text: string }[]): Promise<Routed> {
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
- answer: כל דבר אחר, כולל שיחה, הסבר ושאלות המשך. answer = תשובה בעברית מדוברת וטבעית (עד 5 משפטים), ישרה, ממשית ומבוססת על הנתונים למטה כשהם רלוונטיים. לא תשובה גנרית.
כללים: אל תמציא נתונים; השתמש רק במספרים שבנתונים למטה. מותר ורצוי לנתח, להשוות ולהסביר שיקולים (מגמה, סיכון, פיזור, דמי ניהול), אבל אסור להבטיח רווח או לתת תחזית מחיר, ובשאלה אישית על פנסיה אמור שהבחירה הסופית תלויה בנתונים האישיים.
נתונים עדכניים: ${context}
שיחה אחרונה: ${history.slice(-4).map((h) => `${h.who}: ${h.text}`).join(' | ')}
בקשה: ${text}`;
  let last: Error = new Error('gemini');
  for (const model of MODELS) {
    const r = await fetch(`${BASE}/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.3, maxOutputTokens: 700 },
      }),
    });
    if (r.status === 400 || r.status === 401 || r.status === 403) throw new Error('badkey');
    if (!r.ok) {
      last = new Error(`gemini ${r.status}`);
      continue;
    }
    const j = await r.json();
    const txt: string = j?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
    try {
      return JSON.parse(txt.replace(/^```(json)?|```$/g, '').trim()) as Routed;
    } catch {
      return { intent: 'answer', answer: txt.slice(0, 400) };
    }
  }
  throw last;
}
