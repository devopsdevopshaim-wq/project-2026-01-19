'use client';
import { useMemo, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { TilesRenderer, TilesPlugin, EnvironmentControls, TilesAttributionOverlay } from '3d-tiles-renderer/r3f';
import { GoogleCloudAuthPlugin, GLTFExtensionsPlugin, ReorientationPlugin, TilesFadePlugin, TileCompressionPlugin } from '3d-tiles-renderer/plugins';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { ArrowRight, Building2, KeyRound } from 'lucide-react';
import { placedBuildings } from '@/lib/layout';
import { asset } from '@/lib/utils';

/**
 * Real buildings: Google Photorealistic 3D Tiles (photographed, textured meshes of the real
 * city), with the owner's sites pinned over them. The Google key is the owner's own and stays
 * in this browser (localStorage), like the Gemini key.
 */
const KEY = 'campus-google-tiles-key';
const DEG = Math.PI / 180;
/** Sarona / Azrieli, Tel Aviv. ~30 m is the ellipsoid height of the ground there. */
const PLACE = { lat: 32.0726, lon: 34.7881, height: 30 };
/** Campus units → metres between the pins, so they spread over a few blocks. */
const SPREAD = 3.2;

function readKey() {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem(KEY) || '';
}

function KeyForm({ onSave }: { onSave: (k: string) => void }) {
  const [v, setV] = useState('');
  return (
    <div className="mx-auto mt-16 max-w-lg rounded-2xl border border-white/10 bg-slate-900/90 p-6 text-slate-100 shadow-2xl">
      <div className="mb-3 flex items-center gap-2 text-lg font-bold">
        <Building2 className="size-5 text-sky-300" /> בניינים אמיתיים מ-Google
      </div>
      <p className="mb-4 text-sm leading-relaxed text-slate-300">
        המצב הזה מציג את הבניינים האמיתיים של תל אביב, צילומי אוויר תלת-ממדיים של Google (כמו ב-Google Earth), ומעליהם את האתרים שלך.
        צריך מפתח Google Maps Platform עם <b>Map Tiles API</b> פעיל ו-Billing מחובר. יש מכסה חודשית חינמית, ומעבר לה זה בתשלום.
      </p>
      <ol className="mb-4 list-decimal space-y-1 pe-5 text-sm text-slate-300">
        <li>
          פותחים את{' '}
          <a className="text-sky-300 underline" href="https://console.cloud.google.com/apis/library/tile.googleapis.com" target="_blank" rel="noreferrer">
            Map Tiles API
          </a>{' '}
          ולוחצים Enable.
        </li>
        <li>
          יוצרים מפתח ב-{' '}
          <a className="text-sky-300 underline" href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">
            Credentials
          </a>{' '}
          ומגבילים אותו לאתר שלך (HTTP referrer).
        </li>
        <li>מדביקים כאן. המפתח נשמר רק בדפדפן הזה.</li>
      </ol>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const k = v.trim();
          if (!k) return;
          localStorage.setItem(KEY, k);
          onSave(k);
        }}
      >
        <input
          className="min-w-0 flex-1 rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-sky-400"
          dir="ltr"
          placeholder="AIza..."
          value={v}
          onChange={(e) => setV(e.target.value)}
          aria-label="מפתח Google Maps"
          autoComplete="off"
        />
        <button className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-sky-400" type="submit">
          <KeyRound className="inline size-4" /> חבר
        </button>
      </form>
    </div>
  );
}

function Pins() {
  return (
    <>
      {placedBuildings.map((b) => {
        const x = b.position[0] * SPREAD;
        const z = b.position[1] * SPREAD;
        return (
          <group key={b.def.id} position={[x, 0, z]}>
            <mesh position={[0, 70, 0]}>
              <cylinderGeometry args={[0.6, 0.6, 140, 6]} />
              <meshBasicMaterial color={b.def.color} transparent opacity={0.7} />
            </mesh>
            <Html position={[0, 150, 0]} center distanceFactor={900} zIndexRange={[20, 0]}>
              <a
                href={b.def.url || '#'}
                target="_blank"
                rel="noreferrer"
                dir="rtl"
                className="block whitespace-nowrap rounded-lg border px-2.5 py-1 text-sm font-bold text-white shadow-lg backdrop-blur"
                style={{ background: 'rgba(8,12,24,0.82)', borderColor: b.def.color }}
              >
                {b.def.name}
              </a>
            </Html>
          </group>
        );
      })}
    </>
  );
}

function City({ apiKey, onError }: { apiKey: string; onError: (m: string) => void }) {
  const draco = useMemo(() => new DRACOLoader().setDecoderPath(asset('/draco/')), []);
  return (
    <Canvas
      camera={{ position: [-700, 650, 900], fov: 45, near: 1, far: 4e6 }}
      gl={{ antialias: true }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NoToneMapping;
      }}
      style={{ background: '#a9c4dd' }}
    >
      <TilesRenderer
        key={apiKey}
        onLoadError={(e: { error?: Error }) => onError(e?.error?.message || 'טעינת הבניינים נכשלה')}
      >
        <TilesPlugin plugin={GoogleCloudAuthPlugin} args={[{ apiToken: apiKey, autoRefreshToken: true }]} />
        <TilesPlugin plugin={GLTFExtensionsPlugin} dracoLoader={draco} />
        <TilesPlugin plugin={TileCompressionPlugin} />
        <TilesPlugin plugin={TilesFadePlugin} />
        <TilesPlugin plugin={ReorientationPlugin} lat={PLACE.lat * DEG} lon={PLACE.lon * DEG} height={PLACE.height} />
        <EnvironmentControls enableDamping minDistance={60} maxDistance={6000} />
        <TilesAttributionOverlay style={{ fontSize: 10, color: '#fff', textShadow: '0 1px 2px #000' }} />
      </TilesRenderer>
      <Pins />
    </Canvas>
  );
}

export default function RealCity() {
  const [key, setKey] = useState(readKey);
  const [error, setError] = useState('');
  return (
    <main className="relative h-dvh w-full overflow-hidden bg-slate-950">
      {key ? <City apiKey={key} onError={setError} /> : <KeyForm onSave={setKey} />}
      <div className="absolute end-3 top-3 z-30 flex gap-2">
        <a href={asset('/')} className="glass flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-900/85 px-3 py-2 text-sm font-bold text-white">
          <ArrowRight className="size-4" /> חזרה לקמפוס
        </a>
        {key && (
          <button
            className="rounded-xl border border-white/10 bg-slate-900/85 px-3 py-2 text-xs text-slate-300"
            onClick={() => {
              localStorage.removeItem(KEY);
              setKey('');
              setError('');
            }}
          >
            החלף מפתח
          </button>
        )}
      </div>
      {key && (
        <div className="absolute start-3 top-3 z-30 max-w-xs rounded-xl bg-slate-900/80 px-3 py-2 text-xs text-slate-200">
          בניינים אמיתיים, תל אביב · גרירה להזזה, גלגלת לזום
        </div>
      )}
      {error && (
        <div role="alert" className="absolute inset-x-3 bottom-6 z-30 mx-auto max-w-md rounded-xl border border-rose-400/40 bg-rose-950/90 p-3 text-sm text-rose-100">
          Google לא החזיר בניינים: {error}. בדוק שה-Map Tiles API פעיל, שיש Billing, ושהמפתח מורשה לאתר הזה.
        </div>
      )}
    </main>
  );
}
