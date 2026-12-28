import * as THREE from 'three';
import { create } from 'zustand';
import { SCREENS } from '@/hall/layout';
import { SITES, type RealSite } from '@/real/sites';

/**
 * The sites neighbourhood: one villa per site address, on quiet streets off one boulevard.
 *
 * The boulevard runs north–south (along z) through x = 0; the streets cross it east–west, one
 * every PITCH metres northward from the entrance plaza. A tower of up to 8 sites takes one half
 * of a street (west or east of the boulevard), a bigger one the whole street; small towers share
 * a half. Each half has 4 lots on either side of the road, the first ones next to the boulevard.
 *
 * Every villa is drawn in its own frame: origin at the lot centre, +z toward its street, the lot
 * 15 m wide (x) and 18 m deep (z). Lots north of a street face south (+z), lots south face north.
 */

export const ROAD = 4; // half width of a street (m)
export const WALK = 5; // sidewalk centre line, from the street centre
export const BLVD = 5; // half width of the boulevard road
export const BLVD_WALK = 6.25; // its sidewalks' centre line
export const LOT_W = 15;
export const LOT_D = 18;
export const PITCH = 2 * (6 + LOT_D); // street to street: two lots back to back
export const LOT_OFF = 6 + LOT_D / 2; // street centre to lot centre
const SLOTS = 4; // lots on one side of one half street

/* the house, in the villa frame */
export const H = 3.2; // ground floor height
export const HOUSE = { x0: -6, x1: 6, z0: -7, z1: 1.5 };
export const MID_Z = -2.75; // wall between the front and the back rooms
export const DOOR = { x: 3, w: 1.2, h: 2.3 };

export interface Villa {
  i: number;
  site: RealSite;
  /** house number on its street, 1 up from the boulevard (odd north, even south) */
  no: number;
  street: number;
  /** 1 east of the boulevard, -1 west */
  half: 1 | -1;
  /** 1 north of the street (faces +z), -1 south (faces -z) */
  side: 1 | -1;
  x: number;
  z: number;
  ry: number;
}

export interface StreetHalf {
  street: number;
  half: 1 | -1;
  /** the tower(s) living there */
  groups: { id: string; name: string; color: string }[];
}

function build() {
  const byGroup = new Map<string, RealSite[]>();
  for (const s of SCREENS) {
    if (!byGroup.has(s.groupId)) byGroup.set(s.groupId, []);
    byGroup.get(s.groupId)!.push(s);
  }
  const groups = [...byGroup.values()].sort((a, b) => b.length - a.length);
  // big towers take whole streets; the rest fill halves, small ones sharing one
  const halves: RealSite[][] = [];
  const whole: RealSite[][] = [];
  for (const g of groups) {
    if (g.length > SLOTS * 2) whole.push(g);
    else {
      const room = halves.find((h) => h.length + g.length <= SLOTS * 2 && g.length <= 3 && h.length <= 4);
      if (room) room.push(...g);
      else halves.push([...g]);
    }
  }
  const lots: { sites: RealSite[]; street: number; half: 1 | -1; both: boolean }[] = [];
  let street = 0;
  for (const g of whole) lots.push({ sites: g, street: street++, half: -1, both: true });
  halves.forEach((h, k) => lots.push({ sites: h, street: street + (k >> 1), half: k % 2 ? 1 : -1, both: false }));
  const streets = street + Math.ceil(halves.length / 2);

  const villas: Villa[] = [];
  const parts: StreetHalf[] = [];
  for (const l of lots) {
    const zs = -l.street * PITCH;
    const halvesUsed: (1 | -1)[] = l.both ? [-1, 1] : [l.half];
    for (const hf of halvesUsed) {
      const mine = l.both ? l.sites.slice(hf === -1 ? 0 : SLOTS * 2, hf === -1 ? SLOTS * 2 : undefined) : l.sites;
      const gs = new Map<string, { id: string; name: string; color: string }>();
      for (const s of mine) gs.set(s.groupId, { id: s.groupId, name: s.group, color: s.color });
      parts.push({ street: l.street, half: hf, groups: [...gs.values()] });
      mine.forEach((s, k) => {
        const slot = k >> 1;
        const side: 1 | -1 = k % 2 ? -1 : 1;
        villas.push({
          i: -1,
          site: s,
          no: slot * 2 + (side === 1 ? 1 : 2),
          street: l.street,
          half: hf,
          side,
          x: hf * (BLVD_WALK + 1.25 + LOT_W / 2 + slot * LOT_W),
          z: zs - side * LOT_OFF,
          ry: side === 1 ? 0 : Math.PI,
        });
      });
    }
  }
  // the order the list and the arrows use: street by street, west half first, by number
  villas.sort((a, b) => a.street - b.street || a.half - b.half || a.no - b.no);
  villas.forEach((v, i) => (v.i = i));
  return { villas, streets, parts };
}

const built = build();
export const VILLAS = built.villas;
export const STREETS = built.streets;
export const STREET_HALVES = built.parts;
export const NV = VILLAS.length;
export const streetZ = (k: number) => -k * PITCH;
/** The far (north) end of the boulevard. */
export const NORTH = streetZ(STREETS - 1) - PITCH / 2;
/** Where the streets' lots end, east and west. */
export const EAST = BLVD_WALK + 1.25 + SLOTS * LOT_W;
/** The entrance plaza's centre and the boulevard's south end. */
export const PLAZA_Z = 44;
export const SOUTH = 68;
/** The roads around the neighbourhood: a ring road east and west, a road along the north edge
 * and one along the south edge (it stops at the plaza, which is for people on foot). */
export const RING = EAST + 6;
export const NORTH_ROAD = NORTH - 6;
export const SOUTH_ROAD = PITCH / 2 + 6;
/** Street names: the tower(s) living on each half. */
export const halfOf = (street: number, half: 1 | -1) => STREET_HALVES.find((p) => p.street === street && p.half === half);
export const streetName = (v: Villa) => {
  const p = halfOf(v.street, v.half);
  return `רחוב ${p?.groups.map((g) => g.name).join(' ו') ?? ''}`;
};

/** Any site key (b:… or f:…) to its villa. */
export const villaOf = (key: string) => {
  const s = SITES.find((x) => x.key === key);
  return s ? VILLAS.findIndex((v) => v.site.url === s.url) : -1;
};

/** A point of villa v's frame in the world. */
export function toWorld(v: { x: number; z: number; ry: number }, x: number, y: number, z: number, out = new THREE.Vector3()) {
  const c = Math.cos(v.ry);
  const s = Math.sin(v.ry);
  return out.set(v.x + x * c + z * s, y, v.z - x * s + z * c);
}

/* ───────────── rooms ───────────── */

export type RoomId = 'lobby' | 'salon' | 'study' | 'phone';
export interface Room {
  id: RoomId;
  name: string;
  /** what its picture shows */
  shows: string;
  /** the picture's centre and size, in the villa frame; it faces +z */
  pic: [number, number, number];
  size: [number, number];
  /** where you stand to look at it (the front rooms: over the low front wall), the room's middle */
  eye: [number, number, number];
  centre: [number, number];
  /** where the two people of the house stand in it: beside the picture, out of your view */
  stands: [[number, number], [number, number]];
}
export const ROOMS: Room[] = [
  { id: 'lobby', name: 'לובי וכניסה', shows: 'דף הבית · דלת לאתר', pic: [3.6, 1.75, MID_Z + 0.13], size: [3.4, 2.125], eye: [3.6, 1.95, 2.6], centre: [3.2, -0.5], stands: [[1.5, MID_Z + 1], [5.3, MID_Z + 1]] },
  { id: 'salon', name: 'סלון', shows: 'המשך הדף', pic: [-3.4, 1.75, MID_Z + 0.13], size: [3.6, 2.25], eye: [-3.4, 1.95, 2.6], centre: [-3, -0.5], stands: [[-1, MID_Z + 1], [-5.4, MID_Z + 1]] },
  { id: 'study', name: 'חדר עבודה', shows: 'עמוק יותר בדף', pic: [-3, 1.75, HOUSE.z0 + 0.13], size: [3.6, 2.25], eye: [-3, 1.75, -2.98], centre: [-3, -4.9], stands: [[-0.8, HOUSE.z0 + 1], [-4.9, -3.6]] },
  { id: 'phone', name: 'חדר הטלפון', shows: 'האתר בטלפון', pic: [3, 1.45, HOUSE.z0 + 0.13], size: [1.1, 2.38], eye: [3, 1.6, -2.98], centre: [3.2, -4.6], stands: [[5.2, HOUSE.z0 + 1], [0.9, HOUSE.z0 + 1]] },
];
export const roomIndex = (id: RoomId | null) => ROOMS.findIndex((r) => r.id === id);

/* ───────────── state ───────────── */

interface VillageState {
  selected: number | null;
  room: RoomId | null;
  hovered: number | null;
  /** the picture shown large (DOM), or null */
  zoom: RoomId | null;
  /** walking inside the open villa, in first person */
  walk: boolean;
  /** while walking: the room you are in (null: the garden), the picture in front of you */
  here: RoomId | null;
  facing: RoomId | null;
  /** looking at a place that is not a villa */
  place: 'pool' | 'show' | null;
  /** the show villa: from outside, or with the floors above one lifted off */
  floor: ShowFloor;
  /** walking in the show villa: the room's name (null: the garden) */
  showRoom: string | null;
}
export type ShowFloor = 'out' | 'ground' | 'first';
export const useVillage = create<VillageState>(() => ({ selected: null, room: null, hovered: null, zoom: null, walk: false, here: null, facing: null, place: null, floor: 'out', showRoom: null }));
export const visitPool = () => useVillage.setState({ selected: null, room: null, zoom: null, walk: false, facing: null, place: 'pool' });
/** The show villa: the designed house, with its plans, furniture and an upper floor to walk up to. */
export const visitShow = (floor: ShowFloor = 'out') => useVillage.setState({ selected: null, room: null, zoom: null, walk: false, facing: null, showRoom: null, place: 'show', floor });
export const walkShow = () => useVillage.setState({ selected: null, room: null, zoom: null, facing: null, here: null, showRoom: null, place: 'show', floor: 'out', walk: true });
export const selectVilla = (i: number | null) => useVillage.setState({ place: null, selected: i, room: null, zoom: null, walk: false, facing: null });
export const setWalk = (walk: boolean) => useVillage.setState({ walk, room: null, zoom: null, facing: null, here: walk ? 'lobby' : null });
export const stepVilla = (dir: 1 | -1) => {
  const s = useVillage.getState().selected;
  selectVilla(s === null ? 0 : (s + dir + NV) % NV);
};
export const enterRoom = (room: RoomId | null) => useVillage.setState({ room, zoom: null, walk: false, facing: null });

/** When each villa's front door was last opened (s, the scene clock): people opening it. */
export const DOOR_OPEN = new Float64Array(NV).fill(-99);

export const rng = (seed: number) => {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
};
