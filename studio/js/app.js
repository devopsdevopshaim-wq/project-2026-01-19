import * as THREE from 'three';
import { Studio, LIGHTING, QUALITY } from './scene3d.js';
import { CATALOG, CATALOG_CATS, getItemDef } from './catalog.js';
import { MATERIALS, MATERIAL_CATS, swatchURL, getMaterialDef } from './materials.js';
import { TEMPLATES } from './templates.js';
import { OPTS, buildPrompts, find, RENDER_MODES, renderInstruction } from './prompts.js';
import { availableModels, getSettings, saveSettings, hasKey, generateImage, generateVideo, testKey, AIError, nearestRatio, analyzePlan } from './ai.js';
import { galleryAdd, galleryList, galleryDelete, projectsList, projectSave, projectDelete, kvGet, kvSet, storageInfo, persistStorage } from './store.js';
import { blenderScript } from './blender.js';
import { planAreas, WALL_T } from './areas.js';
import { ROOM_TYPES, OPENING_KINDS, roomRect, roomAt, wallPieces, samplePlan, describePlan, homePlan, HOME_UNDERLAY, orlozorovPlan, ORLOZOROV_UNDERLAY } from './apartment.js';
import { furnishApartment, FURNISH_STYLES } from './furnish.js';
import { readPlanLocal } from './planvision.js';
import { renoEstimate, renoPrices, setRenoPrice, canBreak, breakWall, splitRoom } from './reno.js';
import { furnitureEstimate, productsFor, storeCard, regions, TIERS, dataReady, checkedDates } from './costs.js';
import { apartmentTour, walkTo, play as playTour, apply as applyTour, setFocus as setTourFocus } from './tour.js';

// ---------------------------------------------------------------- utils
const $ = (id) => document.getElementById(id);
const el = (tag, attrs = {}, html = '') => { const e = document.createElement(tag); Object.assign(e, attrs); if (html) e.innerHTML = html; return e; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let toastT;
function toast(msg, err = false, ms = 3200) {
  const t = $('toast');
  t.textContent = msg; t.classList.toggle('err', err); t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
}
// Show an AI failure with Google's exact reason, plus retry / settings buttons.
function showAIError(box, e, retry) {
  const ai = e instanceof AIError;
  const msg = ai ? e.message : 'שגיאה: ' + (e?.message || e);
  const tech = ai && (e.server || e.status) ? `<details class="err-tech"><summary>הסבר מהשרת${e.status ? ' · ' + esc(e.status) : ''}${e.reason ? ' · ' + esc(e.reason) : ''}</summary><code dir="ltr">${esc(e.server || '')}</code></details>` : '';
  box.innerHTML = `<div class="ai-err"><b>${esc(msg)}</b>${tech}<div class="row wrap-row"></div></div>`;
  const row = box.querySelector('.row');
  if (retry && (!ai || e.action !== 'settings')) {
    const b = el('button', { className: 'btn small', textContent: e?.retryAfter ? `נסו שוב (${e.retryAfter} שנ׳)` : 'נסו שוב' });
    b.onclick = () => { box.textContent = ''; retry(); };
    if (e?.retryAfter && e.code === 'quota') {
      b.disabled = true; let left = e.retryAfter;
      const t = setInterval(() => { left--; b.textContent = left > 0 ? `נסו שוב (${left} שנ׳)` : 'נסו שוב'; if (left <= 0) { b.disabled = false; clearInterval(t); } }, 1000);
    }
    row.append(b);
  }
  if (!ai || ['settings', 'model'].includes(e.action) || e.code === 'nokey') row.append(el('a', { className: 'btn ghost small', href: '#settings', textContent: e?.action === 'model' ? 'בחירת מודל אחר' : 'להגדרות' }));
}
const retryNote = (what) => (sec, err) => busy(true, `${what} – ${err.code === 'quota' ? 'מכסה לדקה' : 'השרת עמוס'}, ניסיון חוזר בעוד ${sec} שניות…`);
function imgSize(url) { return new Promise((res) => { const i = new Image(); i.onload = () => res([i.naturalWidth, i.naturalHeight]); i.onerror = () => res([16, 9]); i.src = url; }); }

function busy(on, text = 'עובד…') { $('busy').hidden = !on; $('busyText').textContent = text; }
function download(url, name) { const a = el('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); }
function fillSelect(sel, list, withEmpty) {
  sel.innerHTML = (withEmpty ? `<option value="">${withEmpty}</option>` : '') + list.map((o) => `<option value="${o[0]}">${esc(o[1])}</option>`).join('');
}
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
// Read an image file, downscale to keep API requests small.
function fileToDataURL(file, max = 1600) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => downscale(fr.result, max).then(res, rej);
    fr.onerror = rej;
    fr.readAsDataURL(file);
  });
}
function downscale(url, max = 1600) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = el('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) });
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL('image/jpeg', 0.92));
    };
    img.onerror = () => res(url);
    img.src = url;
  });
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copy]');
  if (!b) return;
  const t = $(b.dataset.copy);
  try { await navigator.clipboard.writeText(t.value); } catch { t.select(); document.execCommand('copy'); }
  toast('הועתק');
});
const ago = (t) => new Date(t).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' });

// ---------------------------------------------------------------- router
const views = ['home', 'studio', 'plan', 'costs', 'render', 'prompts', 'video', 'blender', 'gallery', 'settings'];
/** A layout planned in מתאר (design/) arrives through localStorage and opens as an apartment. */
function importFromMetar() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem('archi-import') || 'null'); } catch { /* ignore */ }
  localStorage.removeItem('archi-import');
  if (!d?.plan?.rooms?.length) { location.hash = '#plan'; return; }
  const style = { scandi: 'scandi', japandi: 'japandi', classic: 'luxe' }[d.style] || 'warm';
  const p = buildFromRaw(d.plan, { furnish: true, style });
  $('aptName').value = d.name || 'תכנון ממתאר';
  toast(`התכנון ממתאר נפתח בסטודיו: ${p.rooms.length} חללים. לחיצה על קיר: שבירה / דלת / חלון. לחיצה על רצפה: חלוקה לחדרים. "עלויות וספקים" מחשב את הכול.`, false, 8000);
}
let lastView = null;
function route() {
  if (location.hash === '#import') { importFromMetar(); return; }
  if (location.hash === '#sample') { openSampleFromHome(); return; }
  const v = views.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  for (const n of views) $('v-' + n).classList.toggle('on', n === v);
  document.querySelectorAll('#nav a, #moreMenu a').forEach((a) => {
    const on = a.dataset.view === v;
    a.classList.toggle('on', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  $('moreBtn').classList.toggle('on', !!document.querySelector('#moreMenu a.on'));
  setMore(false);
  if (v === 'home') refreshResume();
  if (lastView === 'studio' && v !== 'studio') saveResumeInfo();
  lastView = v;
  if (v === 'studio') { ensureStudio(); requestAnimationFrame(() => studio.resize()); }
  if (v === 'blender') refreshBlender();
  if (v === 'gallery') refreshGallery();
  if (v === 'prompts') updatePrompts();
  if (v === 'render') updateRenderPrompt();
  if (v === 'plan') syncPlanPage();
  if (v === 'costs') renderCosts();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

function updateKeyPill() {
  const p = $('keyPill');
  p.querySelector('.kp-t').textContent = hasKey() ? 'AI מחובר' : 'AI אופציונלי';
  p.classList.toggle('ok', hasKey());
  document.body.classList.toggle('no-ai-key', !hasKey());
}

// "עוד" menu in the top bar: the tools that are not in the five main links.
function setMore(open) {
  $('moreMenu').hidden = !open;
  $('moreBtn').setAttribute('aria-expanded', String(open));
}
$('moreBtn').onclick = (e) => { e.stopPropagation(); setMore($('moreMenu').hidden); };
document.addEventListener('click', (e) => { if (!e.target.closest('#navMore')) setMore(false); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('moreMenu').hidden) { setMore(false); $('moreBtn').focus(); }
});

// ---------------------------------------------------------------- home
function renderTemplates() {
  const card = (t) => `<button class="tpl" data-tpl="${t.id}"><div class="ph"><img src="img/tpl-${t.id}.jpg" alt="" loading="lazy" onerror="this.replaceWith(document.createTextNode('${esc(t.he)}'))"></div><div class="t"><b>${esc(t.he)}</b><small>${esc(t.desc)}</small><span class="tpl-go">פתיחה בסטודיו ←</span></div></button>`;
  $('tplGrid').innerHTML = TEMPLATES.map(card).join('');
  $('tplMini').innerHTML = TEMPLATES.map((t) => `<button class="btn ghost sm" data-tpl="${t.id}">${esc(t.he)}</button>`).join('');
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-tpl]');
  if (!b) return;
  const t = TEMPLATES.find((x) => x.id === b.dataset.tpl);
  const kept = await keepPrevious(t.he);
  userTouched = true; // the template wins over a late autosave restore
  ensureStudio();
  loadTemplate(t);
  if (kept) { refreshProjects(); toast(`נטענה התבנית: ${t.he}. העבודה הקודמת נשמרה בלשונית "פרויקט" בשם ${kept}.`, false, 6500); }
  location.hash = '#studio';
});

// Anything that replaces what is in the studio keeps the current work as a project first.
async function keepPrevious(what) {
  try {
    const prev = studio && userTouched ? studio.toJSON() : await kvGet('autosave');
    const pristine = await kvGet('tplPristine').catch(() => null);
    if (!prev?.room || sceneKey(prev) === pristine) return '';
    const name = `לפני "${what}" · ${new Date().toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
    await projectSave(name, prev, studio && userTouched ? studio.snapshot(320) : ((await kvGet('autosaveInfo').catch(() => null))?.thumb || ''));
    return name;
  } catch (err) { console.warn('keeping previous work failed', err); return ''; }
}
async function openSampleFromHome() {
  const kept = await keepPrevious('דירת הדוגמה');
  const p = buildFromRaw(samplePlan(), { furnish: true, style: aptStyle() });
  kvSet('tplPristine', sceneKey(studio.toJSON())).catch(() => {});
  if (kept) refreshProjects();
  toast(`דירת דוגמה: ${p.rooms.length} חללים עם ריהוט מומלץ. לחיצה על קיר: שבירה או דלת. "עלויות וספקים" מחשב את הכול.${kept ? ` העבודה הקודמת נשמרה בשם ${kept}.` : ''}`, false, 7000);
}
// Name, time and a small picture of the studio work, for the home "continue" card.
function saveResumeInfo() {
  if (!studio || !userTouched) return;
  try {
    const name = $('aptName')?.value?.trim() || (studio.apartment?.rooms?.length ? 'הדירה בסטודיו' : currentTemplate?.he) || 'העבודה בסטודיו';
    kvSet('autosaveInfo', { name, at: Date.now(), thumb: studio.snapshot(320) }).catch(() => {});
  } catch (err) { console.warn('resume info failed', err); }
}
window.addEventListener('pagehide', saveResumeInfo);

// Home: offer the way back to unfinished work.
async function refreshResume() {
  try {
    const [auto, info, list] = await Promise.all([kvGet('autosave'), kvGet('autosaveInfo').catch(() => null), projectsList()]);
    const has = !!auto?.room || list.length > 0;
    $('homeResume').hidden = !has;
    if (!has) return;
    const last = list[0];
    const pic = (auto?.room && info?.thumb) || last?.thumb;
    const thumb = $('resumeThumb');
    thumb.hidden = !pic;
    if (pic) thumb.style.backgroundImage = `url("${pic}")`;
    $('resumeSub').textContent = auto?.room
      ? (info ? `${info.name} · נערך ${ago(info.at)}` : 'העבודה האחרונה בסטודיו שמורה בדפדפן הזה')
      : `פרויקט אחרון: ${last.name} · ${ago(last.at)}`;
  } catch (err) { console.warn('resume card failed', err); $('homeResume').hidden = true; }
}
let currentTemplate = TEMPLATES[0];
// Scene state without the camera, to tell real edits from an untouched template.
function sceneKey(d) { const s = { ...d }; delete s.camera; delete s.underlay; return JSON.stringify(s); }
function loadTemplate(t) {
  currentTemplate = t;
  studio.load(JSON.parse(JSON.stringify(t.data)));
  kvSet('tplPristine', sceneKey(studio.toJSON())).catch(() => {});
  syncRoomUI();
  toast('נטענה התבנית: ' + t.he);
}

// ---------------------------------------------------------------- studio
let studio = null;
let activeSlot = null;
const undoStack = [];
let restoring = false;

function ensureStudio() {
  if (studio) return studio;
  const low = matchMedia('(max-width: 860px)').matches;
  const quality = getSettings().quality || (low ? 'medium' : 'high');
  studio = new Studio($('viewport'), { lowPower: low, quality });
  window.archiStudio = studio; // handy for the browser console
  studio.load(JSON.parse(JSON.stringify(TEMPLATES[0].data)));
  restoring = true;
  kvGet('autosave').then((auto) => {
    if (auto?.room && !userTouched) { studio.load(auto); syncRoomUI(); }
  }).catch(() => {}).finally(() => { restoring = false; pushHistory(true); });
  studio.on('select', onSelect);
  studio.on('change', onStudioChange);
  studio.on('moved', onMoved);
  studio.on('plan', () => { syncToolbar(); syncAptPanel(); });
  studio.on('draftRoom', onDraftRoom);
  studio.on('measure', (m) => toast(`מרחק: ${Math.round(m.distance * 100)} ס״מ (${(m.distance).toFixed(2)} מ׳)`));
  buildItemList();
  buildMaterials();
  buildRoomUI();
  buildLightUI();
  buildAptUI();
  refreshProjects();
  pushHistory(true);
  setTimeout(() => $('stageHint').style.opacity = '0', 7000);
  return studio;
}

let userTouched = false;
const autosave = debounce(() => { if (!restoring) kvSet('autosave', studio.toJSON()).catch((e) => console.warn('autosave failed', e)); }, 800);
let snapHintT;
function onMoved({ snaps }) {
  const h = $('snapHint');
  const txt = snaps.includes('blocked') ? 'חסום – רהיט או קיר בדרך' : snaps.includes('surface') ? 'מונח על הרהיט' : snaps.includes('wall') ? 'נצמד לקיר' : snaps.includes('object') ? 'נצמד לרהיט' : '';
  h.textContent = txt; h.className = 'snap-hint' + (txt ? ' show' : '') + (snaps.includes('blocked') ? ' bad' : '');
  clearTimeout(snapHintT); snapHintT = setTimeout(() => h.classList.remove('show'), 900);
}
function syncToolbar() {
  if (!studio) return;
  $('tb2d').classList.toggle('on', studio.plan);
  $('tb2d').querySelector('span').textContent = studio.plan ? 'תלת־ממד' : 'תוכנית 2D';
  $('tbMeasure').classList.toggle('on', studio.measureMode);
  $('tbDims').classList.toggle('on', studio.showDims);
  $('tbClearMeas').hidden = !studio.measures.length && !studio.measureMode;
}
const pushHistory = debounce((force) => {
  if (restoring) return;
  const s = studio.toJSON(); delete s.camera; delete s.underlay;
  const str = JSON.stringify(s);
  if (!force && undoStack.at(-1) === str) return;
  undoStack.push(str); if (undoStack.length > 80) undoStack.shift();
}, 300);
function onStudioChange() {
  if (!restoring) userTouched = true;
  syncAptPanel();
  autosave();
  pushHistory();
  if (studio.selected?.kind === 'item') renderInspector();
}
function undo() {
  if (undoStack.length < 2) { toast('אין מה לבטל'); return; }
  undoStack.pop();
  const prev = JSON.parse(undoStack.at(-1));
  restoring = true;
  const cam = studio.toJSON().camera;
  studio.load({ ...prev, camera: cam });
  syncRoomUI();
  setTimeout(() => { restoring = false; }, 400);
}
$('tbUndo').onclick = undo;
document.addEventListener('keydown', (e) => {
  if (!studio || !$('v-studio').classList.contains('on')) return;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
  const it = studio.selectedItem();
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
  else if (it && (e.key === 'Delete' || e.key === 'Backspace')) studio.removeItem(it.id);
  else if (it && e.key.toLowerCase() === 'r') studio.rotateItem(it.id, (it.ry || 0) + Math.PI / 4 * (e.shiftKey ? -1 : 1));
  else if (e.key.toLowerCase() === 'p') studio.setPlan(!studio.plan);
  else if (e.key.toLowerCase() === 'm') toggleMeasure();
  else if (it && e.key.toLowerCase() === 'd') studio.duplicate(it.id);
  else if (e.key === 'Escape') { if (studio.measureMode) toggleMeasure(false); else studio.select(null); }
  else if (it && e.key.startsWith('Arrow')) {
    e.preventDefault();
    const st = e.shiftKey ? 0.25 : 0.05;
    const dx = { ArrowLeft: -st, ArrowRight: st }[e.key] || 0, dz = { ArrowUp: -st, ArrowDown: st }[e.key] || 0;
    const r = studio.moveItem(it.id, it.x + dx, it.z + dz);
    if (r) onMoved(r);
  }
});

// library tabs
$('libTabs').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  showLibTab(b.dataset.tab);
});
function showLibTab(tab) {
  document.querySelectorAll('#libTabs button').forEach((x) => x.classList.toggle('on', x.dataset.tab === tab));
  document.querySelectorAll('.lib .tab-body').forEach((x) => (x.hidden = x.dataset.body !== tab));
}

function buildItemList() {
  const render = () => {
    const q = $('itemSearch').value.trim().toLowerCase();
    $('itemList').innerHTML = CATALOG_CATS.map(([cat, he]) => {
      const items = CATALOG.filter((c) => c.cat === cat && (!q || c.he.includes(q) || c.en.toLowerCase().includes(q)));
      if (!items.length) return '';
      const tip = cat === 'styling' ? '<p class="hint">טיפ: בחרו קודם ספה, שולחן או מיטה – האביזר יונח עליהם. בגרירה הוא "רוכב" על המשטח שמתחתיו.</p>' : '';
      return `<div class="cat-h">${he}</div>${tip}<div class="item-grid">${items.map((i) => `<button class="item-btn" data-add="${i.id}">${esc(i.he)}<small>${esc(i.en)}</small></button>`).join('')}</div>`;
    }).join('') || '<p class="hint">לא נמצא</p>';
  };
  $('itemSearch').oninput = render;
  $('itemList').onclick = (e) => {
    const b = e.target.closest('[data-add]'); if (!b) return;
    const it = studio.addItem(b.dataset.add);
    if (it) toast('נוסף: ' + getItemDef(it.type).he + (getItemDef(it.type).surface && it.y > 0.02 ? ' – הונח על הרהיט שנבחר' : ' – גררו אותו למקום'));
  };
  render();
}

let matCat = 'all';
function buildMaterials() {
  $('matCats').innerHTML = MATERIAL_CATS.map(([id, he]) => `<button data-c="${id}" class="${id === matCat ? 'on' : ''}">${he}</button>`).join('');
  $('matCats').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; matCat = b.dataset.c; buildMaterials(); };
  const list = MATERIALS.filter((m) => matCat === 'all' || m.cat === matCat || (matCat === 'floor' && ['wood', 'stone'].includes(m.cat)));
  const cur = currentMatId();
  $('matGrid').innerHTML = list.map((m) => `<button class="mat ${m.id === cur ? 'on' : ''}" data-mat="${m.id}" title="${esc(m.en)}"><img src="${swatchURL(m.id)}" alt="" loading="lazy"><span>${esc(m.he)}</span></button>`).join('');
  $('matGrid').onclick = (e) => {
    const b = e.target.closest('[data-mat]'); if (!b) return;
    if (!studio.selected) { toast('קודם לחצו בסצנה על פריט, רצפה או קיר', true); return; }
    const all = studio.selected.kind === 'surface' && studio.selected.key.startsWith('wall:') && $('allWalls')?.checked;
    const allF = studio.selected.kind === 'surface' && studio.selected.key.startsWith('floor:') && $('allFloors')?.checked;
    studio.applyMaterial(b.dataset.mat, all ? 'allWalls' : allF ? 'allFloors' : activeSlot);
    buildMaterials();
    renderInspector();
  };
  updateMatHint();
}
function currentMatId() {
  const s = studio?.selected; if (!s) return null;
  if (s.kind === 'item') { const it = studio.selectedItem(); const def = getItemDef(it.type); const slot = activeSlot || Object.keys(def.slots)[0]; return { ...def.slots, ...it.mats }[slot]; }
  if (s.key === 'floor') return studio.room.floor;
  if (s.key === 'ceiling') return studio.room.ceilingMat;
  const p = studio.apartment;
  if (p && s.key.startsWith('floor:')) { const r = p.rooms.find((q) => 'floor:' + q.id === s.key); return r ? r.floor || ROOM_TYPES[r.type].floor : null; }
  if (p && s.key === 'pwall') return p.wallMat;
  return studio.room.walls[s.key.slice(5)];
}
const surfName = (k) => SURF[k] || (k === 'pwall' ? 'קירות הדירה' : k.startsWith('floor:') ? 'רצפה – ' + (studio.apartment?.rooms.find((r) => 'floor:' + r.id === k)?.name || '') : k);
const SURF = { floor: 'רצפה', ceiling: 'תקרה', 'wall:n': 'קיר צפוני (אחורי)', 'wall:s': 'קיר דרומי (קדמי)', 'wall:e': 'קיר מזרחי (ימין)', 'wall:w': 'קיר מערבי (שמאל)' };
function updateMatHint() {
  const s = studio?.selected;
  let txt = 'בחרו פריט, רצפה או קיר בסצנה, ואז לחצו על חומר.';
  if (s?.kind === 'item') { const def = getItemDef(studio.selectedItem().type); txt = `מחליפים חומר ל: ${def.he} – ${slotName(activeSlot || Object.keys(def.slots)[0])}`; }
  else if (s) txt = `מחליפים חומר ל: ${surfName(s.key)}`;
  $('matHint').textContent = txt;
}
const SLOT_HE = { main: 'חומר עיקרי', legs: 'רגליים / בסיס', body: 'גוף', metal: 'מתכת', top: 'משטח', light: 'אור', shade: 'אהיל', leaves: 'צמחייה', frame: 'מסגרת', bedding: 'מצעים', decor: 'חפצי נוי', inner: 'פנים', fire: 'אש', oven: 'זכוכית תנור', tv: 'מסך' };
const slotName = (s) => SLOT_HE[s] || s;

function onSelect(sel) {
  activeSlot = sel?.kind === 'item' ? (sel.slot && getItemDef(studio.selectedItem().type).slots[sel.slot] ? sel.slot : null) : null;
  renderInspector();
  buildMaterials();
}
function renderInspector() {
  const s = studio.selected;
  const ins = $('inspector');
  if (!s) { ins.hidden = true; return; }
  ins.hidden = false;
  if (s.kind === 'item') {
    const it = studio.selectedItem(); if (!it) { ins.hidden = true; return; }
    const def = getItemDef(it.type);
    const mats = { ...def.slots, ...it.mats };
    const slot = activeSlot || Object.keys(def.slots)[0];
    $('insName').textContent = def.he;
    const deg = Math.round(((it.ry || 0) * 180 / Math.PI % 360 + 360) % 360);
    $('insBody').innerHTML = `
      <div class="ins-actions">
        <button data-a="rot"><svg><use href="#i-rot"/></svg>סיבוב 45°</button>
        <button data-a="dup"><svg><use href="#i-dup"/></svg>שכפול</button>
        <button data-a="mat"><svg><use href="#i-grid"/></svg>חומרים</button>
        <button data-a="del"><svg><use href="#i-trash"/></svg>מחיקה</button>
      </div>
      <div class="field"><label>סיבוב <output>${deg}°</output></label><input type="range" data-p="ry" min="0" max="359" value="${deg}"></div>
      <div class="field"><label>גודל <output>${Math.round((it.s || 1) * 100)}%</output></label><input type="range" data-p="s" min="50" max="200" value="${Math.round((it.s || 1) * 100)}"></div>
      <div class="field"><label>הגבהה <output>${((it.y || 0) * 100).toFixed(0)} ס״מ</output></label><input type="range" data-p="y" min="0" max="250" value="${Math.round((it.y || 0) * 100)}"></div>
      <div class="cat-h">חלקים וחומרים</div>
      ${Object.keys(def.slots).map((k) => `<div class="slot ${k === slot ? 'on' : ''}" data-slot="${k}"><img src="${swatchURL(mats[k])}" alt=""><div><b>${slotName(k)}</b><small>${esc(getMaterialDef(mats[k]).he)}</small></div></div>`).join('')}`;
    $('insBody').oninput = (e) => {
      const r = e.target.closest('[data-p]'); if (!r) return;
      const v = +r.value, p = r.dataset.p;
      const patch = p === 'ry' ? { ry: v * Math.PI / 180 } : p === 's' ? { s: v / 100 } : { y: v / 100 };
      r.previousElementSibling.querySelector('output').textContent = p === 'ry' ? v + '°' : p === 's' ? v + '%' : v + ' ס״מ';
      studio.updateItem(it.id, patch);
    };
    $('insBody').onclick = (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'rot' && !studio.rotateItem(it.id, (it.ry || 0) + Math.PI / 4)) toast('אין מקום לסובב כאן – הזיזו קודם', true);
      if (a === 'dup') studio.duplicate(it.id);
      if (a === 'del') studio.removeItem(it.id);
      if (a === 'mat') showLibTab('mats');
      const sl = e.target.closest('[data-slot]');
      if (sl) { activeSlot = sl.dataset.slot; showLibTab('mats'); renderInspector(); buildMaterials(); }
      if (a === 'rot') renderInspector();
    };
  } else if (studio.apartment && (s.key.startsWith('floor:') || s.key === 'pwall')) {
    renderAptInspector(s);
    return updateMatHint();
  } else {
    $('insName').textContent = surfName(s.key);
    const cur = currentMatId();
    const isWall = s.key.startsWith('wall:');
    const k = s.key.slice(5);
    $('insBody').innerHTML = `
      <div class="slot on"><img src="${swatchURL(cur)}" alt=""><div><b>חומר נוכחי</b><small>${esc(getMaterialDef(cur).he)}</small></div></div>
      <button class="btn block" data-a="mat">בחירת חומר</button>
      ${isWall ? `<label class="check"><input type="checkbox" id="allWalls"> להחיל על כל הקירות</label>
      <label class="check"><input type="checkbox" data-a="win" ${studio.room.windows[k] ? 'checked' : ''}> חלונות מרצפה לתקרה בקיר הזה</label>` : ''}`;
    $('insBody').onclick = (e) => { if (e.target.closest('[data-a="mat"]')) showLibTab('mats'); };
    $('insBody').onchange = (e) => {
      if (e.target.dataset.a === 'win') { studio.setRoom({ windows: { ...studio.room.windows, [k]: e.target.checked } }); syncRoomUI(); }
    };
  }
  updateMatHint();
}
$('insClose').onclick = () => studio.select(null);

function buildRoomUI() {
  const upd = debounce(() => studio.setRoom({ w: +$('roomW').value, d: +$('roomD').value, h: +$('roomH').value }), 120);
  for (const [id, o] of [['roomW', 'oW'], ['roomD', 'oD'], ['roomH', 'oH']]) {
    $(id).oninput = () => { $(o).textContent = (+$(id).value).toFixed(id === 'roomH' ? 2 : 1); upd(); };
  }
  $('winToggles').onclick = (e) => {
    const b = e.target.closest('[data-w]'); if (!b) return;
    studio.setRoom({ windows: { ...studio.room.windows, [b.dataset.w]: !studio.room.windows[b.dataset.w] } });
    syncRoomUI();
  };
  $('ceilOn').onchange = () => studio.setRoom({ ceiling: $('ceilOn').checked });
  $('cutOn').onchange = () => { studio.cutaway = $('cutOn').checked; };
  $('snapOn').onchange = () => { studio.snap = $('snapOn').checked; };
  syncRoomUI();
}
function syncRoomUI() {
  if (!studio) return;
  const r = studio.room;
  $('roomW').value = r.w; $('oW').textContent = (+r.w).toFixed(1);
  $('roomD').value = r.d; $('oD').textContent = (+r.d).toFixed(1);
  $('roomH').value = r.h; $('oH').textContent = (+r.h).toFixed(2);
  document.querySelectorAll('#winToggles button').forEach((b) => b.classList.toggle('on', !!r.windows[b.dataset.w]));
  $('ceilOn').checked = r.ceiling;
  $('fov').value = studio.camera.fov; $('oF').textContent = Math.round(studio.camera.fov) + '°';
  document.querySelectorAll('#lightGrid button').forEach((b) => b.classList.toggle('on', b.dataset.l === studio.lighting));
}
const LIGHT_BG = { day: 'linear-gradient(135deg,#8fb8de,#e8eef2)', golden: 'linear-gradient(135deg,#f0a35a,#7a4a2a)', overcast: 'linear-gradient(135deg,#aab3bb,#d9dde0)', evening: 'linear-gradient(135deg,#2c3a6b,#c9894a)', night: 'linear-gradient(135deg,#0d1120,#5a3d1d)' };
function buildLightUI() {
  $('lightGrid').innerHTML = Object.entries(LIGHTING).map(([k, v]) => `<button data-l="${k}" style="background:${LIGHT_BG[k]}">${v.he}</button>`).join('');
  $('lightGrid').onclick = (e) => { const b = e.target.closest('[data-l]'); if (!b) return; studio.setLighting(b.dataset.l); syncRoomUI(); };
  $('fov').oninput = () => { studio.camera.fov = +$('fov').value; studio.camera.updateProjectionMatrix(); $('oF').textContent = $('fov').value + '°'; };
  $('views').onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) { studio.view(b.dataset.v); syncToolbar(); syncRoomUI(); } };
  fillSelect($('quality'), Object.entries(QUALITY).map(([k, v]) => [k, v.he]));
  $('quality').value = studio.quality;
  $('quality').onchange = () => { studio.setQuality($('quality').value); saveSettings({ ...getSettings(), quality: studio.quality }); };
  syncRoomUI();
}

// projects
let projCache = [];
async function refreshProjects() {
  const list = projCache = await projectsList().catch(() => []);
  $('projList').innerHTML = list.length ? list.map((p, i) => `<div class="proj"><img src="${p.thumb || ''}" alt=""><div><b>${esc(p.name)}</b><small>${ago(p.at)}</small></div><button data-load="${i}" title="טעינה">פתיחה</button><button data-del="${i}" title="מחיקה"><svg><use href="#i-trash"/></svg></button></div>`).join('') : '<p class="hint">אין פרויקטים שמורים עדיין.</p>';
}
$('projSave').onclick = async () => {
  const name = $('projName').value.trim() || 'פרויקט ' + new Date().toLocaleDateString('he-IL');
  try {
    await projectSave(name, studio.toJSON(), studio.snapshot(320));
    persistStorage();
    refreshProjects(); toast('נשמר: ' + name);
  } catch (err) { toast('השמירה נכשלה: ' + (err?.message || err), true, 6000); }
};
$('projList').onclick = async (e) => {
  const list = projCache;
  const l = e.target.closest('[data-load]'), d = e.target.closest('[data-del]');
  if (l) { studio.load(list[+l.dataset.load].data); syncRoomUI(); toast('נטען'); }
  if (d && confirm('למחוק את הפרויקט?')) { await projectDelete(list[+d.dataset.del].name); refreshProjects(); }
};
$('projExport').onclick = () => {
  const blob = new Blob([JSON.stringify(studio.toJSON(), null, 1)], { type: 'application/json' });
  download(URL.createObjectURL(blob), 'archi-project.json');
};
$('projImport').onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try { studio.load(JSON.parse(await f.text())); syncRoomUI(); toast('הפרויקט יובא'); } catch { toast('קובץ לא תקין', true); }
  e.target.value = '';
};
$('projNew').onclick = () => { if (confirm('להתחיל חדר ריק? (השינויים שלא נשמרו יאבדו)')) loadTemplate(TEMPLATES.find((t) => t.id === 'empty')); };

// toolbar
$('tbShot').onclick = async () => {
  const url = studio.snapshot(1920);
  await galleryAdd({ type: 'image', data: url, source: 'צילום מהסטודיו', prompt: '' });
  download(url, 'archi-studio.jpg');
  toast('הצילום נשמר בגלריה והורד');
};
$('tbAI').onclick = () => {
  const url = studio.snapshot(1600);
  setRenderSource(url, studio.describe());
  setMode('render');
  location.hash = '#render';
  toast('הצילום מהסטודיו מוכן לרינדור');
};
$('tbTour').onclick = () => (studio.apartment?.rooms.length ? recordAptTour() : recordTour());
$('tb2d').onclick = () => { studio.setPlan(!studio.plan); syncToolbar(); };
$('tbVisitor').onclick = () => { studio.view('visitor'); syncToolbar(); syncRoomUI(); toast('מבט מבקר: עיניים בגובה 1.65 מ׳, עדשה טבעית של 50°'); };
function toggleMeasure(on = !studio.measureMode) {
  studio.setMeasureMode(on);
  syncToolbar();
  if (on) toast('מדידה: לוחצים על נקודה ראשונה ואז על השנייה. Esc ליציאה', false, 4500);
}
$('tbMeasure').onclick = () => toggleMeasure();
$('tbDims').onclick = () => { studio.setShowDims(!studio.showDims); syncToolbar(); };
$('tbClearMeas').onclick = () => { studio.clearMeasures(); syncToolbar(); };

// ---------------------------------------------------------------- 3D tour recording (free)
function pickMime() {
  const c = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  return c.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
}
async function recordCanvas(canvas, seconds, step) {
  const mime = pickMime();
  if (!mime) throw new Error('הדפדפן לא תומך בהקלטת וידאו');
  const stream = canvas.captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12e6 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((r) => (rec.onstop = r));
  rec.start(250);
  const t0 = performance.now();
  await new Promise((res) => {
    const tick = () => {
      const t = Math.min(1, (performance.now() - t0) / (seconds * 1000));
      step(t);
      if (t < 1) requestAnimationFrame(tick); else res();
    };
    tick();
  });
  rec.stop();
  await done;
  return new Blob(chunks, { type: mime.split(';')[0] });
}
const ease = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
async function recordTour() {
  ensureStudio();
  if (location.hash !== '#studio') { location.hash = '#studio'; await new Promise((r) => setTimeout(r, 400)); }
  const motion = $('vMotion').value || 'orbit';
  const secs = +$('vDur').value || 8;
  const cam = studio.camera, ctl = studio.controls;
  const p0 = cam.position.clone(), t0 = ctl.target.clone();
  const off = p0.clone().sub(t0);
  const r0 = Math.hypot(off.x, off.z), a0 = Math.atan2(off.x, off.z);
  studio.setPlan(false);
  studio.setMeasureMode(false);
  syncToolbar();
  studio.select(null);
  studio.overlay.visible = false;
  $('tbTour').classList.add('rec');
  ctl.enabled = false;
  toast(`מקליט סיור של ${secs} שניות…`, false, secs * 1000);
  try {
    const blob = await recordCanvas(studio.renderer.domElement, secs, (t) => {
      const k = ease(t);
      if (motion === 'dolly_in' || motion === 'walkthrough' || motion === 'detail_reveal') {
        const f = motion === 'detail_reveal' ? 0.55 - 0.55 * k : 0.45 * k;
        cam.position.copy(p0.clone().lerp(t0, f));
      } else if (motion === 'pan') {
        const a = a0 + (k - 0.5) * 0.6;
        ctl.target.set(p0.x - Math.sin(a) * r0, t0.y, p0.z - Math.cos(a) * r0);
      } else if (motion === 'crane') {
        cam.position.set(p0.x, p0.y + (1 - k) * 1.6, p0.z);
      } else {
        const a = a0 + k * (Math.PI / 2);
        cam.position.set(t0.x + Math.sin(a) * r0, p0.y, t0.z + Math.cos(a) * r0);
      }
      cam.lookAt(ctl.target);
    });
    showVideo(URL.createObjectURL(blob), blob.type.includes('mp4') ? 'mp4' : 'webm');
    await galleryAdd({ type: 'video', blob, source: 'סיור תלת־ממד', prompt: motion });
    toast('הסיור הוקלט ונשמר בגלריה');
    location.hash = '#video';
  } catch (e) { toast(e.message, true); }
  finally {
    cam.position.copy(p0); ctl.target.copy(t0); ctl.enabled = true; ctl.update();
    studio.overlay.visible = true;
    $('tbTour').classList.remove('rec');
  }
}

// ---------------------------------------------------------------- apartment (multi-room)
let tourRun = null;
const aptStyle = () => $('aptStyle')?.value || getSettings().aptStyle || 'warm';
const styleList = () => Object.entries(FURNISH_STYLES).map(([k, v]) => [k, v.he]);
const fmtA = (v) => (Math.round(v * 10) / 10).toFixed(1);
function buildAptUI() {
  fillSelect($('aptStyle'), styleList());
  $('aptStyle').value = getSettings().aptStyle || 'warm';
  $('aptStyle').onchange = () => saveSettings({ aptStyle: $('aptStyle').value });
  $('aptSample2').onclick = () => openSample();
  $('aptTour').onclick = () => playFullTour();
  $('aptRec').onclick = () => recordAptTour();
  $('aptFurnish').onclick = () => { if (confirm('לרהט מחדש את כל הדירה? הרהיטים הקיימים יוחלפו בהמלצה חדשה.')) doFurnish(); };
  $('aptDraw').onclick = () => toggleDraw();
  $('aptPlanView').onclick = () => { studio.setPlan(!studio.plan); syncToolbar(); };
  $('ulOp').oninput = () => { const u = studio.underlay; if (!u) return; u.opacity = +$('ulOp').value / 100; $('oUl').textContent = $('ulOp').value + '%'; studio.setUnderlay(u); };
  $('calGo').onclick = calibrate;
  $('ulHide').onclick = () => { studio.setUnderlay(null); syncAptPanel(); };
  $('aptExit').onclick = () => {
    if (!confirm('לצאת ממצב דירה? הדירה תוחלף בחדר בודד (שמרו אותה קודם כפרויקט אם צריך).')) return;
    stopTour(); studio.setPlanTool(null); studio.setUnderlay(null); loadTemplate(TEMPLATES[0]); syncAptPanel();
  };
  $('aptRooms').onclick = (e) => {
    const w = e.target.closest('[data-walk]'), f = e.target.closest('[data-fur]'), row = e.target.closest('[data-room]');
    if (w) walkToRoom(w.dataset.walk);
    else if (f) doFurnish([f.dataset.fur]);
    else if (row) studio.select({ kind: 'surface', key: 'floor:' + row.dataset.room });
  };
  $('tourStop').onclick = stopTour;
  syncAptPanel();
}
/** The apartment's area: built (gross, max) and living (net, min), balconies apart. */
function areaCard(A, full = false) {
  if (!A) return '';
  const bal = A.balconies.length ? A.balconies.map((b) => `${esc(b.name)} ${fmtA(b.area)}`).join(' · ') + ' מ״ר' : 'אין מרפסת';
  return `<div class="area-card${full ? ' full' : ''}">
    <div class="ar"><small>בנוי · מקסימום (ברוטו)</small><b>${fmtA(A.built)}</b><span>מ״ר</span></div>
    <div class="ar"><small>למגורים · מינימום (נטו)</small><b>${fmtA(A.net)}</b><span>מ״ר</span></div>
    <div class="ar bal"><small>מרפסות · לא כלולות</small><b>${fmtA(A.balcony)}</b><span>מ״ר</span></div>
    <p>${bal}. ההפרש בין בנוי לנטו (${fmtA(A.walls)} מ״ר) הוא הקירות. בנוי: עד הפנים החיצוניים של קירות החוץ, כולל קירות פנים – לפי צו המכר קיר משותף לשכן או לחדר מדרגות נמדד רק עד אמצעו, ולכן השטח בחוזה יכול להיות קטן מעט יותר. נטו: הרצפה בין הקירות, חדר־חדר. עובי קירות מוערך: חוץ ${WALL_T.exterior * 100} ס״מ, פנים ${WALL_T.interior * 100}, ממ״ד ${WALL_T.safe * 100}.</p>
  </div>`;
}
function syncAptPanel() {
  if (!studio || !$('aptOn')) return;
  const p = studio.apartment;
  $('aptNone').hidden = !!p; $('aptOn').hidden = !p;
  for (const id of ['roomW', 'roomD']) $(id).closest('.field').hidden = !!p;
  $('winToggles').closest('.field').hidden = !!p;
  if (!p) return;
  const AR = planAreas(p);
  $('aptSum').innerHTML = p.rooms.length
    ? areaCard(AR) + `<b>${p.rooms.length} חללים</b> · תקרה ${(+p.h).toFixed(2)} מ׳ · ${studio.items.size} פריטים`
    : 'עדיין אין חדרים. לחצו "+ שרטוט חדר" וגררו מלבן מעל התוכנית בתצוגת 2D.';
  const sel = studio.selected?.key;
  $('aptRooms').innerHTML = p.rooms.map((r) => `<div class="room-row ${sel === 'floor:' + r.id ? 'on' : ''}" data-room="${r.id}"><div><b>${esc(r.name)}</b><small>${esc(ROOM_TYPES[r.type].he)} · ${fmtA(AR?.rooms[r.id] ?? r.w * r.d)} מ״ר נטו · \u2066${r.w.toFixed(2)} × ${r.d.toFixed(2)}\u2069 בציר הקירות</small></div><button data-walk="${r.id}" title="הליכה לחדר">הליכה</button><button data-fur="${r.id}" title="ריהוט מומלץ לחדר הזה">ריהוט</button></div>`).join('');
  const R = renoNow();
  $('aptReno').innerHTML = R && studio.room.basePlan ? (R.changes.length ? `<b>${R.changes.length} שינויי שיפוץ</b> · כ־${nis(R.total)}` : 'אין שינויי שיפוץ') + ` · <a href="#costs">עלויות וספקים ←</a>` : `<a href="#costs">עלויות וספקים ←</a>`;
  $('aptUnder').hidden = !studio.underlay;
  if (studio.underlay) { $('ulOp').value = Math.round(studio.underlay.opacity * 100); $('oUl').textContent = $('ulOp').value + '%'; }
  $('aptDraw').classList.toggle('primary', studio.planTool === 'room');
  $('aptPlanView').textContent = studio.plan ? 'חזרה לתלת־ממד' : 'תוכנית 2D';
}
function renderAptInspector(s) {
  const p = studio.apartment, ins = $('insBody');
  if (s.key.startsWith('floor:')) {
    const r = p.rooms.find((q) => 'floor:' + q.id === s.key);
    if (!r) { $('inspector').hidden = true; return; }
    $('insName').textContent = r.name;
    const cur = currentMatId();
    ins.innerHTML = `
      <div class="ins-actions">
        <button data-a="walk"><svg><use href="#i-eye"/></svg>הליכה לחדר</button>
        <button data-a="fur"><svg><use href="#i-cube"/></svg>ריהוט מומלץ</button>
        <button data-a="mat"><svg><use href="#i-grid"/></svg>חומר רצפה</button>
        <button data-a="del"><svg><use href="#i-trash"/></svg>מחיקת חדר</button>
      </div>
      <div class="ins-grid">
        <div class="field"><label>שם</label><input data-f="name" value="${esc(r.name)}"></div>
        <div class="field"><label>ייעוד</label><select data-f="type">${Object.entries(ROOM_TYPES).map(([k, v]) => `<option value="${k}" ${k === r.type ? 'selected' : ''}>${v.he}</option>`).join('')}</select></div>
        <div class="field"><label>רוחב (מ׳)</label><input type="number" step="0.05" min="0.6" data-f="w" value="${r.w.toFixed(2)}"></div>
        <div class="field"><label>עומק (מ׳)</label><input type="number" step="0.05" min="0.6" data-f="d" value="${r.d.toFixed(2)}"></div>
        <div class="field"><label>מרכז X (מ׳)</label><input type="number" step="0.05" data-f="x" value="${r.x.toFixed(2)}"></div>
        <div class="field"><label>מרכז Z (מ׳)</label><input type="number" step="0.05" data-f="z" value="${r.z.toFixed(2)}"></div>
      </div>
      <div class="slot on"><img src="${swatchURL(cur)}" alt=""><div><b>רצפה</b><small>${esc(getMaterialDef(cur).he)}</small></div></div>
      <label class="check"><input type="checkbox" id="allFloors"> חומר הרצפה הבא – לכל החדרים</label>
      <p class="hint">${fmtA(planAreas(p)?.rooms[r.id] ?? r.w * r.d)} מ״ר נטו (בין הקירות). בתוכנית 2D אפשר לגרור את החדר; רוחב ועומק משתנים מהפינה השמאלית־עליונה.</p>
      <div class="cat-h">שיפוץ: חלוקה לשני חדרים</div>
      <div class="ins-grid">
        <div class="field"><label>הקיר החדש</label><select data-s="dir"><option value="z">לאורך (חותך את הרוחב ${r.w.toFixed(2)})</option><option value="x">לרוחב (חותך את העומק ${r.d.toFixed(2)})</option></select></div>
        <div class="field"><label>גודל החדר החדש (מ׳)</label><input type="number" step="0.05" min="0.9" data-s="size" value="${(Math.max(r.w, r.d) / 2 > 2.6 ? 2.6 : Math.max(0.9, Math.max(r.w, r.d) / 2)).toFixed(2)}"></div>
        <div class="field"><label>ייעוד החדר החדש</label><select data-s="type">${Object.entries(ROOM_TYPES).filter(([k]) => k !== 'balcony').map(([k, v]) => `<option value="${k}" ${k === 'bedroom' ? 'selected' : ''}>${v.he}</option>`).join('')}</select></div>
      </div>
      <button class="btn block" data-a="split"><svg><use href="#i-plan"/></svg>חלוקה: קיר גבס חדש + דלת</button>
      ${r.type === 'balcony' ? '<p class="hint">סגירת מרפסת: משנים את הייעוד למעלה לחדר (למשל "חדר עבודה"). העלות וההיתר מופיעים ב"עלויות וספקים".</p>' : ''}`;
    ins.onclick = (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'walk') walkToRoom(r.id);
      if (a === 'fur') doFurnish([r.id]);
      if (a === 'mat') showLibTab('mats');
      if (a === 'split') {
        const dir = ins.querySelector('[data-s="dir"]').value, size = +ins.querySelector('[data-s="size"]').value, type = ins.querySelector('[data-s="type"]').value;
        const total = dir === 'x' ? r.d : r.w;
        if (total < 1.9) { toast('החדר צר מדי לחלוקה בכיוון הזה', true); return; }
        let nr = null;
        studio.updatePlan((q) => { nr = splitRoom(q, r.id, dir, size, type); });
        if (nr) { studio.select({ kind: 'surface', key: 'floor:' + nr.id }); studio.emit('change'); syncAptPanel(); toast(`נוסף ${nr.name} (${fmtA(nr.w * nr.d)} מ״ר) עם קיר גבס ודלת. "ריהוט" בחדר מוסיף לו ריהוט.`, false, 6000); }
        return;
      }
      if (a === 'del' && confirm(`למחוק את "${r.name}" ואת הרהיטים שבו?`)) {
        const b = roomRect(r);
        for (const [id, g] of [...studio.items]) { const it = g.userData.item; if (it.x > b.x0 && it.x < b.x1 && it.z > b.z0 && it.z < b.z1) studio.removeItem(id); }
        studio.select(null);
        studio.updatePlan((q) => { q.rooms = q.rooms.filter((x) => x.id !== r.id); });
        studio.emit('change');
      }
    };
    ins.onchange = (e) => {
      const f = e.target.dataset.f; if (!f) return;
      const v = e.target.value;
      if (f === 'x' || f === 'z') { studio.moveRoom(r.id, f === 'x' ? +v : r.x, f === 'z' ? +v : r.z); }
      else studio.updatePlan((q) => {
        const x = q.rooms.find((y) => y.id === r.id);
        if (f === 'name') x.name = v.trim() || ROOM_TYPES[x.type].he;
        if (f === 'type') { if (x.name === ROOM_TYPES[x.type].he || !x.name) x.name = ROOM_TYPES[v].he; x.type = v; delete x.floor; }
        if (f === 'w' && +v >= 0.6) { const x0 = x.x - x.w / 2; x.w = +v; x.x = x0 + x.w / 2; }
        if (f === 'd' && +v >= 0.6) { const z0 = x.z - x.d / 2; x.d = +v; x.z = z0 + x.d / 2; }
      });
      studio.emit('change');
      renderInspector();
    };
    return;
  }
  // a wall: add or edit an opening at the clicked point
  const pt = s.point;
  const pieces = wallPieces(p).filter((w) => !w.none);
  let best = null, bd = 0.5;
  for (const w of pieces) {
    const across = w.axis === 'x' ? pt?.z : pt?.x, along = w.axis === 'x' ? pt?.x : pt?.z;
    if (pt && along >= w.a0 - 0.1 && along <= w.a1 + 0.1 && Math.abs(across - w.c) < bd) { bd = Math.abs(across - w.c); best = { w, along }; }
  }
  const cur = currentMatId();
  const wallMatHtml = `<div class="slot on"><img src="${swatchURL(cur)}" alt=""><div><b>צבע / חיפוי הקירות</b><small>${esc(getMaterialDef(cur).he)} – לכל הדירה</small></div></div><button class="btn block" data-a="mat">בחירת חומר לקירות</button>`;
  if (!best) { $('insName').textContent = 'קירות'; ins.innerHTML = wallMatHtml; ins.onclick = (e) => { if (e.target.closest('[data-a="mat"]')) showLibTab('mats'); }; return; }
  const { w, along } = best;
  const names = [w.neg, w.pos].filter(Boolean).map((r) => r.name);
  $('insName').textContent = w.exterior ? `קיר חיצוני – ${names[0]}` : `קיר בין ${names.join(' ל')}`;
  const near = w.openings.find((q) => along > q.r0 - 0.35 && along < q.r1 + 0.35)?.o;
  const balc = [w.neg, w.pos].some((r) => r?.type === 'balcony');
  const noBreak = canBreak(w);
  const breakHtml = `<div class="cat-h">שיפוץ</div>${noBreak ? `<p class="hint warn">${noBreak}</p>` : `<button class="btn block danger" data-a="break"><svg><use href="#i-trash"/></svg>שבירת הקיר (${(w.a1 - w.a0).toFixed(2)} מ׳)</button><p class="hint">החדרים משני הצדדים יהפכו לחלל אחד. העלות מחושבת ב"עלויות וספקים".</p>`}`;
  const kinds = [['door', 'דלת'], ['opening', 'מעבר פתוח'], ['window', 'חלון']].concat(balc || w.exterior ? [['balcony_door', 'דלת מרפסת / ויטרינה']] : []).concat(w.exterior && !balc ? [['entrance', 'דלת כניסה']] : []);
  ins.innerHTML = near ? `
      <div class="slot on"><div><b>${OPENING_KINDS[near.kind]}</b><small>רוחב ${near.w.toFixed(2)} מ׳</small></div></div>
      <div class="ins-grid">
        <div class="field"><label>סוג</label><select data-o="kind">${Object.entries(OPENING_KINDS).map(([k, v]) => `<option value="${k}" ${k === near.kind ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div class="field"><label>רוחב (מ׳)</label><input type="number" step="0.05" min="0.5" max="6" data-o="w" value="${near.w.toFixed(2)}"></div>
      </div>
      <button class="btn block" data-a="delop"><svg><use href="#i-trash"/></svg>הסרת הפתח</button>
      ${breakHtml}
      <div class="cat-h">קירות</div>${wallMatHtml}`
    : `<p class="hint">הוספה בנקודה שנלחצה בקיר:</p>
      <div class="op-btns">${kinds.map(([k, he]) => `<button class="btn sm" data-add="${k}">${he}</button>`).join('')}</div>
      ${breakHtml}
      <div class="cat-h">קירות</div>${wallMatHtml}`;
  ins.onclick = (e) => {
    if (e.target.closest('[data-a="mat"]')) showLibTab('mats');
    const add = e.target.closest('[data-add]')?.dataset.add;
    if (add) {
      const W = { door: 0.9, entrance: 1.0, opening: 1.2, window: 1.4, balcony_door: 2.4 }[add];
      const room = w.a1 - w.a0 - 0.2;
      const ow = Math.max(0.5, Math.min(W, room));
      const a = Math.min(w.a1 - ow / 2 - 0.08, Math.max(w.a0 + ow / 2 + 0.08, along));
      studio.updatePlan((q) => { if (add === 'entrance') q.openings = q.openings.filter((o) => o.kind !== 'entrance'); q.openings.push({ kind: add, axis: w.axis, x: w.axis === 'x' ? a : w.c, z: w.axis === 'x' ? w.c : a, w: ow }); });
      studio.emit('change'); renderInspector();
    }
    if (e.target.closest('[data-a="break"]')) {
      studio.updatePlan((q) => breakWall(q, w));
      studio.select(null);
      studio.emit('change'); syncAptPanel();
      toast(`הקיר הוסר: ${names.join(' ו')} הם עכשיו חלל אחד. ביטול: Ctrl+Z, או "החזרת הקיר" בעלויות.`, false, 6000);
      return;
    }
    if (e.target.closest('[data-a="delop"]')) { studio.updatePlan((q) => { q.openings = q.openings.filter((o) => o.id !== near.id); }); studio.emit('change'); renderInspector(); }
  };
  ins.onchange = (e) => {
    const k = e.target.dataset.o; if (!k || !near) return;
    studio.updatePlan((q) => { const o = q.openings.find((x) => x.id === near.id); if (k === 'kind') o.kind = e.target.value; else o.w = Math.max(0.5, Math.min(6, +e.target.value)); });
    studio.emit('change'); renderInspector();
  };
}
function onDraftRoom({ x0, z0, x1, z1 }) {
  const p = studio.apartment; if (!p) return;
  const id = 'r' + Date.now().toString(36);
  const type = p.rooms.length ? 'bedroom' : 'living';
  studio.updatePlan((q) => { q.rooms.push({ id, type, name: ROOM_TYPES[type].he, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 }); });
  studio.select({ kind: 'surface', key: 'floor:' + id });
  studio.emit('change');
  toast('החדר נוסף – בחרו ייעוד ושם בחלון שנפתח. ממשיכים לשרטט, או לוחצים שוב על "+ שרטוט חדר" לסיום.', false, 5000);
}
function toggleDraw(on = studio.planTool !== 'room') {
  if (on && !studio.plan) { studio.setPlan(true); syncToolbar(); }
  if (on && studio.measureMode) toggleMeasure(false);
  studio.setPlanTool(on ? 'room' : null);
  syncAptPanel();
  if (on) toast('גוררים מלבן לכל חדר, מקיר לקיר. הקצוות נצמדים לחדרים הסמוכים.', false, 4500);
}
function calibrate() {
  const m = studio.measures.at(-1);
  const real = +$('calLen').value;
  if (!m) { toast('קודם מודדים בכלי המדידה קו שאורכו ידוע (שתי לחיצות על התוכנית)', true, 5000); return; }
  if (!(real > 0.2)) { toast('הקלידו את האורך האמיתי במטרים', true); return; }
  const measured = Math.hypot(m.b.x - m.a.x, m.b.z - m.a.z);
  const p = studio.apartment;
  const k = real / measured;
  if (p?.rooms.length && confirm(`לשנות גם את החדרים ששורטטו פי ${k.toFixed(3)}?`)) {
    for (const [id, g] of studio.items) { const it = g.userData.item; studio.updateItem(id, { x: it.x * k, z: it.z * k }, true); }
    studio.updatePlan((q) => { for (const r of q.rooms) { r.x *= k; r.z *= k; r.w *= k; r.d *= k; } for (const o of q.openings) { o.x *= k; o.z *= k; o.w *= k; } });
  }
  studio.calibrateUnderlay(measured, real);
  studio.clearMeasures();
  syncToolbar(); syncAptPanel();
  toast(`קנה המידה כויל (×${k.toFixed(3)}). עכשיו אפשר לשרטט חדרים במידות אמיתיות.`, false, 4500);
}
function doFurnish(ids) {
  if (!studio.apartment?.rooms.length) { toast('אין חדרים לרהט', true); return; }
  busy(true, 'בוחר ומציב ריהוט מומלץ…');
  setTimeout(() => {
    try {
      const r = furnishApartment(studio, { ids, style: aptStyle(), shell: !ids && $('aptShell').checked });
      const empty = r.rooms.filter((x) => !x.ok).map((x) => x.name);
      toast(`נוספו ${r.placed} פריטים${empty.length ? ` · לא נמצא מקום מתאים ב: ${empty.join(', ')}` : ''}`, false, 4500);
    } catch (e) { toast(e.message, true); } finally { busy(false); syncAptPanel(); }
  }, 30);
}

// ---------------------------------------------------------------- costs & suppliers
const nis = (v) => '₪' + Math.round(v).toLocaleString('he-IL');
const nisR = (lo, hi) => `\u2066${nis(lo)}–${nis(hi)}\u2069`;
const costOpts = () => ({ tier: getSettings().costTier || 'mid', region: getSettings().costRegion || 'center', paint: !!getSettings().costPaint, floor: !!getSettings().costFloor });
function renoNow() {
  const p = studio?.apartment;
  if (!p) return null;
  const o = costOpts();
  return renoEstimate(studio.room.basePlan, p, { extras: { paint: o.paint, floor: o.floor } });
}
function renderCosts() {
  const p = studio?.apartment;
  $('cEmpty').hidden = !!p?.rooms.length; $('cBody').hidden = !p?.rooms.length;
  const o = costOpts();
  if (!$('cTier').options.length) {
    $('cTier').innerHTML = TIERS.map(([k, he]) => `<option value="${k}">${he}</option>`).join('');
    $('cRegion').innerHTML = regions().map(([k, he]) => `<option value="${k}">${he}</option>`).join('');
  }
  $('cTier').value = o.tier; $('cRegion').value = o.region; $('cPaint').checked = o.paint; $('cFloor').checked = o.floor;
  if (!p?.rooms.length) return;
  if (!dataReady()) { $('cFurn').innerHTML = '<p class="hint">נתוני הספקים עדיין נטענים…</p>'; setTimeout(renderCosts, 400); return; }
  $('cSub').textContent = `${$('aptName').value || 'הדירה'} · ${p.rooms.length} חללים · ${studio.items.size} פריטים. הערכות לתכנון תקציב, לא הצעות מחיר.`;
  // renovation
  const R = renoNow();
  const hasBase = !!studio.room.basePlan;
  $('cChanges').innerHTML = !hasBase ? '<p class="hint">לדירה הזו אין "תוכנית מקורית" לשמירה (היא שורטטה ידנית). <button class="btn sm" data-c="base">המצב הנוכחי הוא התוכנית המקורית</button></p>'
    : R.changes.length ? `<div class="chg-h">${R.changes.length} שינויים מהתוכנית המקורית <button class="btn ghost sm" data-c="revert">החזרת התוכנית המקורית</button> <button class="btn ghost sm" data-c="base">אישור השינויים כמצב קיים</button></div><ul>${R.changes.map((c) => `<li class="chg-${c.kind}">${esc(c.he)}</li>`).join('')}</ul>`
    : '<p class="hint">עוד לא שיניתם את הדירה. בסטודיו: לחיצה על קיר → "שבירת הקיר" או הוספת דלת/חלון/מעבר; לחיצה על רצפת חדר → "חלוקה לשני חדרים" או שינוי ייעוד (למשל סגירת מרפסת).</p>';
  $('cReno').innerHTML = R.lines.length ? `<thead><tr><th>עבודה</th><th>פירוט</th><th>כמות</th><th>מחיר ליחידה (₪)</th><th>סה״כ</th><th>טווח בשוק</th></tr></thead><tbody>${R.lines.map((l) => `<tr><td>${esc(l.he)}</td><td class="muted">${esc(l.what)}</td><td>${l.qty} ${esc(l.unit)}</td><td><input type="number" min="1" step="10" data-price="${l.key}" value="${l.price}"></td><td><b>${nis(l.total)}</b></td><td class="muted">${nisR(l.lo, l.hi)}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="4">סה״כ שיפוץ (הערכה)</td><td><b>${nis(R.total)}</b></td><td class="muted">${nisR(R.lo, R.hi)}</td></tr></tfoot>` : '';
  $('cNotes').innerHTML = R.notes.map((n) => `<li>${esc(n)}</li>`).join('');
  // furniture
  const F = furnitureEstimate(studio, o.tier);
  const ti = { eco: 0, mid: 1, prem: 2 }[o.tier];
  $('cFurn').innerHTML = [...F.byRoom].map(([room, rows]) => `<div class="card furn-room"><div class="furn-h"><h3>${esc(room)}</h3><b>${nis(rows.reduce((a, r) => a + r.total, 0))}</b></div>
    <div class="tbl-wrap"><table class="ctbl"><thead><tr><th>פריט</th><th>כמות</th><th>מחיר ליחידה</th><th>סה״כ</th><th>איפה קונים</th></tr></thead><tbody>${rows.map((r) => {
      const prods = productsFor(r.key).slice(0, 4);
      const stores = r.stores.map((id) => storeCard(id, o.region)).filter(Boolean).slice(0, 4);
      return `<tr><td><b>${esc(r.name)}</b>${prods.length ? `<details><summary>${prods.length} דגמים אמיתיים</summary><ul class="prods">${prods.map((x) => `<li><a href="${esc(x.url || '#')}" target="_blank" rel="noopener">${esc(x.name)}</a> · ${esc(x.store)}${x.price ? ` · ${x.from ? 'החל מ־' : ''}${nis(x.price)}` : ''}</li>`).join('')}</ul></details>` : ''}</td>
        <td>${r.qty}</td><td>${nis(r.unit)}<small class="muted"> (${nisR(r.price[0], r.price[2])})</small></td><td><b>${nis(r.total)}</b></td>
        <td><div class="chips-cell">${stores.map((c) => `<a class="chip-s" href="${esc(c.site)}" target="_blank" rel="noopener" title="${esc(c.kind || '')}">${esc(c.name)}</a>`).join('')}</div></td></tr>`;
    }).join('')}</tbody></table></div></div>`).join('') || '<p class="hint">אין עדיין ריהוט בדירה. בסטודיו: לשונית "דירה" → "ריהוט כל הדירה מחדש".</p>';
  // summary
  const tierHe = TIERS.find(([k]) => k === o.tier)[1];
  $('cArea').innerHTML = areaCard(planAreas(p), true);
  $('cSum').innerHTML = `
    <div class="sum"><small>שיפוץ</small><b>${nis(R.total)}</b><span>${R.lines.length ? 'טווח ' + nisR(R.lo, R.hi) : 'אין שינויי בנייה'}</span></div>
    <div class="sum"><small>ריהוט · ${tierHe}</small><b>${nis(F.total)}</b><span>חסכוני ${nis(F.tiers[0])} · פרימיום ${nis(F.tiers[2])}</span></div>
    <div class="sum total"><small>סה״כ משוער</small><b>${nis(R.total + F.total)}</b><span>${p.rooms.length} חללים · ${F.list.reduce((a, r) => a + r.qty, 0)} פריטים</span></div>`;
  // stores
  const all = [...new Set([...F.storeIds, 'homecenter', 'ace'])];
  $('cStores').innerHTML = all.map((id) => storeCard(id, o.region)).filter(Boolean).map((c) => `<div class="store">
    <div class="store-h"><b>${esc(c.name)}</b><small>${esc(c.latin || '')}</small></div>
    <p>${esc(c.kind || '')}</p>
    ${c.phone ? `<a class="st-phone" href="tel:${esc(c.phone.replace(/[^0-9*+]/g, ''))}">☎ ${esc(c.phone)}</a>${c.phoneNote ? `<small>${esc(c.phoneNote)}</small>` : ''}` : ''}
    ${c.branch ? `<p class="st-br">סניף קרוב: ${esc(c.branch.city)}, ${esc(c.branch.addr)}</p><div class="row"><a class="btn sm" href="${esc(c.waze)}" target="_blank" rel="noopener">Waze</a><a class="btn ghost sm" href="${esc(c.maps)}" target="_blank" rel="noopener">מפות</a><a class="btn ghost sm" href="${esc(c.site)}" target="_blank" rel="noopener">לאתר</a></div>` : `<a class="btn ghost sm" href="${esc(c.site)}" target="_blank" rel="noopener">לאתר</a>`}
  </div>`).join('');
  const d = checkedDates();
  $('cDates').textContent = `טלפונים וסניפים נבדקו ב${d.stores}; מחירי דגמים נבדקו ב${d.products}. מחירים וסניפים משתנים – כל כרטיס מקשר לאתר הרשת. מחירי הריהוט הם טווחי שוק לכל רמת תקציב, לא מחיר של מוצר מסוים.`;
}
$('cTier').onchange = () => { saveSettings({ costTier: $('cTier').value }); renderCosts(); };
$('cRegion').onchange = () => { saveSettings({ costRegion: $('cRegion').value }); renderCosts(); };
$('cPaint').onchange = () => { saveSettings({ costPaint: $('cPaint').checked }); renderCosts(); };
$('cFloor').onchange = () => { saveSettings({ costFloor: $('cFloor').checked }); renderCosts(); };
$('cPrint').onclick = () => window.print();
$('cReno').onchange = (e) => { const k = e.target.dataset.price; if (k) { setRenoPrice(k, +e.target.value); renderCosts(); } };
$('cChanges').onclick = (e) => {
  const c = e.target.closest('[data-c]')?.dataset.c;
  if (!c || !studio?.apartment) return;
  if (c === 'base') { studio.room.basePlan = JSON.parse(JSON.stringify(studio.apartment)); studio.emit('change'); toast('המצב הנוכחי נשמר כתוכנית המקורית'); }
  if (c === 'revert' && confirm('להחזיר את הקירות, החדרים והפתחים לתוכנית המקורית? הריהוט נשאר במקומו.')) {
    const bp = JSON.parse(JSON.stringify(studio.room.basePlan));
    studio.updatePlan((q) => { q.rooms = bp.rooms; q.openings = bp.openings; });
    studio.emit('change'); syncAptPanel();
    toast('התוכנית המקורית הוחזרה');
  }
  renderCosts();
};
// ---- tours
function tourCaption(room) {
  if (!room) return;
  $('tourRoom').textContent = room.name;
  $('tourInfo').textContent = `${ROOM_TYPES[room.type].he} · ${fmtA(room.w * room.d)} מ״ר`;
}
function startTour(tl, label) {
  stopTour();
  if (studio.plan) { studio.setPlan(false); syncToolbar(); }
  if (studio.measureMode) toggleMeasure(false);
  studio.setPlanTool(null);
  studio.select(null);
  $('tourCap').hidden = false; $('tourRoom').textContent = label; $('tourInfo').textContent = '';
  let last = null;
  const run = tourRun = playTour(studio, tl, {
    onFrame: (s) => {
      const r = s.room || roomAt(studio.apartment, s.pos.x, s.pos.z, -0.05);
      if (r && r !== last) { last = r; tourCaption(r); }
    },
  });
  run.done.then(() => { if (tourRun === run) { tourRun = null; setTimeout(() => { if (!tourRun) $('tourCap').hidden = true; }, 2500); } syncRoomUI(); });
}
/** The furnished side of every room (footprint-weighted centre of its pieces), for the tour's camera. */
function tourFocus() {
  const p = studio.apartment, acc = {};
  if (!p) return setTourFocus(null);
  for (const [, g] of studio.items) {
    const it = g.userData.item, def = g.userData.def || {};
    if (def.surface || it.hang || /rug|pendant|blanket|pillows/.test(it.type)) continue;
    const r = roomAt(p, it.x, it.z);
    if (!r) continue;
    const b = new THREE.Box3().setFromObject(g), w = Math.max(0.1, (b.max.x - b.min.x) * (b.max.z - b.min.z));
    const a = (acc[r.id] ||= [0, 0, 0]);
    a[0] += it.x * w; a[1] += it.z * w; a[2] += w;
  }
  const out = {};
  for (const [id, [x, z, w]] of Object.entries(acc)) out[id] = [x / w, z / w];
  setTourFocus(out);
}
function stopTour() { tourRun?.stop(); tourRun = null; $('tourCap').hidden = true; }
function playFullTour() {
  const p = studio.apartment;
  if (!p?.rooms.length) { toast('אין חדרים בדירה', true); return; }
  tourFocus();
  startTour(apartmentTour(p), 'סיור בדירה');
}
function walkToRoom(id) {
  const p = studio.apartment, r = p?.rooms.find((q) => q.id === id);
  if (!r) return;
  tourFocus();
  startTour(walkTo(p, studio.camera, studio.controls.target, id), r.name);
}
async function recordAptTour() {
  const p = studio.apartment;
  if (!p?.rooms.length) { toast('אין חדרים בדירה', true); return; }
  if (location.hash !== '#studio') { location.hash = '#studio'; await new Promise((r) => setTimeout(r, 400)); }
  stopTour();
  if (studio.plan) { studio.setPlan(false); syncToolbar(); }
  if (studio.measureMode) toggleMeasure(false);
  studio.setPlanTool(null); studio.select(null);
  tourFocus();
  const tl = apartmentTour(p);
  const cam = studio.camera, ctl = studio.controls, fov0 = cam.fov;
  const p0 = cam.position.clone(), t0 = ctl.target.clone();
  cam.fov = 55; cam.updateProjectionMatrix();
  ctl.enabled = false;
  studio.overlay.visible = false;
  $('tbTour').classList.add('rec');
  $('tourCap').hidden = false;
  toast(`מקליט סיור של ${Math.round(tl.duration)} שניות בכל החדרים…`, false, 4000);
  let last = null;
  try {
    const blob = await recordCanvas(studio.renderer.domElement, tl.duration, (t) => {
      const s = tl.sample(t * tl.duration);
      applyTour(studio, s);
      const r = s.room || roomAt(p, s.pos.x, s.pos.z, -0.05);
      if (r && r !== last) { last = r; tourCaption(r); }
    });
    showVideo(URL.createObjectURL(blob), blob.type.includes('mp4') ? 'mp4' : 'webm');
    await galleryAdd({ type: 'video', blob, source: 'סיור בדירה', prompt: describePlan(p).text });
    toast('סיור הדירה הוקלט ונשמר בגלריה');
    location.hash = '#video';
  } catch (e) { toast(e.message, true); }
  finally {
    cam.fov = fov0; cam.updateProjectionMatrix();
    cam.position.copy(p0); ctl.target.copy(t0); ctl.enabled = true; ctl.update();
    studio.overlay.visible = true;
    $('tbTour').classList.remove('rec');
    $('tourCap').hidden = true;
  }
}
// ---- the plan page
const PL = { img: null, aspect: 1 };
function syncPlanPage() {
  renderSavedApts();
  $('pMethod').value = getSettings().planMethod || 'auto';
  $('pModelF').hidden = $('pMethod').value === 'local';
  fillSelect($('pStyle'), styleList());
  $('pStyle').value = getSettings().aptStyle || 'warm';
  const models = availableModels().text;
  fillSelect($('pModel'), models);
  const want = getSettings().planModel;
  $('pModel').value = models.some((m) => m[0] === want) ? want : models[0][0];
}
$('pStyle').onchange = () => { saveSettings({ aptStyle: $('pStyle').value }); if ($('aptStyle')) $('aptStyle').value = $('pStyle').value; };
$('pModel').onchange = () => saveSettings({ planModel: $('pModel').value });
async function setPlanImage(file) {
  if (!file) return;
  if (/pdf/i.test(file.type) || /\.pdf$/i.test(file.name)) { toast('קובץ PDF לא נקרא ישירות: צלמו מסך של העמוד או ייצאו אותו כ־PNG, והעלו את התמונה.', true, 7000); return; }
  if (!file.type.startsWith('image/')) { toast('צריך קובץ תמונה (JPG / PNG)', true); return; }
  PL.img = await fileToDataURL(file, 2048);
  const [w, h] = await imgSize(PL.img);
  PL.aspect = h / w;
  $('pSrc').src = PL.img; $('pSrc').hidden = false; $('pDropEmpty').hidden = true; $('pClear').hidden = false;
  $('pErr').textContent = ''; $('pStatus').textContent = '';
}
$('pFile').onchange = (e) => { setPlanImage(e.target.files[0]); e.target.value = ''; };
$('pCam').onchange = (e) => { setPlanImage(e.target.files[0]); e.target.value = ''; };
$('pClear').onclick = () => { PL.img = null; $('pSrc').hidden = true; $('pDropEmpty').hidden = false; $('pClear').hidden = true; };
$('pDrop').addEventListener('dragover', (e) => { e.preventDefault(); $('pDrop').classList.add('over'); });
$('pDrop').addEventListener('dragleave', () => $('pDrop').classList.remove('over'));
$('pDrop').addEventListener('drop', (e) => { e.preventDefault(); $('pDrop').classList.remove('over'); setPlanImage(e.dataTransfer.files[0]); });
function buildFromRaw(raw, { underlay = null, furnish = true, style = aptStyle() } = {}) {
  ensureStudio();
  userTouched = true;
  stopTour();
  if (studio.plan) studio.setPlan(false);
  studio.setPlanTool(null);
  studio.clearItems();
  studio.measures = [];
  studio.setUnderlay(underlay);
  const p = studio.setApartment(raw);
  // daylight through the windows shows a new apartment best
  studio.setLighting('day');
  if (furnish && p.rooms.length) furnishApartment(studio, { style, shell: true });
  location.hash = '#studio';
  showLibTab('apt');
  requestAnimationFrame(() => { studio.resize(); studio.view('corner'); syncRoomUI(); syncToolbar(); syncAptPanel(); });
  return p;
}
function openSample() {
  const p = buildFromRaw(samplePlan(), { furnish: true, style: aptStyle() });
  toast(`דירת דוגמה: ${p.rooms.length} חללים עם ריהוט מומלץ. "סיור בכל הדירה" בלשונית דירה.`, false, 5000);
}
$('pSample').onclick = openSample;
// ---- saved apartments
const PRESETS = {
  orlozorov: { plan: orlozorovPlan, underlay: ORLOZOROV_UNDERLAY, name: 'אורלוזורוב 8 – דירת 3 חדרים', thumb: 'img/plans/orlozorov-thumb.jpg', sub: '80 מ״ר + מרפסת 11 מ״ר · מדויקת לפי החוברת' },
  home: { plan: homePlan, underlay: HOME_UNDERLAY, name: 'הדירה שלי (מהתוכנית ששלחתי)', thumb: 'img/plans/home-plan.jpg', sub: '9 חללים · ריהוט מומלץ וסיור' },
};
function openHome(key = 'home') {
  const pr = PRESETS[key] || PRESETS.home;
  const p = buildFromRaw(pr.plan(), { underlay: { ...pr.underlay }, furnish: true, style: aptStyle() });
  $('aptName').value = pr.name;
  toast(`הדירה נבנתה מהתוכנית: ${p.rooms.length} חללים עם ריהוט מומלץ. "סיור בכל הדירה" מתחיל את הסיור.`, false, 6000);
}
function openSavedApt(rec) {
  ensureStudio();
  userTouched = true;
  stopTour();
  studio.setPlanTool(null);
  studio.load(rec.data);
  $('aptName').value = rec.name;
  location.hash = '#studio';
  showLibTab('apt');
  requestAnimationFrame(() => { studio.resize(); syncRoomUI(); syncToolbar(); syncAptPanel(); });
  toast('נפתחה: ' + rec.name);
}
let savedApts = [];
async function renderSavedApts() {
  savedApts = (await projectsList().catch(() => [])).filter((p) => p.data?.room?.plan?.rooms?.length);
  const home = Object.entries(PRESETS).map(([k, p]) => `<div class="proj"><img src="${p.thumb}" alt=""><div><b>${p.name}</b><small>${p.sub}</small></div><button data-home="${k}">פתיחה</button></div>`).join('');
  $('pSaved').innerHTML = home + savedApts.map((p, i) => `<div class="proj"><img src="${p.thumb || ''}" alt=""><div><b>${esc(p.name)}</b><small>${p.data.room.plan.rooms.length} חללים · ${ago(p.at)}</small></div><button data-open="${i}">פתיחה</button><button data-del="${i}" title="מחיקה"><svg><use href="#i-trash"/></svg></button></div>`).join('');
}
$('pSaved').onclick = async (e) => {
  const hm = e.target.closest('[data-home]'); if (hm) return openHome(hm.dataset.home);
  const o = e.target.closest('[data-open]'), d = e.target.closest('[data-del]');
  if (o) openSavedApt(savedApts[+o.dataset.open]);
  if (d && confirm('למחוק את הדירה השמורה?')) { await projectDelete(savedApts[+d.dataset.del].name); renderSavedApts(); refreshProjects(); }
};
$('aptSave').onclick = async () => {
  if (!studio?.apartment) return;
  const name = $('aptName').value.trim() || 'דירה ' + new Date().toLocaleDateString('he-IL');
  $('aptName').value = name;
  try {
    await projectSave(name, studio.toJSON(), studio.snapshot(320));
    persistStorage();
    refreshProjects(); renderSavedApts();
    toast(`הדירה "${name}" נשמרה. פותחים אותה מ"הדירות שלי" בעמוד "מתוכנית לדירה".`, false, 5000);
  } catch (err) { toast('השמירה נכשלה: ' + (err?.message || err), true, 6000); }
};
$('pManual').onclick = () => {
  ensureStudio();
  const h = +$('pH').value || 2.7;
  buildFromRaw({ h, rooms: [], openings: [] }, { underlay: PL.img ? { url: PL.img, w: 12, aspect: PL.aspect, x: 0, z: 0, opacity: 0.8 } : null, furnish: false });
  requestAnimationFrame(() => {
    studio.setPlan(true); syncToolbar();
    if (PL.img) toast('שלב 1: מודדים בכלי המדידה קיר שהמידה שלו רשומה בתוכנית, ומכיילים בלשונית "דירה". שלב 2: "+ שרטוט חדר" וגוררים מלבן לכל חדר.', false, 9000);
    else toast('מצב שרטוט: "+ שרטוט חדר" וגוררים מלבן לכל חדר (רשת של 5 ס״מ).', false, 6000);
  });
};
$('pMethod').onchange = () => { $('pModelF').hidden = $('pMethod').value === 'local'; saveSettings({ planMethod: $('pMethod').value }); };
/** Read the plan in the browser (no AI) and build the apartment. */
async function buildLocal(note = '') {
  busy(true, 'קורא את התוכנית בדפדפן…');
  await new Promise((r) => setTimeout(r, 30));
  const res = await readPlanLocal(PL.img, { areaM2: +$('pArea').value || 0, onStep: (t) => busy(true, t) });
  const raw = res.plan;
  raw.h = +$('pH').value || 2.7;
  busy(true, 'בונה את הדירה ומרהט…');
  await new Promise((r) => setTimeout(r, 30));
  const W = res.image.w, H = res.image.h;
  const p = buildFromRaw(raw, { underlay: { url: res.imageURL, w: W, aspect: H / W, x: W / 2, z: H / 2, opacity: 0.55 }, furnish: $('pFurnish').checked, style: $('pStyle').value });
  $('aptName').value = 'דירה מתוכנית ' + new Date().toLocaleDateString('he-IL');
  const ops = p.openings.filter((o) => o.kind !== 'window').length, wins = p.openings.length - ops;
  $('pStatus').textContent = `${note}זוהו ${p.rooms.length} חללים, ${ops} דלתות ומעברים ו־${wins} חלונות. קנה מידה: ${res.scaleSource}.`;
  toast(`${note}הדירה נבנתה: ${p.rooms.length} חללים. סוגי החדרים נקבעו לפי הגודל: לחיצה על חדר בתוכנית 2D משנה סוג ושם, ו"שמירת הדירה" שומרת אותה.`, false, 9000);
  return p;
}
$('pAI').onclick = async () => {
  $('pErr').textContent = ''; $('pStatus').textContent = '';
  if (!PL.img) { toast('קודם מעלים תמונה של התוכנית', true); return; }
  const method = $('pMethod').value;
  try {
    if (method === 'local' || (method === 'auto' && !hasKey())) { await buildLocal(); return; }
    if (!hasKey()) { showAIError($('pErr'), new AIError('חסר מפתח API. הוסיפו מפתח Gemini בהגדרות, או בחרו "בדפדפן, בלי AI".', 'nokey', { action: 'settings' })); return; }
    busy(true, 'Gemini קורא את התוכנית: קנה מידה, חדרים, דלתות וחלונות… (עד דקה)');
    let res;
    try {
      res = await analyzePlan({ image: PL.img, model: $('pModel').value, onRetry: retryNote('קריאת התוכנית'), onNote: (t) => busy(true, t) });
    } catch (e) {
      if (method !== 'auto') throw e;
      // AI failed (quota, key, network…): build it anyway with the in-browser reader
      await buildLocal(`קריאת ה־AI לא הצליחה (${{ quota: 'אין מכסה', billing: 'אין מכסה', denied: 'בעיית מפתח', nokey: 'בעיית מפתח' }[e.code] || 'שגיאה'}), אז התוכנית נקראה בדפדפן. `);
      return;
    }
    if (res.model !== $('pModel').value) syncPlanPage();
    const raw = res.plan;
    raw.h = +$('pH').value || raw.h;
    const maxX = Math.max(...raw.rooms.map((r) => r.x + r.w / 2));
    const W = res.image.w > maxX * 0.9 && res.image.w < maxX * 3 ? res.image.w : maxX / 0.92;
    busy(true, 'בונה את הדירה ומרהט…');
    await new Promise((r) => setTimeout(r, 30));
    const p = buildFromRaw(raw, { underlay: { url: PL.img, w: W, aspect: PL.aspect, x: W / 2, z: (W * PL.aspect) / 2, opacity: 0.55 }, furnish: $('pFurnish').checked, style: $('pStyle').value });
    $('aptName').value = 'דירה מתוכנית ' + new Date().toLocaleDateString('he-IL');
    const ops = p.openings.filter((o) => o.kind !== 'window').length, wins = p.openings.length - ops;
    $('pStatus').textContent = `זוהו ${p.rooms.length} חללים, ${ops} דלתות ומעברים ו־${wins} חלונות. קנה מידה: ${res.scaleSource || 'לא צוין'}.`;
    toast(`הדירה נבנתה: ${p.rooms.length} חללים. בדקו בתוכנית 2D מול התמונה ותקנו לפי הצורך.`, false, 6000);
  } catch (e) {
    if (e instanceof AIError) showAIError($('pErr'), e, () => $('pAI').click());
    else { $('pErr').innerHTML = `<div class="ai-err"><b>${esc(e.message)}</b><span>אפשר לנסות צילום ישר ומואר יותר, להקליד את שטח הדירה, או לשרטט ידנית מעל התוכנית.</span></div>`; console.error(e); }
  } finally { busy(false); }
};

// ---------------------------------------------------------------- render
const R = { mode: 'render', src: null, scene: null, results: [], cur: 0, dirty: false };
$('rModes').innerHTML = Object.entries(RENDER_MODES).map(([k, v]) => `<button data-m="${k}"><b>${v.he}</b><small>${v.desc}</small></button>`).join('');
$('rModes').onclick = (e) => { const b = e.target.closest('[data-m]'); if (b) setMode(b.dataset.m); };
fillSelect($('rStyle'), OPTS.style, 'ללא שינוי / לפי התמונה');
fillSelect($('rLight'), OPTS.lighting, 'כמו בתמונה');
fillSelect($('rPeople'), OPTS.people.filter((p) => p[0] !== 'none'), 'בלי אנשים');
fillSelect($('rRatio'), OPTS.ratio);
function setMode(m) {
  R.mode = m;
  document.querySelectorAll('#rModes button').forEach((b) => b.classList.toggle('on', b.dataset.m === m));
  $('rDrop').hidden = m === 'text';
  $('rRatioF').hidden = m !== 'text';
  $('rStrictF').hidden = m !== 'render';
  $('rNotesL').textContent = m === 'edit' ? 'מה לשנות? (חובה)' : m === 'text' ? 'תיאור החלל (חובה)' : 'דגשים נוספים (אפשר בעברית)';
  R.dirty = false;
  updateRenderPrompt();
}
function setRenderSource(url, scene = null) {
  R.src = url; R.scene = scene;
  $('rSrc').src = url || ''; $('rSrc').hidden = !url; $('rDropEmpty').hidden = !!url; $('rClear').hidden = !url;
  R.dirty = false; updateRenderPrompt();
}
function updateRenderPrompt() {
  if (R.dirty) return;
  $('rPrompt').value = renderInstruction({
    mode: R.mode, scene: R.mode === 'render' ? R.scene : null,
    style: find('style', $('rStyle').value), light: find('lighting', $('rLight').value),
    people: find('people', $('rPeople').value), strict: $('rStrict').value, notes: $('rNotes').value.trim(), life: $('rLife').value,
  });
}
['rStyle', 'rLight', 'rPeople', 'rStrict', 'rNotes', 'rLife'].forEach((id) => $(id).addEventListener('input', updateRenderPrompt));
$('rPrompt').oninput = () => (R.dirty = true);
$('rPromptReset').onclick = () => { R.dirty = false; updateRenderPrompt(); };
async function onFile(f, cb) { if (!f) return; if (!f.type.startsWith('image/')) { toast('צריך קובץ תמונה', true); return; } cb(await fileToDataURL(f)); }
$('rFile').onchange = (e) => onFile(e.target.files[0], (u) => setRenderSource(u));
$('rCam').onchange = (e) => onFile(e.target.files[0], (u) => setRenderSource(u));
$('rClear').onclick = () => setRenderSource(null);
for (const [drop, cb] of [['rDrop', (u) => setRenderSource(u)], ['vDrop', (u) => setVideoSource(u)]]) {
  const d = $(drop);
  d.addEventListener('dragover', (e) => { e.preventDefault(); d.classList.add('over'); });
  d.addEventListener('dragleave', () => d.classList.remove('over'));
  d.addEventListener('drop', (e) => { e.preventDefault(); d.classList.remove('over'); onFile(e.dataTransfer.files[0], cb); });
}

async function runRender(count) {
  if (R.mode !== 'text' && !R.src) { toast('צריך תמונת מקור – העלו תמונה או צלמו מהסטודיו', true); return; }
  if ((R.mode === 'edit' || R.mode === 'text') && !$('rNotes').value.trim() && !R.dirty) { toast('כתבו מה ליצור / לשנות', true); return; }
  if (!hasKey()) {
    $('rStatus').innerHTML = 'אין מפתח AI. <a href="#settings">הוסיפו מפתח Gemini</a>, או העתיקו את הפרומפט ופתחו את <a href="https://gemini.google.com" target="_blank" rel="noopener">Gemini</a> עם התמונה.';
    $('rPromptBox').open = true;
    return;
  }
  const prompt = $('rPrompt').value;
  $('rGo').disabled = true;
  let ok = 0;
  $('rStatus').textContent = '';
  // keep the output frame identical to the source so the composition cannot shift
  const ratio = R.mode === 'text' ? $('rRatio').value : nearestRatio(...await imgSize(R.src));
  for (let i = 0; i < count; i++) {
    busy(true, `יוצר רינדור ${i + 1} מתוך ${count}… (בדרך כלל 10–40 שניות)`);
    try {
      const out = await generateImage({ prompt, images: R.mode === 'text' ? [] : [R.src], aspectRatio: ratio, onRetry: retryNote('רינדור') });
      if (out.switched) toast('המודל שנבחר לא זמין – עברתי אוטומטית ל־' + out.switched, false, 6000);
      for (const img of out.images) {
        R.results.push(img); ok++;
        await galleryAdd({ type: 'image', data: img, source: 'רינדור AI · ' + RENDER_MODES[R.mode].he, prompt, before: R.src });
      }
    } catch (e) {
      busy(false); $('rGo').disabled = false;
      showAIError($('rStatus'), e, () => runRender(count - ok));
      if (ok) showResult(R.results.length - 1);
      return;
    }
  }
  busy(false); $('rGo').disabled = false;
  $('rStatus').textContent = `נוצרו ${ok} תמונות ונשמרו בגלריה.`;
  showResult(R.results.length - 1);
}
function showResult(i) {
  R.cur = i;
  const img = R.results[i];
  const cmp = R.mode !== 'text' && R.src;
  $('rEmpty').hidden = true;
  $('rCompare').hidden = !cmp; $('rSingle').hidden = !!cmp;
  if (cmp) { $('rBefore').src = R.src; $('rAfter').src = img; setCompare(50); $('rSlider').value = 50; }
  else $('rSingle').src = img;
  $('rDownload').href = img;
  $('rDownload').download = 'archi-render-' + (i + 1) + (img.startsWith('data:image/png') ? '.png' : '.jpg');
  $('rActions').hidden = false;
  $('rThumbs').innerHTML = R.results.map((u, k) => `<img src="${u}" data-i="${k}" class="${k === i ? 'on' : ''}" alt="">`).join('');
}
function setCompare(v) { $('rAfterWrap').style.clipPath = `inset(0 0 0 ${v}%)`; $('rCompare').style.setProperty('--pos', v + '%'); }
$('rSlider').oninput = (e) => setCompare(e.target.value);
$('rThumbs').onclick = (e) => { const t = e.target.closest('[data-i]'); if (t) showResult(+t.dataset.i); };
$('rGo').onclick = () => runRender(+$('rCount').value);
$('rAgain').onclick = () => runRender(1);
$('rToSrc').onclick = () => { setRenderSource(R.results[R.cur]); setMode('edit'); toast('התוצאה היא עכשיו המקור – כתבו מה לשנות'); window.scrollTo(0, 0); };
$('rToVideo').onclick = () => { setVideoSource(R.results[R.cur]); location.hash = '#video'; };

// ---------------------------------------------------------------- prompts
const P = { space: 'living_dining', style: 'modern_lux', palette: 'warm_neutral', materials: ['herringbone', 'boucle', 'brass'], lighting: 'golden', camera: 'wide', people: 'none', extras: ['plants', 'garden_view', 'cove'], motion: 'dolly_in', ratio: '16:9', duration: 8 };
const P_GROUPS = [['space', 'חלל'], ['style', 'סגנון'], ['palette', 'פלטת צבעים'], ['materials', 'חומרים (כמה)', true], ['lighting', 'תאורה'], ['camera', 'זווית מצלמה'], ['people', 'אנשים'], ['extras', 'תוספות (כמה)', true], ['motion', 'תנועת מצלמה בווידאו'], ['ratio', 'יחס תמונה']];
function buildPromptForm() {
  $('pForm').innerHTML = P_GROUPS.map(([k, he, multi]) => `<div class="pgroup"><label>${he}</label><div class="chips small" data-g="${k}" data-multi="${multi ? 1 : ''}">${OPTS[k].map((o) => `<button data-v="${o[0]}">${esc(o[1])}</button>`).join('')}</div></div>`).join('')
    + `<div class="pgroup"><label>אורך וידאו</label><div class="chips small" data-g="duration">${[5, 6, 8, 10, 15].map((d) => `<button data-v="${d}">${d} שנ׳</button>`).join('')}</div></div>`;
  $('pForm').onclick = (e) => {
    const b = e.target.closest('button[data-v]'); if (!b) return;
    const g = b.parentElement.dataset.g, multi = b.parentElement.dataset.multi, v = b.dataset.v;
    if (multi) P[g] = P[g].includes(v) ? P[g].filter((x) => x !== v) : [...P[g], v];
    else P[g] = g === 'duration' ? +v : v;
    updatePrompts();
  };
}
function updatePrompts() {
  document.querySelectorAll('#pForm [data-g]').forEach((c) => {
    const g = c.dataset.g;
    c.querySelectorAll('button').forEach((b) => b.classList.toggle('on', Array.isArray(P[g]) ? P[g].includes(b.dataset.v) : String(P[g]) === b.dataset.v));
  });
  const out = buildPrompts({ ...P, notes: $('pNotes').value });
  $('pImage').value = out.image; $('pVideo').value = out.video; $('pMJ').value = out.midjourney; $('pNeg').value = out.negative;
}
$('pNotes').oninput = updatePrompts;
$('pRandom').onclick = () => {
  const pick = (k) => OPTS[k][Math.floor(Math.random() * OPTS[k].length)][0];
  for (const k of ['space', 'style', 'palette', 'lighting', 'camera', 'motion']) P[k] = pick(k);
  P.materials = [...new Set([pick('materials'), pick('materials'), pick('materials')])];
  P.extras = [...new Set([pick('extras'), pick('extras')])];
  updatePrompts();
};
$('pFromScene').onclick = () => {
  ensureStudio();
  const d = studio.describe();
  $('pNotes').value = `${d.size}, ${d.floor} floor, ${d.walls}, ${d.windows}. Furniture: ${d.items.join('; ')}`;
  P.lighting = { day: 'noon', golden: 'golden', overcast: 'overcast', evening: 'blue_hour', night: 'night' }[studio.lighting] || 'noon';
  updatePrompts();
  toast('התיאור נבנה מהסצנה בסטודיו');
};
$('pToRender').onclick = () => {
  setMode('text');
  $('rRatio').value = P.ratio === '4:5' || P.ratio === '21:9' ? P.ratio : P.ratio;
  $('rPrompt').value = $('pImage').value; R.dirty = true; $('rPromptBox').open = true;
  $('rNotes').value = '';
  location.hash = '#render';
};
$('pToVideo').onclick = () => { $('vPrompt').value = $('pVideo').value; $('vMotion').value = P.motion; setVideoMode('veo'); location.hash = '#video'; };

// ---------------------------------------------------------------- video
const V = { mode: 'veo', src: null };
fillSelect($('vMotion'), OPTS.motion);
$('vModes').onclick = (e) => { const b = e.target.closest('[data-m]'); if (b) setVideoMode(b.dataset.m); };
function setVideoMode(m) {
  V.mode = m;
  document.querySelectorAll('#vModes button').forEach((b) => b.classList.toggle('on', b.dataset.m === m));
  $('vDrop').hidden = m === 'tour';
  $('vPromptF').hidden = m !== 'veo';
  $('vDurF').hidden = m === 'veo';
  $('vDropEmpty').querySelector('p').textContent = m === 'veo' ? 'תמונת פתיחה (אופציונלי – שומרת על העיצוב)' : 'תמונה להנפשה (חובה)';
  $('vGo').innerHTML = `<svg><use href="#i-film"/></svg>${m === 'tour' ? 'הקלטת סיור בסטודיו' : 'צור וידאו'}`;
}
function setVideoSource(url) {
  V.src = url;
  $('vSrc').src = url || ''; $('vSrc').hidden = !url; $('vDropEmpty').hidden = !!url; $('vClear').hidden = !url;
}
$('vFile').onchange = (e) => onFile(e.target.files[0], setVideoSource);
$('vClear').onclick = () => setVideoSource(null);
$('vBuild').onclick = () => {
  const out = buildPrompts({ ...P, motion: $('vMotion').value, ratio: $('vRatio').value, notes: $('pNotes').value });
  $('vPrompt').value = out.video;
};
function showVideo(url, ext = 'webm') {
  $('vOut').src = url; $('vOut').hidden = false; $('vEmpty').hidden = true;
  $('vActions').hidden = false; $('vDownload').href = url; $('vDownload').download = 'archi-video.' + ext;
  $('vOut').play().catch(() => {});
}
$('vGo').onclick = () => runVideo();
async function runVideo() {
  if (V.mode === 'tour') return recordTour();
  if (V.mode === 'kb') return kenBurns();
  if (!$('vPrompt').value.trim()) $('vBuild').click();
  if (!hasKey()) { $('vStatus').innerHTML = 'אין מפתח AI. <a href="#settings">הוסיפו מפתח Gemini</a> או העתיקו את הפרומפט ל־Veo / Kling / Runway.'; return; }
  $('vGo').disabled = true;
  busy(true, 'שולח ל־Veo…');
  try {
    $('vStatus').textContent = '';
    const out = await generateVideo({ prompt: $('vPrompt').value, image: V.src, aspectRatio: $('vRatio').value, negative: 'cartoon, distorted geometry, warping furniture, flicker, text, watermark', onProgress: (s) => busy(true, `Veo מייצר את הסרטון… ${s} שניות (בדרך כלל 1–3 דקות)`), onRetry: retryNote('Veo') });
    busy(false);
    if (out.url) {
      showVideo(out.url, 'mp4');
      await galleryAdd({ type: 'video', blob: out.blob, data: out.blob ? undefined : out.url, source: 'וידאו AI (Veo)', prompt: $('vPrompt').value });
      $('vStatus').textContent = 'הסרטון מוכן ונשמר בגלריה.';
    } else {
      $('vStatus').innerHTML = `הסרטון מוכן, אבל הדפדפן חסם הורדה ישירה. <a href="${out.link}" target="_blank" rel="noopener">פתיחת הסרטון</a> (הקישור מכיל את המפתח שלכם – אל תשתפו אותו).`;
    }
  } catch (e) {
    busy(false);
    showAIError($('vStatus'), e, runVideo);
  } finally { $('vGo').disabled = false; }
}
async function kenBurns() {
  if (!V.src) { toast('העלו תמונה להנפשה', true); return; }
  const vertical = $('vRatio').value === '9:16';
  const c = $('vCanvas'); c.width = vertical ? 1080 : 1920; c.height = vertical ? 1920 : 1080;
  const ctx = c.getContext('2d');
  const img = new Image(); img.src = V.src; await img.decode();
  const secs = +$('vDur').value, motion = $('vMotion').value;
  const cover = Math.max(c.width / img.width, c.height / img.height);
  busy(true, `מייצר אנימציה של ${secs} שניות…`);
  try {
    const blob = await recordCanvas(c, secs, (t) => {
      const k = ease(t);
      let z = 1.08, px = 0, py = 0;
      if (motion === 'dolly_in' || motion === 'walkthrough') z = 1.05 + 0.22 * k;
      else if (motion === 'detail_reveal') z = 1.35 - 0.3 * k;
      else if (motion === 'pan' || motion === 'orbit') { z = 1.18; px = (k - 0.5) * 0.14; }
      else if (motion === 'crane') { z = 1.18; py = (0.5 - k) * 0.12; }
      else z = 1.04 + 0.04 * k;
      const s = cover * z, w = img.width * s, h = img.height * s;
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, (c.width - w) / 2 + px * w, (c.height - h) / 2 + py * h, w, h);
    });
    busy(false);
    showVideo(URL.createObjectURL(blob), blob.type.includes('mp4') ? 'mp4' : 'webm');
    await galleryAdd({ type: 'video', blob, source: 'אנימציית מצלמה', prompt: motion });
    $('vStatus').textContent = 'הסרטון מוכן ונשמר בגלריה.';
  } catch (e) { busy(false); toast(e.message, true); }
}

// ---------------------------------------------------------------- blender
function refreshBlender() {
  ensureStudio();
  const v = $('bRes').value, match = v.startsWith('view');
  const [w, h] = match ? [+v.slice(4), 0] : v.split('x').map(Number);
  $('bScript').value = blenderScript(studio, { samples: +$('bSamples').value, width: w, height: h, matchViewport: match });
}
$('bRes').onchange = refreshBlender; $('bSamples').onchange = refreshBlender;
$('bGLB').onclick = async () => {
  busy(true, 'מייצא GLB…');
  try { const blob = await studio.exportGLB(); download(URL.createObjectURL(blob), 'archi-scene.glb'); toast('הקובץ archi-scene.glb הורד'); }
  catch (e) { toast('ייצוא נכשל: ' + e.message, true); }
  busy(false);
};
$('bPy').onclick = () => { refreshBlender(); download(URL.createObjectURL(new Blob([$('bScript').value], { type: 'text/x-python' })), 'archi_render.py'); };

// ---------------------------------------------------------------- gallery
const urls = [];
async function refreshGallery() {
  urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
  const list = await galleryList();
  $('gCount').textContent = list.length ? `${list.length} פריטים` : '';
  $('gEmpty').hidden = list.length > 0;
  $('gGrid').innerHTML = list.map((g) => {
    let src = g.data;
    if (g.blob) { src = URL.createObjectURL(g.blob); urls.push(src); }
    const media = g.type === 'video' ? `<video src="${src}" muted loop playsinline preload="metadata" data-open="${g.id}"></video>` : `<img src="${src}" alt="" loading="lazy" data-open="${g.id}">`;
    return `<div class="gitem" data-id="${g.id}">${media}<div class="meta"><small>${esc(g.source || '')} · ${ago(g.at)}</small>${g.prompt ? `<p>${esc(g.prompt)}</p>` : ''}
      <div class="acts"><a class="btn sm" href="${src}" download="archi-${g.id}.${g.type === 'video' ? (g.blob?.type?.includes('mp4') ? 'mp4' : 'webm') : 'jpg'}"><svg><use href="#i-down"/></svg></a>
      ${g.type === 'image' ? `<button class="btn ghost sm" data-act="render">לרינדור</button><button class="btn ghost sm" data-act="video">לווידאו</button>` : ''}
      <button class="btn ghost sm" data-act="del" title="מחיקה"><svg><use href="#i-trash"/></svg></button></div></div></div>`;
  }).join('');
  $('gGrid').onclick = async (e) => {
    const card = e.target.closest('.gitem'); if (!card) return;
    const g = list.find((x) => x.id === card.dataset.id);
    const act = e.target.closest('[data-act]')?.dataset.act;
    const src = card.querySelector('img,video').src;
    if (act === 'del') { if (confirm('למחוק?')) { await galleryDelete(g.id); refreshGallery(); } return; }
    if (act === 'render') { setRenderSource(src); setMode('edit'); location.hash = '#render'; return; }
    if (act === 'video') { setVideoSource(src); location.hash = '#video'; return; }
    if (e.target.closest('[data-open]')) {
      const lb = el('div', { className: 'lightbox' });
      lb.innerHTML = g.type === 'video' ? `<video src="${src}" controls autoplay loop playsinline></video>` : `<img src="${src}" alt="">`;
      lb.onclick = (ev) => { if (ev.target === lb || ev.target.tagName === 'IMG') lb.remove(); };
      document.body.append(lb);
    }
  };
  $('gGrid').querySelectorAll('video').forEach((v) => { v.onmouseenter = () => v.play().catch(() => {}); v.onmouseleave = () => v.pause(); });
}

// ---------------------------------------------------------------- settings
function fillModelSelects() {
  const a = availableModels();
  fillSelect($('sImgModel'), a.image);
  fillSelect($('sVidModel'), a.video);
  $('sModelsNote').textContent = a.discovered ? `הרשימה נבדקה מול המפתח שלכם: ${a.image.length} מודלי תמונה, ${a.video.length} מודלי וידאו זמינים.` : 'רשימת ברירת מחדל. "בדיקת חיבור" תציג רק מודלים שהמפתח שלכם יכול להפעיל.';
}
function loadSettingsUI() {
  fillModelSelects();
  const s = getSettings();
  if (![...$('sVidModel').options].some((o) => o.value === s.videoModel) && s.videoModel) $('sVidModel').append(new Option(s.videoModel, s.videoModel));
  $('sKey').value = s.apiKey || '';
  if ([...$('sImgModel').options].some((o) => o.value === s.imageModel)) { $('sImgModel').value = s.imageModel; $('sCustomImg').value = ''; }
  else $('sCustomImg').value = s.imageModel || '';
  $('sVidModel').value = s.videoModel;
}
$('sShow').onclick = () => { const k = $('sKey'); k.type = k.type === 'password' ? 'text' : 'password'; };
$('sSave').onclick = () => {
  saveSettings({ apiKey: $('sKey').value.trim(), imageModel: $('sCustomImg').value.trim() || $('sImgModel').value, videoModel: $('sVidModel').value });
  updateKeyPill(); $('sStatus').textContent = 'נשמר.'; toast('ההגדרות נשמרו');
};
$('sTest').onclick = async () => {
  $('sSave').click();
  $('sStatus').textContent = 'בודק…';
  try {
    const m = await testKey();
    loadSettingsUI();
    const cur = getSettings();
    if (m.image.length && !m.image.some((x) => x[0] === cur.imageModel) && !$('sCustomImg').value.trim()) { saveSettings({ imageModel: m.image[0][0] }); loadSettingsUI(); }
    $('sStatus').textContent = m.image.length ? `המפתח תקין ✓ – ${m.image.length} מודלי תמונה ו־${m.video.length} מודלי וידאו זמינים למפתח.` : 'המפתח תקין, אבל אין לו גישה לאף מודל תמונה. ייתכן שצריך לחבר חיוב בחשבון.';
  } catch (e) { showAIError($('sStatus'), e, () => $('sTest').click()); }
};
$('sForget').onclick = () => { saveSettings({ apiKey: '' }); loadSettingsUI(); updateKeyPill(); $('sStatus').textContent = 'המפתח נמחק מהדפדפן.'; };

// ---------------------------------------------------------------- boot
renderTemplates();
buildPromptForm();
setMode('render');
setVideoMode('veo');
loadSettingsUI();
updateKeyPill();
updatePrompts();
route();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
