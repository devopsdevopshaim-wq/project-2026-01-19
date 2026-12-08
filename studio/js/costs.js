// Furniture prices and Israeli suppliers for what stands in the apartment.
// Prices, products and stores come from the "מתאר" interior planner (js/ih/*.js, window.IH).
import { getItemDef } from './catalog.js';
import { roomAt } from './apartment.js';

export const TIERS = [['eco', 'חסכוני'], ['mid', 'בינוני'], ['prem', 'פרימיום']];
const TI = { eco: 0, mid: 1, prem: 2 };

// studio item type -> planner catalog type (null: part of the building, not bought as furniture)
const MAP = {
  sofa: 'sofa3', sofa_curved: 'sofa3', sectional: 'sofaL', armchair: 'armchair', dining_chair: 'chair', bar_stool: 'stool',
  dining_table: 'diningTable', round_table: 'diningTable', coffee_table: 'coffeeTable', coffee_rect: 'coffeeTable', side_table: 'sideTable',
  console: 'tvConsole', desk: 'desk', island: 'island', base_cabinets: 'kitchenBase', tall_cabinets: 'kitchenUpper', fridge: 'fridge',
  bed: 'bedDouble', bed_single: 'bedSingle', nightstand: 'nightstand', wardrobe: 'wardrobe', bookcase: 'bookshelf',
  ring_pendant: 'pendant', linear_pendant: 'pendant', chandelier: 'pendant', floor_lamp: 'floorLamp', rug: 'rug', rug_round: 'rug',
  plant: 'plant', plant_fiddle: 'plant', plant_olive: 'plant', toilet: 'toilet', vanity: 'vanity', shower: 'shower', bathtub: 'bathtub', washer: 'washer',
  column: null, partition: null, glass_partition: null, island_steps: null,
};
// pieces the planner does not price: our own estimate (NIS, 2026) and where they are sold
const ST = (eco, mid, prem) => ({ eco, mid, prem });
const EXTRA = {
  table_lamp: { name: 'מנורת שולחן', price: [90, 350, 1300], stores: ST(['ikea', 'homecenter'], ['ikea', 'ace'], ['tollmans', 'ace']) },
  cove_light: { name: 'תאורת לד שקועה בגומחה (כולל חשמלאי)', price: [600, 1400, 3200], stores: ST(['homecenter', 'ace'], ['ace', 'homecenter'], ['ace']) },
  upper_shelf: { name: 'מדף פתוח עם תאורה', price: [250, 700, 1800], stores: ST(['ikea', 'homecenter'], ['ikea', 'ace'], ['regba']) },
  backsplash: { name: 'חיפוי קיר מטבח (כולל התקנה)', price: [900, 2200, 5500], stores: ST(['homecenter', 'ace'], ['ace', 'homecenter'], ['ace']) },
  curtains: { name: 'וילונות לחלון', price: [250, 900, 2600], stores: ST(['ikea', 'golf'], ['foxhome', 'golf'], ['tollmans', 'foxhome']) },
  tv_wall: { name: 'קיר טלוויזיה מחופה (נגרות + התקנה)', price: [2500, 6500, 15000], stores: ST(['ikea', 'homecenter'], ['iddesign', 'ace'], ['tollmans', 'kastiel']) },
  fireplace: { name: 'אח חשמלית / ביו־אתנול', price: [1500, 4500, 12000], stores: ST(['homecenter', 'ace'], ['ace'], ['ace', 'tollmans']) },
  vase_pampas: { name: 'אגרטל עם פמפס', price: [60, 180, 500], stores: ST(['ikea', 'golf'], ['foxhome', 'golf'], ['tollmans']) },
  artwork: { name: 'תמונה ממוסגרת', price: [80, 450, 2500], stores: ST(['ikea', 'golf'], ['foxhome', 'iddesign'], ['tollmans']) },
  books_stack: { name: 'ספרי עיצוב (ערימה)', price: [60, 200, 600], stores: ST(['ikea'], ['foxhome'], ['tollmans']) },
  book_open: { name: 'ספר', price: [30, 90, 250], stores: ST(['ikea'], ['foxhome'], ['tollmans']) },
  tray_coffee: { name: 'מגש הגשה', price: [40, 120, 450], stores: ST(['ikea', 'golf'], ['golf', 'foxhome'], ['tollmans']) },
  ceramic_vases: { name: 'סט כלי קרמיקה', price: [80, 250, 900], stores: ST(['ikea', 'golf'], ['golf', 'foxhome'], ['tollmans']) },
  throw_pillows: { name: 'כריות נוי (סט)', price: [60, 220, 700], stores: ST(['ikea', 'golf'], ['foxhome', 'golf'], ['tollmans', 'foxhome']) },
  throw_blanket: { name: 'שמיכת סריג', price: [60, 200, 650], stores: ST(['ikea', 'golf'], ['foxhome', 'golf'], ['tollmans', 'foxhome']) },
};

const IH = () => window.IH || {};
export const dataReady = () => !!(IH().CATALOG && IH().STORES);

function entryFor(type) {
  if (type in MAP && MAP[type] === null) return null;
  const k = MAP[type];
  if (k && IH().CATALOG?.[k]) return { key: k, ...IH().CATALOG[k] };
  if (EXTRA[type]) return { key: type, ...EXTRA[type] };
  return { key: type, name: getItemDef(type)?.he || type, price: [100, 400, 1200], stores: ST(['ikea'], ['ikea'], ['tollmans']) };
}
/** Real products of a planner type, cheapest first: from both product lists of the planner. */
export function productsFor(key) {
  const ih = IH(), seen = new Set(), out = [];
  for (const p of [...(ih.PRODUCT_DB || []).filter((x) => x.type === key), ...(ih.MODELS?.[key] || [])]) {
    const k = (p.name || '') + p.seller;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ name: p.name, seller: p.seller, store: ih.STORES?.[p.seller]?.name || p.seller, price: p.price || null, from: !!p.from, url: p.url || (p.seller && ih.storeSearchUrl?.(p.seller, p.name)) });
  }
  return out.sort((a, b) => (a.price ?? 1e9) - (b.price ?? 1e9));
}
/** The apartment's furniture, grouped by room, priced at a tier. */
export function furnitureEstimate(studio, tier = 'mid') {
  const plan = studio.apartment, ti = TI[tier];
  const rows = new Map();
  for (const [, g] of studio.items) {
    const it = g.userData.item, e = entryFor(it.type);
    if (!e) continue;
    const r = plan ? roomAt(plan, it.x, it.z, 0.05) : null;
    const room = r?.name || 'כללי';
    const k = room + '|' + e.key;
    const row = rows.get(k) || { room, roomId: r?.id || '', key: e.key, name: e.name, qty: 0, price: e.price, unit: e.price[ti], stores: e.stores?.[tier] || [], rule: e.rule || '' };
    row.qty++;
    rows.set(k, row);
  }
  const list = [...rows.values()].map((r) => ({ ...r, total: r.unit * r.qty, lo: r.price[0] * r.qty, hi: r.price[2] * r.qty }));
  const byRoom = new Map();
  for (const r of list) { if (!byRoom.has(r.room)) byRoom.set(r.room, []); byRoom.get(r.room).push(r); }
  const total = list.reduce((s, r) => s + r.total, 0);
  const tiers = TIERS.map(([t]) => list.reduce((s, r) => s + r.price[TI[t]] * r.qty, 0));
  const storeIds = [...new Set(list.flatMap((r) => r.stores))];
  return { list, byRoom, total, tiers, storeIds };
}
export function storeCard(id, region = 'center') {
  const ih = IH(), s = ih.STORES?.[id];
  if (!s) return null;
  const b = ih.nearestBranch?.(id, region);
  return { id, name: s.name, latin: s.latin, kind: s.kind, phone: s.hotline, phoneNote: s.hotlineNote, site: s.site, branchesUrl: s.branchesUrl, branch: b, waze: b ? ih.wazeUrl(id, b) : null, maps: b ? ih.mapsUrl(id, b) : null };
}
export const regions = () => Object.entries(IH().REGIONS || { center: 'תל אביב והמרכז' });
export const checkedDates = () => ({ stores: IH().STORES_CHECKED || '', products: IH().PRODUCTS_CHECKED || '' });
