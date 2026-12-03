// Local persistence: gallery (IndexedDB, holds images/videos) and projects (localStorage).
const DB = 'archi-studio', STORE = 'gallery';
let dbp;
function db() {
  return (dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => res(out?.result ?? out);
    t.onerror = () => rej(t.error);
  });
}
export async function galleryAdd(entry) {
  const e = { id: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), ...entry };
  await tx('readwrite', (s) => s.put(e));
  return e;
}
export async function galleryList() {
  const all = await tx('readonly', (s) => s.getAll());
  return (all || []).sort((a, b) => b.at - a.at);
}
export async function galleryDelete(id) { await tx('readwrite', (s) => s.delete(id)); }

const PK = 'archi-studio-projects';
export function projectsList() { try { return JSON.parse(localStorage.getItem(PK) || '[]'); } catch { return []; } }
export function projectSave(name, data, thumb) {
  const list = projectsList().filter((p) => p.name !== name);
  list.unshift({ name, at: Date.now(), data, thumb });
  try { localStorage.setItem(PK, JSON.stringify(list.slice(0, 30))); }
  catch { localStorage.setItem(PK, JSON.stringify(list.slice(0, 30).map((p, i) => (i ? { ...p, thumb: null } : p)))); }
}
export function projectDelete(name) { localStorage.setItem(PK, JSON.stringify(projectsList().filter((p) => p.name !== name))); }
export const AUTOSAVE = 'archi-studio-autosave';
