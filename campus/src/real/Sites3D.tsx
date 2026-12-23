'use client';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import type { MapControls as MapControlsImpl } from 'three-stdlib';
import { getStatus, STATUS_COLOR, useStatusStore } from '@/lib/status';
import { streetSpot, type City } from './geometry';
import { linksOf, selectSite, siteByKey, useLinks, useNav, type Host } from './sites';

const glow = (hex: string, k: number) => new THREE.Color(hex).multiplyScalar(k);

function StatusDot({ url }: { url: string }) {
  const st = useStatusStore((s) => getStatus(s.results, url));
  return <span className="inline-block size-2 shrink-0 rounded-full ring-1 ring-black/40" style={{ background: STATUS_COLOR[st.state] }} />;
}

/** The building's real outline: ground ring, roof ring and corner edges, glowing in the site's colour. */
function Outline({ ring, h, color, on }: { ring: number[]; h: number; color: string; on: boolean }) {
  const segs = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const n = ring.length / 2;
    const step = Math.max(1, Math.floor(n / 24));
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a = [ring[i * 2], ring[i * 2 + 1]];
      const b = [ring[j * 2], ring[j * 2 + 1]];
      pts.push(new THREE.Vector3(a[0], h + 0.4, a[1]), new THREE.Vector3(b[0], h + 0.4, b[1]));
      pts.push(new THREE.Vector3(a[0], 0.35, a[1]), new THREE.Vector3(b[0], 0.35, b[1]));
      if (i % step === 0) pts.push(new THREE.Vector3(a[0], 0.35, a[1]), new THREE.Vector3(a[0], h + 0.4, a[1]));
    }
    return pts;
  }, [ring, h]);
  return <Line points={segs} segments color={glow(color, on ? 3.2 : 1.7)} lineWidth={on ? 3.2 : 2} toneMapped={false} transparent opacity={on ? 1 : 0.9} />;
}

/** The building's footprint (with its courtyards) as an invisible solid: the click and hover target. */
function HitShape({ ring, holes, h, onKey }: { ring: number[]; holes?: number[][]; h: number; onKey: string }) {
  const geo = useMemo(() => {
    const pts = (r: number[]) => {
      const out: THREE.Vector2[] = [];
      for (let i = 0; i < r.length; i += 2) out.push(new THREE.Vector2(r[i], -r[i + 1]));
      return out;
    };
    const shape = new THREE.Shape(pts(ring));
    for (const hole of holes ?? []) shape.holes.push(new THREE.Path(pts(hole)));
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: h + 1,
      bevelEnabled: false,
    });
    g.rotateX(-Math.PI / 2); // shape x/y -> world x/-z, extrusion up
    return g;
  }, [ring, holes, h]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh
      geometry={geo}
      onClick={(e) => {
        e.stopPropagation();
        selectSite(onKey);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        useNav.setState({ hovered: onKey });
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        if (useNav.getState().hovered === onKey) useNav.setState({ hovered: null });
        document.body.style.cursor = '';
      }}
    >
      <meshBasicMaterial visible={false} side={THREE.DoubleSide} />
    </mesh>
  );
}

/**
 * Every site of the area, impossible to miss: its real building outlined in light, a soft beam
 * rising from the roof and a glow on the ground (the name signs are a DOM layer: SiteSigns).
 */
export function SiteMarkers({ hosts }: { hosts: Map<string, Host> }) {
  const selected = useNav((s) => s.selected);
  const hovered = useNav((s) => s.hovered);
  const street = useNav((s) => s.street);
  return (
    <>
      {[...hosts].map(([key, h]) => {
        const s = siteByKey.get(key)!;
        const on = selected === key;
        const hot = on || hovered === key;
        const r = Math.sqrt(h.area / Math.PI);
        // a huge building (Apple Park's ring) gets a beam on its roof line, not in its courtyard
        const bx = h.ring && r > 120 ? h.ring[0] : h.at[0];
        const bz = h.ring && r > 120 ? h.ring[1] : h.at[1];
        return (
          <group key={key}>
            {h.ring && <Outline ring={h.ring} h={h.h} color={s.color} on={hot} />}
            {h.ring && <HitShape ring={h.ring} holes={h.holes} h={h.h} onKey={key} />}
            {r < 120 && (
              <mesh position={[h.at[0], 0.3, h.at[1]]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
                <ringGeometry args={[r * 1.05, r * 1.05 + (on ? 9 : 5), 48]} />
                <meshBasicMaterial color={glow(s.color, on ? 2.2 : 1.3)} toneMapped={false} transparent opacity={on ? 0.75 : 0.45} depthWrite={false} />
              </mesh>
            )}
            {!street && (
              <mesh position={[bx, h.h + 45, bz]} raycast={() => null}>
                <cylinderGeometry args={[on ? 2.2 : 1.3, on ? 2.2 : 1.3, 90, 10, 1, true]} />
                <meshBasicMaterial
                  color={glow(s.color, 1.5)}
                  toneMapped={false}
                  transparent
                  opacity={on ? 0.5 : 0.28}
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                />
              </mesh>
            )}
          </group>
        );
      })}
    </>
  );
}

/** Where each site's sign stands in 3D (above the roof; on the roof line for a huge building). */
export function signAnchor(h: Host, street: boolean): [number, number, number] {
  const r = Math.sqrt(h.area / Math.PI);
  const big = h.ring && r > 120;
  return [big ? h.ring![0] : h.at[0], h.h + (street ? 6 : 14), big ? h.ring![1] : h.at[1]];
}

/** Sign elements by site key; SignProjector moves them every frame. */
export const signEls = new Map<string, HTMLElement>();

/** Projects every sign onto the screen each frame (hidden behind the camera; nearer on top). */
export function SignProjector({ hosts }: { hosts: Map<string, Host> }) {
  const street = useNav((s) => s.street);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    for (const [key, h] of hosts) {
      const el = signEls.get(key);
      if (!el) continue;
      const [x, y, z] = signAnchor(h, street);
      v.set(x, y, z);
      const d = camera.position.distanceTo(v);
      v.project(camera);
      if (v.z > 1 || Math.abs(v.x) > 1.3 || Math.abs(v.y) > 1.3) {
        el.style.visibility = 'hidden';
        continue;
      }
      el.style.visibility = 'visible';
      el.style.transform = `translate3d(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px, 0) translate(-50%, -100%)`;
      if (!el.dataset.on) el.style.zIndex = String(Math.max(1, 20 - Math.floor(d / 150)));
    }
  });
  return null;
}

/** The always-visible name sign of every site: colour, name, live status; tower and floor when close or hovered. */
export function SiteSigns({ hosts }: { hosts: Map<string, Host> }) {
  const selected = useNav((s) => s.selected);
  const hovered = useNav((s) => s.hovered);
  const close = useNav((s) => s.close);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {[...hosts.keys()].map((key) => {
        const s = siteByKey.get(key)!;
        const on = selected === key;
        const hot = on || hovered === key;
        return (
          <div
            key={key}
            ref={(el) => {
              if (el) signEls.set(key, el);
              else signEls.delete(key);
            }}
            data-on={on ? '1' : undefined}
            className="absolute left-0 top-0 will-change-transform"
            style={{
              visibility: 'hidden',
              zIndex: on ? 40 : hot ? 30 : undefined,
            }}
          >
            <button
              onClick={() => selectSite(key)}
              onPointerEnter={() => useNav.setState({ hovered: key })}
              onPointerLeave={() => useNav.getState().hovered === key && useNav.setState({ hovered: null })}
              dir="rtl"
              data-site={key}
              className="pointer-events-auto flex max-w-[15rem] items-center gap-1.5 whitespace-nowrap rounded-lg border-2 px-2 py-1 text-start font-bold shadow-[0_4px_14px_rgba(0,0,0,0.45)] transition-transform"
              style={{
                background: on ? s.color : 'rgba(10,14,26,0.88)',
                borderColor: s.color,
                color: on ? '#020617' : '#fff',
                transform: hot ? 'scale(1.12)' : undefined,
              }}
            >
              <StatusDot url={s.url} />
              <span className="min-w-0">
                <span className={'block truncate ' + (on ? 'text-sm' : 'text-xs')}>{s.name}</span>
                {(close || hot) && (
                  <span className="block truncate text-[10px] font-normal opacity-80">
                    {s.group} · {s.place}
                  </span>
                )}
              </span>
            </button>
            {/* the sign's foot: a short stem down to the building */}
            <span className="mx-auto block h-3 w-0.5" style={{ background: s.color }} />
          </div>
        );
      })}
    </div>
  );
}

interface Arc {
  from: string;
  to: string;
  curve: THREE.QuadraticBezierCurve3;
  pts: THREE.Vector3[];
}

/**
 * The links between the sites (who links to whom, read from the live pages): an arc between the
 * two buildings with light flowing from the linking site to the linked one. The chosen site's
 * links are bright; the rest stay faint.
 */
export function LinkArcs({ hosts }: { hosts: Map<string, Host> }) {
  const data = useLinks((s) => s.data);
  const selected = useNav((s) => s.selected);
  const street = useNav((s) => s.street);
  const arcs = useMemo(() => {
    const out: Arc[] = [];
    for (const [a, b] of data?.edges ?? []) {
      const A = hosts.get(a);
      const B = hosts.get(b);
      if (!A || !B || a === b) continue;
      const p0 = new THREE.Vector3(A.at[0], A.h + 2, A.at[1]);
      const p2 = new THREE.Vector3(B.at[0], B.h + 2, B.at[1]);
      const d = p0.distanceTo(p2);
      const mid = p0.clone().add(p2).multiplyScalar(0.5);
      mid.y = Math.max(A.h, B.h) + 30 + d * 0.32;
      const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
      out.push({ from: a, to: b, curve, pts: curve.getPoints(40) });
    }
    return out;
  }, [data, hosts]);

  const PER = 4;
  const dots = useMemo(() => {
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1.6, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), Math.max(1, arcs.length * PER));
    im.frustumCulled = false;
    const c = new THREE.Color();
    arcs.forEach((a, i) => {
      c.set(siteByKey.get(a.from)!.color).multiplyScalar(2.4);
      for (let k = 0; k < PER; k++) im.setColorAt(i * PER + k, c);
    });
    im.count = arcs.length * PER;
    return im;
  }, [arcs]);
  useEffect(() => () => (dots.geometry.dispose(), dots.dispose()), [dots]);

  const m = useRef(new THREE.Matrix4());
  const v = useRef(new THREE.Vector3());
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    arcs.forEach((a, i) => {
      const lit = !selected || a.from === selected || a.to === selected;
      const s = lit ? (selected ? 1.5 : 1) : 0.0001;
      for (let k = 0; k < PER; k++) {
        a.curve.getPoint((t * 0.18 + k / PER + i * 0.137) % 1, v.current);
        m.current.makeScale(s, s, s).setPosition(v.current);
        dots.setMatrixAt(i * PER + k, m.current);
      }
    });
    dots.instanceMatrix.needsUpdate = true;
  });

  if (street || !arcs.length) return null;
  return (
    <group>
      {arcs.map((a) => {
        const lit = selected && (a.from === selected || a.to === selected);
        const dim = selected && !lit;
        return (
          <Line
            key={a.from + '>' + a.to}
            points={a.pts}
            color={glow(siteByKey.get(a.from)!.color, lit ? 2.6 : 1.2)}
            lineWidth={lit ? 3 : 1.4}
            transparent
            opacity={dim ? 0.12 : lit ? 1 : 0.55}
            toneMapped={false}
            depthWrite={false}
          />
        );
      })}
      <primitive object={dots} />
    </group>
  );
}

/** Number of links (both ways) for a site; used by the card. */
export function useLinkCount(key: string | null) {
  const data = useLinks((s) => s.data);
  return useMemo(() => (key ? linksOf(key, data) : { out: [], inn: [] }), [key, data]);
}

export const OVERVIEW = {
  pos: new THREE.Vector3(-650, 520, 760),
  target: new THREE.Vector3(0, 0, 0),
};

/**
 * Flies the camera: to the chosen site (~260 m away, from the current side), down to the street
 * in front of it (street view), or back to the area overview. Any drag or zoom takes over at once.
 */
export function CameraFly({ hosts, city }: { hosts: Map<string, Host>; city: City }) {
  const controls = useThree((s) => s.controls) as unknown as MapControlsImpl | null;
  const camera = useThree((s) => s.camera);
  const selected = useNav((s) => s.selected);
  const home = useNav((s) => s.home);
  const street = useNav((s) => s.street);
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  useEffect(() => {
    if (!controls) return;
    const stop = () => (goal.current = null);
    controls.addEventListener('start', stop);
    return () => controls.removeEventListener('start', stop);
  }, [controls]);

  // at street level the viewer may look up at the buildings and come close
  useEffect(() => {
    if (!controls) return;
    controls.maxPolarAngle = street ? 1.9 : 1.45;
    controls.minDistance = street ? 2 : 40;
  }, [controls, street]);

  useEffect(() => {
    const h = selected ? hosts.get(selected) : null;
    if (h && controls && street) {
      const spot = streetSpot(city, h);
      const target = new THREE.Vector3(spot.look[0], Math.min(h.h * 0.5, 14), spot.look[1]);
      goal.current = {
        pos: new THREE.Vector3(spot.at[0], 1.7, spot.at[1]),
        target,
      };
    } else if (h && controls) {
      const target = new THREE.Vector3(h.at[0], h.h * 0.6, h.at[1]);
      const dir = camera.position.clone().sub(controls.target).setY(0);
      if (dir.lengthSq() < 1) dir.set(-0.6, 0, 0.8);
      dir.normalize().multiplyScalar(210).setY(170);
      goal.current = { pos: target.clone().add(dir), target };
    } else if (!selected) {
      goal.current = {
        pos: OVERVIEW.pos.clone(),
        target: OVERVIEW.target.clone(),
      };
    }
  }, [selected, home, hosts, controls, camera, street, city]);

  useFrame((_, dt) => {
    const g = goal.current;
    if (!g || !controls) return;
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 2.6);
    camera.position.lerp(g.pos, k);
    controls.target.lerp(g.target, k);
    controls.update();
    if (camera.position.distanceTo(g.pos) < 0.3 && controls.target.distanceTo(g.target) < 0.3) goal.current = null;
  });

  // fuller signs once the camera is within ~1 km
  useFrame(() => {
    if (!controls) return;
    const close = camera.position.distanceTo(controls.target) < 950;
    if (close !== useNav.getState().close) useNav.setState({ close });
  });
  return null;
}
