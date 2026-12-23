/**
 * Prints every campus site as JSON ([{key, url}]): the 8 campus buildings and every tower floor,
 * keys as in src/real/sites.ts (b:<building id>, f:<floor id>). Input for scripts/site-shots.cjs.
 * Usage: esbuild scripts/site-list.ts --bundle --platform=node --loader:.json=json --outfile=x.cjs && node x.cjs > sites.json
 */
import { buildings } from '../src/data/campusData';
import { floors } from '../src/data/floors';

const sites = [...buildings.map((b) => ({ key: `b:${b.id}`, url: b.url })), ...floors.map((f) => ({ key: `f:${f.id}`, url: f.url }))].filter((s) => s.url);
process.stdout.write(JSON.stringify(sites));
