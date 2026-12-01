import { buildings, campusLayout, districts } from '@/data/campusData';
import type { Archetype, BuildingDef, RoomDef } from '@/data/types';

export interface RoomCell {
  room: RoomDef;
  /** Centre of the room in building-local space. */
  local: [number, number];
  /** Centre of the room in world space. */
  world: [number, number];
  size: number;
}

export interface PlacedBuilding {
  def: BuildingDef;
  index: number;
  position: [number, number];
  /** Footprint width (x) and depth (z). */
  width: number;
  depth: number;
  height: number;
  /** Unit vector from the plaza centre towards the building ([0,1] for the centre one). */
  facing: [number, number];
  /** Rotation around Y so the building's front (local +z) faces the plaza. */
  rotationY: number;
  /** World direction of the building's front (where the camera looks in from). */
  front: [number, number];
  cells: RoomCell[];
  /** District id (undefined for core buildings around the main plaza). */
  district?: string;
}

export interface DistrictLayout {
  id: string;
  name: string;
  color: string;
  center: [number, number];
  /** Direction from the campus centre to the district (radians, same convention as paths). */
  angle: number;
  /** Paved plaza in the middle of the district. */
  plazaR: number;
  /** Radius the buildings stand on. */
  ringR: number;
  /** Everything of the district fits in this radius. */
  outerR: number;
  buildingIds: string[];
}

const HEIGHT: Record<Archetype, number> = {
  spire: 40,
  terraces: 12,
  cantilever: 8.6,
  solar: 7,
  dome: 11,
  ring: 7,
  datacenter: 9,
  arena: 8.5,
  construction: 11,
};

function roomGrid(count: number) {
  const cols = Math.max(1, Math.ceil(Math.sqrt(count)));
  const rows = Math.max(1, Math.ceil(count / cols));
  return { cols, rows };
}

function footprint(def: BuildingDef) {
  const { roomSize, roomGap } = campusLayout;
  const { cols, rows } = roomGrid(def.rooms.length);
  const step = roomSize + roomGap;
  return { cols, rows, step, width: cols * step + roomGap, depth: rows * step + roomGap };
}

/**
 * Places a building at `position`, rotated so its front faces `center`
 * (the main plaza for core buildings, the district plaza for the others).
 */
function place(def: BuildingDef, index: number, position: [number, number], center: [number, number] = [0, 0]): PlacedBuilding {
  const { cols, rows, step, width, depth } = footprint(def);
  const roomSize = campusLayout.roomSize;
  const dx = position[0] - center[0];
  const dz = position[1] - center[1];
  const len = Math.hypot(dx, dz);
  const facing: [number, number] = len < 0.001 ? [0, 1] : [dx / len, dz / len];
  // Front of the building must face the plaza: local +z → world -facing.
  const rotationY = len < 0.001 ? 0 : Math.atan2(-facing[0], -facing[1]);

  const cos = Math.cos(rotationY);
  const sin = Math.sin(rotationY);
  const cells: RoomCell[] = def.rooms.map((room, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    // RTL reading order: first room on the right (+x when looking from the front).
    const lx = (cols - 1) / 2 * step - c * step;
    const lz = -((rows - 1) / 2) * step + r * step;
    const wx = position[0] + lx * cos + lz * sin;
    const wz = position[1] - lx * sin + lz * cos;
    return { room, local: [lx, lz], world: [wx, wz], size: roomSize };
  });

  return {
    def,
    index,
    position,
    width,
    depth,
    height: HEIGHT[def.archetype],
    facing,
    rotationY,
    front: [Math.sin(rotationY), Math.cos(rotationY)],
    cells,
    district: def.district,
  };
}

/** Radius at which the districts start (outside the shuttle ring road). */
const DISTRICT_MIN_R = 136;
/** Space beside each building along the district circle: two 3.6 m aprons + a 3 m walkway. */
const SLOT_MARGIN = 10.5;

function build(): { placed: PlacedBuilding[]; districts: DistrictLayout[] } {
  const core = buildings.filter((b) => !b.district);
  const ringDefs = core.filter((b) => !b.position);
  const { ringRadius } = campusLayout;
  const placed: PlacedBuilding[] = [];
  let ringIndex = 0;
  core.forEach((def) => {
    let pos = def.position;
    if (!pos) {
      // evenly on the ring, starting at the front (+z) and going around
      const n = Math.max(1, ringDefs.length);
      const a = (ringIndex++ / n) * Math.PI * 2 + Math.PI / n;
      pos = [Math.sin(a) * ringRadius, Math.cos(a) * ringRadius];
    }
    placed.push(place(def, placed.length, pos));
  });

  // Districts: size each one, give it an angular share of the outer ring, then
  // stand its buildings in a circle around a small plaza, facing it. A gap is left
  // on the side facing the campus, where the path from the ring road arrives.
  const sized = districts.map((d) => {
    const defs = buildings.filter((b) => b.district === d.id);
    const fps = defs.map(footprint);
    const maxDepth = Math.max(...fps.map((f) => f.depth));
    const gap = 10; // metres kept free for the entry path
    // Buildings face inwards, so their fronts converge: space them along the inner
    // (front) circle, each with its apron on both sides plus a walkway.
    const arc = fps.reduce((s, f) => s + f.width + SLOT_MARGIN, 0) + gap;
    const innerR = Math.max(16, arc / (Math.PI * 2));
    const ringR = innerR + maxDepth / 2;
    const plazaR = Math.max(8, innerR - 4.6);
    const outerR = ringR + maxDepth / 2 + 6;
    return { d, defs, fps, ringR, plazaR, outerR, gap };
  });
  const totalArc = sized.reduce((s, x) => s + x.outerR * 2 + 14, 0);
  const R = Math.max(DISTRICT_MIN_R, totalArc / (Math.PI * 2));
  const layouts: DistrictLayout[] = [];
  let acc = 0;
  sized.forEach((x) => {
    const share = ((x.outerR * 2 + 14) / totalArc) * Math.PI * 2;
    const angle = acc + share / 2 + 0.35; // offset so districts sit between the core paths
    acc += share;
    const c: [number, number] = [Math.sin(angle) * (R + x.outerR - 30), Math.cos(angle) * (R + x.outerR - 30)];
    // the entry gap points back to the campus centre
    const inward = Math.atan2(-c[0], -c[1]);
    const innerR = x.ringR - Math.max(...x.fps.map((f) => f.depth)) / 2;
    const gapA = x.gap / innerR;
    const usable = Math.PI * 2 - gapA;
    const total = x.fps.reduce((s, f) => s + f.width + SLOT_MARGIN, 0);
    let t = 0;
    const ids: string[] = [];
    x.defs.forEach((def, i) => {
      const w = x.fps[i].width + SLOT_MARGIN;
      const a = inward + gapA / 2 + ((t + w / 2) / total) * usable;
      t += w;
      const pos: [number, number] = [c[0] + Math.sin(a) * x.ringR, c[1] + Math.cos(a) * x.ringR];
      placed.push(place(def, placed.length, pos, c));
      ids.push(def.id);
    });
    layouts.push({ id: x.d.id, name: x.d.name, color: x.d.color, center: c, angle, plazaR: x.plazaR, ringR: x.ringR, outerR: x.outerR, buildingIds: ids });
  });
  return { placed, districts: layouts };
}

const built = build();
export const placedBuildings: PlacedBuilding[] = built.placed;
export const districtLayouts: DistrictLayout[] = built.districts;
export const districtById = new Map(districtLayouts.map((d) => [d.id, d]));
/** Radius that contains the whole campus. */
export const campusRadius = Math.max(...districtLayouts.map((d) => Math.hypot(...d.center) + d.outerR), 80);

export const buildingById = new Map(placedBuildings.map((b) => [b.def.id, b]));

export function findRoom(buildingId: string | null, roomId: string | null) {
  if (!buildingId || !roomId) return undefined;
  return buildingById.get(buildingId)?.cells.find((c) => c.room.id === roomId);
}
