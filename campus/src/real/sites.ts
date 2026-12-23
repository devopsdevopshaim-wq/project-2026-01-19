import { create } from 'zustand';
import { placedBuildings } from '@/lib/layout';
import { floors } from '@/data/floors';
import { districtById } from '@/data/districts';

/**
 * Every site of the campus (the 8 campus buildings and every tower floor), each with a fixed
 * home in one of four real areas of Silicon Valley (see HOME). Sites of one group (tower) sit
 * on neighbouring real buildings, so a group reads as a block on the map.
 */
export type AreaId = 'apple' | 'googleplex' | 'paloalto' | 'mountainview';

export const AREAS: Record<AreaId, { name: string; place: string; file: string }> = {
  apple: { name: 'Apple Park', place: 'קופרטינו', file: 'siliconvalley.json' },
  googleplex: { name: 'Googleplex', place: 'מאונטן וויו', file: 'googleplex.json' },
  paloalto: { name: 'Palo Alto', place: 'מרכז פאלו אלטו', file: 'paloalto.json' },
  mountainview: { name: 'Mountain View', place: 'מרכז מאונטן וויו', file: 'mountainview.json' },
};
export const AREA_IDS = Object.keys(AREAS) as AreaId[];
export const isArea = (a: string | null): a is AreaId => !!a && a in AREAS;

/** Which area each group lives in: the campus and the web tower at Apple Park, and so on. */
const HOME: Record<string, AreaId> = {
  campus: 'apple',
  web: 'apple',
  ai: 'googleplex',
  devops: 'googleplex',
  tools: 'paloalto',
  home: 'paloalto',
  data: 'mountainview',
  lotto: 'mountainview',
  study: 'mountainview',
  other: 'mountainview',
};

export interface RealSite {
  key: string;
  name: string;
  url: string;
  color: string;
  /** Group heading: "מתחם ראשי" or the tower's name. */
  group: string;
  groupId: string;
  /** "בניין במתחם" or "קומה 3". */
  place: string;
  area: AreaId;
  /** What the site does (one line) and words to find it by. */
  desc: string;
  words: string;
}

export const SITES: RealSite[] = [
  ...placedBuildings.map(
    (p): RealSite => ({
      key: `b:${p.def.id}`,
      name: p.def.name,
      url: p.def.url,
      color: p.def.color,
      group: 'מתחם ראשי',
      groupId: 'campus',
      place: 'בניין במתחם',
      area: 'apple',
      desc: p.def.tagline,
      words: p.def.rooms.map((r) => r.name).join(' '),
    }),
  ),
  ...floors.map(
    (f): RealSite => ({
      key: `f:${f.id}`,
      name: f.title,
      url: f.url,
      color: f.color,
      group: districtById.get(f.district)?.name ?? f.categoryName,
      groupId: f.district,
      place: `קומה ${f.number}`,
      area: HOME[f.district] ?? 'mountainview',
      desc: f.desc,
      words: [f.categoryName, ...f.features, ...f.tech].join(' '),
    }),
  ),
];

export const siteByKey = new Map(SITES.map((s) => [s.key, s]));

/** Groups in display order, each with its sites. */
export function groupsOf(sites: RealSite[]) {
  const out: { id: string; name: string; color: string; area: AreaId; sites: RealSite[] }[] = [];
  for (const s of sites) {
    let g = out.find((x) => x.id === s.groupId);
    if (!g) {
      g = { id: s.groupId, name: s.group, color: s.color, area: s.area, sites: [] };
      out.push(g);
    }
    g.sites.push(s);
  }
  return out;
}

export interface Host {
  at: [number, number];
  h: number;
  area: number;
  /** The building's real footprint (outline drawn around a site's building). */
  ring?: number[];
  holes?: number[][];
}

/**
 * Places each site of the area on its own real building. Greedy and deterministic: each group
 * starts on the largest free building and takes the free buildings nearest to that one.
 */
export function assignHosts(area: AreaId, candidates: Host[]) {
  const free = [...candidates];
  const out = new Map<string, Host>();
  for (const g of groupsOf(SITES.filter((s) => s.area === area))) {
    if (!free.length) break;
    const anchor = free.shift()!;
    out.set(g.sites[0].key, anchor);
    for (const s of g.sites.slice(1)) {
      if (!free.length) break;
      let best = 0;
      let bd = Infinity;
      free.forEach((c, i) => {
        const d = Math.hypot(c.at[0] - anchor.at[0], c.at[1] - anchor.at[1]);
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
      out.set(s.key, free.splice(best, 1)[0]);
    }
  }
  return out;
}

/** What the viewer is looking at; shared by the 3D scene and the navigation panel. */
export const useNav = create<{
  area: AreaId;
  selected: string | null;
  hovered: string | null;
  /** Bumped to fly back to the area overview. */
  home: number;
  /** The camera is close enough to label every pin. */
  close: boolean;
  /** Street view: the camera stands on the street in front of the chosen site. */
  street: boolean;
}>(() => ({ area: 'apple', selected: null, hovered: null, home: 0, close: false, street: false }));

export function selectSite(key: string | null) {
  if (!key) return useNav.setState({ selected: null, street: false });
  const s = siteByKey.get(key);
  if (!s) return;
  useNav.setState({ selected: key, area: s.area, street: false });
  const u = new URL(window.location.href);
  u.searchParams.set('site', key);
  u.searchParams.delete('area');
  window.history.replaceState(null, '', u);
}

export function setArea(area: AreaId) {
  useNav.setState((st) => ({ area, selected: null, street: false, home: st.home + 1 }));
  const u = new URL(window.location.href);
  u.searchParams.set('area', area);
  u.searchParams.delete('site');
  window.history.replaceState(null, '', u);
}

/** Next / previous site in the list order (crossing to the other area at the ends). */
export function stepSite(dir: 1 | -1) {
  const cur = useNav.getState().selected;
  const i = cur ? SITES.findIndex((s) => s.key === cur) : -1;
  const n = SITES.length;
  const next = SITES[(((i < 0 ? (dir > 0 ? -1 : 0) : i) + dir) % n + n) % n];
  selectSite(next.key);
}

/* ---------- links between the sites (collected weekly from the live pages) ---------- */

const LINKS_URL = 'https://raw.githubusercontent.com/devopsdevopshaim-wq/project-2026-01-19/links-data/links.json';

export interface LinksData {
  updated: string;
  edges: [string, string][];
  pages: Record<string, { status: number; title?: string; desc?: string }>;
}

export const useLinks = create<{ data: LinksData | null }>(() => ({ data: null }));

let linksAsked = false;
/** Loads links.json once (?linksBase= points at another copy, for tests). */
export function loadLinks() {
  if (linksAsked) return;
  linksAsked = true;
  const base = new URLSearchParams(window.location.search).get('linksBase');
  fetch(base ? base + 'links.json' : LINKS_URL, { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : null))
    .then((d: LinksData | null) => d?.edges && useLinks.setState({ data: d }))
    .catch(() => {});
}

/** Sites this one links to, and sites that link to it. */
export function linksOf(key: string, d: LinksData | null) {
  const out: string[] = [];
  const inn: string[] = [];
  for (const [a, b] of d?.edges ?? []) {
    if (a === key && siteByKey.has(b) && !out.includes(b)) out.push(b);
    if (b === key && siteByKey.has(a) && !inn.includes(a)) inn.push(a);
  }
  return { out, inn };
}
