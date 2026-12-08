// Renovation: knock down walls, split rooms, and price every change against the plan as it was built.
import { wallPieces, roomRect, roomAt, ROOM_TYPES } from './apartment.js';

const LS = 'archi-reno-prices';
/**
 * Unit prices in NIS incl. VAT, labour and materials: a middle-of-the-market estimate for Israel (2026),
 * with a typical range. These are planning figures, not quotes: the user can change every one.
 */
export const RENO_DEFAULTS = {
  demo: { he: 'הריסת קיר פנים (בלוקים) כולל פינוי', unit: 'מ״ר', price: 190, lo: 120, hi: 300 },
  demoFix: { he: 'השלמות אחרי הריסה (טיח, ריצוף ותקרה בקו הקיר)', unit: 'קיר', price: 1500, lo: 900, hi: 2800 },
  engineer: { he: 'קונסטרוקטור: בדיקה שהקיר אינו נושא + אישור', unit: 'פעם', price: 2500, lo: 1500, hi: 4500 },
  container: { he: 'מכולה / פינוי פסולת בניין', unit: 'פעם', price: 1500, lo: 1100, hi: 2200 },
  drywall: { he: 'קיר גבס חדש (כולל בידוד אקוסטי ושפכטל)', unit: 'מ״ר', price: 240, lo: 180, hi: 320 },
  door: { he: 'דלת פנים כולל משקוף והתקנה', unit: 'יח׳', price: 2600, lo: 1700, hi: 4200 },
  cut: { he: 'פריצת פתח בקיר קיים (כולל משקוף/מסגרת)', unit: 'פתח', price: 1300, lo: 800, hi: 2200 },
  close: { he: 'סגירת פתח קיים (בלוקים/גבס + טיח)', unit: 'פתח', price: 1200, lo: 800, hi: 1900 },
  window: { he: 'חלון אלומיניום חדש בקיר חוץ (כולל פריצה)', unit: 'יח׳', price: 6500, lo: 4500, hi: 10000 },
  slider: { he: 'ויטרינה / דלת הזזה למרפסת', unit: 'מ׳ רוחב', price: 3200, lo: 2300, hi: 4800 },
  entrance: { he: 'דלת כניסה מפלדה (רב־בריח)', unit: 'יח׳', price: 5500, lo: 3800, hi: 9000 },
  enclose: { he: 'סגירת מרפסת (אלומיניום וזכוכית)', unit: 'מ״ר', price: 2000, lo: 1500, hi: 3000 },
  electric: { he: 'נקודות חשמל ותקשורת לחדר חדש', unit: 'נקודה', price: 380, lo: 280, hi: 520 },
  paint: { he: 'צביעת קירות ותקרות', unit: 'מ״ר', price: 35, lo: 25, hi: 48 },
  floor: { he: 'ריצוף חדש (כולל אריחים בינוניים ופירוק)', unit: 'מ״ר', price: 330, lo: 240, hi: 480 },
};
export function renoPrices() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(LS) || '{}'); } catch { /* ignore */ }
  const out = {};
  for (const [k, v] of Object.entries(RENO_DEFAULTS)) out[k] = { ...v, price: saved[k] > 0 ? +saved[k] : v.price };
  return out;
}
export function setRenoPrice(k, v) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(LS) || '{}'); } catch { /* ignore */ }
  if (v > 0 && v !== RENO_DEFAULTS[k]?.price) saved[k] = v; else delete saved[k];
  localStorage.setItem(LS, JSON.stringify(saved));
}

const isSafeRoom = (r) => r && (r.type === 'safe' || /ממ״ד|ממ"ד|ממד/.test(r.name || ''));

/** Can this wall piece be knocked down? Returns a Hebrew reason when it cannot. */
export function canBreak(w) {
  if (w.exterior) return 'קיר חיצוני הוא חלק מהמעטפת והשלד של הבניין – אי אפשר להסיר אותו בשיפוץ דירה.';
  if (isSafeRoom(w.neg) || isSafeRoom(w.pos)) return 'קירות ממ״ד הם בטון מזוין לפי תקן פיקוד העורף – אסור לפרוץ או להסיר אותם.';
  return '';
}
/** Knock the whole wall piece down: one 'removed' opening across it (doors in it go too). */
export function breakWall(p, w) {
  const along = (o) => (w.axis === 'x' ? o.x : o.z), across = (o) => (w.axis === 'x' ? o.z : o.x);
  p.openings = p.openings.filter((o) => !(o.axis === w.axis && Math.abs(across(o) - w.c) < 0.05 && along(o) > w.a0 - 0.05 && along(o) < w.a1 + 0.05));
  const m = (w.a0 + w.a1) / 2;
  p.openings.push({ kind: 'removed', axis: w.axis, x: w.axis === 'x' ? m : w.c, z: w.axis === 'x' ? w.c : m, w: +(w.a1 - w.a0 + 0.02).toFixed(3) });
}
/**
 * Split a room in two with a new wall. dir 'x' = the new wall runs along x (cuts the depth),
 * 'z' = along z (cuts the width). size = the new room's depth/width in metres, taken from the far side.
 */
export function splitRoom(p, id, dir, size, type = 'bedroom') {
  const r = p.rooms.find((q) => q.id === id);
  if (!r) return null;
  const b = roomRect(r);
  const total = dir === 'x' ? r.d : r.w;
  size = Math.max(0.9, Math.min(total - 0.9, size));
  const nid = 'r' + Date.now().toString(36);
  const name = ROOM_TYPES[type].he;
  let nr, wall;
  if (dir === 'x') {
    const zc = b.z1 - size;
    nr = { id: nid, type, name, x: r.x, z: (zc + b.z1) / 2, w: r.w, d: size };
    r.d = zc - b.z0; r.z = (b.z0 + zc) / 2;
    wall = { axis: 'x', c: zc, a0: b.x0, a1: b.x1 };
  } else {
    const xc = b.x1 - size;
    nr = { id: nid, type, name, x: (xc + b.x1) / 2, z: r.z, w: size, d: r.d };
    r.w = xc - b.x0; r.x = (b.x0 + xc) / 2;
    wall = { axis: 'z', c: xc, a0: b.z0, a1: b.z1 };
  }
  p.rooms.push(nr);
  // a door in the new wall, near its start so furniture keeps the middle
  const dw = 0.85, a = Math.min(wall.a1 - dw / 2 - 0.15, wall.a0 + dw / 2 + 0.25);
  p.openings.push({ kind: 'door', axis: wall.axis, x: wall.axis === 'x' ? a : wall.c, z: wall.axis === 'x' ? wall.c : a, w: dw });
  return nr;
}

// interior wall lines, without the parts that were knocked down
function segs(p) {
  const out = [];
  for (const w of wallPieces(p)) {
    if (w.exterior || w.none) continue;
    let a = w.a0;
    for (const q of w.openings) { if (q.o.kind !== 'removed') continue; if (q.r0 - a > 0.05) out.push({ axis: w.axis, c: w.c, a0: a, a1: q.r0 }); a = q.r1; }
    if (w.a1 - a > 0.05) out.push({ axis: w.axis, c: w.c, a0: a, a1: w.a1 });
  }
  return out;
}
// the parts of `list` that no wall of `ref` covers
function uncovered(list, ref) {
  const res = [];
  for (const s of list) {
    let parts = [[s.a0, s.a1]];
    for (const r of ref) {
      if (r.axis !== s.axis || Math.abs(r.c - s.c) > 0.12) continue;
      parts = parts.flatMap(([a, b]) => (r.a1 <= a || r.a0 >= b ? [[a, b]] : [[a, Math.max(a, r.a0)], [Math.min(b, r.a1), b]].filter(([x, y]) => y - x > 0.05)));
    }
    for (const [a, b] of parts) if (b - a > 0.15) res.push({ ...s, a0: a, a1: b });
  }
  return res;
}
const near = (o, q) => o.axis === q.axis && Math.abs(o.x - q.x) < 0.2 && Math.abs(o.z - q.z) < 0.2;
const onSeg = (o, list) => list.some((s) => s.axis === o.axis && Math.abs((o.axis === 'x' ? o.z : o.x) - s.c) < 0.1 && (o.axis === 'x' ? o.x : o.z) > s.a0 - 0.05 && (o.axis === 'x' ? o.x : o.z) < s.a1 + 0.05);

/**
 * Every construction change from `base` to `cur`, priced.
 * extras: { paint: bool, floor: bool }. Returns { lines, total, lo, hi, notes, changes }.
 */
export function renoEstimate(base, cur, { extras = {}, prices = renoPrices() } = {}) {
  const H = cur.h || 2.7;
  const lines = [], notes = new Set(), changes = [];
  const add = (key, qty, what) => {
    if (!(qty > 0)) return;
    const P = prices[key];
    lines.push({ key, he: P.he, what, qty: +qty.toFixed(2), unit: P.unit, price: P.price, total: qty * P.price, lo: qty * P.lo, hi: qty * P.hi });
  };
  if (base?.rooms?.length) {
    const bS = segs(base), cS = segs(cur);
    const demo = uncovered(bS, cS), built = uncovered(cS, bS);
    const demoLen = demo.reduce((s, q) => s + q.a1 - q.a0, 0), builtLen = built.reduce((s, q) => s + q.a1 - q.a0, 0);
    if (demoLen > 0.15) {
      add('demo', demoLen * H, `${demo.length} קירות, ${demoLen.toFixed(2)} מ׳ אורך × ${H} מ׳ גובה`);
      add('demoFix', demo.length, 'טיח, השלמת ריצוף ותקרה לאורך הקיר שהוסר');
      add('engineer', 1, 'חובה לפני הריסת קיר: לוודא שאינו נושא');
      add('container', 1, '');
      notes.add('לפני הריסת קיר צריך חוות דעת של מהנדס קונסטרוקציה. בבניין משותף מומלץ גם לעדכן את ועד הבית; קיר נושא דורש היתר.');
      for (const q of demo) changes.push({ kind: 'demo', he: `קיר הוסר (${(q.a1 - q.a0).toFixed(2)} מ׳)` });
    }
    if (builtLen > 0.15) {
      add('drywall', builtLen * H, `${builtLen.toFixed(2)} מ׳ אורך × ${H} מ׳ גובה`);
      for (const q of built) changes.push({ kind: 'wall', he: `קיר חדש (${(q.a1 - q.a0).toFixed(2)} מ׳)` });
    }
    const bO = base.openings.filter((o) => o.kind !== 'removed'), cO = cur.openings.filter((o) => o.kind !== 'removed');
    let doors = 0, cuts = 0, closes = 0, windows = 0, slider = 0, entrances = 0;
    for (const o of cO) {
      const b = bO.find((q) => near(o, q));
      const inOld = onSeg(o, bS) || false;
      if (b && b.kind === o.kind && Math.abs(b.w - o.w) < 0.15) continue;
      const label = { door: 'דלת', opening: 'מעבר פתוח', window: 'חלון', balcony_door: 'ויטרינה', entrance: 'דלת כניסה' }[o.kind] || o.kind;
      changes.push({ kind: 'open', he: (b ? 'שונה ל' : 'נוסף/ה ') + label + ` (${o.w.toFixed(2)} מ׳)` });
      if (o.kind === 'door') doors++;
      if (o.kind === 'window') { windows++; notes.add('חלון חדש בקיר חוץ משנה את חזית הבניין: דורש היתר בנייה וקונסטרוקטור.'); }
      if (o.kind === 'balcony_door') slider += o.w;
      if (o.kind === 'entrance') entrances++;
      if (!b && inOld && (o.kind === 'door' || o.kind === 'opening')) cuts++;
    }
    for (const b of bO) if (!cO.some((o) => near(o, b)) && !onSegRemoved(b, cur)) { closes++; changes.push({ kind: 'close', he: `נסגר/ה ${{ door: 'דלת', opening: 'מעבר', window: 'חלון', balcony_door: 'ויטרינה', entrance: 'דלת כניסה' }[b.kind] || ''}` }); }
    add('door', doors, ''); add('cut', cuts, 'בקירות שהיו קיימים'); add('close', closes, '');
    add('window', windows, ''); add('slider', slider, ''); add('entrance', entrances, '');
    // balconies that became rooms
    const enclosed = cur.rooms.filter((r) => r.type !== 'balcony' && base.rooms.find((q) => q.id === r.id)?.type === 'balcony');
    const encA = enclosed.reduce((s, r) => s + r.w * r.d, 0);
    if (encA > 0) { add('enclose', encA, enclosed.map((r) => r.name).join(', ')); notes.add('סגירת מרפסת מחייבת היתר בנייה מהעירייה (ולפעמים אישור שכנים), ומשנה את שטח הדירה לצורך ארנונה.'); for (const r of enclosed) changes.push({ kind: 'enclose', he: `סגירת ${r.name}` }); }
    // new rooms (split or drawn) need power points
    const fresh = cur.rooms.filter((r) => r.type !== 'balcony' && !base.rooms.some((q) => q.id === r.id));
    if (fresh.length) { add('electric', fresh.length * 5 + enclosed.length * 4, `${fresh.length + enclosed.length} חדרים חדשים: שקעים, מפסק, נקודת תאורה, תקשורת`); for (const r of fresh) changes.push({ kind: 'room', he: `חדר חדש: ${r.name} (${(r.w * r.d).toFixed(1)} מ״ר)` }); }
    if (!fresh.length && enclosed.length) add('electric', enclosed.length * 4, 'למרפסת שנסגרה');
    for (const r of cur.rooms) { const q = base.rooms.find((x) => x.id === r.id); if (q && q.type !== r.type && !(q.type === 'balcony')) changes.push({ kind: 'type', he: `${q.name} → ${ROOM_TYPES[r.type].he} (שינוי ייעוד, בלי בנייה)` }); }
  }
  const inside = cur.rooms.filter((r) => r.type !== 'balcony');
  if (extras.paint) {
    const wallsA = inside.reduce((s, r) => s + 2 * (r.w + r.d) * H * 0.85 + r.w * r.d, 0);
    add('paint', wallsA, 'כל הקירות והתקרות (בניכוי פתחים)');
  }
  if (extras.floor) add('floor', inside.reduce((s, r) => s + r.w * r.d, 0), 'כל הדירה בלי המרפסות');
  const sum = (k) => lines.reduce((s, l) => s + l[k], 0);
  return { lines, total: sum('total'), lo: sum('lo'), hi: sum('hi'), notes: [...notes], changes };
}
function onSegRemoved(o, cur) {
  // an opening that disappeared because its whole wall was knocked down is not "closed"
  return cur.openings.some((q) => q.kind === 'removed' && q.axis === o.axis && Math.abs((o.axis === 'x' ? o.z - q.z : o.x - q.x)) < 0.1 && Math.abs((o.axis === 'x' ? o.x - q.x : o.z - q.z)) < q.w / 2 + 0.05);
}
export { roomAt };
