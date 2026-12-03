// 3D room studio: room shell, HDRI lighting, ambient occlusion, furniture placement
// with wall/grid/object snapping and collision, live dimensions, measuring, 2D plan.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from '../vendor/jsm/environments/RoomEnvironment.js';
import { GLTFExporter } from '../vendor/jsm/exporters/GLTFExporter.js';
import { EXRLoader } from '../vendor/jsm/loaders/EXRLoader.js';
import { EffectComposer } from '../vendor/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from '../vendor/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from '../vendor/jsm/postprocessing/OutputPass.js';
import { buildItem, getItemDef, worldUV } from './catalog.js';
import { getMaterial, getMaterialDef } from './materials.js';

// hdri: CC0 Poly Haven maps (via @pmndrs/assets) used for image-based lighting and reflections
export const LIGHTING = {
  day: { he: 'יום בהיר', en: 'bright natural daylight', hdri: 'park', sun: [6, 9, 5], sunColor: '#fff6ea', sunI: 3.0, hemiSky: '#cfe3ff', hemiGround: '#b9a88f', hemiI: 0.45, env: 0.8, bounce: 0.8, bounceColor: '#f1e9df', exposure: 1.0, lamps: 0.25, bg: '#dfe7ee' },
  golden: { he: 'שעת זהב', en: 'warm golden hour sunlight with long soft shadows', hdri: 'sunset', sun: [-7, 3.2, 4], sunColor: '#ffb36b', sunI: 3.4, hemiSky: '#ffd7ae', hemiGround: '#6d5540', hemiI: 0.3, env: 0.7, bounce: 0.7, bounceColor: '#f5d2ae', exposure: 1.05, lamps: 0.7, bg: '#e9c9a6' },
  overcast: { he: 'מעונן רך', en: 'soft overcast diffused daylight', hdri: 'apartment', sun: [3, 10, 2], sunColor: '#eef2f6', sunI: 0.8, hemiSky: '#e9eef3', hemiGround: '#a59c90', hemiI: 0.8, env: 1.0, bounce: 0.8, bounceColor: '#ece8e2', exposure: 1.05, lamps: 0.3, bg: '#cfd5db' },
  evening: { he: 'ערב (שעה כחולה)', en: 'blue hour evening with warm interior lights glowing', hdri: 'dawn', sun: [-6, 1.2, -3], sunColor: '#8fa6ff', sunI: 0.5, hemiSky: '#3a4a78', hemiGround: '#2a2320', hemiI: 0.25, env: 0.3, bounce: 0.25, bounceColor: '#c9a37a', exposure: 1.15, lamps: 1.4, bg: '#29324f' },
  night: { he: 'לילה – תאורה פנימית', en: 'night scene lit by warm 2700K interior lighting, cozy atmosphere', hdri: 'night', sun: [5, 6, -4], sunColor: '#4a5a8a', sunI: 0.12, hemiSky: '#1b2238', hemiGround: '#140f0c', hemiI: 0.12, env: 0.15, bounce: 0.15, bounceColor: '#c08a52', exposure: 1.3, lamps: 2.2, bg: '#0d1120' },
};
export const QUALITY = {
  high: { he: 'גבוהה – AO וצללים 4K', ao: true, shadow: 4096, ratio: 2 },
  medium: { he: 'מאוזנת', ao: true, shadow: 2048, ratio: 1.5 },
  low: { he: 'חסכונית (טלפונים ישנים)', ao: false, shadow: 1024, ratio: 1.25 },
};
// items that never block others
const NO_COLLIDE = new Set(['rug', 'rug_round', 'cove_light', 'curtains', 'backsplash']);
// small props resting on furniture never block either
const passive = (def) => NO_COLLIDE.has(def.id) || !!def.hang || !!def.surface;
// seating may tuck under tables and islands
const TUCK = (a, b) => (a.cat === 'seating' && (b.cat === 'tables' || b.id === 'island')) || (b.cat === 'seating' && (a.cat === 'tables' || a.id === 'island'));
const SNAP_WALL = 0.15, SNAP_OBJ = 0.08, GRID = 0.05;

let uid = 1;
const newId = () => 'i' + Date.now().toString(36) + (uid++);
const cm = (m) => `${Math.round(m * 100)} ס״מ`;

export class Studio {
  constructor(container, opts = {}) {
    this.container = container;
    this.opts = opts;
    this.listeners = {};
    this.items = new Map(); // id -> group
    this.selected = null;   // {kind:'item', id} | {kind:'surface', key}
    this.snap = true;
    this.showDims = true;
    this.measureMode = false;
    this.measures = [];
    this._mPending = null;
    this.plan = false;

    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap; // PCF honours shadow.radius -> soft penumbra
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(r.domElement);

    this.scene = new THREE.Scene();
    this.pmrem = new THREE.PMREMGenerator(r);
    this._fallbackEnv = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this._fallbackEnv;
    this._hdri = {};

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.05, 200);
    this.camera.position.set(6, 3.5, 7);
    this.ortho = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 200);
    this.activeCamera = this.camera;
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minDistance = 0.6;
    this.controls.maxDistance = 40;
    this.controls.target.set(0, 1, 0);

    this.sun = new THREE.DirectionalLight('#fff', 3);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0003;
    this.sun.shadow.normalBias = 0.025;
    this.sun.shadow.radius = 4;
    this.sun.shadow.blurSamples = 16;
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1);
    this.scene.add(this.hemi);
    // light bounced off the floor, so ceilings and undersides are not black
    this.bounce = new THREE.DirectionalLight('#fff', 0.6);
    this.bounce.position.set(0.3, -1, 0.2);
    this.scene.add(this.bounce);

    this.roomGroup = new THREE.Group();
    this.itemGroup = new THREE.Group();
    this.planGroup = new THREE.Group();
    this.planGroup.visible = false;
    this.scene.add(this.roomGroup, this.itemGroup, this.planGroup);

    // overlay scene: selection box, dimension lines, measuring, grid (drawn on top, never in snapshots)
    this.overlay = new THREE.Scene();
    this.selBox = new THREE.BoxHelper(undefined, '#d9a441');
    this.selBox.visible = false;
    this.selBox.material.depthTest = false;
    this.overlay.add(this.selBox);
    const lineMat = (c) => new THREE.LineBasicMaterial({ color: c, depthTest: false, transparent: true });
    this.dimLines = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat('#f0c66e'));
    this.measLines = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat('#57c7ff'));
    this.dimLines.frustumCulled = this.measLines.frustumCulled = false;
    this.marker = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: '#57c7ff', depthTest: false }));
    this.marker.visible = false;
    this.grid = new THREE.Group();
    this.overlay.add(this.dimLines, this.measLines, this.marker, this.grid);
    this.labelLayer = document.createElement('div');
    this.labelLayer.className = 'dim-layer';
    container.appendChild(this.labelLayer);
    this._labels = [];
    this._dims = [];

    this.room = { w: 7, d: 6, h: 3, floor: 'herringbone_walnut', walls: { n: 'paint_greige', e: 'paint_greige', s: 'paint_greige', w: 'paint_greige' }, windows: { n: true, e: false, s: false, w: false }, ceiling: true, ceilingMat: 'paint_white' };
    this.lighting = 'golden';
    this.cutaway = true;

    this._ray = new THREE.Raycaster();
    this._ptr = new THREE.Vector2();
    this._floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._bindPointer();

    this._initComposer();
    this.setQuality(opts.quality || (opts.lowPower ? 'low' : 'high'));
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

  // ---------------- rendering pipeline ----------------
  _initComposer() {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, rt);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.aoPass = new GTAOPass(this.scene, this.camera, 4, 4);
    this.aoPass.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1.5, thickness: 1.2, scale: 1.2, samples: 16, distanceFallOff: 1 });
    this.aoPass.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
    this.aoPass.blendIntensity = 1;
    // glass and the painted landscape outside must not take part in the AO pass
    const render = this.aoPass.render.bind(this.aoPass);
    this.aoPass.render = (...a) => {
      const hidden = [];
      this.roomGroup.traverse((o) => { if (o.visible && (o.userData.isGlass || o.userData.backdrop)) { o.visible = false; hidden.push(o); } });
      this.itemGroup.traverse((o) => { if (o.visible && o.isMesh && o.material?.transparent) { o.visible = false; hidden.push(o); } });
      render(...a);
      hidden.forEach((o) => (o.visible = true));
    };
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.aoPass);
    this.composer.addPass(new OutputPass());
  }

  setQuality(q) {
    const Q = QUALITY[q] || QUALITY.high;
    this.quality = QUALITY[q] ? q : 'high';
    this.useAO = Q.ao;
    const pr = Math.min(window.devicePixelRatio || 1, Q.ratio);
    this.renderer.setPixelRatio(pr);
    this.composer.setPixelRatio(pr);
    if (this.sun.shadow.mapSize.x !== Q.shadow) {
      this.sun.shadow.mapSize.set(Q.shadow, Q.shadow);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    }
    this.resize();
  }

  resize() {
    const w = this.container.clientWidth || 300, h = this.container.clientHeight || 200;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.room) this._fitOrtho(w / h, true);
  }

  _render(cam = this.activeCamera, withOverlay = true) {
    this.renderPass.camera = cam;
    this.aoPass.camera = cam;
    if (this.useAO && !this.plan) this.composer.render();
    else this.renderer.render(this.scene, cam);
    if (withOverlay) {
      const r = this.renderer;
      r.autoClear = false;
      r.clearDepth();
      const tm = r.toneMapping;
      r.toneMapping = THREE.NoToneMapping;
      r.render(this.overlay, cam);
      r.toneMapping = tm;
      r.autoClear = true;
    }
  }

  _loop() {
    if (!this.running) return;
    requestAnimationFrame(this._loop);
    if (document.hidden || !this.container.offsetParent) return;
    this.controls.update();
    this._updateCutaway();
    if (this.selBox.visible) this.selBox.update();
    if (this._roomDimsUntil && performance.now() > this._roomDimsUntil) { this._roomDimsUntil = 0; this._rebuildDims(); }
    if (this._mPending && this._mPreview) this._rebuildDims();
    this._render();
    this._placeLabels();
  }

  // ---------------- HDRI environment ----------------
  _loadHDRI(name) {
    if (!name) return Promise.resolve(null);
    if (this._hdri[name]) return this._hdri[name];
    const url = new URL(`../hdri/${name}.exr`, import.meta.url).href;
    return (this._hdri[name] = new Promise((res) => {
      new EXRLoader().setDataType(THREE.HalfFloatType).load(url, (t) => {
        t.mapping = THREE.EquirectangularReflectionMapping;
        const env = this.pmrem.fromEquirectangular(t).texture;
        t.dispose();
        res(env);
      }, undefined, () => res(null));
    }));
  }
  /** Resolves when the current lighting's HDRI has loaded (or failed and fallen back). */
  whenReady() { return this._loadHDRI(LIGHTING[this.lighting]?.hdri); }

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
    this._buildPlanOverlay();
    this._buildGrid();
    this._fitOrtho(this.camera.aspect, true);
    this._rebuildDims();
    this.emit('change');
  }

  _windowWall(wg, len, h, T, wallMat, k) {
    const header = 0.3, frameMat = getMaterial('black_steel');
    const add = (geo, mat, x, y, z, surface, cast = true) => {
      const m = new THREE.Mesh(worldUV(geo), mat); m.position.set(x, y, z);
      m.castShadow = cast; m.receiveShadow = true; if (surface) m.userData.surface = surface; wg.add(m); return m;
    };
    add(new THREE.BoxGeometry(len, header, T), wallMat, 0, h / 2 - header / 2, 0, 'wall:' + k);
    const gh = h - header;
    const n = Math.max(2, Math.round(len / 1.3));
    const glass = add(new THREE.BoxGeometry(len, gh, 0.02), getMaterial('glass'), 0, -h / 2 + gh / 2, 0, 'wall:' + k, false);
    glass.userData.isGlass = true;
    for (let i = 0; i <= n; i++) add(new THREE.BoxGeometry(0.05, gh, 0.08), frameMat, -len / 2 + (i * len) / n, -h / 2 + gh / 2, 0, null);
    add(new THREE.BoxGeometry(len, 0.05, 0.08), frameMat, 0, -h / 2 + 0.025, 0, null);
    // painted landscape outside the glass
    const back = new THREE.Mesh(new THREE.PlaneGeometry(len + 24, 12), getMaterial('outdoor'));
    const outside = k === 'n' || k === 'w' ? -1 : 1; // local z of "outside" for this wall's rotation
    back.position.set(0, -h / 2 + 3.2, outside * 7);
    back.rotation.y = outside === -1 ? 0 : Math.PI;
    back.userData.backdrop = true;
    wg.add(back);
  }

  _updateCutaway() {
    if (!this.walls) return;
    const cam = this.activeCamera.position;
    const { w, d, h } = this.room;
    const inside = Math.abs(cam.x) < w / 2 && Math.abs(cam.z) < d / 2 && cam.y < h;
    for (const wg of Object.values(this.walls)) {
      let vis = true;
      if (!this.plan && this.cutaway && !inside) vis = cam.clone().sub(wg.position).dot(wg.userData.normal) < 0.2;
      wg.children.forEach((c) => { c.visible = c.userData.backdrop ? vis && !this.plan : vis; });
    }
    if (this.ceiling) this.ceiling.visible = !this.plan && (!this.cutaway || inside || cam.y < h);
  }

  setRoom(patch) {
    Object.assign(this.room, patch);
    if (patch.w !== undefined || patch.d !== undefined || patch.h !== undefined) this._roomDimsUntil = performance.now() + 2500;
    this.buildRoom();
    // keep furniture inside a room that just got smaller
    if (patch.w !== undefined || patch.d !== undefined) for (const [id, g] of this.items) this.moveItem(id, g.userData.item.x, g.userData.item.z, { force: true, silent: true });
  }

  // ---------------- lighting ----------------
  setLighting(name) {
    const L = LIGHTING[name] || LIGHTING.day;
    this.lighting = LIGHTING[name] ? name : 'day';
    const s = Math.max(this.room.w, this.room.d);
    this.sun.position.set(L.sun[0] * s * 0.25, L.sun[1] * 1.4, L.sun[2] * s * 0.25);
    this.sun.target.position.set(0, 0, 0);
    this.sun.color.set(L.sunColor);
    this.sun.intensity = L.sunI;
    this.hemi.color.set(L.hemiSky);
    this.hemi.groundColor.set(L.hemiGround);
    this.hemi.intensity = L.hemiI;
    this.bounce.color.set(L.bounceColor);
    this.bounce.intensity = L.bounce;
    this.scene.environmentIntensity = L.env;
    this.renderer.toneMappingExposure = L.exposure;
    this.scene.background = new THREE.Color(L.bg);
    const want = this.lighting;
    this._loadHDRI(L.hdri).then((env) => { if (this.lighting === want) this.scene.environment = env || this._fallbackEnv; });
    const outdoor = getMaterial('outdoor');
    outdoor.emissiveIntensity = name === 'night' ? 0.05 : name === 'evening' ? 0.25 : name === 'golden' ? 0.75 : 0.95;
    outdoor.emissive.set(name === 'golden' ? '#ffd2a8' : name === 'evening' ? '#7c8cc4' : '#ffffff');
    getMaterial('light_warm').emissiveIntensity = 1 + L.lamps * 2.5;
    this.itemGroup.traverse((o) => { if (o.isPointLight) o.intensity = o.userData.base * L.lamps; });
    this.emit('change');
  }

  // ---------------- items ----------------
  addItem(type, patch = {}) {
    const def = getItemDef(type);
    if (!def) return null;
    // drop near the camera target, then look for free floor around it
    const t = this.controls.target;
    const inst = { id: newId(), type, x: +clamp(t.x, -this.room.w / 2 + 0.5, this.room.w / 2 - 0.5).toFixed(2), z: +clamp(t.z, -this.room.d / 2 + 0.5, this.room.d / 2 - 0.5).toFixed(2), ry: 0, mats: {}, ...patch };
    // a styling prop added while a piece of furniture is selected goes onto that piece
    const host = def.surface && patch.x === undefined && this.selectedItem();
    if (host && !getItemDef(host.type)?.surface) {
      const hb = this._box(host.id);
      inst.x = +((hb.min.x + hb.max.x) / 2).toFixed(3); inst.z = +((hb.min.z + hb.max.z) / 2).toFixed(3); inst.ry = host.ry || 0;
    }
    this._spawn(inst);
    if (def.surface) {
      if (patch.y === undefined) this.updateItem(inst.id, { y: this._surfaceY(inst.id, inst.x, inst.z) }, true);
    } else if (patch.x === undefined) {
      this.moveItem(inst.id, inst.x, inst.z, { force: true, silent: true });
      if (this._collides(inst.id, this._box(inst.id))) this._findFree(inst.id, inst.x, inst.z);
    }
    this.select({ kind: 'item', id: inst.id });
    this.emit('change');
    return inst;
  }
  _findFree(id, x0, z0) {
    for (let rad = 0.3; rad < 6; rad += 0.3) {
      for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2;
        this.moveItem(id, x0 + Math.cos(ang) * rad, z0 + Math.sin(ang) * rad, { force: true, silent: true });
        if (!this._collides(id, this._box(id))) return true;
      }
    }
    this.moveItem(id, x0, z0, { force: true, silent: true });
    return false;
  }
  _spawn(inst) {
    const grp = buildItem(inst, this.room);
    if (grp.userData.def.light) this._addLamp(grp, grp.userData.def.light);
    grp.visible = !(this.plan && grp.userData.def.hang);
    this.itemGroup.add(grp);
    this.items.set(inst.id, grp);
    return grp;
  }
  _addLamp(grp, L) {
    const count = this.itemGroup.children.filter((g) => g.userData.hasLamp).length;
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
    if (this.selected?.id === id) this.selBox.setFromObject(grp);
  }
  updateItem(id, patch, silent = false) {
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
    if (this.selected?.id === id) this._rebuildDims();
    if (!silent) this.emit('change');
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
    const inst = { ...JSON.parse(JSON.stringify(src)), id: newId() };
    this._spawn(inst);
    // place the copy beside the original, on the first free side
    const size = this._box(id).getSize(new THREE.Vector3());
    let placed = false;
    for (const [dx, dz] of [[size.x + 0.05, 0], [-(size.x + 0.05), 0], [0, size.z + 0.05], [0, -(size.z + 0.05)]]) {
      this.moveItem(inst.id, src.x + dx, src.z + dz, { force: true, silent: true });
      if (!this._collides(inst.id, this._box(inst.id))) { placed = true; break; }
    }
    if (!placed) this._findFree(inst.id, src.x, src.z);
    this.select({ kind: 'item', id: inst.id });
    this.emit('change');
  }
  clearItems() { for (const id of [...this.items.keys()]) this.removeItem(id); }

  // ---------------- placement: bounds, snapping, collision ----------------
  _box(id) {
    const grp = this.items.get(id);
    grp.updateMatrixWorld(true);
    const b = new THREE.Box3();
    // lights and helper objects have no size; measure meshes only
    grp.traverse((o) => { if (o.isMesh) b.expandByObject(o); });
    if (b.isEmpty()) b.setFromCenterAndSize(grp.position, new THREE.Vector3(0.1, 0.1, 0.1));
    return b;
  }
  /** Id of the first item the box would overlap, or null. */
  _collides(id, box, ignore = new Set()) {
    const a = this.items.get(id).userData.def;
    if (passive(a)) return null;
    const shrunk = box.clone().expandByScalar(-0.015);
    for (const [oid, g] of this.items) {
      if (oid === id || ignore.has(oid)) continue;
      const b = g.userData.def;
      if (passive(b) || TUCK(a, b)) continue;
      if (shrunk.intersectsBox(this._box(oid))) return oid;
    }
    return null;
  }
  /** Height of the highest furniture surface under (x, z) – where a prop placed there would rest. */
  _surfaceY(id, x, z) {
    const targets = [];
    for (const [oid, g] of this.items) if (oid !== id && !passive(g.userData.def)) { g.updateMatrixWorld(true); targets.push(g); }
    if (!targets.length) return 0;
    const ray = new THREE.Raycaster(new THREE.Vector3(x, this.room.h + 1, z), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObjects(targets, true).find((h) => h.point.y < 1.6 && !h.object.isLight && isShown(h.object));
    return hit ? +hit.point.y.toFixed(3) : 0;
  }
  /**
   * Move an item on the floor with grid, wall and edge snapping; walls and other
   * furniture block the move. Returns {x, z, snaps}, snaps naming what was applied
   * ('grid', 'wall', 'object', 'blocked').
   */
  moveItem(id, x, z, { force = false, silent = false } = {}) {
    const grp = this.items.get(id);
    if (!grp) return null;
    const inst = grp.userData.item;
    const box = this._box(id);
    const rel = { minX: box.min.x - grp.position.x, maxX: box.max.x - grp.position.x, minZ: box.min.z - grp.position.z, maxZ: box.max.z - grp.position.z };
    const snaps = [];
    const snapOn = this.snap && !force;
    if (snapOn) { x = Math.round(x / GRID) * GRID; z = Math.round(z / GRID) * GRID; snaps.push('grid'); }
    const { w, d } = this.room;
    // stay inside the walls
    const lim = { x0: -w / 2 - rel.minX, x1: w / 2 - rel.maxX, z0: -d / 2 - rel.minZ, z1: d / 2 - rel.maxZ };
    x = lim.x0 > lim.x1 ? (lim.x0 + lim.x1) / 2 : clamp(x, lim.x0, lim.x1);
    z = lim.z0 > lim.z1 ? (lim.z0 + lim.z1) / 2 : clamp(z, lim.z0, lim.z1);
    if (snapOn) {
      // flush against a wall when close
      if (x - lim.x0 < SNAP_WALL) { x = lim.x0; snaps.push('wall'); } else if (lim.x1 - x < SNAP_WALL) { x = lim.x1; snaps.push('wall'); }
      if (z - lim.z0 < SNAP_WALL) { z = lim.z0; snaps.push('wall'); } else if (lim.z1 - z < SNAP_WALL) { z = lim.z1; snaps.push('wall'); }
      // edge to edge against nearby furniture
      for (const [oid, og] of this.items) {
        if (oid === id || passive(og.userData.def)) continue;
        const o = this._box(oid);
        const zOver = z + rel.maxZ > o.min.z - SNAP_OBJ && z + rel.minZ < o.max.z + SNAP_OBJ;
        const xOver = x + rel.maxX > o.min.x - SNAP_OBJ && x + rel.minX < o.max.x + SNAP_OBJ;
        if (zOver) {
          if (Math.abs(x + rel.minX - o.max.x) < SNAP_OBJ) { x = o.max.x - rel.minX; snaps.push('object'); }
          else if (Math.abs(x + rel.maxX - o.min.x) < SNAP_OBJ) { x = o.min.x - rel.maxX; snaps.push('object'); }
        }
        if (xOver) {
          if (Math.abs(z + rel.minZ - o.max.z) < SNAP_OBJ) { z = o.max.z - rel.minZ; snaps.push('object'); }
          else if (Math.abs(z + rel.maxZ - o.min.z) < SNAP_OBJ) { z = o.min.z - rel.maxZ; snaps.push('object'); }
        }
      }
    }
    if (!force) {
      // block moves into furniture; items it already overlaps are ignored so a stuck item can still get out
      const already = new Set();
      const cur = box.clone().expandByScalar(-0.015);
      for (const [oid] of this.items) if (oid !== id && cur.intersectsBox(this._box(oid))) already.add(oid);
      const at = (px, pz) => new THREE.Box3(new THREE.Vector3(px + rel.minX, box.min.y, pz + rel.minZ), new THREE.Vector3(px + rel.maxX, box.max.y, pz + rel.maxZ));
      if (this._collides(id, at(x, z), already)) {
        // slide along the blocking edge when only one axis is blocked
        if (!this._collides(id, at(x, inst.z), already)) z = inst.z;
        else if (!this._collides(id, at(inst.x, z), already)) x = inst.x;
        else { x = inst.x; z = inst.z; }
        snaps.push('blocked');
      }
    }
    const patch = { x: +x.toFixed(3), z: +z.toFixed(3) };
    // props ride on the surface under them (sofa seat, table, bed); off furniture they sit on the floor
    if (grp.userData.def.surface) { patch.y = this._surfaceY(id, x, z); if (patch.y > 0.02) snaps.push('surface'); }
    this.updateItem(id, patch, silent);
    return { x, z, snaps };
  }
  /** Rotate the selected item; reverts if the new orientation would hit a wall or furniture. */
  rotateItem(id, ry) {
    const grp = this.items.get(id);
    if (!grp) return false;
    const it = grp.userData.item;
    const prev = { ry: it.ry || 0, x: it.x, z: it.z };
    const before = this._collides(id, this._box(id));
    this.updateItem(id, { ry }, true);
    this.moveItem(id, it.x, it.z, { force: true, silent: true }); // keep inside the walls
    if (!before && this._collides(id, this._box(id))) { this.updateItem(id, prev, true); this.emit('moved', { id, snaps: ['blocked'] }); return false; }
    this.emit('change');
    return true;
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
      if (slot === 'allWalls') for (const kk of 'nesw') this.room.walls[kk] = matId;
      else this.room.walls[sel.key.slice(5)] = matId;
    }
    this.buildRoom();
    return true;
  }

  select(sel) {
    this.selected = sel;
    if (sel?.kind === 'item' && this.items.get(sel.id)) {
      this.selBox.setFromObject(this.items.get(sel.id));
      this.selBox.visible = true;
    } else this.selBox.visible = false;
    this._rebuildDims();
    this.emit('select', sel);
  }
  selectedItem() {
    return this.selected?.kind === 'item' ? this.items.get(this.selected.id)?.userData.item : null;
  }

  // ---------------- dimensions, measuring, grid ----------------
  setShowDims(on) { this.showDims = on; this._rebuildDims(); }
  _rebuildDims() {
    if (!this.room || !this._labels) return;
    const dims = [];
    const { w, d, h } = this.room;
    const y = 0.02;
    const it = this.showDims ? this.selectedItem() : null;
    if (it && this.items.get(it.id)) {
      const b = this._box(it.id);
      const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
      const push = (a, c) => { if (a.distanceTo(c) > 0.009) dims.push({ a, b: c, text: cm(a.distanceTo(c)) }); };
      // clearance to each wall
      push(new THREE.Vector3(-w / 2, y, cz), new THREE.Vector3(b.min.x, y, cz));
      push(new THREE.Vector3(b.max.x, y, cz), new THREE.Vector3(w / 2, y, cz));
      push(new THREE.Vector3(cx, y, -d / 2), new THREE.Vector3(cx, y, b.min.z));
      push(new THREE.Vector3(cx, y, b.max.z), new THREE.Vector3(cx, y, d / 2));
      // the item's own footprint
      const off = 0.12;
      dims.push({ a: new THREE.Vector3(b.min.x, y, b.max.z + off), b: new THREE.Vector3(b.max.x, y, b.max.z + off), text: cm(b.max.x - b.min.x), kind: 'size' });
      dims.push({ a: new THREE.Vector3(b.max.x + off, y, b.min.z), b: new THREE.Vector3(b.max.x + off, y, b.max.z), text: cm(b.max.z - b.min.z), kind: 'size' });
    }
    if (this.plan || this._roomDimsUntil) {
      const o = 0.45;
      dims.push({ a: new THREE.Vector3(-w / 2, y, d / 2 + o), b: new THREE.Vector3(w / 2, y, d / 2 + o), text: cm(w), kind: 'room' });
      dims.push({ a: new THREE.Vector3(w / 2 + o, y, -d / 2), b: new THREE.Vector3(w / 2 + o, y, d / 2), text: cm(d), kind: 'room' });
      if (!this.plan) dims.push({ a: new THREE.Vector3(-w / 2 - 0.2, 0, d / 2 + 0.2), b: new THREE.Vector3(-w / 2 - 0.2, h, d / 2 + 0.2), text: 'גובה ' + cm(h), kind: 'room' });
    }
    const meas = this.measures.map((m) => ({ ...m, text: cm(m.a.distanceTo(m.b)), kind: 'meas' }));
    if (this._mPending && this._mPreview) meas.push({ a: this._mPending, b: this._mPreview, text: cm(this._mPending.distanceTo(this._mPreview)), kind: 'meas' });
    this._setLines(this.dimLines, dims);
    this._setLines(this.measLines, meas);
    this._dims = [...dims, ...meas];
    while (this._labels.length > this._dims.length) this._labels.pop().remove();
    while (this._labels.length < this._dims.length) { const l = document.createElement('span'); this.labelLayer.appendChild(l); this._labels.push(l); }
    this._dims.forEach((dm, i) => {
      const el = this._labels[i];
      if (el.textContent !== dm.text) el.textContent = dm.text;
      el.className = 'dim' + (dm.kind ? ' ' + dm.kind : '');
    });
  }
  _setLines(obj, dims) {
    const pts = [];
    const up = new THREE.Vector3(0, 1, 0);
    for (const { a, b } of dims) {
      pts.push(a, b);
      // end ticks, perpendicular to the line
      const dir = b.clone().sub(a).normalize();
      let perp = dir.clone().cross(up);
      if (perp.lengthSq() < 1e-4) perp = new THREE.Vector3(1, 0, 0);
      perp.normalize().multiplyScalar(0.05);
      pts.push(a.clone().add(perp), a.clone().sub(perp), b.clone().add(perp), b.clone().sub(perp));
    }
    obj.geometry.dispose();
    obj.geometry = new THREE.BufferGeometry().setFromPoints(pts);
  }
  _placeLabels() {
    if (!this._dims.length) return;
    const W = this.container.clientWidth, H = this.container.clientHeight;
    const v = new THREE.Vector3();
    this._dims.forEach((dm, i) => {
      v.copy(dm.a).add(dm.b).multiplyScalar(0.5).project(this.activeCamera);
      const el = this._labels[i];
      const vis = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
      el.style.display = vis ? '' : 'none';
      if (vis) el.style.transform = `translate(${((v.x + 1) / 2) * W}px, ${((1 - v.y) / 2) * H}px) translate(-50%, -50%)`;
    });
  }
  setMeasureMode(on) {
    this.measureMode = on;
    this._mPending = null; this._mPreview = null; this.marker.visible = false;
    if (on) this.select(null);
    this.renderer.domElement.style.cursor = on ? 'crosshair' : '';
    this._rebuildDims();
  }
  clearMeasures() { this.measures = []; this._mPending = null; this._mPreview = null; this.marker.visible = false; this._rebuildDims(); }
  _buildGrid() {
    this.grid.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.grid.clear();
    const { w, d } = this.room;
    const minor = [], major = [];
    const nx = Math.round(w / 0.5), nz = Math.round(d / 0.5);
    for (let i = 0; i <= nx; i++) { const x = -w / 2 + Math.min(i * 0.5, w); (i % 2 ? minor : major).push(new THREE.Vector3(x, 0.004, -d / 2), new THREE.Vector3(x, 0.004, d / 2)); }
    for (let i = 0; i <= nz; i++) { const z = -d / 2 + Math.min(i * 0.5, d); (i % 2 ? minor : major).push(new THREE.Vector3(-w / 2, 0.004, z), new THREE.Vector3(w / 2, 0.004, z)); }
    const col = this.plan ? '#5b6170' : '#ffffff';
    const mk = (p, op) => new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(p), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: op }));
    this.grid.add(mk(minor, this.plan ? 0.25 : 0.14), mk(major, this.plan ? 0.5 : 0.3));
    this.grid.visible = this.plan;
  }

  // ---------------- 2D floor plan ----------------
  _buildPlanOverlay() {
    this.planGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.planGroup.clear();
    const { w, d, h } = this.room, T = 0.15;
    const wallMat = new THREE.MeshBasicMaterial({ color: '#1d1e22', toneMapped: false });
    const winMat = new THREE.MeshBasicMaterial({ color: '#7cc6f2', toneMapped: false });
    const y = h + 0.2;
    const add = (sx, sz, x, z, mat, dy = 0) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), mat);
      m.rotation.x = -Math.PI / 2; m.position.set(x, y + dy, z);
      m.raycast = () => {};
      this.planGroup.add(m);
    };
    const W = this.room.windows;
    const side = (k, sx, sz, x, z) => {
      add(sx, sz, x, z, wallMat);
      if (W[k]) { const horiz = k === 'n' || k === 's'; add(horiz ? sx - 0.3 : 0.06, horiz ? 0.06 : sz - 0.3, x, z, winMat, 0.001); }
    };
    side('n', w + 2 * T, T, 0, -d / 2 - T / 2);
    side('s', w + 2 * T, T, 0, d / 2 + T / 2);
    side('w', T, d, -w / 2 - T / 2, 0);
    side('e', T, d, w / 2 + T / 2, 0);
  }
  _fitOrtho(aspect, keepZoom) {
    const { w, d } = this.room;
    const half = Math.max(d / 2 + 1, (w / 2 + 1) / aspect);
    Object.assign(this.ortho, { left: -half * aspect, right: half * aspect, top: half, bottom: -half });
    if (!keepZoom) this.ortho.zoom = 1;
    this.ortho.updateProjectionMatrix();
  }
  /** Switch between the 3D perspective view and a 2D top-down floor plan. */
  setPlan(on) {
    on = !!on;
    if (on === this.plan) return;
    this.plan = on;
    const c = this.controls;
    if (on) {
      this._persp = { p: this.camera.position.clone(), t: c.target.clone() };
      this._fitOrtho(this.camera.aspect, false);
      this.ortho.position.set(0, 60, 0.0001);
      this.ortho.up.set(0, 1, 0);
      this.ortho.lookAt(0, 0, 0);
      c.object = this.ortho;
      c.target.set(0, 0, 0);
      c.enableRotate = false;
      c.screenSpacePanning = true;
      c.mouseButtons.LEFT = THREE.MOUSE.PAN;
      c.touches.ONE = THREE.TOUCH.PAN;
      this.activeCamera = this.ortho;
      this._planBg = this.scene.background;
      this.scene.background = new THREE.Color('#f4f2ee');
    } else {
      c.object = this.camera;
      c.enableRotate = true;
      c.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
      c.touches.ONE = THREE.TOUCH.ROTATE;
      if (this._persp) { this.camera.position.copy(this._persp.p); c.target.copy(this._persp.t); }
      this.activeCamera = this.camera;
      this.scene.background = new THREE.Color(LIGHTING[this.lighting].bg);
    }
    c.update();
    this.planGroup.visible = on;
    this._buildGrid();
    for (const g of this.items.values()) g.visible = !(on && g.userData.def.hang);
    this._rebuildDims();
    this.emit('plan', on);
  }

  // ---------------- pointer: pick, drag on floor, measure ----------------
  _bindPointer() {
    const el = this.renderer.domElement;
    let down = null, drag = null;
    const setPtr = (e) => {
      const r = el.getBoundingClientRect();
      this._ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this._ray.setFromCamera(this._ptr, this.activeCamera);
    };
    const hitList = () => this._ray.intersectObjects([this.itemGroup, this.roomGroup], true)
      .filter((h) => !h.object.userData.backdrop && isShown(h.object));
    const measurePoint = () => {
      const h = hitList()[0];
      if (h) return h.point.clone();
      const p = new THREE.Vector3();
      return this._ray.ray.intersectPlane(this._floorPlane, p) ? p : null;
    };
    el.addEventListener('pointerdown', (e) => {
      if (this.opts.viewOnly) return;
      down = { x: e.clientX, y: e.clientY };
      if (this.measureMode) return;
      setPtr(e);
      const sel = this.selected;
      if (sel?.kind === 'item') {
        const grp = this.items.get(sel.id);
        const hit = grp && this._ray.intersectObject(grp, true)[0];
        if (hit) {
          const p = new THREE.Vector3();
          if (!this._ray.ray.intersectPlane(this._floorPlane, p)) return;
          drag = { id: sel.id, off: grp.position.clone().sub(p) };
          this.controls.enabled = false;
          this.grid.visible = true;
          el.setPointerCapture(e.pointerId);
        }
      }
    });
    el.addEventListener('pointermove', (e) => {
      if (this.measureMode) {
        if (!this._mPending) return;
        setPtr(e);
        this._mPreview = measurePoint();
        return;
      }
      if (!drag) return;
      setPtr(e);
      const p = new THREE.Vector3();
      if (!this._ray.ray.intersectPlane(this._floorPlane, p)) return;
      p.add(drag.off);
      const res = this.moveItem(drag.id, p.x, p.z, { silent: true });
      drag.moved = true;
      const blocked = res?.snaps.includes('blocked');
      const snapped = res?.snaps.some((s) => s === 'wall' || s === 'object');
      this.selBox.material.color.set(blocked ? '#e56b5d' : snapped ? '#6fbf8a' : '#d9a441');
      this.emit('moved', { id: drag.id, snaps: res?.snaps || [] });
    });
    const up = (e) => {
      if (drag) {
        const wasMoved = drag.moved;
        drag = null; down = null;
        this.controls.enabled = true;
        this.grid.visible = this.plan;
        this.selBox.material.color.set('#d9a441');
        try { el.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
        if (wasMoved) { this.emit('change'); return; }
      }
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (moved > 6) return;
      setPtr(e);
      if (this.measureMode) {
        const pt = measurePoint();
        if (!pt) return;
        if (!this._mPending) { this._mPending = pt; this._mPreview = pt; this.marker.position.copy(pt); this.marker.visible = true; }
        else {
          this.measures.push({ a: this._mPending, b: pt });
          this._mPending = null; this._mPreview = null; this.marker.visible = false;
          this._rebuildDims();
          this.emit('measure', { distance: this.measures.at(-1).a.distanceTo(pt), count: this.measures.length });
        }
        return;
      }
      for (const h of hitList()) {
        let o = h.object;
        while (o && !o.userData.item && !o.userData.surface) o = o.parent;
        if (!o) continue;
        if (o.userData.item) { this.select({ kind: 'item', id: o.userData.item.id, slot: h.object.userData.slot }); return; }
        if (o.userData.surface) { this.select({ kind: 'surface', key: o.userData.surface }); return; }
      }
      this.select(null);
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', () => { drag = null; down = null; this.controls.enabled = true; this.grid.visible = this.plan; });
  }

  // ---------------- camera ----------------
  view(name) {
    if (name === 'plan') { this.setPlan(true); return; }
    if (this.plan) this.setPlan(false);
    const { w, d, h } = this.room;
    const c = this.camera, t = this.controls.target;
    const views = {
      corner: [[w * 0.62, h * 1.25, d * 0.95], [0, h * 0.3, -d * 0.05]],
      front: [[0, h * 0.55, d * 1.05], [0, h * 0.4, 0]],
      eye: [[w * 0.32, 1.6, d * 0.42], [-w * 0.15, 1.2, -d * 0.3]],
      top: [[0.01, Math.max(w, d) * 1.55, 0.01], [0, 0, 0]],
      side: [[w * 1.05, h * 0.6, 0], [0, h * 0.4, 0]],
    };
    if (name === 'visitor') { this._visitorView(); return; }
    const [p, tg] = views[name] || views.corner;
    c.position.set(...p); t.set(...tg);
    this.controls.update();
  }
  /**
   * A person standing inside the room near the entrance (south side), eyes at 1.65 m,
   * looking into the room with a natural 50° lens. Picks a standing spot that is not
   * inside furniture.
   */
  _visitorView() {
    const { w, d } = this.room;
    const z = d / 2 - 0.55;
    const spots = [0.2, -0.2, 0.32, -0.32, 0, 0.1, -0.1, 0.4, -0.4].map((k) => [k * w, z]).concat([[0.3 * w, z - 0.6], [-0.3 * w, z - 0.6]]);
    const boxes = [...this.items.entries()].filter(([, g]) => !passive(g.userData.def)).map(([id]) => this._box(id).expandByScalar(0.25));
    const free = spots.find(([x, zz]) => !boxes.some((b) => x > b.min.x && x < b.max.x && zz > b.min.z && zz < b.max.z && b.min.y < 1.7)) || spots[0];
    const c = this.camera;
    c.fov = 50; c.updateProjectionMatrix();
    c.position.set(free[0], 1.65, free[1]);
    // look across the room toward the far wall, slightly toward its center, eyes level
    this.controls.target.set(-free[0] * 0.35, 1.45, -d / 2 + 0.6);
    this.controls.update();
  }

  // ---------------- output ----------------
  /** Render a clean image (no selection box, dimensions or grid) at the given size. */
  snapshot(width = 1600, height) {
    const r = this.renderer, cam = this.activeCamera;
    const prev = new THREE.Vector2(); r.getSize(prev);
    const pr = r.getPixelRatio();
    const aspect0 = prev.x / prev.y;
    height = height || Math.round(width / aspect0);
    r.setPixelRatio(1); r.setSize(width, height, false);
    this.composer.setPixelRatio(1); this.composer.setSize(width, height);
    if (cam.isPerspectiveCamera) { cam.aspect = width / height; cam.updateProjectionMatrix(); }
    else this._fitOrtho(width / height, true);
    this._updateCutaway();
    this._render(cam, this.plan); // the plan keeps its dimension lines
    const url = r.domElement.toDataURL('image/jpeg', 0.92);
    r.setPixelRatio(pr); r.setSize(prev.x, prev.y, false);
    this.composer.setPixelRatio(pr); this.composer.setSize(prev.x, prev.y);
    if (cam.isPerspectiveCamera) { cam.aspect = aspect0; cam.updateProjectionMatrix(); }
    else this._fitOrtho(aspect0, true);
    return url;
  }

  toJSON() {
    const cam = this.plan && this._persp ? { p: this._persp.p.toArray(), t: this._persp.t.toArray() } : { p: this.camera.position.toArray(), t: this.controls.target.toArray() };
    return {
      v: 2,
      room: JSON.parse(JSON.stringify(this.room)),
      lighting: this.lighting,
      camera: { ...cam, fov: this.camera.fov },
      items: [...this.items.values()].map((g) => ({ ...g.userData.item })),
    };
  }
  load(data) {
    if (this.plan) this.setPlan(false);
    this.select(null);
    this.clearItems();
    this.measures = [];
    this.room = { ...this.room, ...JSON.parse(JSON.stringify(data.room)) };
    this.buildRoom();
    for (const it of data.items || []) this._spawn({ mats: {}, ...it, id: it.id || newId() });
    for (const [id, g] of this.items) {
      const it = g.userData.item;
      if (g.userData.def.surface && it.y == null) this.updateItem(id, { y: this._surfaceY(id, it.x, it.z) }, true);
    }
    this.setLighting(data.lighting || 'day');
    if (data.camera) {
      this.camera.position.fromArray(data.camera.p);
      this.controls.target.fromArray(data.camera.t);
      if (data.camera.fov) { this.camera.fov = data.camera.fov; this.camera.updateProjectionMatrix(); }
      this.controls.update();
    } else this.view('corner');
    this._rebuildDims();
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
      const ex = [...new Set(extra)].filter((e) => e !== mainMat.en);
      if (ex.length && !['decor', 'styling'].includes(def.cat)) txt += ` with ${ex.slice(0, 2).join(' and ')} details`;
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
      count: this.items.size,
    };
  }

  /** Vertical field of view (degrees) and aspect of the 3D camera, for exact matching in Blender. */
  cameraInfo() {
    const c = this.camera;
    return { fov: c.fov, aspect: c.aspect, position: c.position.toArray(), target: this.controls.target.toArray() };
  }

  async exportGLB() {
    const exp = new GLTFExporter();
    const root = new THREE.Group();
    root.add(this.roomGroup.clone(), this.itemGroup.clone());
    root.traverse((o) => { o.visible = !o.userData?.backdrop; });
    const buf = await exp.parseAsync(root, { binary: true, onlyVisible: true });
    return new Blob([buf], { type: 'model/gltf-binary' });
  }

  dispose() {
    this.running = false;
    this._ro.disconnect();
    this.composer.dispose?.();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.labelLayer.remove();
  }
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function isShown(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }
