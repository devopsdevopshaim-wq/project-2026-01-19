'use client';
import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import * as THREE from 'three';
import { useJarvis, type Mood } from '@/store/useJarvis';
import type { Visual } from '@/lib/jarvis/brain';
import { fmtPct, fmtPrice, type Market, type Quote, type Stats } from '@/lib/jarvis/market';
import type { JMail } from '@/lib/jarvis/mail';
import { periodName, shortName, type Fund, type FundQuery } from '@/lib/jarvis/funds';
import type { SiteInfo } from '@/lib/jarvis/sites';

const UP = new THREE.Color('#34d399');
const DOWN = new THREE.Color('#fb7185');
const CYAN = new THREE.Color('#38bdf8');
const MOOD: Record<Mood, THREE.Color> = {
  idle: new THREE.Color('#38bdf8'),
  listening: new THREE.Color('#f472b6'),
  thinking: new THREE.Color('#fbbf24'),
  speaking: new THREE.Color('#67e8f9'),
};

const tag = 'pointer-events-none select-none whitespace-nowrap text-center font-bold leading-tight [text-shadow:0_0_6px_#000,0_0_12px_#000]';

/** The arc-reactor core: it glows, spins and breathes with Jarvis's mood and voice. */
function Orb({ scale = 1, color }: { scale?: number; color?: string }) {
  const g = useRef<THREE.Group>(null);
  const core = useRef<THREE.MeshBasicMaterial>(null);
  const rings = useRef<THREE.Mesh[]>([]);
  const pulse = useRef(0);
  const lastBeat = useRef(0);
  const tint = useMemo(() => new THREE.Color(), []);
  useFrame((_, dt) => {
    const { mood, beat } = useJarvis.getState();
    if (beat !== lastBeat.current) {
      lastBeat.current = beat;
      pulse.current = 1;
    }
    pulse.current = Math.max(0, pulse.current - dt * 3);
    const speed = mood === 'thinking' ? 3.5 : mood === 'listening' ? 1.8 : 0.6;
    const t = performance.now() / 1000;
    const breathe = mood === 'listening' ? 1 + Math.sin(t * 6) * 0.08 : 1 + Math.sin(t * 1.6) * 0.03;
    if (g.current) g.current.scale.setScalar(scale * (breathe + pulse.current * 0.18));
    rings.current.forEach((r, i) => {
      if (!r) return;
      r.rotation.x += dt * speed * (0.3 + i * 0.25);
      r.rotation.y += dt * speed * (0.5 - i * 0.15);
    });
    tint.copy(color ? new THREE.Color(color) : MOOD[mood]);
    if (core.current) core.current.color.lerp(tint.clone().multiplyScalar(1.6), Math.min(1, dt * 4));
    rings.current.forEach((r) => r && (r.material as THREE.MeshBasicMaterial).color.lerp(tint, Math.min(1, dt * 4)));
  });
  return (
    <group ref={g}>
      <mesh>
        <sphereGeometry args={[0.42, 32, 32]} />
        <meshBasicMaterial ref={core} color="#7dd3fc" toneMapped={false} />
      </mesh>
      <mesh>
        <icosahedronGeometry args={[0.7, 1]} />
        <meshBasicMaterial color="#38bdf8" wireframe transparent opacity={0.35} toneMapped={false} />
      </mesh>
      {[1.0, 1.25, 1.5].map((r, i) => (
        <mesh key={r} ref={(m) => void (m && (rings.current[i] = m))} rotation={[i, i * 0.7, 0]}>
          <torusGeometry args={[r, 0.012 + i * 0.004, 8, 96]} />
          <meshBasicMaterial color="#38bdf8" toneMapped={false} transparent opacity={0.85} />
        </mesh>
      ))}
    </group>
  );
}

function Dust() {
  const pts = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const p = new Float32Array(600 * 3);
    for (let i = 0; i < 600; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(3 + Math.random() * 6);
      p.set([v.x, v.y * 0.6, v.z], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    return g;
  }, []);
  useFrame((_, dt) => pts.current && (pts.current.rotation.y += dt * 0.03));
  return (
    <points ref={pts} geometry={geo}>
      <pointsMaterial size={0.03} color="#7dd3fc" transparent opacity={0.6} />
    </points>
  );
}

/** A ring of bars around the core: one per share, height and colour by today's move. */
function MarketRing({ m }: { m: Market }) {
  const g = useRef<THREE.Group>(null);
  const grow = useRef(0);
  useFrame((_, dt) => {
    grow.current = Math.min(1, grow.current + dt * 1.2);
    if (g.current) {
      g.current.rotation.y += dt * 0.12;
      g.current.scale.y = 1 - Math.pow(1 - grow.current, 3);
    }
  });
  const stocks = m.stocks;
  const R = 2.9;
  return (
    <>
      <group ref={g}>
        {stocks.map((s, i) => {
          const a = (i / stocks.length) * Math.PI * 2;
          const pct = s.changePct ?? 0;
          const h = Math.min(2.6, Math.max(0.06, Math.abs(pct) * 0.7));
          const c = pct >= 0 ? UP : DOWN;
          return (
            <group key={s.sym} position={[Math.cos(a) * R, 0, Math.sin(a) * R]}>
              <mesh position={[0, pct >= 0 ? h / 2 : -h / 2, 0]}>
                <boxGeometry args={[0.22, h, 0.22]} />
                <meshBasicMaterial color={c.clone().multiplyScalar(1.3)} toneMapped={false} transparent opacity={0.9} />
              </mesh>
              <Html position={[0, pct >= 0 ? h + 0.25 : -h - 0.25, 0]} center zIndexRange={[20, 0]}>
                <div dir="rtl" className={tag} style={{ fontSize: 10, color: pct >= 0 ? '#a7f3d0' : '#fecdd3' }}>
                  {s.name}
                  <br />
                  {fmtPct(s.changePct)}
                </div>
              </Html>
            </group>
          );
        })}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[R - 0.02, R + 0.02, 128]} />
          <meshBasicMaterial color={CYAN} toneMapped={false} transparent opacity={0.5} side={THREE.DoubleSide} />
        </mesh>
      </group>
      <Html position={[0, 2.35, 0]} center zIndexRange={[30, 0]}>
        <div dir="rtl" className={tag} style={{ fontSize: 13, color: '#e0f2fe' }}>
          {[...m.indices, ...m.fx.slice(0, 1)].map((q) => (
            <span key={q.sym} className="mx-2 inline-block">
              {q.name} {fmtPrice(q)} <span style={{ color: (q.changePct ?? 0) >= 0 ? '#6ee7b7' : '#fda4af' }}>{fmtPct(q.changePct)}</span>
            </span>
          ))}
        </div>
      </Html>
    </>
  );
}

/** Six months of closes as a glowing tube, with the last price at its tip. */
function StockLine({ q }: { q: Quote }) {
  const { geo, tip, lo, hi, color } = useMemo(() => {
    const c = q.closes.length > 1 ? q.closes : [q.price, q.price];
    const min = Math.min(...c);
    const max = Math.max(...c);
    const span = max - min || 1;
    const pts = c.map((v, i) => new THREE.Vector3(-3.4 + (i / (c.length - 1)) * 6.8, -1.3 + ((v - min) / span) * 2.6, 0));
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, Math.min(400, pts.length * 3), 0.035, 8, false);
    const up = c[c.length - 1] >= c[0];
    return {
      geo,
      tip: pts[pts.length - 1],
      lo: pts[c.indexOf(min)],
      hi: pts[c.indexOf(max)],
      color: up ? UP : DOWN,
    };
  }, [q]);
  const draw = useRef(0);
  const mesh = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    draw.current = Math.min(1, draw.current + dt * 0.7);
    if (mesh.current) mesh.current.geometry.setDrawRange(0, Math.floor(geo.index!.count * (1 - Math.pow(1 - draw.current, 2))));
  });
  const days = q.days.length ? Math.round((q.days[q.days.length - 1] - q.days[0]) / 86400000 / 30) : 0;
  return (
    <group>
      <mesh ref={mesh} geometry={geo}>
        <meshBasicMaterial color={color.clone().multiplyScalar(1.4)} toneMapped={false} />
      </mesh>
      <gridHelper args={[7, 14, '#0ea5e9', '#0c4a6e']} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.2]} />
      <mesh position={tip}>
        <sphereGeometry args={[0.09, 16, 16]} />
        <meshBasicMaterial color={color.clone().multiplyScalar(2)} toneMapped={false} />
      </mesh>
      <Html position={[0, 2.0, 0]} center zIndexRange={[30, 0]}>
        <div dir="rtl" className={tag} style={{ fontSize: 15, color: '#f0f9ff' }}>
          {q.name} · {fmtPrice(q)} <span style={{ color: (q.changePct ?? 0) >= 0 ? '#6ee7b7' : '#fda4af' }}>{fmtPct(q.changePct)}</span>
          <div style={{ fontSize: 10, fontWeight: 500, color: '#bae6fd' }}>
            שבוע {fmtPct(q.ch5)} · חודש {fmtPct(q.ch20)} · {days || 6} חודשים {fmtPct(q.ch60 != null ? ((q.price - q.closes[0]) / q.closes[0]) * 100 : null)}
          </div>
        </div>
      </Html>
      <Html position={[hi.x, hi.y + 0.25, 0]} center zIndexRange={[20, 0]}>
        <div dir="rtl" className={tag} style={{ fontSize: 10, color: '#a7f3d0' }}>שיא {fmtPrice({ ...q, price: Math.max(...q.closes) })}</div>
      </Html>
      <Html position={[lo.x, lo.y - 0.25, 0]} center zIndexRange={[20, 0]}>
        <div dir="rtl" className={tag} style={{ fontSize: 10, color: '#fecdd3' }}>שפל {fmtPrice({ ...q, price: Math.min(...q.closes) })}</div>
      </Html>
    </group>
  );
}

/** Mail as holographic cards floating in an arc; unread ones glow. */
function MailCards({ mails, title }: { mails: JMail[]; title: string }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const t = performance.now() / 1000;
    g.current?.children.forEach((c, i) => (c.position.y = c.userData.y + Math.sin(t * 1.2 + i) * 0.06));
  });
  const shown = mails.slice(0, 8);
  return (
    <>
      <group ref={g} scale={shown.length > 4 ? 1.25 : 1.5} position={[0, -0.15, 0]}>
        {shown.map((m, i) => {
          const cols = shown.length <= 2 ? shown.length : Math.ceil(shown.length / 2);
          const rows = Math.ceil(shown.length / cols);
          const c = i % cols;
          const r = Math.floor(i / cols);
          const x = (c - (cols - 1) / 2) * 1.95;
          const y = rows === 1 ? 0.3 : 0.85 - r * 1.15;
          const z = 1.4 - Math.abs(x) * 0.25;
          const a = x * 0.14;
          return (
            <group key={m.id} position={[x, y, z]} rotation={[0, -a, 0]} userData={{ y }}>
              <mesh>
                <planeGeometry args={[1.75, 0.98]} />
                <meshBasicMaterial color={m.unread ? '#0ea5e9' : '#334155'} transparent opacity={m.unread ? 0.28 : 0.18} side={THREE.DoubleSide} toneMapped={false} />
              </mesh>
              <lineSegments>
                <edgesGeometry args={[new THREE.PlaneGeometry(1.75, 0.98)]} />
                <lineBasicMaterial color={m.unread ? '#7dd3fc' : '#64748b'} toneMapped={false} />
              </lineSegments>
              <Html center transform distanceFactor={7.5} zIndexRange={[20, 0]}>
                <div className="pointer-events-none w-[108px] select-none text-right leading-snug" dir="rtl">
                  <div className="truncate text-[11px] font-bold text-sky-100">{m.from}</div>
                  <div className="line-clamp-2 text-[10px] text-slate-200">{m.subject}</div>
                  <div className="text-[9px] text-slate-400">{new Date(m.date).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
                </div>
              </Html>
            </group>
          );
        })}
      </group>
      <Html position={[0, 2.25, 0]} center zIndexRange={[30, 0]}>
        <div dir="rtl" className={tag} style={{ fontSize: 14, color: '#e0f2fe' }}>
          {title}
        </div>
      </Html>
    </>
  );
}

const LOW_RISK = new THREE.Color('#38bdf8');
const HIGH_RISK = new THREE.Color('#f59e0b');
const riskColor = (stocks: number | null) => LOW_RISK.clone().lerp(HIGH_RISK, Math.min(1, Math.max(0, (stocks ?? 30) / 100)));
const VAL: Record<FundQuery['sort'], (f: Fund) => number | null> = {
  y5: (f) => f.y5,
  y3: (f) => f.y3,
  ytd: (f) => f.ytd,
  fee: (f) => f.fee,
  sharpe: (f) => f.sharpe,
  assets: (f) => f.assets / 1000,
};
const fmtVal = (sort: FundQuery['sort'], x: number | null) =>
  x == null ? '—' : sort === 'assets' ? `${x.toFixed(1)} מיליארד` : sort === 'sharpe' ? x.toFixed(2) : `${x.toFixed(sort === 'fee' ? 2 : 1)}%`;

/** Funds as glowing towers in an arc: height by the chosen measure, colour by how much is in shares. */
function FundsPodium({ funds, sort, title }: { funds: Fund[]; sort: FundQuery['sort']; title: string }) {
  const g = useRef<THREE.Group>(null);
  const grow = useRef(0);
  useFrame((_, dt) => {
    grow.current = Math.min(1, grow.current + dt * 1.1);
    g.current?.children.forEach((c, i) => {
      const k = Math.min(1, Math.max(0, grow.current * 1.6 - i * 0.08));
      c.scale.y = 1 - Math.pow(1 - k, 3) || 0.001;
    });
  });
  const vals = funds.map((f) => Math.max(0, VAL[sort](f) ?? 0));
  const max = Math.max(...vals, 0.0001);
  const n = funds.length;
  return (
    <>
      <group ref={g} position={[0, -0.9, 0]}>
        {funds.map((f, i) => {
          const x = (i - (n - 1) / 2) * (6.6 / Math.max(n, 4));
          const z = -Math.abs(x) * 0.35;
          const h = 0.25 + (vals[i] / max) * 2.1;
          const c = riskColor(f.stocks);
          return (
            <group key={f.id} position={[x, 0, z]}>
              <mesh position={[0, h / 2, 0]}>
                <cylinderGeometry args={[0.2, 0.24, h, 6]} />
                <meshBasicMaterial color={c.clone().multiplyScalar(0.8)} toneMapped={false} transparent opacity={0.9} />
              </mesh>
              <mesh position={[0, h, 0]}>
                <sphereGeometry args={[0.09, 12, 12]} />
                <meshBasicMaterial color={c.clone().multiplyScalar(2)} toneMapped={false} />
              </mesh>
              <Html position={[0, h + 0.32, 0]} center zIndexRange={[20, 0]}>
                <div dir="rtl" className={tag} style={{ fontSize: 11, color: '#f8fafc' }}>
                  {fmtVal(sort, VAL[sort](f))}
                </div>
              </Html>
              <Html position={[0, i % 2 ? -0.75 : -0.3, 0]} center zIndexRange={[20, 0]}>
                <div dir="rtl" className={tag} style={{ fontSize: 9, width: 96, whiteSpace: 'normal', color: '#cbd5e1' }}>
                  {i + 1}. {shortName(f)}
                </div>
              </Html>
            </group>
          );
        })}
      </group>
      <Html position={[0, 2.25, 0]} center zIndexRange={[30, 0]}>
        <div dir="rtl" className={tag} style={{ fontSize: 12, color: '#e0f2fe', whiteSpace: 'normal', width: 380 }}>
          {title}
          <div style={{ fontSize: 9, fontWeight: 500, color: '#94a3b8' }}>
            צבע: <span style={{ color: '#7dd3fc' }}>מעט מניות</span> ← → <span style={{ color: '#fbbf24' }}>הרבה מניות</span>
          </div>
        </div>
      </Html>
    </>
  );
}

/** One fund: its last 12 monthly returns as bars, with its key numbers above. */
function FundBars({ f }: { f: Fund }) {
  const g = useRef<THREE.Group>(null);
  const grow = useRef(0);
  useFrame((_, dt) => {
    grow.current = Math.min(1, grow.current + dt * 1.2);
    if (g.current) g.current.scale.y = 1 - Math.pow(1 - grow.current, 3) || 0.001;
  });
  const months = f.monthly.filter(([, v]) => v != null) as [number, number][];
  const max = Math.max(...months.map(([, v]) => Math.abs(v)), 0.5);
  return (
    <>
      <group ref={g} position={[0, -0.3, 0]}>
        {months.map(([p, v], i) => {
          const x = (i - (months.length - 1) / 2) * 0.55;
          const h = Math.max(0.04, (Math.abs(v) / max) * 1.4);
          const c = v >= 0 ? UP : DOWN;
          return (
            <group key={p} position={[x, 0, 0]}>
              <mesh position={[0, v >= 0 ? h / 2 : -h / 2, 0]}>
                <boxGeometry args={[0.34, h, 0.34]} />
                <meshBasicMaterial color={c.clone().multiplyScalar(1.3)} toneMapped={false} transparent opacity={0.9} />
              </mesh>
              <Html position={[0, v >= 0 ? h + 0.18 : -h - 0.18, 0]} center zIndexRange={[20, 0]}>
                <div dir="rtl" className={tag} style={{ fontSize: 9, color: v >= 0 ? '#a7f3d0' : '#fecdd3' }}>
                  {v.toFixed(1)}
                </div>
              </Html>
              <Html position={[0, -1.75, 0]} center zIndexRange={[20, 0]}>
                <div dir="rtl" className={tag} style={{ fontSize: 8, color: '#94a3b8' }}>
                  {periodName(p).split(' ')[0].slice(0, 3)}
                </div>
              </Html>
            </group>
          );
        })}
        <mesh>
          <boxGeometry args={[months.length * 0.55 + 0.2, 0.01, 0.5]} />
          <meshBasicMaterial color={CYAN} toneMapped={false} transparent opacity={0.6} />
        </mesh>
      </group>
      <Html position={[0, 2.15, 0]} center zIndexRange={[30, 0]}>
        <div dir="rtl" className={tag} style={{ fontSize: 13, color: '#f0f9ff', whiteSpace: 'normal', width: 400 }}>
          {f.name}
          <div style={{ fontSize: 10, fontWeight: 500, color: '#bae6fd' }}>
            {f.y5 != null ? `5 שנים ${f.y5.toFixed(1)}% לשנה` : f.y3 != null ? `3 שנים ${f.y3.toFixed(1)}% לשנה` : ''} · מתחילת השנה {f.ytd?.toFixed(1) ?? '—'}% · דמי ניהול {f.fee ?? '—'}% · מניות {f.stocks ?? '—'}%
          </div>
          <div style={{ fontSize: 9, fontWeight: 500, color: '#94a3b8' }}>תשואה חודשית ב־12 החודשים האחרונים (%)</div>
        </div>
      </Html>
    </>
  );
}

/** Screened shares: tower height = 3-month move, colour = volatility (calm blue to jumpy amber). */
function PicksPodium({ picks, title }: { picks: Stats[]; title: string }) {
  const g = useRef<THREE.Group>(null);
  const grow = useRef(0);
  useFrame((_, dt) => {
    grow.current = Math.min(1, grow.current + dt * 1.1);
    g.current?.children.forEach((c, i) => {
      const k = Math.min(1, Math.max(0, grow.current * 1.6 - i * 0.08));
      c.scale.y = 1 - Math.pow(1 - k, 3) || 0.001;
    });
  });
  const max = Math.max(...picks.map((p) => Math.abs(p.m3 ?? 0)), 1);
  const n = picks.length;
  return (
    <>
      <group ref={g} position={[0, -0.9, 0]}>
        {picks.map((p, i) => {
          const x = (i - (n - 1) / 2) * (6.6 / Math.max(n, 4));
          const z = -Math.abs(x) * 0.35;
          const v = p.m3 ?? 0;
          const h = 0.15 + (Math.abs(v) / max) * 2.2;
          const c = riskColor(Math.min(100, ((p.vol ?? 30) - 15) * 2.5));
          return (
            <group key={p.q.sym} position={[x, 0, z]}>
              <mesh position={[0, v >= 0 ? h / 2 : -h / 2, 0]}>
                <boxGeometry args={[0.36, h, 0.36]} />
                <meshBasicMaterial color={c.clone().multiplyScalar(0.8)} toneMapped={false} transparent opacity={0.9} />
              </mesh>
              <Html position={[0, v >= 0 ? h + 0.3 : -h - 0.3, 0]} center zIndexRange={[20, 0]}>
                <div dir="rtl" className={tag} style={{ fontSize: 11, color: v >= 0 ? '#a7f3d0' : '#fecdd3' }}>
                  {p.q.name}
                  <br />
                  {fmtPct(p.m3)}
                </div>
              </Html>
            </group>
          );
        })}
      </group>
      <Html position={[0, 2.25, 0]} center zIndexRange={[30, 0]}>
        <div dir="rtl" className={tag} style={{ fontSize: 12, color: '#e0f2fe' }}>
          {title}
          <div style={{ fontSize: 9, fontWeight: 500, color: '#94a3b8' }}>
            צבע: <span style={{ color: '#7dd3fc' }}>תנודתיות נמוכה</span> ← → <span style={{ color: '#fbbf24' }}>גבוהה</span>
          </div>
        </div>
      </Html>
    </>
  );
}

/** The owner's sites as planets circling the core; the ring around each shows its live state. */
function SitesOrbit({ sites }: { sites: SiteInfo[] }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => g.current && (g.current.rotation.y += dt * 0.15));
  const R = 2.7;
  return (
    <group ref={g}>
      {sites.map((s, i) => {
        const a = (i / sites.length) * Math.PI * 2;
        const y = Math.sin(i * 1.7) * 0.6;
        const ring = s.up === true ? '#34d399' : s.up === false ? '#fb7185' : '#94a3b8';
        return (
          <group key={s.id} position={[Math.cos(a) * R, y, Math.sin(a) * R]}>
            <mesh>
              <sphereGeometry args={[0.2, 20, 20]} />
              <meshBasicMaterial color={new THREE.Color(s.color).multiplyScalar(1.1)} toneMapped={false} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.32, 0.02, 8, 48]} />
              <meshBasicMaterial color={ring} toneMapped={false} />
            </mesh>
            <Html position={[0, 0.5, 0]} center zIndexRange={[20, 0]}>
              <div dir="rtl" className={tag} style={{ fontSize: 10, color: '#e2e8f0' }}>
                {s.name}
              </div>
            </Html>
          </group>
        );
      })}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[R - 0.01, R + 0.01, 128]} />
        <meshBasicMaterial color={CYAN} toneMapped={false} transparent opacity={0.35} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function Hologram({ v }: { v: Visual }) {
  switch (v.kind) {
    case 'market':
      return (
        <>
          <Orb scale={0.8} />
          <MarketRing m={v.market} />
        </>
      );
    case 'stock':
      return (
        <>
          <group position={[0, 0, -2.5]}>
            <Orb scale={0.55} />
          </group>
          <StockLine q={v.quote} />
        </>
      );
    case 'mail':
      return (
        <>
          <group position={[0, -0.2, -2.5]}>
            <Orb scale={0.6} />
          </group>
          <MailCards mails={v.mails} title={v.title} />
        </>
      );
    case 'funds':
      return (
        <>
          <group position={[0, 0.2, -3]}>
            <Orb scale={0.5} />
          </group>
          <FundsPodium funds={v.funds.slice(0, 6)} sort={v.sort} title={v.title} />
        </>
      );
    case 'fund':
      return (
        <>
          <group position={[0, 0, -3]}>
            <Orb scale={0.5} />
          </group>
          <FundBars f={v.fund} />
        </>
      );
    case 'sites':
      return (
        <>
          <Orb scale={0.8} />
          <SitesOrbit sites={v.sites} />
        </>
      );
    case 'picks':
      return (
        <>
          <group position={[0, 0.2, -3]}>
            <Orb scale={0.5} />
          </group>
          <PicksPodium picks={v.picks} title={v.title} />
        </>
      );
    case 'go':
      return <Orb scale={1.2} color={v.color} />;
    default:
      return <Orb scale={1.3} />;
  }
}

export default function JarvisScene() {
  const visual = useJarvis((s) => s.visual);
  // a new key per answer replays its entrance animation
  const key = useMemo(() => Math.random().toString(36), [visual]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Canvas camera={{ position: [0, 1.6, 7.6], fov: 45 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true }}>
      <Dust />
      <group key={key}>
        <Hologram v={visual} />
      </group>
      <OrbitControls enablePan={false} enableZoom={false} autoRotate={visual.kind === 'idle' || visual.kind === 'go'} autoRotateSpeed={0.6} />
      <EffectComposer>
        <Bloom intensity={1.1} luminanceThreshold={0.25} luminanceSmoothing={0.3} mipmapBlur />
      </EffectComposer>
    </Canvas>
  );
}
