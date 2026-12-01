import { buildings, campusLayout } from '@/data/campusData';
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
}

const HEIGHT: Record<Archetype, number> = {
  spire: 6, // podium; the tower above it is interactive on its own (tower/Tower.tsx)
  terraces: 12,
  cantilever: 8.6,
  solar: 7,
  dome: 11,
  ring: 7,
  datacenter: 9,
  arena: 8.5,
};

function roomGrid(count: number) {
  const cols = Math.max(1, Math.ceil(Math.sqrt(count)));
  const rows = Math.max(1, Math.ceil(count / cols));
  return { cols, rows };
}

function place(def: BuildingDef, index: number, ringIndex: number, ringCount: number): PlacedBuilding {
  const { roomSize, roomGap, ringRadius } = campusLayout;
  const { cols, rows } = roomGrid(def.rooms.length);
  const step = roomSize + roomGap;
  const width = cols * step + roomGap;
  const depth = rows * step + roomGap;

  let position: [number, number];
  if (def.position) {
    position = def.position;
  } else {
    // Auto placement: evenly on the ring, starting at the front (+z) and going around.
    const a = (ringIndex / Math.max(1, ringCount)) * Math.PI * 2 + Math.PI / Math.max(1, ringCount);
    position = [Math.sin(a) * ringRadius, Math.cos(a) * ringRadius];
  }

  const len = Math.hypot(position[0], position[1]);
  const facing: [number, number] = len < 0.001 ? [0, 1] : [position[0] / len, position[1] / len];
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
  };
}

function build(): PlacedBuilding[] {
  const ringDefs = buildings.filter((b) => !b.position);
  let ringIndex = 0;
  return buildings.map((def, index) => {
    const placed = place(def, index, def.position ? 0 : ringIndex, ringDefs.length);
    if (!def.position) ringIndex += 1;
    return placed;
  });
}

export const placedBuildings: PlacedBuilding[] = build();

export const buildingById = new Map(placedBuildings.map((b) => [b.def.id, b]));

export function findRoom(buildingId: string | null, roomId: string | null) {
  if (!buildingId || !roomId) return undefined;
  return buildingById.get(buildingId)?.cells.find((c) => c.room.id === roomId);
}
