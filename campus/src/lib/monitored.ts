import { placedBuildings } from '@/lib/layout';
import { floors } from '@/data/floors';
import { districtById } from '@/data/districts';
import { useCampus } from '@/store/useCampus';

/** One row of the health board: a campus building or a tower floor. */
export interface MonitoredSite {
  key: string;
  kind: 'building' | 'floor';
  name: string;
  /** Where it is, in words ("בניין במתחם", "בניין AI · קומה 3"). */
  place: string;
  url: string;
  color: string;
  /** Takes the viewer to it in the campus. */
  go: () => void;
}

export const monitoredSites: MonitoredSite[] = [
  ...placedBuildings.map(
    (p): MonitoredSite => ({
      key: `b:${p.def.id}`,
      kind: 'building',
      name: p.def.name,
      place: 'בניין במתחם',
      url: p.def.url,
      color: p.def.color,
      go: () => useCampus.getState().goBuilding(p.def.id),
    }),
  ),
  ...floors.map(
    (f): MonitoredSite => ({
      key: `f:${f.id}`,
      kind: 'floor',
      name: f.title,
      place: `${districtById.get(f.district)?.name ?? f.categoryName} · קומה ${f.number}`,
      url: f.url,
      color: f.color,
      go: () => {
        const s = useCampus.getState();
        s.goCampus();
        s.setActiveFloor(f.index);
      },
    }),
  ),
];

export const monitoredUrls = [...new Set(monitoredSites.map((s) => s.url).filter(Boolean))];
