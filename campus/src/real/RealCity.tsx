'use client';
import { Suspense, useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { MapControls } from '@react-three/drei';
import { ArrowRight, Building2 } from 'lucide-react';
import { asset } from '@/lib/utils';
import JarvisPanel from '@/hud/JarvisPanel';
import LiveAvatarPanel from '@/hud/LiveAvatarPanel';
import { setSiteNavigator } from '@/lib/jarvis/brain';
import { AREAS, assignHosts, isArea, loadLinks, selectSite, siteByKey, stepSite, useNav, type AreaId } from './sites';
import { NavPanel, SiteCard } from './NavPanel';
import { buildCity, type CityBuilding, type CityData } from './geometry';
import { CityMeshes, Clock, Effects, Ground, Lights, Sky } from './World';
import { Pedestrians } from './Pedestrians';
import { CameraFly, LinkArcs, OVERVIEW, SignProjector, SiteMarkers, SiteSigns } from './Sites3D';

/**
 * Real buildings, free: Silicon Valley (Cupertino, around Apple Park) from OpenStreetMap.
 * Every footprint is a real building, extruded to its mapped height (or its number of floors,
 * or a typical height for its type): houses get stucco walls with windows and a pitched shingle
 * roof, offices and apartments photographed façades. Roads (with sidewalks, lane lines, street
 * lights and parked cars), parks with real trees, and water come from the same data. No key, no payment; the data is fetched monthly by a GitHub
 * workflow (.github/scripts/osm-city.mjs) into the 'city-data' branch.
 */

const DATA_BASE = 'https://raw.githubusercontent.com/devopsdevopshaim-wq/project-2026-01-19/city-data/';

/** ?cityBase= points at another copy of the data (tests). */
function dataUrl(area: AreaId) {
  const base = new URLSearchParams(window.location.search).get('cityBase') || DATA_BASE;
  return base + AREAS[area].file;
}

/** Apple Park and Apple's buildings around it: curtain-wall glass (not the old barn on the grounds). */
const isAppleGlass = (b: CityBuilding) => {
  if (b.k === 'house') return false;
  const n = b.n ?? '';
  if (/barn/i.test(n)) return false;
  if (/apple|tantau/i.test(n)) return true;
  let x = 0;
  let z = 0;
  for (let i = 0; i < b.o.length; i += 2) {
    x += b.o[i];
    z += b.o[i + 1];
  }
  const k = b.o.length / 2;
  return Math.hypot(x / k, z / k) < 460;
};

const MAP_EXAMPLES = ['איפה החניון הרובוטי?', 'איזה אתר לחשבונות הבית?', 'קח אותי לטוטו', 'מה מקושר לספיידר?', 'מבט מהרחוב', 'הבא', 'מה המצב בבורסה?'];

function Scene({ data, area, low }: { data: CityData; area: AreaId; low: boolean }) {
  const city = useMemo(() => buildCity(data, area === 'apple' ? isAppleGlass : undefined), [data, area]);
  const hosts = useMemo(() => assignHosts(area, city.candidates), [area, city]);
  return (
    <>
      <Canvas
        shadows={!low}
        dpr={[1, low ? 1.5 : 2]}
        camera={{
          position: OVERVIEW.pos.toArray(),
          fov: 42,
          near: 1,
          far: 14000,
        }}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        flat
        onCreated={({ gl, scene, camera, get }) => {
          // tone mapping happens in the effect chain (ACES), so the renderer stays linear
          gl.toneMapping = THREE.NoToneMapping;
          if (new URLSearchParams(window.location.search).has('debug'))
            Object.assign(window as object, {
              __scene: scene,
              __nav: useNav,
              __cam: camera,
              __get: get,
            });
        }}
        onPointerMissed={() => useNav.setState({ hovered: null })}
      >
        <Clock />
        <Suspense fallback={null}>
          <Sky />
          <Ground />
          <CityMeshes key={area} city={city} hosts={hosts} low={low} />
          <Effects low={low} />
        </Suspense>
        {/* the people load on their own, after the city is up */}
        <Suspense fallback={null}>
          <Pedestrians key={area} roads={data.roads} low={low} />
        </Suspense>
        <SiteMarkers hosts={hosts} />
        <LinkArcs hosts={hosts} />
        <Lights low={low} />
        <MapControls makeDefault enableDamping maxPolarAngle={1.45} minDistance={40} maxDistance={5000} />
        <CameraFly hosts={hosts} city={city} />
        <SignProjector hosts={hosts} />
      </Canvas>
      <SiteSigns hosts={hosts} />
    </>
  );
}

export default function RealCity() {
  const area = useNav((s) => s.area);
  const [data, setData] = useState<Partial<Record<AreaId, CityData>>>({});
  const [error, setError] = useState('');
  const [low, setLow] = useState(false);

  // deep links: ?site=<key> flies straight to a site, ?area=googleplex opens that area
  useEffect(() => {
    setLow(window.matchMedia('(max-width: 768px) and (pointer: coarse)').matches);
    const q = new URLSearchParams(window.location.search);
    const site = q.get('site');
    const a = q.get('area');
    if (site && siteByKey.has(site)) selectSite(site);
    else if (isArea(a)) useNav.setState({ area: a });
    loadLinks();
    // Jarvis can fly the map: "איפה האתר של…", "קח אותי ל…", "הבא"
    setSiteNavigator({
      select: selectSite,
      step: stepSite,
      street: () => useNav.getState().selected && useNav.setState({ street: true }),
    });
    return () => setSiteNavigator(null);
  }, []);

  useEffect(() => {
    if (data[area]) return;
    setError('');
    let live = true;
    fetch(dataUrl(area), { cache: 'no-cache' })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d: CityData) => live && setData((x) => ({ ...x, [area]: d })))
      .catch((e) => live && setError(String(e?.message || e)));
    return () => {
      live = false;
    };
  }, [area, data]);

  const d = data[area];
  // keep showing the last loaded area while the next one loads (no canvas teardown mid-switch)
  const [view, setView] = useState<{ area: AreaId; data: CityData } | null>(null);
  useEffect(() => {
    if (d) setView({ area, data: d });
  }, [area, d]);
  return (
    <main className="relative h-dvh w-full overflow-hidden bg-slate-900">
      {/* drei's Html labels position themselves with left/top: an RTL parent shifts them off their pins */}
      <div dir="ltr" className="absolute inset-0">
        {view && <Scene data={view.data} area={view.area} low={low} />}
      </div>
      {!d && !error && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-slate-200">
          <div className="flex items-center gap-2 rounded-xl bg-slate-900/80 px-4 py-2">
            <Building2 className="size-5 animate-pulse text-sky-300" /> טוען את הבניינים של {AREAS[area].name}…
          </div>
        </div>
      )}
      {error && (
        <div role="alert" className="absolute inset-x-3 top-24 z-30 mx-auto max-w-md rounded-xl border border-rose-400/40 bg-rose-950/90 p-3 text-sm text-rose-100">
          לא הצלחתי לטעון את נתוני העיר ({error}). נסה לרענן בעוד רגע.
        </div>
      )}
      <NavPanel />
      <SiteCard />
      <JarvisPanel examples={MAP_EXAMPLES} />
      <LiveAvatarPanel />
      <div className="absolute end-3 top-3 z-30">
        <a href={asset('/')} className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-900/85 px-3 py-2 text-sm font-bold text-white">
          <ArrowRight className="size-4" /> חזרה לקמפוס
        </a>
      </div>
      <div className="absolute bottom-1 end-2 z-30 text-[10px] text-white/90 [text-shadow:0_1px_2px_#000]" dir="ltr">
        © OpenStreetMap contributors (ODbL)
      </div>
    </main>
  );
}
