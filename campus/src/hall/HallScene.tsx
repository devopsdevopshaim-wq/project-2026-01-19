'use client';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Environment, MeshReflectorMaterial, OrbitControls, useAnimations, useGLTF } from '@react-three/drei';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getStatus, STATUS_COLOR, useStatusStore } from '@/lib/status';
import { shotUrl, type useShots } from '@/lib/shots';
import { asset } from '@/lib/utils';
import { humanFor, useAnimSwitch, useCharacter } from '@/three/world/People';
import { useLiveAvatar } from '@/lib/liveAvatar';

const GUIDE = asset('/models/people/business-female-01.glb');
import { Effects } from '@/real/World';
import type { RealSite } from '@/real/sites';
import { angleOf, COLS, LANE, LOOK, N, polar, R, rng, routeTo, SCREEN_H, SCREEN_W, screenY, SCREENS, selectScreen, useHall } from './layout';

type Shots = ReturnType<typeof useShots>;
const ROBOT = asset('/models/robot.glb');

/* ───────────────────────── screens ───────────────────────── */

/** A label (name and tower) drawn in Heebo on a canvas: Hebrew, right to left. */
function labelTexture(s: RealSite) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 176;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(8,12,24,0.92)';
  g.beginPath();
  g.roundRect(4, 4, 1016, 168, 28);
  g.fill();
  g.fillStyle = s.color;
  g.fillRect(4, 150, 1016, 10);
  g.direction = 'rtl';
  g.textAlign = 'center';
  g.fillStyle = '#f8fafc';
  let size = 70;
  do g.font = `800 ${size--}px Heebo, sans-serif`;
  while (g.measureText(s.name).width > 960 && size > 30);
  g.fillText(s.name, 512, 86);
  g.font = '500 36px Heebo, sans-serif';
  g.fillStyle = '#94a3b8';
  g.fillText(`${s.group} · ${s.place}`, 512, 134);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** No screenshot yet: the site's colour and name. */
function placeholder(s: RealSite) {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 400;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 640, 400);
  gr.addColorStop(0, s.color);
  gr.addColorStop(1, '#0b1020');
  g.fillStyle = gr;
  g.fillRect(0, 0, 640, 400);
  g.direction = 'rtl';
  g.textAlign = 'center';
  g.fillStyle = '#fff';
  g.font = '800 46px Heebo, sans-serif';
  g.fillText(s.name, 320, 200);
  g.font = '500 24px Heebo, sans-serif';
  g.fillText('אין צילום עדיין', 320, 250);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function useScreenTexture(s: RealSite, url: string | undefined) {
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    let live = true;
    let made: THREE.Texture | null = null;
    const fallback = () => live && setTex((made = placeholder(s)));
    if (!url) {
      document.fonts.ready.then(fallback);
    } else {
      const l = new THREE.TextureLoader();
      l.setCrossOrigin('anonymous');
      l.load(
        url,
        (t) => {
          if (!live) return t.dispose();
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = 8;
          setTex((made = t));
        },
        undefined,
        fallback,
      );
    }
    return () => {
      live = false;
      made?.dispose();
    };
  }, [s, url]);
  return tex;
}

const frameGeo = new THREE.BoxGeometry(SCREEN_W + 0.22, SCREEN_H + 0.22, 0.16);
const screenGeo = new THREE.PlaneGeometry(SCREEN_W, SCREEN_H);
const labelGeo = new THREE.PlaneGeometry(SCREEN_W * 0.92, (SCREEN_W * 0.92 * 176) / 1024);
const bracketGeo = new THREE.BoxGeometry(0.5, 0.3, 0.3);
const dotGeo = new THREE.SphereGeometry(0.09, 16, 12);
const postMat = new THREE.MeshStandardMaterial({ color: '#c7ccd6', metalness: 0.9, roughness: 0.25 });

function Screen({ s, i, shots }: { s: RealSite; i: number; shots: Shots }) {
  const a = angleOf(i);
  const [x, z] = polar(R, a);
  const tex = useScreenTexture(s, shotUrl(shots, s.key));
  const label = useMemo(() => (typeof document === 'undefined' ? null : labelTexture(s)), [s]);
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    document.fonts.ready.then(() => {
      if (label) {
        // redraw once Heebo is in (the first draw may have used the fallback font)
        const fresh = labelTexture(s);
        (label.image as HTMLCanvasElement).getContext('2d')!.drawImage(fresh.image as HTMLCanvasElement, 0, 0);
        label.needsUpdate = true;
        fresh.dispose();
      }
      setFontsReady(true);
    });
    return () => label?.dispose();
  }, [label, s]);
  const hovered = useHall((h) => h.hovered === i);
  const selected = useHall((h) => h.selected === i);
  const st = useStatusStore((x) => getStatus(x.results, s.url));
  const frameMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.6, roughness: 0.35, emissive: new THREE.Color(s.color) }), [s.color]);
  frameMat.emissiveIntensity = selected ? 2.4 : hovered ? 1.4 : 0.35;
  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    useHall.setState({ hovered: i });
    document.body.style.cursor = 'pointer';
  };
  const out = () => {
    if (useHall.getState().hovered === i) useHall.setState({ hovered: null });
    document.body.style.cursor = '';
  };
  const y = screenY(i);
  return (
    <group position={[x, 0, z]} rotation={[0, a + Math.PI, 0]}>
      {/* a wall bracket */}
      <mesh geometry={bracketGeo} material={postMat} position={[0, y, -0.2]} />
      <group position={[0, y, 0]} scale={selected ? 1.06 : hovered ? 1.03 : 1}>
        <mesh geometry={frameGeo} material={frameMat} castShadow />
        <mesh
          geometry={screenGeo}
          position={[0, 0, 0.085]}
          onPointerOver={over}
          onPointerOut={out}
          onClick={(e) => {
            e.stopPropagation();
            selectScreen(i);
          }}
        >
          {/* keyed on the texture: a material that gains a map needs a new shader */}
          <meshBasicMaterial key={tex?.uuid ?? 'none'} map={tex} color={tex ? '#ffffff' : '#111827'} toneMapped={false} />
        </mesh>
        <mesh geometry={dotGeo} position={[SCREEN_W / 2 - 0.12, SCREEN_H / 2 + 0.02, 0.1]}>
          <meshBasicMaterial color={STATUS_COLOR[st.state]} toneMapped={false} />
        </mesh>
        {label && fontsReady && (
          <mesh geometry={labelGeo} position={[0, -SCREEN_H / 2 - 0.42, 0.05]}>
            <meshBasicMaterial map={label} transparent toneMapped={false} />
          </mesh>
        )}
      </group>
    </group>
  );
}

/* ───────────────────────── the room ───────────────────────── */

/** Coloured arcs on the floor in front of each tower's screens. */
function GroupArcs() {
  const arcs = useMemo(() => {
    const out: { start: number; len: number; color: string }[] = [];
    SCREENS.forEach((s, i) => {
      const last = out[out.length - 1];
      if (i > 0 && SCREENS[i - 1].groupId === s.groupId) last.len += 1;
      else out.push({ start: i, len: 1, color: s.color });
    });
    return out;
  }, []);
  const step = (Math.PI * 2) / COLS;
  return (
    <group rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
      {arcs.map((g, k) => (
        // after the -90° tilt, ring angle θ lands at (cos θ, -sin θ) in xz, so screen angle a is θ = a - π/2.
        // Two groups can share a column (one below, one above): alternate arcs sit on two radii.
        <mesh key={k}>
          <ringGeometry
            args={[R - 1.7 - (k % 2) * 0.45, R - 1.4 - (k % 2) * 0.45, 48, 1, Math.floor(g.start / 2) * step - Math.PI / 2 + 0.01, (Math.floor((g.start + g.len - 1) / 2) + 1 - Math.floor(g.start / 2)) * step - 0.02]}
          />
          <meshBasicMaterial color={g.color} toneMapped={false} transparent opacity={0.85} />
        </mesh>
      ))}
    </group>
  );
}

function Room({ low }: { low: boolean }) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[R + 1, 96]} />
        {low ? (
          <meshStandardMaterial color="#1a2234" metalness={0.2} roughness={0.35} />
        ) : (
          <MeshReflectorMaterial resolution={512} blur={[300, 80]} mixBlur={1} mixStrength={2.2} roughness={0.55} depthScale={0.6} minDepthThreshold={0.4} maxDepthThreshold={1.3} color="#1b2232" metalness={0.4} mirror={0.5} />
        )}
      </mesh>
      <GroupArcs />
      {/* the lane people walk on */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[LANE - 1.4, LANE + 1.4, 128]} />
        <meshStandardMaterial color="#2a3448" roughness={0.8} />
      </mesh>
      {/* the curved wall behind the screens, and a ring of light above them */}
      <mesh position={[0, 5, 0]}>
        <cylinderGeometry args={[R + 0.3, R + 0.3, 10, 128, 1, true]} />
        <meshStandardMaterial color="#1b2740" roughness={0.85} side={THREE.BackSide} />
      </mesh>
      <mesh position={[0, 7.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[R - 0.4, 0.07, 8, 256]} />
        <meshBasicMaterial color={[3, 3.2, 3.6]} toneMapped={false} />
      </mesh>
      <mesh position={[0, 9.8, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[LANE - 4, 0.05, 8, 192]} />
        <meshBasicMaterial color={[1.6, 2.4, 3.6]} toneMapped={false} />
      </mesh>
      {/* the information desk in the middle, where Jarvis stands */}
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.4, 2.6, 1, 64]} />
        <meshStandardMaterial color="#e5e7eb" metalness={0.15} roughness={0.3} />
      </mesh>
      <mesh position={[0, 1.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.1, 2.4, 64]} />
        <meshBasicMaterial color={[0.6, 1.6, 3]} toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ───────────────────────── people ───────────────────────── */

/** Everyone's position, so nobody walks through anybody. */
const CROWD = new Map<number, THREE.Vector3>();

interface Plan {
  pts: [number, number][];
  /** standing still until (s) */
  until: number;
  screen: number;
}

/** A visitor: walks the lane to a screen, looks at it for a while (nods, shakes their head), moves on. */
function Visitor({ seed, url }: { seed: number; url: string }) {
  const { scene, actions, gait } = useCharacter(url, seed);
  const play = useAnimSwitch(actions);
  const r = useMemo(() => rng(seed * 7919 + 3), [seed]);
  const pos = useMemo(() => {
    const a = r() * Math.PI * 2;
    const [x, z] = polar(LANE + (r() - 0.5) * 2, a);
    return new THREE.Vector3(x, 0, z);
  }, [r]);
  const plan = useRef<Plan>({ pts: [], until: 0, screen: Math.floor(r() * N) });
  const heading = useRef(r() * Math.PI * 2);
  const speed = useMemo(() => 1.05 + r() * 0.35, [r]);
  useEffect(() => {
    CROWD.set(seed, pos);
    return () => void CROWD.delete(seed);
  }, [seed, pos]);
  useFrame((st, dt) => {
    dt = Math.min(dt, 0.1);
    const p = plan.current;
    const t = st.clock.elapsedTime;
    if (!p.pts.length) {
      if (t < p.until) {
        // looking at the screen
        const want = angleOf(p.screen);
        heading.current = turn(heading.current, Math.atan2(Math.sin(want), Math.cos(want)), dt * 3);
        play('idle');
        if (r() < dt * 0.06) play(r() < 0.6 ? 'agree' : 'headShake');
      } else {
        // next screen: usually a few along, sometimes across the hall
        const next = r() < 0.15 ? Math.floor(r() * N) : (p.screen + (r() < 0.5 ? 1 : -1) * (1 + Math.floor(r() * 5)) + N) % N;
        p.pts = routeTo(pos.x, pos.z, next, r);
        p.screen = next;
      }
    } else {
      const [tx, tz] = p.pts[0];
      const dx = tx - pos.x;
      const dz = tz - pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.35) {
        p.pts.shift();
        if (!p.pts.length) p.until = t + 5 + r() * 9;
      } else {
        heading.current = turn(heading.current, Math.atan2(dx, dz), dt * 5);
        const v = speed;
        pos.x += Math.sin(heading.current) * v * dt;
        pos.z += Math.cos(heading.current) * v * dt;
        play('walk', 0.3, v / gait.walk);
      }
    }
    separate(seed, pos, dt);
    scene.position.copy(pos);
    scene.rotation.y = heading.current;
  });
  return <primitive object={scene} />;
}

function turn(a: number, b: number, k: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * Math.min(1, k);
}

function separate(id: number, pos: THREE.Vector3, dt: number) {
  for (const [k, o] of CROWD) {
    if (k === id) continue;
    const dx = pos.x - o.x;
    const dz = pos.z - o.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.01 && d < 0.75) {
      const push = ((0.75 - d) / d) * dt * 2.5;
      pos.x += dx * push;
      pos.z += dz * push;
    }
  }
  // stay off the desk and in front of the screens
  const rr = Math.hypot(pos.x, pos.z);
  if (rr < 3.2) pos.multiplyScalar(3.2 / rr);
  if (rr > R - 2.2) pos.multiplyScalar((R - 2.2) / rr);
}

/**
 * The guide: waits by the desk; when a site is chosen she walks (runs, when it is far) to its
 * screen, stands beside it facing you and nods.
 */
function Guide() {
  const { scene, actions, gait } = useCharacter(GUIDE, 4242);
  const play = useAnimSwitch(actions);
  const selected = useHall((h) => h.selected);
  const pos = useMemo(() => new THREE.Vector3(0, 0, 3.4), []);
  const heading = useRef(0);
  const pts = useRef<[number, number][]>([]);
  const arrived = useRef(true);
  const r = useMemo(() => rng(99), []);
  const ring = useRef<THREE.Mesh>(null);
  useEffect(() => {
    CROWD.set(-1, pos);
    return () => void CROWD.delete(-1);
  }, [pos]);
  useEffect(() => {
    arrived.current = false;
    if (selected === null) {
      const back = routeTo(pos.x, pos.z, Math.round((Math.atan2(pos.x, pos.z) / (Math.PI * 2)) * N + N) % N, r).slice(0, 1);
      pts.current = [...back, [0, 3.4]];
    } else pts.current = routeTo(pos.x, pos.z, selected, r, LOOK + 0.4, -1.9);
  }, [selected, pos, r]);
  useFrame((st, dt) => {
    dt = Math.min(dt, 0.1);
    if (pts.current.length) {
      const [tx, tz] = pts.current[0];
      const dx = tx - pos.x;
      const dz = tz - pos.z;
      const d = Math.hypot(dx, dz);
      const left = d + pts.current.slice(1).reduce((s, q, k, a) => s + Math.hypot(q[0] - (k ? a[k - 1][0] : tx), q[1] - (k ? a[k - 1][1] : tz)), 0);
      if (d < 0.3) pts.current.shift();
      else {
        const run = left > 12;
        const v = run ? 3.2 : 1.5;
        heading.current = turn(heading.current, Math.atan2(dx, dz), dt * 6);
        pos.x += Math.sin(heading.current) * v * dt;
        pos.z += Math.cos(heading.current) * v * dt;
        play(run ? 'run' : 'walk', 0.25, v / (run ? gait.run : gait.walk));
      }
    } else {
      // face the visitor: toward the middle of the hall
      heading.current = turn(heading.current, Math.atan2(-pos.x, -pos.z), dt * 4);
      play('idle');
      if (!arrived.current) {
        arrived.current = true;
        if (useHall.getState().selected !== null) play('agree');
      }
    }
    scene.position.copy(pos);
    scene.rotation.y = heading.current;
    if (ring.current) {
      ring.current.position.set(pos.x, 0.03, pos.z);
      (ring.current.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(st.clock.elapsedTime * 3) * 0.25;
    }
  });
  return (
    <>
      <primitive object={scene} />
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.45, 0.6, 48]} />
        <meshBasicMaterial color={[0.4, 1.4, 3]} toneMapped={false} transparent />
      </mesh>
    </>
  );
}

/** Jarvis, the robot at the desk: waves when you pick a site, gives a thumbs-up when you come back. */
/**
 * The live guide's video (LiveAvatar) on a big screen above the desk while a call is on: a real
 * person in the middle of the hall, turning slowly toward the camera.
 */
function LiveScreen() {
  const video = useLiveAvatar((s) => s.video);
  const tex = useMemo(() => {
    if (!video) return null;
    const t = new THREE.VideoTexture(video);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [video]);
  useEffect(() => () => tex?.dispose(), [tex]);
  const ref = useRef<THREE.Group>(null);
  useFrame((st, dt) => {
    if (!ref.current) return;
    const want = Math.atan2(st.camera.position.x, st.camera.position.z);
    ref.current.rotation.y = turn(ref.current.rotation.y, want, dt * 2);
  });
  if (!tex) return null;
  // the avatar's video is portrait-ish; the frame keeps it 3:4
  return (
    <group ref={ref} position={[0, 4.4, 0]}>
      <mesh>
        <boxGeometry args={[2.5, 3.25, 0.1]} />
        <meshStandardMaterial color="#0f172a" emissive="#fb7185" emissiveIntensity={1.2} />
      </mesh>
      <mesh position={[0, 0, 0.06]}>
        <planeGeometry args={[2.3, 3.05]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, -0.06]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[2.3, 3.05]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Jarvis() {
  const gltf = useGLTF(ROBOT, false, true);
  const scene = useMemo(() => {
    const s = cloneSkinned(gltf.scene) as THREE.Object3D;
    // the robot is about 4.5 units tall (quantized meshes make its bounding box unreliable): 1.3 m
    s.scale.setScalar(0.29);
    s.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        (o as THREE.Mesh).frustumCulled = false;
      }
    });
    return s;
  }, [gltf]);
  const { actions } = useAnimations(gltf.animations, scene);
  const selected = useHall((h) => h.selected);
  useEffect(() => {
    actions.Idle?.play();
  }, [actions]);
  useEffect(() => {
    const g = actions[selected === null ? 'ThumbsUp' : 'Wave'];
    if (!g) return;
    g.reset().setLoop(THREE.LoopOnce, 1).fadeIn(0.2).play();
    const t = setTimeout(() => g.fadeOut(0.4), 1800);
    return () => clearTimeout(t);
  }, [selected, actions]);
  const ref = useRef<THREE.Group>(null);
  useFrame((st, dt) => {
    if (!ref.current) return;
    const s = useHall.getState().selected;
    // turn toward the chosen screen, or toward the camera
    const want = s === null ? Math.atan2(st.camera.position.x, st.camera.position.z) : angleOf(s);
    ref.current.rotation.y = turn(ref.current.rotation.y, want, dt * 3);
  });
  return (
    <group ref={ref} position={[0, 1.02, 0]}>
      <primitive object={scene} />
    </group>
  );
}

/* ───────────────────────── camera ───────────────────────── */

const OVERVIEW = { pos: new THREE.Vector3(0, 5.5, R * 0.55), target: new THREE.Vector3(0, 3, -R * 0.5) };

function CameraFly() {
  const controls = useThree((s) => s.controls) as unknown as OrbitImpl | null;
  const camera = useThree((s) => s.camera);
  const selected = useHall((h) => h.selected);
  const close = useHall((h) => h.close);
  const fly = useRef<{ from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; k: number } | null>(null);
  useEffect(() => {
    if (!controls) return;
    let to: THREE.Vector3;
    let tTo: THREE.Vector3;
    if (selected === null) {
      to = OVERVIEW.pos.clone();
      tTo = OVERVIEW.target.clone();
    } else {
      const a = angleOf(selected);
      const y = screenY(selected);
      const back = close ? 4.4 : 9;
      const [x, z] = polar(R - back, a + (close ? 0 : 0.6) / R);
      to = new THREE.Vector3(x, close ? y : Math.max(3, y - 0.6), z);
      const [tx, tz] = polar(R, a);
      // aim a little low: the guide stands below the screen
      tTo = new THREE.Vector3(tx, close ? y : y - 0.9, tz);
    }
    fly.current = { from: camera.position.clone(), to, tFrom: controls.target.clone(), tTo, k: 0 };
    controls.autoRotate = false;
  }, [selected, close, controls, camera]);
  useFrame((_, dt) => {
    const f = fly.current;
    if (!f || !controls) return;
    f.k = Math.min(1, f.k + dt / 1.6);
    const e = f.k < 0.5 ? 4 * f.k ** 3 : 1 - (-2 * f.k + 2) ** 3 / 2;
    camera.position.lerpVectors(f.from, f.to, e);
    // a small lift mid-flight, so long flights pass over the people
    camera.position.y += Math.sin(Math.PI * e) * Math.min(8, f.from.distanceTo(f.to) * 0.15);
    controls.target.lerpVectors(f.tFrom, f.tTo, e);
    controls.update();
    if (f.k >= 1) {
      fly.current = null;
      controls.autoRotate = useHall.getState().selected === null;
    }
  });
  return null;
}

/* ───────────────────────── scene ───────────────────────── */

export default function HallScene({ shots, low }: { shots: Shots; low: boolean }) {
  const visitors = useMemo(() => Array.from({ length: low ? 6 : 14 }, (_, k) => ({ seed: 11 + k * 17, url: humanFor(k) })), [low]);
  return (
    <Canvas
      shadows={!low}
      dpr={[1, low ? 1.5 : 2]}
      camera={{ position: OVERVIEW.pos.toArray(), fov: 50, near: 0.1, far: 400 }}
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      onPointerMissed={() => useHall.setState({ hovered: null })}
      onCreated={({ gl, scene, camera, get }) => {
        gl.toneMapping = THREE.NoToneMapping;
        if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __scene: scene, __cam: camera, __hall: useHall, __get: get });
      }}
    >
      <color attach="background" args={['#070b16']} />
      <fog attach="fog" args={['#070b16', R * 1.2, R * 2.6]} />
      <ambientLight intensity={0.6} />
      <hemisphereLight args={['#dbe8ff', '#2a3040', 1.1]} />
      <directionalLight
        position={[12, 30, 8]}
        intensity={1.6}
        castShadow={!low}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-R - 4}
        shadow-camera-right={R + 4}
        shadow-camera-top={R + 4}
        shadow-camera-bottom={-R - 4}
        shadow-bias={-0.0004}
      />
      <pointLight position={[0, 6, 0]} intensity={60} distance={30} color="#9cc8ff" />
      <Environment files={asset('/hdr/city.exr')} environmentIntensity={0.6} />
      <Room low={low} />
      {SCREENS.map((s, i) => (
        <Screen key={s.key} s={s} i={i} shots={shots} />
      ))}
      <Suspense fallback={null}>
        {visitors.map((v) => (
          <Visitor key={v.seed} seed={v.seed} url={v.url} />
        ))}
        <Guide />
        <Jarvis />
        <LiveScreen />
      </Suspense>
      <OrbitControls makeDefault autoRotate autoRotateSpeed={0.25} enableDamping maxPolarAngle={Math.PI * 0.47} minDistance={3} maxDistance={R * 1.4} target={OVERVIEW.target.toArray()} />
      <CameraFly />
      <Effects low={low} />
    </Canvas>
  );
}

useGLTF.preload(ROBOT, false, true);
