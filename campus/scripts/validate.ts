/**
 * Checks src/data/campusData.ts before every build, so a typo in the data
 * fails with a clear Hebrew/English message instead of a broken campus.
 */
import { buildings } from '../src/data/campusData';

const errors: string[] = [];
const warnings: string[] = [];
const isUrl = (u: string) => u === '' || /^https:\/\/[^\s]+$/.test(u);
const isHex = (c: string) => /^#[0-9a-fA-F]{6}$/.test(c);

const ids = new Set<string>();
for (const b of buildings) {
  const where = `building "${b.id}"`;
  if (!/^[a-z0-9-]+$/.test(b.id)) errors.push(`${where}: id must be lowercase latin letters, digits or "-" (used in the URL)`);
  if (ids.has(b.id)) errors.push(`${where}: duplicate id`);
  ids.add(b.id);
  if (!isHex(b.color)) errors.push(`${where}: color must look like #38bdf8`);
  if (!isUrl(b.url)) errors.push(`${where}: url must be https://… or empty`);
  if (!b.url && b.status !== 'construction') warnings.push(`${b.name}: אין כתובת אתר (יוצג כ"לא מחובר")`);
  if (b.rooms.length === 0) errors.push(`${where}: needs at least one room`);
  if (b.rooms.length > 12) warnings.push(`${b.name}: ${b.rooms.length} rooms is a lot for one floor`);

  const roomIds = new Set<string>();
  for (const r of b.rooms) {
    const rw = `${where} room "${r.id}"`;
    if (!/^[a-z0-9-]+$/.test(r.id)) errors.push(`${rw}: id must be lowercase latin letters, digits or "-"`);
    if (roomIds.has(r.id)) errors.push(`${rw}: duplicate room id`);
    roomIds.add(r.id);
    for (const a of r.actions) {
      if ('url' in a && !isUrl(a.url)) errors.push(`${rw} action "${a.label}": url must be https://… or empty`);
      if (a.type === 'webhook' && /token|secret|key=|password/i.test(a.url))
        errors.push(`${rw} action "${a.label}": webhook URL looks like it carries a secret. The campus is public; never put secrets here.`);
    }
  }
}

for (const w of warnings) console.warn(`⚠ ${w}`);
if (errors.length) {
  console.error(`\n✖ campusData.ts has ${errors.length} problem(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
const building = buildings.filter((b) => b.status === 'construction').length;
console.log(`✓ campusData.ts: ${buildings.length} buildings (${building} under construction), ${buildings.reduce((n, b) => n + b.rooms.length, 0)} rooms`);
