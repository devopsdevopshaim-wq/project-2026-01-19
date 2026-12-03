import { Studio, LIGHTING, QUALITY } from './scene3d.js';
import { CATALOG, CATALOG_CATS, getItemDef } from './catalog.js';
import { MATERIALS, MATERIAL_CATS, swatchURL, getMaterialDef } from './materials.js';
import { TEMPLATES } from './templates.js';
import { OPTS, buildPrompts, find, RENDER_MODES, renderInstruction } from './prompts.js';
import { availableModels, getSettings, saveSettings, hasKey, generateImage, generateVideo, testKey, AIError, nearestRatio } from './ai.js';
import { galleryAdd, galleryList, galleryDelete, projectsList, projectSave, projectDelete, kvGet, kvSet, storageInfo, persistStorage } from './store.js';
import { blenderScript } from './blender.js';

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
const views = ['home', 'studio', 'render', 'prompts', 'video', 'blender', 'gallery', 'settings'];
function route() {
  const v = views.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  for (const n of views) $('v-' + n).classList.toggle('on', n === v);
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.view === v));
  if (v === 'studio') { ensureStudio(); requestAnimationFrame(() => studio.resize()); }
  if (v === 'blender') refreshBlender();
  if (v === 'gallery') refreshGallery();
  if (v === 'prompts') updatePrompts();
  if (v === 'render') updateRenderPrompt();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

function updateKeyPill() {
  const p = $('keyPill');
  p.textContent = hasKey() ? 'AI מחובר' : 'AI לא מחובר';
  p.classList.toggle('ok', hasKey());
}
$('keyPill').onclick = () => (location.hash = '#settings');

// ---------------------------------------------------------------- home
function renderTemplates() {
  const card = (t) => `<button class="tpl" data-tpl="${t.id}"><div class="ph"><img src="img/tpl-${t.id}.jpg" alt="" loading="lazy" onerror="this.replaceWith(document.createTextNode('${esc(t.he)}'))"></div><div class="t"><b>${esc(t.he)}</b><small>${esc(t.desc)}</small></div></button>`;
  $('tplGrid').innerHTML = TEMPLATES.map(card).join('');
  $('tplMini').innerHTML = TEMPLATES.map((t) => `<button class="btn ghost sm" data-tpl="${t.id}">${esc(t.he)}</button>`).join('');
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tpl]');
  if (!b) return;
  const t = TEMPLATES.find((x) => x.id === b.dataset.tpl);
  ensureStudio();
  loadTemplate(t);
  location.hash = '#studio';
});
let currentTemplate = TEMPLATES[0];
function loadTemplate(t) {
  currentTemplate = t;
  studio.load(JSON.parse(JSON.stringify(t.data)));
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
  studio.on('plan', syncToolbar);
  studio.on('measure', (m) => toast(`מרחק: ${Math.round(m.distance * 100)} ס״מ (${(m.distance).toFixed(2)} מ׳)`));
  buildItemList();
  buildMaterials();
  buildRoomUI();
  buildLightUI();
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
  const s = studio.toJSON(); delete s.camera;
  const str = JSON.stringify(s);
  if (!force && undoStack.at(-1) === str) return;
  undoStack.push(str); if (undoStack.length > 80) undoStack.shift();
}, 300);
function onStudioChange() {
  if (!restoring) userTouched = true;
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
    studio.applyMaterial(b.dataset.mat, all ? 'allWalls' : activeSlot);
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
  return studio.room.walls[s.key.slice(5)];
}
const SURF = { floor: 'רצפה', ceiling: 'תקרה', 'wall:n': 'קיר צפוני (אחורי)', 'wall:s': 'קיר דרומי (קדמי)', 'wall:e': 'קיר מזרחי (ימין)', 'wall:w': 'קיר מערבי (שמאל)' };
function updateMatHint() {
  const s = studio?.selected;
  let txt = 'בחרו פריט, רצפה או קיר בסצנה, ואז לחצו על חומר.';
  if (s?.kind === 'item') { const def = getItemDef(studio.selectedItem().type); txt = `מחליפים חומר ל: ${def.he} – ${slotName(activeSlot || Object.keys(def.slots)[0])}`; }
  else if (s) txt = `מחליפים חומר ל: ${SURF[s.key]}`;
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
  } else {
    $('insName').textContent = SURF[s.key];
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
$('tbTour').onclick = () => recordTour();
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
    $('tbTour').classList.remove('rec');
  }
}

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
