'use client';
import { useMemo, useState } from 'react';
import { Check, CheckCircle2, Copy, Download, Puzzle, Search, Terminal } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FloorShell } from './FloorShell';

/**
 * The skills floor: every skill for Claude Code, installed or installable, with a ready command.
 * "Installed" is read at build time from the repository (.claude/skills and .claude/settings.json);
 * the installable list is a curated catalogue of public skill collections.
 */

export interface InstalledSkill {
  name: string;
  description: string;
  kind: 'skill' | 'plugin' | 'tool';
  /** where it is installed, e.g. .claude/skills/graphify/SKILL.md */
  where: string;
}

/** Hebrew summaries of what the installed ones do (the SKILL.md descriptions are in English). */
const HE: Record<string, string> = {
  graphify: 'בונה מפת ידע של כל הקוד בפרויקט: מי קורא למי, אילו קבצים קשורים, וקהילות של קוד. Claude עונה על שאלות מבנה מהמפה במקום לחפש בקבצים, וזה מהיר וזול יותר.',
  'speckit-specify': 'Spec Kit, שלב 1: כותב מפרט לפיצ׳ר מתיאור חופשי.',
  'speckit-clarify': 'Spec Kit: מוצא חורים במפרט ושואל עד 5 שאלות ממוקדות.',
  'speckit-plan': 'Spec Kit, שלב 2: תוכנית מימוש טכנית מהמפרט.',
  'speckit-tasks': 'Spec Kit, שלב 3: רשימת משימות מסודרת לפי תלות.',
  'speckit-implement': 'Spec Kit, שלב 4: מבצע את המשימות אחת אחת.',
  'speckit-analyze': 'Spec Kit: בדיקת עקביות בין המפרט, התוכנית והמשימות.',
  'speckit-checklist': 'Spec Kit: רשימת בדיקה מותאמת לפיצ׳ר.',
  'speckit-constitution': 'Spec Kit: עקרונות הפרויקט שכל שלב מכבד.',
  'speckit-converge': 'Spec Kit: משווה את הקוד למפרט ומוסיף משימות למה שחסר.',
  'architectural-concept-design': 'הופך תיאור של בית לחבילת תכנון ראשונית: תוכניות קומה, חזיתות וחתך (DXF, PDF, PNG), מודל תלת־ממד מרוהט וטבלת שטחים.',
  'banner-design': 'עיצוב באנרים לרשתות חברתיות, למודעות, לאתרים ולדפוס.',
  brand: 'זהות מותג: טון דיבור, מראה, מסרים ושמירה על אחידות.',
  design: 'עיצוב כולל: זהות מותג, לוגו וחומרים שיווקיים.',
  'design-system': 'בניית מערכת עיצוב: משתני צבע, ריווח וטיפוגרפיה ומפרטי רכיבים.',
  'design-taste-frontend': 'כללי טעם לעיצוב אתרים, כדי שלא ייראו כמו תבנית גנרית של AI.',
  'frontend-design': 'הנחיות לעיצוב ממשק עם אופי ברור ומכוון.',
  impeccable: 'עיצוב, ביקורת וליטוש של ממשקים: פריסה, טיפוגרפיה, נגישות והתאמה לנייד.',
  slides: 'בניית מצגות HTML.',
  'ui-styling': 'עיצוב ממשקים יפים ונגישים.',
  'ui-ux-pro-max': 'מאגר ידע לעיצוב ממשק וחוויית משתמש, לאתרים ולמובייל.',
  rtk: 'מקצר את הפלט של פקודות טרמינל לפני ש־Claude קורא אותו: אותו מידע, הרבה פחות טוקנים.',
  ponytail: 'תוסף ל־Claude Code שמותקן לכל הפרויקט דרך settings.json.',
};

interface Catalog {
  name: string;
  he: string;
  group: string;
  /** the repository the skill comes from */
  repo: string;
  install: string[];
}

const ANTHROPIC = ['/plugin marketplace add anthropics/skills'];
const DOCS = [...ANTHROPIC, '/plugin install document-skills@anthropic-agent-skills'];
const EXAMPLES = [...ANTHROPIC, '/plugin install example-skills@anthropic-agent-skills'];

const CATALOG: Catalog[] = [
  { name: 'docx', group: 'מסמכים', repo: 'anthropics/skills', install: DOCS, he: 'יוצר ועורך מסמכי Word אמיתיים: כותרות, טבלאות, הערות ומעקב שינויים.' },
  { name: 'pdf', group: 'מסמכים', repo: 'anthropics/skills', install: DOCS, he: 'קורא, ממזג, מפצל וממלא טפסי PDF, ומחלץ מהם טקסט וטבלאות.' },
  { name: 'pptx', group: 'מסמכים', repo: 'anthropics/skills', install: DOCS, he: 'בונה ועורך מצגות PowerPoint עם פריסות, תמונות וגרפים.' },
  { name: 'xlsx', group: 'מסמכים', repo: 'anthropics/skills', install: DOCS, he: 'גיליונות Excel עם נוסחאות, עיצוב וגרפים, וניתוח נתונים מקובץ קיים.' },
  { name: 'frontend-design', group: 'עיצוב ואתרים', repo: 'anthropics/skills', install: EXAMPLES, he: 'עיצוב ממשקים ואתרים עם אופי: טיפוגרפיה, צבע וקומפוזיציה, בלי מראה גנרי.' },
  { name: 'web-artifacts-builder', group: 'עיצוב ואתרים', repo: 'anthropics/skills', install: EXAMPLES, he: 'אפליקציות ווב מורכבות בקובץ אחד: React, Tailwind ורכיבי shadcn.' },
  { name: 'webapp-testing', group: 'עיצוב ואתרים', repo: 'anthropics/skills', install: EXAMPLES, he: 'בדיקת אתרים בדפדפן אמיתי עם Playwright: לחיצות, צילומי מסך ולוגים.' },
  { name: 'theme-factory', group: 'עיצוב ואתרים', repo: 'anthropics/skills', install: EXAMPLES, he: 'ערכות נושא מוכנות (צבעים וגופנים) למצגות, מסמכים ואתרים.' },
  { name: 'brand-guidelines', group: 'עיצוב ואתרים', repo: 'anthropics/skills', install: EXAMPLES, he: 'מחיל שפת מותג קבועה (צבעים, גופנים, טון) על כל מה שנוצר.' },
  { name: 'canvas-design', group: 'אמנות ומדיה', repo: 'anthropics/skills', install: EXAMPLES, he: 'פוסטרים ועיצובים סטטיים ב־PNG ו־PDF.' },
  { name: 'algorithmic-art', group: 'אמנות ומדיה', repo: 'anthropics/skills', install: EXAMPLES, he: 'אמנות גנרטיבית עם p5.js: חלקיקים, שדות זרימה ותבניות.' },
  { name: 'slack-gif-creator', group: 'אמנות ומדיה', repo: 'anthropics/skills', install: EXAMPLES, he: 'GIF מונפשים קטנים שמתאימים ל־Slack.' },
  { name: 'mcp-builder', group: 'פיתוח', repo: 'anthropics/skills', install: EXAMPLES, he: 'מדריך לבניית שרת MCP שמחבר את Claude לשירות או API חיצוני.' },
  { name: 'skill-creator', group: 'פיתוח', repo: 'anthropics/skills', install: EXAMPLES, he: 'עוזר לכתוב סקיל חדש משלך: מבנה, תיאור טוב והוראות.' },
  { name: 'internal-comms', group: 'כתיבה', repo: 'anthropics/skills', install: EXAMPLES, he: 'עדכוני צוות, ניוזלטרים ודוחות סטטוס בפורמט קבוע.' },
  {
    name: 'superpowers',
    group: 'פיתוח',
    repo: 'obra/superpowers',
    install: ['/plugin marketplace add obra/superpowers-marketplace', '/plugin install superpowers@superpowers-marketplace'],
    he: 'אוסף שיטות עבודה לפיתוח: תכנון לפני קוד, בדיקות קודם (TDD), דיבוג שיטתי וסקירת קוד.',
  },
];

function CopyCmd({ lines }: { lines: string[] }) {
  const [done, setDone] = useState(false);
  const text = lines.join('\n');
  return (
    <div className="relative rounded-lg border border-white/10 bg-black/40 p-2 pe-10 font-mono text-[12px] leading-relaxed text-sky-100" dir="ltr">
      {lines.map((l) => (
        <div key={l} className="break-all">
          {l}
        </div>
      ))}
      <button
        onClick={() => {
          navigator.clipboard?.writeText(text).then(() => {
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          });
        }}
        className="absolute end-1.5 top-1.5 rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
        aria-label="העתק פקודה"
        title="העתק"
      >
        {done ? <Check className="size-4 text-emerald-400" /> : <Copy className="size-4" />}
      </button>
    </div>
  );
}

export default function SkillsCatalog({ installed }: { installed: InstalledSkill[] }) {
  const [q, setQ] = useState('');
  const have = useMemo(() => new Set(installed.map((s) => s.name)), [installed]);
  const match = (...xs: string[]) => !q.trim() || xs.join(' ').toLowerCase().includes(q.trim().toLowerCase());
  const shownInstalled = installed.filter((s) => match(s.name, s.description, HE[s.name] ?? ''));
  const shownCatalog = CATALOG.filter((s) => match(s.name, s.he, s.group, s.repo));
  const groups = [...new Set(shownCatalog.map((s) => s.group))];

  return (
    <FloorShell title="קטלוג סקילים" subtitle={`${installed.length} מותקנים בפרויקט · ${CATALOG.length} זמינים להתקנה`} color="#c084fc">
      <div className="relative mb-6">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="חיפוש סקיל: pdf, עיצוב, בדיקות…"
          aria-label="חיפוש סקיל"
          className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 pe-3 ps-9 outline-none focus:border-violet-400"
        />
      </div>

      <section aria-labelledby="inst" className="mb-10">
        <h2 id="inst" className="mb-3 flex items-center gap-2 text-xl font-extrabold">
          <CheckCircle2 className="size-5 text-emerald-400" /> מותקן בפרויקט ({shownInstalled.length})
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          {shownInstalled.map((s) => (
            <article key={s.kind + s.name} className="rounded-2xl border border-emerald-400/20 bg-emerald-500/[0.05] p-4">
              <div className="flex items-center gap-2">
                {s.kind === 'skill' ? <Puzzle className="size-4 text-violet-300" /> : s.kind === 'plugin' ? <Download className="size-4 text-sky-300" /> : <Terminal className="size-4 text-amber-300" />}
                <h3 className="font-mono font-bold" dir="ltr">
                  {s.kind === 'skill' ? `/${s.name}` : s.name}
                </h3>
                <span className="ms-auto shrink-0 whitespace-nowrap rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] text-emerald-300">{s.kind === 'skill' ? 'סקיל' : s.kind === 'plugin' ? 'תוסף' : 'כלי'} · מותקן</span>
              </div>
              <p dir="auto" className="mt-2 line-clamp-4 text-sm text-slate-200" title={HE[s.name] ? undefined : s.description}>
                {HE[s.name] ?? s.description}
              </p>
              {HE[s.name] && s.description && (
                <p className="mt-1 line-clamp-2 text-xs text-slate-500" dir="ltr">
                  {s.description}
                </p>
              )}
              <p className="mt-2 font-mono text-[11px] text-slate-500" dir="ltr">
                {s.where}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="add" className="mb-10">
        <h2 id="add" className="mb-1 flex items-center gap-2 text-xl font-extrabold">
          <Download className="size-5 text-sky-300" /> אפשר להוסיף ({shownCatalog.length})
        </h2>
        <p className="mb-4 text-sm text-slate-400">
          מדביקים את הפקודה בתוך Claude Code (בשורת הצ׳אט, לא בטרמינל). הפקודה הראשונה מוסיפה את המאגר פעם אחת, והשנייה מתקינה את החבילה. חבילה אחת של Anthropic כוללת כמה סקילים, וכל הסקילים שבה מותקנים יחד.
        </p>
        {groups.map((g) => (
          <div key={g} className="mb-6">
            <h3 className="mb-2 text-sm font-bold text-slate-300">{g}</h3>
            <div className="grid gap-3 md:grid-cols-2">
              {shownCatalog
                .filter((s) => s.group === g)
                .map((s) => (
                  <article key={s.name} className={cn('rounded-2xl border p-4', have.has(s.name) ? 'border-emerald-400/25 bg-emerald-500/[0.05]' : 'border-white/10 bg-white/[0.03]')}>
                    <div className="mb-1 flex items-center gap-2">
                      <h4 className="font-mono font-bold" dir="ltr">
                        {s.name}
                      </h4>
                      <span className="ms-auto text-[11px] text-slate-500" dir="ltr">
                        {s.repo}
                      </span>
                    </div>
                    <p className="mb-3 text-sm text-slate-200">{s.he}</p>
                    {have.has(s.name) ? <p className="text-xs text-emerald-300">כבר מותקן.</p> : <CopyCmd lines={s.install} />}
                  </article>
                ))}
            </div>
          </div>
        ))}
      </section>

      <section aria-labelledby="how" className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm leading-relaxed text-slate-300">
        <h2 id="how" className="mb-2 font-bold text-white">
          עוד שתי דרכים להתקין
        </h2>
        <p className="mb-2">
          <b>סקיל בודד ידנית:</b> מעתיקים את התיקייה שלו (עם הקובץ <code className="font-mono">SKILL.md</code>) אל <code className="font-mono">.claude/skills/&lt;שם&gt;/</code> בפרויקט. בכניסה הבאה ל־Claude Code הוא זמין, ומופיע גם
          כאן אחרי הבנייה הבאה של הקמפוס.
        </p>
        <p className="mb-2">
          <b>לכל מי שעובד על הפרויקט:</b> מוסיפים את התוסף ל־<code className="font-mono">.claude/settings.json</code>, כמו ש־ponytail מותקן היום:
        </p>
        <CopyCmd lines={['"extraKnownMarketplaces": { "anthropic-agent-skills": { "source": { "source": "github", "repo": "anthropics/skills" } } },', '"enabledPlugins": { "document-skills@anthropic-agent-skills": true }']} />
        <p className="mt-3 text-xs text-slate-500">הפקודות לפי ה־README של כל מאגר. כדאי להציץ במאגר לפני התקנה: סקיל יכול להריץ פקודות במחשב שלך.</p>
      </section>
    </FloorShell>
  );
}
