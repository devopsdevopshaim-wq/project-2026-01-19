/**
 * The SPIDER tower: one floor per project in SPIDER's portfolio
 * (devops-hub/portfolio/projects.json, synced into portfolio.json before every build).
 * Floors are grouped by category from the ground up; private projects are never synced.
 */
import portfolio from './portfolio.json';

export interface Floor {
  /** 0-based index from the bottom of the tower. */
  index: number;
  /** Floor number shown to people (1 = first floor above the lobby). */
  number: number;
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

const categories = portfolio.categories as Record<string, string>;
const order = Object.keys(categories);

export const floors: Floor[] = (portfolio.projects as PortfolioProject[])
  .slice()
  .sort((a, b) => {
    const ca = order.indexOf(a.category);
    const cb = order.indexOf(b.category);
    if (ca !== cb) return (ca < 0 ? 99 : ca) - (cb < 0 ? 99 : cb);
    // live sites first inside a category, then alphabetically
    if (!!a.url !== !!b.url) return a.url ? -1 : 1;
    return a.title.localeCompare(b.title, 'he');
  })
  .map((p, index) => ({
    index,
    number: index + 1,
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

/** Tower geometry, shared by the 3D tower, the camera and the visit choreography. */
export const TOWER = {
  /** Top of the podium roof (local y of the SPIDER building). */
  baseY: 5.6,
  floorH: 3.2,
  width: 14,
  depth: 11,
  /** The tower is set back slightly on the podium. */
  z: -1,
  /** External glass elevator, on the tower's east side (local x). */
  liftX: 8.6,
  liftZ: -1,
  /** Lobby door in the podium's front façade, in line with the lift. */
  doorX: 8.6,
};

export function floorY(index: number) {
  return TOWER.baseY + index * TOWER.floorH;
}

export const TOWER_TOP = floorY(floors.length);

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
