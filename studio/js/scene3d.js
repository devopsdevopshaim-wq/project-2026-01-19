// 3D room studio: room shell, lighting presets, furniture placement, snapshots.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/addons/OrbitControls.js';
import { RoomEnvironment } from '../vendor/addons/RoomEnvironment.js';
import { GLTFExporter } from '../vendor/addons/GLTFExporter.js';
import { buildItem, getItemDef, worldUV } from './catalog.js';
import { getMaterial, getMaterialDef } from './materials.js';

export const LIGHTING = {
  day: { bounce: 1.1, bounceColor: '#f1e9df', he: 'יום בהיר', en: 'bright natural daylight', sun: [6, 9, 5], sunColor: '#fff6ea', sunI: 3.2, hemiSky: '#cfe3ff', hemiGround: '#b9a88f', hemiI: 0.9, env: 0.9, exposure: 1.0, lamps: 0.25, bg: '#dfe7ee' },
  golden: { bounce: 0.9, bounceColor: '#f5d2ae', he: 'שעת זהב', en: 'warm golden hour sunlight with long soft shadows', sun: [-7, 3.2, 4], sunColor: '#ffb36b', sunI: 3.6, hemiSky: '#ffd7ae', hemiGround: '#6d5540', hemiI: 0.5, env: 0.7, exposure: 1.05, lamps: 0.7, bg: '#e9c9a6' },
  overcast: { bounce: 1.0, bounceColor: '#ece8e2', he: 'מעונן רך', en: 'soft overcast diffused daylight', sun: [3, 10, 2], sunColor: '#eef2f6', sunI: 0.9, hemiSky: '#e9eef3', hemiGround: '#a59c90', hemiI: 1.4, env: 1.0, exposure: 1.05, lamps: 0.3, bg: '#cfd5db' },
  evening: { bounce: 0.25, bounceColor: '#c9a37a', he: 'ערב (שעה כחולה)', en: 'blue hour evening with warm interior lights glowing', sun: [-6, 1.2, -3], sunColor: '#8fa6ff', sunI: 0.6, hemiSky: '#3a4a78', hemiGround: '#2a2320', hemiI: 0.35, env: 0.35, exposure: 1.15, lamps: 1.4, bg: '#29324f' },
  night: { bounce: 0.15, bounceColor: '#c08a52', he: 'לילה – תאורה פנימית', en: 'night scene lit by warm 2700K interior lighting, cozy atmosphere', sun: [5, 6, -4], sunColor: '#4a5a8a', sunI: 0.15, hemiSky: '#1b2238', hemiGround: '#140f0c', hemiI: 0.15, env: 0.15, exposure: 1.3, lamps: 2.2, bg: '#0d1120' },
};

let uid = 1;
const newId = () => 'i' + Date.now().toString(36) + (uid++);

export class Studio {
  constructor(container, opts = {}) {
    this.container = container;
    this.opts = opts;
    this.listeners = {};
    this.items = new Map(); // id -> group
    this.selected = null;   // {kind:'item', id} | {kind:'surface', key}
    this.snap = true;

    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }));
    r.setPixelRatio(Math.min(window.devicePixelRatio, opts.lowPower ? 1.25 : 2));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(r.domElement);

    this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.05, 200);
    this.camera.position.set(6, 3.5, 7);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minDistance = 0.6;
    this.controls.maxDistance = 40;
    this.controls.target.set(0, 1, 0);

    this.sun = new THREE.DirectionalLight('#fff', 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(opts.lowPower ? 1024 : 2048, opts.lowPower ? 1024 : 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1);
    this.scene.add(this.hemi);
    // fake light bounce from the floor so ceilings and undersides are not black
    this.bounce = new THREE.DirectionalLight('#fff', 0.6);
    this.bounce.position.set(0.3, -1, 0.2);
    this.scene.add(this.bounce);

    this.roomGroup = new THREE.Group();
    this.itemGroup = new THREE.Group();
    this.scene.add(this.roomGroup, this.itemGroup);

    this.room = { w: 7, d: 6, h: 3, floor: 'herringbone_walnut', walls: { n: 'paint_greige', e: 'paint_greige', s: 'paint_greige', w: 'paint_greige' }, windows: { n: true, e: false, s: false, w: false }, ceiling: true, ceilingMat: 'paint_white' };
    this.lighting = 'golden';
    this.cutaway = true;

    this._ray = new THREE.Raycaster();
    this._ptr = new THREE.Vector2();
    this._floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._bindPointer();

    this.selBox = new THREE.BoxHelper(undefined, '#d9a441');
    this.selBox.visible = false;
    this.selBox.material.depthTest = false;
    this.selBox.renderOrder = 10;
    this.scene.add(this.selBox);

    this.resize();
    this._ro = new ResizeObserver(() => this.resize());
    this._ro.observe(container);
    this.buildRoom();
    this.setLighting(this.lighting);
    this._loop = this._loop.bind(this);
    this.running = true;
    requestAnimationFrame(this._loop);
  }

  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  emit(ev, data) { (this.listeners[ev] || []).forEach((f) => f(data)); }

  resize() {
    const w = this.container.clientWidth || 300, h = this.container.clientHeight || 200;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _loop() {
    if (!this.running) return;
    requestAnimationFrame(this._loop);
    if (document.hidden || !this.container.offsetParent) return;
    this.controls.update();
    this._updateCutaway();
    if (this.selBox.visible) this.selBox.update();
    this.renderer.render(this.scene, this.camera);
  }

  // ---------------- room ----------------
  buildRoom() {
    const g = this.roomGroup;
    g.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    g.clear();
    const { w, d, h } = this.room, T = 0.15;
    const floor = new THREE.Mesh(worldUV(new THREE.BoxGeometry(w + 2 * T, 0.1, d + 2 * T)), getMaterial(this.room.floor));
    floor.position.y = -0.05; floor.receiveShadow = true; floor.userData.surface = 'floor';
    g.add(floor);

    this.walls = {};
    const defs = {
      n: { len: w + 2 * T, pos: [0, h / 2, -d / 2 - T / 2], rot: 0, normal: [0, 0, -1] },
      s: { len: w + 2 * T, pos: [0, h / 2, d / 2 + T / 2], rot: 0, normal: [0, 0, 1] },
      w: { len: d, pos: [-w / 2 - T / 2, h / 2, 0], rot: Math.PI / 2, normal: [-1, 0, 0] },
      e: { len: d, pos: [w / 2 + T / 2, h / 2, 0], rot: Math.PI / 2, normal: [1, 0, 0] },
    };
    for (const [k, def] of Object.entries(defs)) {
      const wg = new THREE.Group();
      wg.position.set(...def.pos);
      wg.rotation.y = def.rot;
      wg.userData.normal = new THREE.Vector3(...def.normal);
      const mat = getMaterial(this.room.walls[k]);
      if (this.room.windows[k]) this._windowWall(wg, def.len, h, T, mat, k);
      else {
        const m = new THREE.Mesh(worldUV(new THREE.BoxGeometry(def.len, h, T)), mat);
        m.castShadow = true; m.receiveShadow = true; m.userData.surface = 'wall:' + k;
        wg.add(m);
      }
      g.add(wg);
      this.walls[k] = wg;
    }
    if (this.room.ceiling) {
      const c = new THREE.Mesh(worldUV(new THREE.BoxGeometry(w + 2 * T, 0.12, d + 2 * T)), getMaterial(this.room.ceilingMat));
      c.position.y = h + 0.06; c.castShadow = true; c.receiveShadow = true; c.userData.surface = 'ceiling';
      g.add(c);
      this.ceiling = c;
    } else this.ceiling = null;

    // sun shadow frustum covers the room
    const s = Math.max(w, d) * 0.75 + 2;
    Object.assign(this.sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.5, far: 60 });
    this.sun.shadow.camera.updateProjectionMatrix();
    // rebuild hanging items (their geometry depends on ceiling height)
    for (const [id, grp] of this.items) if (grp.userData.def.hang || grp.userData.def.build.length > 2) this._rebuildItem(id);
    this.emit('change');
  }

  _windowWall(wg, len, h, T, wallMat, k) {
    const header = 0.3, sill = 0.0, frameMat = getMaterial('black_steel');
    const add = (geo, mat, x, y, z, surface, cast = true) => {
      const m = new THREE.Mesh(worldUV(geo), mat); m.position.set(x, y, z);
      m.castShadow = cast; m.receiveShadow = true; if (surface) m.userData.surface = surface; wg.add(m); return m;
    };
    add(new THREE.BoxGeometry(len, header, T), wallMat, 0, h / 2 - header / 2, 0, 'wall:' + k);
    const gh = h - header - sill;
    const n = Math.max(2, Math.round(len / 1.3));
    const glass = add(new THREE.BoxGeometry(len, gh, 0.02), getMaterial('glass'), 0, -h / 2 + sill + gh / 2, 0, 'wall:' + k, false);
    glass.userData.isGlass = true;
    for (let i = 0; i <= n; i++) add(new THREE.BoxGeometry(0.05, gh, 0.08), frameMat, -len / 2 + (i * len) / n, -h / 2 + sill + gh / 2, 0, null);
    add(new THREE.BoxGeometry(len, 0.05, 0.08), frameMat, 0, -h / 2 + 0.025, 0, null);
    // outdoor backdrop, 9 m outside the wall, facing the room
    const back = new THREE.Mesh(new THREE.PlaneGeometry(len + 24, 12), getMaterial('outdoor'));
    const outside = k === 'n' || k === 'w' ? -1 : 1; // local z of "outside" for this wall's rotation
    back.position.set(0, -h / 2 + 3.2, outside * 7);
    back.rotation.y = outside === -1 ? 0 : Math.PI;
    back.userData.backdrop = true;
    wg.add(back);
  }

  _updateCutaway() {
    if (!this.walls) return;
    const cam = this.camera.position;
    const { w, d, h } = this.room;
    const inside = Math.abs(cam.x) < w / 2 && Math.abs(cam.z) < d / 2 && cam.y < h;
    for (const [, wg] of Object.entries(this.walls)) {
      let vis = true;
      if (this.cutaway && !inside) {
        const toCam = cam.clone().sub(wg.position);
        vis = toCam.dot(wg.userData.normal) < 0.2;
      }
      wg.children.forEach((c) => { c.visible = vis; });
    }
    if (this.ceiling) this.ceiling.visible = !this.cutaway || inside || cam.y < h;
  }

  setRoom(patch) {
    Object.assign(this.room, patch);
    this.buildRoom();
  }

  // ---------------- lighting ----------------
  setLighting(name) {
    const L = LIGHTING[name] || LIGHTING.day;
    this.lighting = name;
    const s = Math.max(this.room.w, this.room.d);
    this.sun.position.set(L.sun[0] * s * 0.25, L.sun[1] * 1.4, L.sun[2] * s * 0.25);
    this.sun.target.position.set(0, 0, 0);
    this.sun.color.set(L.sunColor);
    this.sun.intensity = L.sunI;
    this.hemi.color.set(L.hemiSky);
    this.hemi.groundColor.set(L.hemiGround);
    this.hemi.intensity = L.hemiI;
    this.bounce.color.set(L.bounceColor || '#f3e6d6');
    this.bounce.intensity = L.bounce ?? 0.6;
    this.scene.environmentIntensity = L.env;
    this.renderer.toneMappingExposure = L.exposure;
    this.scene.background = new THREE.Color(L.bg);
    const outdoor = getMaterial('outdoor');
    outdoor.emissiveIntensity = name === 'night' ? 0.05 : name === 'evening' ? 0.25 : name === 'golden' ? 0.75 : 0.95;
    outdoor.emissive.set(name === 'golden' ? '#ffd2a8' : name === 'evening' ? '#7c8cc4' : '#ffffff');
    const warm = getMaterial('light_warm');
    warm.emissiveIntensity = 1 + L.lamps * 2.5;
    this.itemGroup.traverse((o) => { if (o.isPointLight) o.intensity = o.userData.base * L.lamps; });
    this.emit('change');
  }

  // ---------------- items ----------------
  addItem(type, patch = {}) {
    const def = getItemDef(type);
    if (!def) return null;
    // drop in front of the camera target, on the floor
    const t = this.controls.target;
    const inst = { id: newId(), type, x: +clamp(t.x, -this.room.w / 2 + 0.5, this.room.w / 2 - 0.5).toFixed(2), z: +clamp(t.z, -this.room.d / 2 + 0.5, this.room.d / 2 - 0.5).toFixed(2), ry: 0, mats: {}, ...patch };
    this._spawn(inst);
    this.select({ kind: 'item', id: inst.id });
    this.emit('change');
    return inst;
  }
  _spawn(inst) {
    const grp = buildItem(inst, this.room);
    if (grp.userData.def.light) this._addLamp(grp, grp.userData.def.light);
    this.itemGroup.add(grp);
    this.items.set(inst.id, grp);
    return grp;
  }
  _addLamp(grp, L) {
    const count = [...this.itemGroup.children].filter((g) => g.userData.hasLamp).length;
    if (count >= 10) return;
    const pl = new THREE.PointLight(L.color, L.intensity, L.distance, 2);
    // hanging fixtures give their light height as a distance below the ceiling
    pl.position.set(0, grp.userData.def.hang ? this.room.h - L.y : L.y, 0);
    pl.userData.base = L.intensity;
    pl.intensity = L.intensity * (LIGHTING[this.lighting]?.lamps ?? 1);
    pl.castShadow = false;
    grp.add(pl);
    grp.userData.hasLamp = true;
  }
  _rebuildItem(id) {
    const old = this.items.get(id);
    if (!old) return;
    const inst = old.userData.item;
    this.itemGroup.remove(old);
    old.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    const grp = this._spawn(inst);
    if (this.selected?.id === id) { this.selBox.setFromObject(grp); }
  }
  updateItem(id, patch) {
    const grp = this.items.get(id);
    if (!grp) return;
    const inst = grp.userData.item;
    Object.assign(inst, patch);
    if (patch.mats || patch.type) this._rebuildItem(id);
    else {
      grp.position.set(inst.x, inst.y || 0, inst.z);
      grp.rotation.y = inst.ry || 0;
      grp.scale.setScalar(inst.s || 1);
    }
    this.emit('change');
  }
  removeItem(id) {
    const grp = this.items.get(id);
    if (!grp) return;
    this.itemGroup.remove(grp);
    grp.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.items.delete(id);
    if (this.selected?.id === id) this.select(null);
    this.emit('change');
  }
  duplicate(id) {
    const grp = this.items.get(id);
    if (!grp) return;
    const src = grp.userData.item;
    const inst = { ...JSON.parse(JSON.stringify(src)), id: newId(), x: src.x + 0.6, z: src.z + 0.3 };
    this._spawn(inst);
    this.select({ kind: 'item', id: inst.id });
    this.emit('change');
  }
  clearItems() {
    for (const id of [...this.items.keys()]) this.removeItem(id);
  }

  // Apply a material to the current selection (item slot, floor, wall, ceiling).
  applyMaterial(matId, slot) {
    const sel = this.selected;
    if (!sel) return false;
    if (sel.kind === 'item') {
      const grp = this.items.get(sel.id);
      const def = grp.userData.def;
      const s = slot && def.slots[slot] ? slot : Object.keys(def.slots)[0];
      this.updateItem(sel.id, { mats: { ...grp.userData.item.mats, [s]: matId } });
      return true;
    }
    if (sel.key === 'floor') this.room.floor = matId;
    else if (sel.key === 'ceiling') this.room.ceilingMat = matId;
    else if (sel.key.startsWith('wall:')) {
      const k = sel.key.slice(5);
      if (slot === 'allWalls') for (const kk of 'nesw') this.room.walls[kk] = matId;
      else this.room.walls[k] = matId;
    }
    this.buildRoom();
    return true;
  }

  select(sel) {
    this.selected = sel;
    if (sel?.kind === 'item') {
      const grp = this.items.get(sel.id);
      this.selBox.setFromObject(grp);
      this.selBox.visible = true;
    } else this.selBox.visible = false;
    this.emit('select', sel);
  }
  selectedItem() {
    return this.selected?.kind === 'item' ? this.items.get(this.selected.id)?.userData.item : null;
  }

  // ---------------- pointer: pick + drag on floor ----------------
  _bindPointer() {
    const el = this.renderer.domElement;
    let down = null, drag = null;
    const setPtr = (e) => {
      const r = el.getBoundingClientRect();
      this._ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this._ray.setFromCamera(this._ptr, this.camera);
    };
    el.addEventListener('pointerdown', (e) => {
      if (this.opts.viewOnly) return;
      down = { x: e.clientX, y: e.clientY, t: performance.now() };
      setPtr(e);
      const sel = this.selected;
      if (sel?.kind === 'item') {
        const grp = this.items.get(sel.id);
        const hit = this._ray.intersectObject(grp, true)[0];
        if (hit) {
          const p = new THREE.Vector3();
          this._ray.ray.intersectPlane(this._floorPlane, p);
          drag = { id: sel.id, off: p ? grp.position.clone().sub(p) : new THREE.Vector3() };
          this.controls.enabled = false;
          el.setPointerCapture(e.pointerId);
        }
      }
    });
    el.addEventListener('pointermove', (e) => {
      if (!drag) return;
      setPtr(e);
      const p = new THREE.Vector3();
      if (!this._ray.ray.intersectPlane(this._floorPlane, p)) return;
      p.add(drag.off);
      const st = this.snap ? 0.05 : 0.001;
      const { w, d } = this.room;
      const x = clamp(Math.round(p.x / st) * st, -w / 2 - 0.5, w / 2 + 0.5), z = clamp(Math.round(p.z / st) * st, -d / 2 - 0.5, d / 2 + 0.5);
      this.updateItem(drag.id, { x: +x.toFixed(3), z: +z.toFixed(3) });
      this.emit('moved', drag.id);
    });
    const up = (e) => {
      if (drag) {
        drag = null; this.controls.enabled = true;
        try { el.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
        down = null;
        return;
      }
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (moved > 6) return;
      setPtr(e);
      const hits = this._ray.intersectObjects([this.itemGroup, this.roomGroup], true).filter((h) => h.object.visible && !h.object.userData.backdrop && !h.object.isPointLight);
      for (const h of hits) {
        let o = h.object;
        while (o && !o.userData.item && !o.userData.surface) o = o.parent;
        if (!o) continue;
        if (o.userData.item) { this.select({ kind: 'item', id: o.userData.item.id, slot: h.object.userData.slot }); return; }
        if (o.userData.surface) { this.select({ kind: 'surface', key: o.userData.surface }); return; }
      }
      this.select(null);
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', () => { drag = null; down = null; this.controls.enabled = true; });
  }

  // ---------------- camera ----------------
  view(name) {
    const { w, d, h } = this.room;
    const c = this.camera, t = this.controls.target;
    const views = {
      corner: [[w * 0.62, h * 1.25, d * 0.95], [0, h * 0.3, -d * 0.05]],
      front: [[0, h * 0.55, d * 1.05], [0, h * 0.4, 0]],
      eye: [[w * 0.32, 1.6, d * 0.42], [-w * 0.15, 1.2, -d * 0.3]],
      top: [[0.01, Math.max(w, d) * 1.55, 0.01], [0, 0, 0]],
      side: [[w * 1.05, h * 0.6, 0], [0, h * 0.4, 0]],
    };
    const [p, tg] = views[name] || views.corner;
    c.position.set(...p); t.set(...tg);
    this.controls.update();
  }

  // ---------------- output ----------------
  snapshot(width = 1600, height) {
    const r = this.renderer;
    const prev = new THREE.Vector2(); r.getSize(prev);
    const pr = r.getPixelRatio();
    height = height || Math.round(width / this.camera.aspect);
    const selVis = this.selBox.visible; this.selBox.visible = false;
    r.setPixelRatio(1); r.setSize(width, height, false);
    const aspect = this.camera.aspect;
    this.camera.aspect = width / height; this.camera.updateProjectionMatrix();
    this._updateCutaway();
    r.render(this.scene, this.camera);
    const url = r.domElement.toDataURL('image/jpeg', 0.92);
    r.setPixelRatio(pr); r.setSize(prev.x, prev.y, false);
    this.camera.aspect = aspect; this.camera.updateProjectionMatrix();
    this.selBox.visible = selVis;
    return url;
  }

  toJSON() {
    return {
      v: 1,
      room: JSON.parse(JSON.stringify(this.room)),
      lighting: this.lighting,
      camera: { p: this.camera.position.toArray(), t: this.controls.target.toArray(), fov: this.camera.fov },
      items: [...this.items.values()].map((g) => ({ ...g.userData.item })),
    };
  }
  load(data) {
    this.select(null);
    this.clearItems();
    this.room = { ...this.room, ...JSON.parse(JSON.stringify(data.room)) };
    this.buildRoom();
    for (const it of data.items || []) this._spawn({ mats: {}, ...it, id: it.id || newId() });
    this.setLighting(data.lighting || 'day');
    if (data.camera) {
      this.camera.position.fromArray(data.camera.p);
      this.controls.target.fromArray(data.camera.t);
      if (data.camera.fov) { this.camera.fov = data.camera.fov; this.camera.updateProjectionMatrix(); }
      this.controls.update();
    } else this.view('corner');
    this.emit('change');
  }

  // English description of the scene, used to build AI render prompts.
  describe() {
    const r = this.room;
    const parts = [];
    const counts = new Map();
    for (const g of this.items.values()) {
      const it = g.userData.item, def = g.userData.def;
      const mats = { ...def.slots, ...it.mats };
      const mainMat = getMaterialDef(mats.main || Object.values(mats)[0]);
      const extra = Object.entries(mats).filter(([k]) => k !== 'main' && !['light', 'fire'].includes(k)).map(([, v]) => getMaterialDef(v).en);
      let txt = `${def.en} in ${mainMat.en}`;
      if (extra.length && def.cat !== 'decor') txt += ` with ${[...new Set(extra)].slice(0, 2).join(' and ')} details`;
      counts.set(txt, (counts.get(txt) || 0) + 1);
    }
    for (const [t, n] of counts) parts.push(n > 1 ? `${n} × ${t}` : t);
    const walls = [...new Set(Object.values(r.walls).map((m) => getMaterialDef(m).en))].join(' and ');
    const win = Object.entries(r.windows).filter(([, v]) => v).length;
    return {
      size: `${r.w} m × ${r.d} m, ${r.h} m ceiling`,
      floor: getMaterialDef(r.floor).en,
      walls,
      windows: win ? (win > 1 ? 'floor-to-ceiling windows on two sides' : 'a wall of floor-to-ceiling black-framed windows') : 'no windows',
      ceiling: r.ceiling ? getMaterialDef(r.ceilingMat).en + ' ceiling' : 'open ceiling',
      lighting: LIGHTING[this.lighting].en,
      items: parts,
    };
  }

  async exportGLB() {
    const exp = new GLTFExporter();
    const root = new THREE.Group();
    root.add(this.roomGroup.clone(), this.itemGroup.clone());
    root.traverse((o) => { if (o.userData?.backdrop) o.visible = false; });
    const buf = await exp.parseAsync(root, { binary: true, onlyVisible: true });
    return new Blob([buf], { type: 'model/gltf-binary' });
  }

  dispose() {
    this.running = false;
    this._ro.disconnect();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
