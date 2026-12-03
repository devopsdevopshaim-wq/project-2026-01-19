// Local persistence in IndexedDB: gallery (images/videos), projects and the autosave.
// IndexedDB stores hundreds of MB per site, unlike localStorage's ~5 MB, so large
// projects with thumbnails and AI renders do not fail to save.
const DB = 'archi-studio', VERSION = 2;
const OLD_PROJECTS = 'archi-studio-projects', OLD_AUTOSAVE = 'archi-studio-autosave';
let dbp;

function db() {
  return (dbp ||= new Promise((res, rej) => {
    if (!('indexedDB' in window)) { rej(new Error('הדפדפן לא תומך ב-IndexedDB (מצב גלישה פרטית?)')); return; }
    const r = indexedDB.open(DB, VERSION);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('gallery')) d.createObjectStore('gallery', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('projects')) d.createObjectStore('projects', { keyPath: 'name' });
      if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
    };
    r.onsuccess = () => res(migrate(r.result));
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('מסד הנתונים פתוח בלשונית אחרת עם גרסה ישנה – סגרו אותה ורעננו'));
  }));
}

// one-time move of data saved by earlier versions in localStorage
async function migrate(d) {
  try {
    const old = JSON.parse(localStorage.getItem(OLD_PROJECTS) || 'null');
    const auto = localStorage.getItem(OLD_AUTOSAVE);
    if (!old && !auto) return d;
    await new Promise((res, rej) => {
      const t = d.transaction(['projects', 'kv'], 'readwrite');
      for (const p of old || []) if (p?.name) t.objectStore('projects').put(p);
      if (auto) t.objectStore('kv').put(JSON.parse(auto), 'autosave');
      t.oncomplete = res; t.onerror = () => rej(t.error);
    });
    localStorage.removeItem(OLD_PROJECTS);
    localStorage.removeItem(OLD_AUTOSAVE);
  } catch (e) { console.warn('migration skipped', e); }
  return d;
}

async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => res(req?.result);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error || new Error('השמירה בוטלה – ייתכן שאין מספיק מקום פנוי'));
  });
}

// ---- gallery
export async function galleryAdd(entry) {
  const e = { id: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), ...entry };
  await tx('gallery', 'readwrite', (s) => s.put(e));
  return e;
}
export async function galleryList() {
  const all = await tx('gallery', 'readonly', (s) => s.getAll());
  return (all || []).sort((a, b) => b.at - a.at);
}
export async function galleryDelete(id) { await tx('gallery', 'readwrite', (s) => s.delete(id)); }

// ---- projects
export async function projectsList() {
  const all = await tx('projects', 'readonly', (s) => s.getAll());
  return (all || []).sort((a, b) => b.at - a.at);
}
export async function projectSave(name, data, thumb) {
  await tx('projects', 'readwrite', (s) => s.put({ name, at: Date.now(), data, thumb }));
}
export async function projectDelete(name) { await tx('projects', 'readwrite', (s) => s.delete(name)); }

// ---- autosave (and other small values)
export async function kvGet(key) { return tx('kv', 'readonly', (s) => s.get(key)); }
export async function kvSet(key, value) { await tx('kv', 'readwrite', (s) => s.put(value, key)); }

/** Storage used and available, in bytes, where the browser reports it. */
export async function storageInfo() {
  try {
    const e = await navigator.storage?.estimate?.();
    return e ? { used: e.usage || 0, quota: e.quota || 0 } : null;
  } catch { return null; }
}
/** Ask the browser not to evict our data under storage pressure. */
export async function persistStorage() {
  try { return (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false; } catch { return false; }
}
