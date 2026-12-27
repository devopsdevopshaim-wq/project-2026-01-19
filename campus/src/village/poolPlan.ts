/**
 * The neighbourhood pool, in the park's west side. Its own frame: x east, z south, origin at the
 * middle of the water, the deck at y = 0 (blender/pool_scene.py is modelled in the same frame).
 */
export const POOL_AT: [number, number, number] = [-57, 0.1, 57];
export const DECK = { x: 10.5, z: 20 };
export const WATER = { x: 5, z: 11, y: -0.14 };
/** The terrace in the world (x0, x1, z0, z1). */
export const POOL_AREA: [number, number, number, number] = [POOL_AT[0] - DECK.x, POOL_AT[0] + DECK.x, POOL_AT[2] - DECK.z, POOL_AT[2] + DECK.z];
/** What the ground leaves open for the basin (a little inside the deck). */
export const POOL_HOLE: [number, number, number, number] = [POOL_AT[0] - WATER.x - 0.3, POOL_AT[0] + WATER.x + 0.3, POOL_AT[2] - WATER.z - 0.3, POOL_AT[2] + WATER.z + 0.3];
/** Sunbeds: the side (−1 west, 1 east) and z. Feet to the water. */
export const BEDS: [number, number][] = [-1, 1].flatMap((s) => [-7.4, -5.2, 3, 5.2, 8.6, 10.8].map((z) => [s, z] as [number, number]));
/** Round tables with four chairs, 0.92 m from the middle, at 45° and on. */
export const TABLES: [number, number][] = [[-7.4, -16.2], [7.4, -16.6], [-7.4, 16.2], [7.2, 16.2]];
export const chair = (t: number, k: number) => {
  const a = (k * Math.PI) / 2 + Math.PI / 4;
  return { x: TABLES[t][0] + 0.92 * Math.sin(a), z: TABLES[t][1] + 0.92 * Math.cos(a), ry: a + Math.PI };
};

/** The basin's floor under z: four steps at the north end, then shallow, then deep. */
export function floorAt(z: number) {
  if (z < -9.4) return Math.max(-1.3, (-1.3 * (Math.floor((z + 11) / 0.4) + 1)) / 4.35);
  if (z < 0) return -1.3;
  if (z < 4) return -1.3 - (1.4 * z) / 4;
  return -2.7;
}

/** The last splashes: where, when (s, the scene's clock), how big. The water rings and sprays from them. */
export const SPLASHES = Array.from({ length: 6 }, () => ({ x: 0, z: 0, t: -99, k: 0 }));
let next = 0;
export function splash(x: number, z: number, t: number, k: number) {
  Object.assign(SPLASHES[next], { x, z, t, k });
  next = (next + 1) % SPLASHES.length;
}

/** Who is in the water: x, z and how much they stir it (0: out of it). One slot each. */
export const SWIMMERS = Array.from({ length: 9 }, () => ({ x: 0, z: 0, k: 0 }));

/** The height of the deck under someone who walks on it: the step to the board, and the board. */
export function deckAt(x: number, z: number) {
  if (Math.abs(x) > 0.4 || z < 9.6 || z > 13.95) return 0;
  return z > 13.42 ? 0.26 : 0.56;
}
