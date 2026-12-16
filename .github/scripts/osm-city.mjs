// Real Silicon Valley buildings for the campus's "real city" view, from OpenStreetMap (free, ODbL).
// One Overpass query for Cupertino around Apple Park: every building footprint with its height
// (height tag, else levels, else a typical height for its type), the roads, parks and water.
// Coordinates are projected to metres around the centre: x east, z south (three.js: north = −z).
// Usage: node osm-city.mjs <area> out.json   (area: apple | googleplex | paloalto | mountainview)
import { writeFileSync } from 'node:fs';

const AREAS = {
  // Cupertino around Apple Park (~3 × 2.7 km)
  apple: { place: 'Cupertino, Silicon Valley (Apple Park)', center: { lat: 37.3349, lon: -122.009 }, bbox: [37.3215, -122.0265, 37.3455, -121.9925] },
  // Mountain View around the Googleplex and Bay View (~3.4 × 2.5 km)
  googleplex: { place: 'Mountain View, Silicon Valley (Googleplex)', center: { lat: 37.4205, lon: -122.0835 }, bbox: [37.4085, -122.1025, 37.4325, -122.0645] },
  // downtown Palo Alto: University Avenue (~2.7 × 2.7 km)
  paloalto: { place: 'Palo Alto, Silicon Valley (University Avenue)', center: { lat: 37.4445, lon: -122.161 }, bbox: [37.4325, -122.176, 37.4565, -122.146] },
  // central Mountain View: Castro Street (~2.7 × 2.7 km)
  mountainview: { place: 'Mountain View, Silicon Valley (Castro Street)', center: { lat: 37.3935, lon: -122.0795 }, bbox: [37.3815, -122.0945, 37.4055, -122.0645] },
};
const AREA = AREAS[process.argv[2]];
if (!AREA) {
  console.error(`unknown area "${process.argv[2]}": ${Object.keys(AREAS).join(', ')}`);
  process.exit(1);
}
const CENTER = AREA.center;
const BBOX = AREA.bbox; // S, W, N, E
const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const b = BBOX.join(',');
const QUERY = `[out:json][timeout:120];
(
  way["building"](${b});
  relation["building"]["type"="multipolygon"](${b});
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"](${b});
  way["leisure"~"^(park|garden|pitch|golf_course|playground)$"](${b});
  way["landuse"~"^(grass|meadow|recreation_ground|forest|orchard|village_green|cemetery)$"](${b});
  way["natural"~"^(water|wood|scrub|grassland)$"](${b});
  way["landuse"="reservoir"](${b});
);
out geom;`;

const KX = Math.cos((CENTER.lat * Math.PI) / 180) * 111320;
const KZ = 110540;
const r1 = (v) => Math.round(v * 10) / 10;
const ring = (geom) => {
  const out = [];
  for (const g of geom) out.push(r1((g.lon - CENTER.lon) * KX), r1(-(g.lat - CENTER.lat) * KZ));
  // closed ways repeat the first point: drop it
  if (out.length >= 4 && out[0] === out[out.length - 2] && out[1] === out[out.length - 1]) out.length -= 2;
  return out;
};

const HOUSE = new Set(['house', 'detached', 'residential', 'semidetached_house', 'terrace', 'bungalow']);
const SMALL = new Set(['garage', 'garages', 'shed', 'carport', 'roof', 'hut', 'kiosk']);
const APT = new Set(['apartments', 'dormitory', 'hotel']);
const num = (v) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
};
function height(t) {
  const h = num(t.height);
  if (h) return Math.min(h, 300);
  const lv = num(t['building:levels']);
  if (lv) return lv * 3.4 + (HOUSE.has(t.building) ? 1.5 : 0.8);
  if (SMALL.has(t.building)) return 3;
  if (HOUSE.has(t.building)) return 6.5;
  if (APT.has(t.building)) return 12;
  if (t.building === 'parking') return 9;
  return 8;
}
const kind = (t) => (HOUSE.has(t.building) || SMALL.has(t.building) ? 'house' : APT.has(t.building) ? 'apt' : 'office');
const ROAD_W = { motorway: 24, trunk: 20, primary: 15, secondary: 13, tertiary: 11, residential: 8, unclassified: 8, living_street: 6, service: 4.5 };
const roadW = (h) => ROAD_W[h] ?? (h.endsWith('_link') ? 7 : 6);

async function overpass() {
  let last;
  // the public servers are often busy for a minute: three rounds over all of them, waiting longer each time
  for (let round = 0; round < 3; round++) {
    if (round) await new Promise((r) => setTimeout(r, 45000 * round));
    try {
      return await overpassOnce();
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

async function overpassOnce() {
  let last;
  for (const url of ENDPOINTS) {
    try {
      const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: QUERY }), headers: { 'User-Agent': 'campus-city-builder/1.0' } });
      if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      last = e;
      console.warn(String(e));
    }
  }
  throw last;
}

const data = await overpass();
const buildings = [];
const roads = [];
const green = [];
const water = [];
for (const el of data.elements) {
  const t = el.tags || {};
  if (t.building && t.building !== 'no') {
    let outer = null;
    const holes = [];
    if (el.type === 'way' && el.geometry) outer = ring(el.geometry);
    else if (el.type === 'relation') {
      for (const m of el.members || []) {
        if (m.type !== 'way' || !m.geometry) continue;
        if (m.role === 'inner') holes.push(ring(m.geometry));
        else if (!outer || m.geometry.length > outer.length / 2) outer = ring(m.geometry);
      }
    }
    if (!outer || outer.length < 6) continue;
    const bd = { o: outer, h: r1(height(t)), k: kind(t) };
    const mh = num(t.min_height);
    if (mh) bd.m = r1(mh);
    if (holes.length) bd.i = holes.filter((h) => h.length >= 6);
    if (t.name) bd.n = t.name;
    buildings.push(bd);
  } else if (t.highway && el.geometry) {
    const p = [];
    for (const g of el.geometry) p.push(r1((g.lon - CENTER.lon) * KX), r1(-(g.lat - CENTER.lat) * KZ));
    roads.push({ p, w: roadW(t.highway) });
  } else if (el.geometry && el.geometry.length >= 4) {
    const isWater = t.natural === 'water' || t.landuse === 'reservoir';
    (isWater ? water : green).push({ o: ring(el.geometry) });
  }
}
const out = {
  updated: new Date().toISOString(),
  source: 'OpenStreetMap contributors (ODbL)',
  place: AREA.place,
  center: CENTER,
  bbox: BBOX,
  buildings,
  roads,
  green,
  water,
};
writeFileSync(process.argv[3] || 'city.json', JSON.stringify(out));
console.log(`buildings ${buildings.length}, roads ${roads.length}, green ${green.length}, water ${water.length}; named: ${buildings.filter((x) => x.n).length}`);
if (buildings.length < 200) {
  console.error('too few buildings: not publishing');
  process.exit(1);
}
