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
import type { Archetype, BuildingDef, DistrictDef, IconName, RoomDef, RoomKind } from './types';
import portfolio from './portfolio.json';

interface PortfolioProject {
  id: string;
  title: string;
  desc: string;
  category: string;
  url: string;
  features: string[];
  tech: string[];
}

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

const coreBuildings: BuildingDef[] = [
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
    portfolioId: 'smart-office-assistant',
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
    portfolioId: 'frame-studio',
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
    portfolioId: 'robotic-parking',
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
    portfolioId: 'finance-hub',
    color: '#f59e0b',
    archetype: 'dome',
    icon: 'Compass',
    rooms: standardRooms(FINANCE_URL),
  },
  {
    id: 'toto',
    portfolioId: 'toto-smart',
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
    portfolioId: 'netplan',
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
    portfolioId: 'neon-warfront',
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
];

/* ═══════════════════════ districts: the rest of SPIDER ═══════════════════════
 * Every other project in SPIDER's projects.json (synced before each build into
 * portfolio.json) becomes a building in the district of its category. Rooms are
 * generated from the project's feature list. Projects without a live URL appear as
 * construction sites. To customise one, add it to coreBuildings above with the same
 * portfolioId and it is taken out of its district automatically.
 */
const DISTRICT_STYLE: Record<string, { color: string; icon: IconName; archetypes: Archetype[] }> = {
  web: { color: '#60a5fa', icon: 'Globe', archetypes: ['terraces', 'cantilever', 'solar', 'arena'] },
  ai: { color: '#c084fc', icon: 'Brain', archetypes: ['dome', 'terraces', 'cantilever'] },
  devops: { color: '#22d3ee', icon: 'Server', archetypes: ['datacenter', 'solar', 'cantilever'] },
  tools: { color: '#fbbf24', icon: 'Wrench', archetypes: ['solar', 'cantilever', 'terraces', 'arena'] },
  home: { color: '#4ade80', icon: 'House', archetypes: ['terraces', 'dome'] },
  data: { color: '#2dd4bf', icon: 'Database', archetypes: ['datacenter', 'ring'] },
  lotto: { color: '#f472b6', icon: 'Dices', archetypes: ['arena', 'ring', 'dome'] },
  study: { color: '#fb923c', icon: 'BookOpen', archetypes: ['dome', 'terraces', 'ring'] },
  other: { color: '#a3a3a3', icon: 'Presentation', archetypes: ['cantilever', 'arena'] },
};

const ROOM_KINDS: RoomKind[] = ['dashboard', 'analytics', 'data', 'clients', 'lab'];

function shortName(text: string, max = 22) {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const sp = cut.lastIndexOf(' ');
  return (sp > 10 ? cut.slice(0, sp) : cut) + '…';
}

function portfolioRooms(p: PortfolioProject): RoomDef[] {
  const features = p.features.length ? p.features : [p.desc || p.title];
  const rooms: RoomDef[] = features.slice(0, 3).map((f, i) => ({
    id: `f${i + 1}`,
    name: shortName(f),
    kind: ROOM_KINDS[i % ROOM_KINDS.length],
    description: f,
    actions: p.url
      ? [
          { type: 'open-url', label: 'פתח את האתר', url: p.url },
          { type: 'status', label: 'בדיקת זמינות', url: p.url },
        ]
      : [],
  }));
  rooms.push(
    p.url
      ? {
          id: 'preview',
          name: 'פורטל תצוגה חיה',
          kind: 'preview',
          description: p.desc,
          actions: [
            { type: 'embed', label: 'תצוגה חיה בתוך הקמפוס', url: p.url },
            { type: 'open-url', label: 'פתח בלשונית חדשה', url: p.url },
          ],
        }
      : {
          id: 'plan',
          name: 'תוכנית הפרויקט',
          kind: 'lab',
          description: `${p.desc}${p.tech.length ? ` · טכנולוגיות: ${p.tech.join(', ')}` : ''} · הפרויקט עוד לא באוויר: כשתתווסף לו כתובת ב-SPIDER הוא ייבנה כאן לבד.`,
          actions: [],
        },
  );
  return rooms;
}

const coreIds = new Set(coreBuildings.map((b) => b.portfolioId ?? b.id));
const counters: Record<string, number> = {};

export const districts: DistrictDef[] = Object.entries(portfolio.categories as Record<string, string>)
  .map(([id, name]) => ({ id, name, color: (DISTRICT_STYLE[id] ?? DISTRICT_STYLE.other).color, icon: (DISTRICT_STYLE[id] ?? DISTRICT_STYLE.other).icon }))
  .filter((d) => portfolio.projects.some((p) => p.category === d.id && !coreIds.has(p.id)));

const districtBuildings: BuildingDef[] = (portfolio.projects as PortfolioProject[])
  .filter((p) => !coreIds.has(p.id) && districts.some((d) => d.id === p.category))
  .map((p) => {
    const style = DISTRICT_STYLE[p.category] ?? DISTRICT_STYLE.other;
    const n = (counters[p.category] = (counters[p.category] ?? -1) + 1);
    const live = !!p.url;
    return {
      id: p.id,
      portfolioId: p.id,
      name: p.title,
      tagline: shortName(p.desc || p.title, 70),
      url: p.url,
      color: style.color,
      archetype: live ? style.archetypes[n % style.archetypes.length] : 'construction',
      icon: style.icon,
      district: p.category,
      status: live ? 'live' : 'construction',
      rooms: portfolioRooms(p),
    } satisfies BuildingDef;
  });

export const buildings: BuildingDef[] = [...coreBuildings, ...districtBuildings];

/** Scene-wide layout settings. */
export const campusLayout = {
  /** Radius of the ring that auto-placed buildings sit on. */
  ringRadius: 54,
  /** Size of one room cell (world units). */
  roomSize: 7,
  /** Gap between room cells. */
  roomGap: 0.6,
};
