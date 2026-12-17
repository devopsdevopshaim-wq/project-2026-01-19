/**
 * ═══════════════════════════════════════════════════════════════
 *  campusData.ts — כל התוכן של הקמפוס נמצא כאן.
 *
 *  להוספת אתר:  מוסיפים אובייקט ל-`buildings`. בלי position הוא
 *                 ממוקם אוטומטית על הטבעת סביב הרחבה.
 *  להוספת חדר:   מוסיפים RoomDef ל-rooms של הבניין. הבניין גדל לבד.
 *  פעולות:        open-url | embed | webhook | status | json-metrics
 *
 *  אזהרה: האתר סטטי, ולכן כל כתובת שכתובה כאן (כולל webhooks)
 *  גלויה לכל מי שגולש. לעולם לא לשים כאן טוקנים או סיסמאות.
 * ═══════════════════════════════════════════════════════════════
 */
import type { BuildingDef, RoomDef } from './types';

const GH = 'https://devopsdevopshaim-wq.github.io';
const TOTO_DATA = 'https://raw.githubusercontent.com/devopsdevopshaim-wq/project-2026-01-19/toto-data';

/**
 * The standard room set for a site whose real tabs were not mapped yet.
 * Replace it with an explicit `rooms: [...]` array whenever you want.
 */
function standardRooms(url: string): RoomDef[] {
  return [
    {
      id: 'dashboard',
      name: 'לוח בקרה',
      kind: 'dashboard',
      description: 'המסך הראשי של המערכת: מצב כללי ומעבר מהיר לאתר.',
      actions: [
        { type: 'open-url', label: 'פתח את האתר', url },
        { type: 'status', label: 'בדיקת זמינות', url },
      ],
    },
    {
      id: 'analytics',
      name: 'אנליטיקה',
      kind: 'analytics',
      description: 'מדדים ונתוני שימוש. יחובר כשתהיה לאתר נקודת נתונים ציבורית (JSON).',
      actions: [{ type: 'status', label: 'זמן תגובה של האתר', url }],
    },
    {
      id: 'clients',
      name: 'ניהול לקוחות',
      kind: 'clients',
      description: 'לקוחות, פניות ותהליכי עבודה.',
      actions: [{ type: 'webhook', label: 'הפעל תהליך אוטומטי', url: '', method: 'POST', body: { source: 'campus' } }],
    },
    {
      id: 'admin',
      name: 'הגדרות וניהול',
      kind: 'admin',
      description: 'חדר השרתים: הגדרות, הרשאות ותחזוקה.',
      actions: [
        { type: 'status', label: 'בדיקת שרת', url },
        { type: 'webhook', label: 'הרץ תחזוקה', url: '', method: 'POST', body: { task: 'maintenance' } },
      ],
    },
    {
      id: 'preview',
      name: 'פורטל תצוגה חיה',
      kind: 'preview',
      description: 'האתר עצמו, מוטמע בתוך הקמפוס.',
      actions: [
        { type: 'embed', label: 'תצוגה חיה בתוך הקמפוס', url },
        { type: 'open-url', label: 'פתח בלשונית חדשה', url },
      ],
    },
  ];
}

const SPIDER_URL = `${GH}/devops-hub/portfolio/`;
const TOTO_URL = `${GH}/project-2026-01-19/toto/`;
const NETPLAN_URL = `${GH}/devops-hub/netplan/`;
const GAME_URL = `${GH}/project-2026-01-19/game/`;
const OFFICE_URL = 'https://smart-office-assistant.onrender.com/';
const MAGNETS_URL = `${GH}/devops-hub/frame-studio/`;
const PARKING_URL = `${GH}/devops-hub/robotic-parking/`;
const FINANCE_URL = `${GH}/devops-hub/finance-hub/`;
const FREE_TOOLS_URL = `${GH}/project-2026-01-19/free-tools/`;

export const buildings: BuildingDef[] = [
  {
    id: 'spider',
    name: 'SPIDER מרכז פיקוד',
    tagline: 'הפורטפוליו המרכזי: כל האתרים במקום אחד',
    url: SPIDER_URL,
    color: '#38bdf8',
    archetype: 'spire',
    icon: 'Radar',
    position: [0, 0],
    rooms: [
      {
        id: 'command',
        name: 'חדר פיקוד',
        kind: 'dashboard',
        description: 'מבט על כל הפרויקטים והסטטוס שלהם.',
        actions: [
          { type: 'open-url', label: 'פתח את SPIDER', url: SPIDER_URL },
          { type: 'status', label: 'בדיקת זמינות', url: SPIDER_URL },
        ],
      },
      {
        id: 'catalog',
        name: 'קטלוג פרויקטים',
        kind: 'data',
        description: 'רשימת הפרויקטים (projects.json) כפי שמתפרסמת בפורטפוליו.',
        actions: [{ type: 'embed', label: 'הצג את הקטלוג', url: SPIDER_URL }],
      },
      {
        id: 'analytics',
        name: 'אנליטיקה',
        kind: 'analytics',
        description: 'מדדי זמינות של כל האתרים בקמפוס.',
        actions: [
          { type: 'status', label: 'SPIDER', url: SPIDER_URL },
          { type: 'status', label: 'טוטו חכם', url: TOTO_URL },
          { type: 'status', label: 'נט פלאן', url: NETPLAN_URL },
          { type: 'status', label: 'חזית הניאון', url: GAME_URL },
        ],
      },
      {
        id: 'admin',
        name: 'הגדרות וניהול',
        kind: 'admin',
        description: 'תחזוקה ותהליכים אוטומטיים.',
        actions: [{ type: 'webhook', label: 'רענון צילומי מסך', url: '', method: 'POST', body: { task: 'screenshots' } }],
      },
      {
        id: 'preview',
        name: 'פורטל תצוגה חיה',
        kind: 'preview',
        description: 'הפורטפוליו עצמו, מוטמע בקמפוס.',
        actions: [
          { type: 'embed', label: 'תצוגה חיה', url: SPIDER_URL },
          { type: 'open-url', label: 'פתח בלשונית חדשה', url: SPIDER_URL },
        ],
      },
    ],
  },
  {
    id: 'office-assistant',
    name: 'עוזר משרד חכם',
    tagline: 'אוטומציה וניהול משימות למשרד',
    url: OFFICE_URL,
    color: '#a78bfa',
    archetype: 'terraces',
    icon: 'Bot',
    rooms: standardRooms(OFFICE_URL),
  },
  {
    id: 'prime-magnets',
    name: 'פריים מגנטים',
    tagline: 'אתר מכירות ומוצרים',
    url: MAGNETS_URL,
    color: '#f43f5e',
    archetype: 'cantilever',
    icon: 'Magnet',
    rooms: standardRooms(MAGNETS_URL),
  },
  {
    id: 'park-plan',
    name: 'פארק-פלאן',
    tagline: 'תכנון וניהול חניות',
    url: PARKING_URL,
    color: '#22c55e',
    archetype: 'solar',
    icon: 'ParkingSquare',
    rooms: standardRooms(PARKING_URL),
  },
  {
    id: 'financial-compass',
    name: 'מצפן פיננסי',
    tagline: 'ניהול ותכנון פיננסי',
    url: FINANCE_URL,
    color: '#f59e0b',
    archetype: 'dome',
    icon: 'Compass',
    rooms: standardRooms(FINANCE_URL),
  },
  {
    id: 'toto',
    name: 'טוטו חכם',
    tagline: 'ניחושי טוטו כדורגל עם מודל שלומד',
    url: TOTO_URL,
    color: '#10b981',
    archetype: 'ring',
    icon: 'Trophy',
    rooms: [
      {
        id: 'form',
        name: 'הטופס שלי',
        kind: 'dashboard',
        description: 'בניית טופס 16 המשחקים: 1/X/2, כפולים ומשולשים.',
        actions: [
          { type: 'open-url', label: 'פתח את הטופס', url: TOTO_URL },
          {
            type: 'json-metrics',
            label: 'מחזור נוכחי',
            url: `${TOTO_DATA}/toto_week.json`,
            fields: [
              { key: 'round', label: 'מחזור', format: 'text' },
              { key: 'until', label: 'עד תאריך', format: 'date' },
              { key: 'games.length', label: 'משחקים בטופס', format: 'number' },
            ],
          },
        ],
      },
      {
        id: 'week',
        name: 'משחקי השבוע',
        kind: 'data',
        description: 'כל המשחקים בטווח תאריכים עם הסתברות לכל תוצאה.',
        actions: [{ type: 'embed', label: 'הצג את משחקי השבוע', url: TOTO_URL }],
      },
      {
        id: 'review',
        name: 'סקירת משחק',
        kind: 'clients',
        description: 'ראש בראש, כושר, טבלה, צפי שערים וניתוח מילולי.',
        actions: [{ type: 'open-url', label: 'פתח סקירת משחק', url: TOTO_URL }],
      },
      {
        id: 'tables',
        name: 'טבלאות',
        kind: 'analytics',
        description: 'טבלה מחושבת לכל ליגה ופרופיל קבוצה.',
        actions: [{ type: 'open-url', label: 'פתח טבלאות', url: TOTO_URL }],
      },
      {
        id: 'learning',
        name: 'דיוק ולמידה',
        kind: 'lab',
        description: 'ביצועי המודל בבדיקה לאחור. הנתונים מתעדכנים כל שעתיים.',
        actions: [
          {
            type: 'json-metrics',
            label: 'ביצועי המודל (חי)',
            url: `${TOTO_DATA}/model.json`,
            fields: [
              { key: 'updatedAt', label: 'עדכון אחרון', format: 'text' },
              { key: 'eval.combined.acc', label: 'ניחוש בודד צודק', format: 'percent' },
              { key: 'eval.combined.top2', label: 'כפול צודק', format: 'percent' },
              { key: 'eval.combined.n', label: 'משחקים בבדיקה', format: 'number' },
              { key: 'eval.combined.logloss', label: 'Log-loss', format: 'number' },
            ],
          },
          { type: 'status', label: 'זמינות האתר', url: TOTO_URL },
        ],
      },
    ],
  },
  {
    id: 'netplan',
    name: 'נט פלאן',
    tagline: 'תכנון רשתות תקשורת וסריקה חיה',
    url: NETPLAN_URL,
    color: '#06b6d4',
    archetype: 'datacenter',
    icon: 'Network',
    rooms: [
      {
        id: 'planner',
        name: 'תכנון רשת',
        kind: 'dashboard',
        description: 'שרטוט הרשת, ציוד וכבילה.',
        actions: [
          { type: 'open-url', label: 'פתח את נט פלאן', url: NETPLAN_URL },
          { type: 'status', label: 'בדיקת זמינות', url: NETPLAN_URL },
        ],
      },
      {
        id: 'live-scan',
        name: 'סריקה חיה',
        kind: 'admin',
        description: 'השוואת המכשירים ברשת לתוכנית. דורש את הסוכן המקומי (netplan/agent) רץ במחשב שלך.',
        actions: [{ type: 'open-url', label: 'פתח את לשונית הסריקה', url: NETPLAN_URL }],
      },
      {
        id: 'preview',
        name: 'פורטל תצוגה חיה',
        kind: 'preview',
        description: 'נט פלאן מוטמע בקמפוס.',
        actions: [{ type: 'embed', label: 'תצוגה חיה', url: NETPLAN_URL }],
      },
    ],
  },
  {
    id: 'neon-front',
    name: 'חזית הניאון',
    tagline: 'משחק אסטרטגיה תלת-ממדי לכיבוש שטחים',
    url: GAME_URL,
    color: '#ec4899',
    archetype: 'arena',
    icon: 'Gamepad2',
    rooms: [
      {
        id: 'portal',
        name: 'פורטל המשחק',
        kind: 'preview',
        description: 'שחק ישירות מתוך הקמפוס.',
        actions: [
          { type: 'embed', label: 'שחק עכשיו', url: GAME_URL },
          { type: 'open-url', label: 'פתח במסך מלא', url: GAME_URL },
        ],
      },
      {
        id: 'worlds',
        name: 'עולמות',
        kind: 'dashboard',
        description: 'חמישה עולמות: חוף הניאון, מדבר הזהב, רכס הקרח, ארץ הגעש, מטרופולין 2099.',
        actions: [{ type: 'open-url', label: 'למסך העולמות', url: GAME_URL }],
      },
      {
        id: 'research',
        name: 'מעבדת מחקר',
        kind: 'lab',
        description: '24 מחקרים: יחידות, כלכלה, צבא ויכולות מיוחדות.',
        actions: [{ type: 'status', label: 'בדיקת זמינות', url: GAME_URL }],
      },
    ],
  },
  {
    id: 'free-tools',
    name: 'ספריית הכלים החינמיים',
    tagline: '69 כלים חינמיים: AI, עיצוב, עריכה ותובנות',
    url: FREE_TOOLS_URL,
    color: '#00a862',
    archetype: 'terraces',
    icon: 'Library',
    rooms: [
      {
        id: 'catalog',
        name: 'הספרייה',
        kind: 'preview',
        description: 'כל 69 הכלים עם חיפוש, סינון וקישור לאתר הרשמי של כל אחד.',
        actions: [
          { type: 'embed', label: 'תצוגה חיה בתוך הקמפוס', url: FREE_TOOLS_URL },
          { type: 'open-url', label: 'פתח בלשונית חדשה', url: FREE_TOOLS_URL },
          { type: 'status', label: 'בדיקת זמינות', url: FREE_TOOLS_URL },
        ],
      },
      {
        id: 'ai',
        name: 'AI במקום מנויים',
        kind: 'dashboard',
        description: '14 חלופות חינמיות, כל אחת לצד הכלי בתשלום שהיא מחליפה.',
        actions: [{ type: 'open-url', label: 'לחלופות', url: `${FREE_TOOLS_URL}#cat-ai` }],
      },
      {
        id: 'content',
        name: 'מערכת תוכן עם Claude',
        kind: 'lab',
        description: 'Remotion, Whisper, HyperFrames, yt-dlp ועוד: הכלים שנותנים ל-Claude לערוך, לשמוע ולהנפיש.',
        actions: [{ type: 'open-url', label: 'לכלי מערכת התוכן', url: `${FREE_TOOLS_URL}#cat-content` }],
      },
      {
        id: 'design',
        name: 'עיצוב ועריכה',
        kind: 'clients',
        description: 'עיצוב וגרפיקה, עריכת תמונות, ועריכת וידאו וסאונד.',
        actions: [
          { type: 'open-url', label: 'עיצוב וגרפיקה', url: `${FREE_TOOLS_URL}#cat-design` },
          { type: 'open-url', label: 'עריכת תמונות', url: `${FREE_TOOLS_URL}#cat-photo` },
          { type: 'open-url', label: 'עריכת וידאו וסאונד', url: `${FREE_TOOLS_URL}#cat-video` },
        ],
      },
      {
        id: 'insights',
        name: 'תובנות ואנליטיקה',
        kind: 'analytics',
        description: 'Google Analytics, Search Console, Trends, Clarity ועוד.',
        actions: [{ type: 'open-url', label: 'לכלי התובנות', url: `${FREE_TOOLS_URL}#cat-insights` }],
      },
      {
        id: 'local',
        name: 'AI מקומי',
        kind: 'data',
        description: 'Wan2GP, ComfyUI, Ollama ו-LM Studio, שרצים על המחשב בלי מנוי.',
        actions: [{ type: 'open-url', label: 'לכלי ה-AI המקומי', url: `${FREE_TOOLS_URL}#cat-local` }],
      },
    ],
  },
];

/** Scene-wide layout settings. */
export const campusLayout = {
  /** Radius of the ring that auto-placed buildings sit on. */
  ringRadius: 54,
  /** Size of one room cell (world units). */
  roomSize: 7,
  /** Gap between room cells. */
  roomGap: 0.6,
};
