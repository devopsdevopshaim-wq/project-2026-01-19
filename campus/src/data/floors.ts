/**
 * SPIDER's projects as floors of the neighbourhood's smart buildings: one building per
 * SPIDER category, one floor per project (devops-hub/portfolio/projects.json, synced into
 * portfolio.json before every build). Private projects are never synced.
 */
import portfolio from './portfolio.json';

export interface Floor {
  /** Global 0-based index (stable id for the store and the hit volumes). */
  index: number;
  /** Floor number inside its building, shown to people (1 = first floor above the lobby). */
  number: number;
  /** The building (= SPIDER category) this floor is in. */
  district: string;
  id: string;
  title: string;
  desc: string;
  category: string;
  categoryName: string;
  color: string;
  /** Empty = the project has no live URL yet. */
  url: string;
  features: string[];
  tech: string[];
}

/** Colour per SPIDER category (used for the floor bands and the directory). */
export const CATEGORY_COLOR: Record<string, string> = {
  web: '#60a5fa',
  ai: '#c084fc',
  devops: '#22d3ee',
  tools: '#fbbf24',
  home: '#4ade80',
  data: '#2dd4bf',
  lotto: '#f472b6',
  study: '#fb923c',
  other: '#a3a3a3',
};

interface PortfolioProject {
  id: string;
  title: string;
  desc: string;
  category: string;
  url: string;
  features: string[];
  tech: string[];
}

/**
 * Floors served by this campus itself (not in SPIDER, so the portfolio sync never removes them):
 * the market floor, the skills catalogue and the gallery of every site.
 */
const SELF = 'https://devopsdevopshaim-wq.github.io/project-2026-01-19/3d';
export const LOCAL_PROJECTS: PortfolioProject[] = [
  {
    id: 'market-floor',
    title: 'בורסה ומדדים — נתונים והמלצות',
    desc: 'בורסת תל אביב חיה: מדדי ת"א 35 ו־125, דולר ואירו, 20 המניות הגדולות עם מגמות וסיכון, והמלצות מסוננות לפי הנתונים.',
    category: 'data',
    url: `${SELF}/market/`,
    features: ['מדדים ומטבעות עם גרף 6 חודשים', 'טבלת מניות: יום, 3 ו־6 חודשים, ממוצע 50, תנודתיות', 'המלצות: מגמה יציבה ביחס לסיכון, רחוקות מהשיא, מגמת ירידה', 'מתעדכן כל רבע שעה בשעות המסחר'],
    tech: ['Next.js', 'Yahoo Finance', 'GitHub Actions'],
  },
  {
    id: 'skills-catalog',
    title: 'קטלוג סקילים',
    desc: 'כל הסקילים ל־Claude Code: מה מותקן בפרויקט, מה אפשר להוסיף, ופקודת התקנה מוכנה להעתקה לכל אחד.',
    category: 'ai',
    url: `${SELF}/skills/`,
    features: ['הסקילים המותקנים, ישר מקבצי ה־SKILL.md', 'סקילים רשמיים של Anthropic להתקנה', 'פקודת התקנה להעתקה', 'חיפוש וסינון'],
    tech: ['Claude Code', 'Agent Skills'],
  },
  {
    id: 'sites-gallery',
    title: 'גלריית האתרים',
    desc: 'כל האתרים שלך במקום אחד: כרטיס לכל אתר עם תצוגה חיה, תכונות, טכנולוגיות, מצב ומעבר למפה.',
    category: 'web',
    url: `${SELF}/gallery/`,
    features: ['כרטיס לכל אתר עם מצב חי', 'תצוגה חיה של האתר בתוך הכרטיס', 'סינון לפי קבוצה וחיפוש', 'מעבר לאתר במפה האמיתית'],
    tech: ['Next.js'],
  },
];

const categories = portfolio.categories as Record<string, string>;
const order = Object.keys(categories);

const sorted = [...(portfolio.projects as PortfolioProject[]), ...LOCAL_PROJECTS.filter((l) => !(portfolio.projects as PortfolioProject[]).some((p) => p.id === l.id))]
  .slice()
  .sort((a, b) => {
    const ca = order.indexOf(a.category);
    const cb = order.indexOf(b.category);
    if (ca !== cb) return (ca < 0 ? 99 : ca) - (cb < 0 ? 99 : cb);
    // live sites first inside a category, then alphabetically
    if (!!a.url !== !!b.url) return a.url ? -1 : 1;
    return a.title.localeCompare(b.title, 'he');
  })
  ;

const levelIn: Record<string, number> = {};
export const floors: Floor[] = sorted.map((p, index) => ({
    index,
    number: (levelIn[p.category] = (levelIn[p.category] ?? 0) + 1),
    district: p.category,
    id: p.id,
    title: p.title,
    desc: p.desc,
    category: p.category,
    categoryName: categories[p.category] ?? p.category,
    color: CATEGORY_COLOR[p.category] ?? CATEGORY_COLOR.other,
    url: p.url,
    features: p.features,
    tech: p.tech,
  }));

export const floorById = new Map(floors.map((f) => [f.id, f]));

/**
 * Hosts that refuse to be shown inside another page (or are only reliable in their own tab).
 * Their floors open in a new tab instead of the in-campus window.
 */
const NO_EMBED_HOSTS = ['gamma.app', 'rork.com'];
export function canEmbed(url: string) {
  try {
    const h = new URL(url).hostname;
    return !NO_EMBED_HOSTS.some((x) => h === x || h.endsWith('.' + x));
  } catch {
    return false;
  }
}
/** Free Render services sleep when idle: the first load can take up to a minute. */
export function isSleepyHost(url: string) {
  return /\.onrender\.com$/.test((() => { try { return new URL(url).hostname; } catch { return ''; } })());
}
