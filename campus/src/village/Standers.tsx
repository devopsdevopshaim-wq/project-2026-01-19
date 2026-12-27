'use client';
import { Suspense, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { person, preloadPerson } from '@/three/world/People';
import { useActor } from './actor';
import { BLVD, EAST, LOT_OFF, PLAZA_Z, rng, ROAD, SOUTH, SOUTH_ROAD, streetZ, VILLAS } from './layout';
import { POOL_AT, SPLASHES } from './poolPlan';
import { shopTables } from './Surroundings';

interface StanderProps {
  url: string;
  seed: number;
  x: number;
  z: number;
  ry: number;
  y?: number;
  clips: string[];
  /** cheers when someone jumps into the pool */
  cheers?: boolean;
  /** x and z are in the pool's frame */
  local?: boolean;
}
/** Someone who stays in one place: talks, laughs, listens, sits, is on the phone. */
export function Stander(p: StanderProps) {
  const extra = [...new Set([...p.clips, ...(p.cheers ? ['cheer'] : [])])].filter((c) => c !== 'idle').join();
  const list = useMemo(() => {
    const e = extra ? extra.split(',') : [];
    preloadPerson(p.url, e);
    return e;
  }, [p.url, extra]);
  return (
    <Suspense fallback={null}>
      <Standing {...p} extra={list} />
    </Suspense>
  );
}

function Standing({ url, seed, x, z, ry, y = 0, clips, cheers = false, local = false, extra }: StanderProps & { extra: string[] }) {
  const who = useActor(url, seed, extra);
  const r = useMemo(() => rng(seed * 17 + 1), [seed]);
  const s = useRef({ next: 0, k: 0, cheer: 0 });
  const ref = useRef<THREE.Group>(null);
  useFrame((st, dt) => {
    const t = st.clock.elapsedTime;
    const b = s.current;
    // someone has just jumped into the pool
    if (cheers && t > b.cheer && SPLASHES.some((p) => t - p.t < 0.5 && p.k > 1)) b.cheer = t + 3.2;
    if (t < b.cheer) who.play('cheer', 0.3);
    else {
      if (t > b.next) {
        b.next = t + 5 + r() * 9;
        b.k = Math.floor(r() * clips.length);
      }
      who.play(clips[b.k], 0.6, 1, false, r());
    }
    const [ox, oz] = local ? [POOL_AT[0], POOL_AT[2]] : [0, 0];
    who.tick(dt, st, ox + x, y, oz + z);
  });
  return (
    <group ref={ref} position={[x, y, z]} rotation={[0, ry, 0]}>
      <primitive object={who.scene} />
    </group>
  );
}

/** Two or three in a ring, facing each other. */
function Chat({ x, z, turn = 0, who, seed }: { x: number; z: number; turn?: number; who: string[]; seed: number }) {
  return (
    <>
      {who.map((n, i) => {
        const a = turn + (i * Math.PI * 2) / who.length;
        const d = who.length > 2 ? 0.68 : 0.55;
        return <Stander key={n} url={person(n)} seed={seed + i} x={x + Math.sin(a) * d} z={z + Math.cos(a) * d} y={0.14} ry={a + Math.PI} clips={TALK} />;
      })}
    </>
  );
}
const TALK = ['talk', 'idle', 'talk', 'laugh'];
const SIT = ['sit'];
const PHONE = ['phone'];

/** The street's own company: neighbours at the gates, the café, the benches, the bus stop, the plaza. */
export default function StreetLife({ low }: { low: boolean }) {
  const tables = useMemo(shopTables, []);
  const gate = (i: number, off: number): [number, number] => {
    const v = VILLAS[i];
    // on the sidewalk in front of the villa, beside its gate
    return [v.x + off, streetZ(v.street) - v.side * (ROAD + 1.1)];
  };
  const [a, b, c] = [gate(2, 1.5), gate(Math.min(9, VILLAS.length - 1), -2), gate(Math.min(17, VILLAS.length - 1), 2)];
  return (
    <>
      <Chat x={5.5} z={PLAZA_Z + 7} turn={0.6} who={['female-adult-01', 'male-adult-08', 'female-adult-05']} seed={700} />
      <Chat x={a[0]} z={a[1]} turn={1.4} who={['male-adult-06', 'female-adult-08']} seed={710} />
      {/* a table at the café */}
      <Stander url={person('female-adult-12')} seed={720} x={tables[0][0] - 0.72} z={tables[0][1]} y={0.14} ry={Math.PI / 2} clips={SIT} />
      <Stander url={person('business-male-04')} seed={721} x={tables[0][0] + 0.72} z={tables[0][1]} y={0.14} ry={-Math.PI / 2} clips={SIT} />
      {/* waiting for the bus */}
      <Stander url={person('male-adult-19')} seed={730} x={BLVD + 2.25} z={SOUTH + 7.2} y={0.14} ry={-Math.PI / 2} clips={SIT} />
      {!low && (
        <>
          <Stander url={person('business-female-01')} seed={731} x={BLVD + 1.2} z={SOUTH + 10.6} y={0.14} ry={-2.2} clips={PHONE} />
          <Chat x={b[0]} z={b[1]} turn={0.3} who={['female-adult-15', 'male-adult-18', 'female-adult-03']} seed={740} />
          <Chat x={c[0]} z={c[1]} turn={2} who={['female-adult-17', 'male-adult-13']} seed={750} />
          <Chat x={-7.5} z={PLAZA_Z - 9.5} turn={0.2} who={['business-male-02', 'business-female-03']} seed={760} />
          <Stander url={person('female-party-02')} seed={770} x={-11} z={PLAZA_Z + 5} y={0.14} ry={1.9} clips={PHONE} />
          <Stander url={person('male-adult-12')} seed={780} x={EAST - 9} z={streetZ(0) + LOT_OFF - 10.6} y={0.14} ry={Math.PI} clips={PHONE} />
          <Stander url={person('male-adult-01')} seed={790} x={tables[3][0] - 0.72} z={tables[3][1]} y={0.14} ry={Math.PI / 2} clips={SIT} />
          <Stander url={person('female-adult-13')} seed={791} x={tables[3][0] + 0.72} z={tables[3][1]} y={0.14} ry={-Math.PI / 2} clips={SIT} />
          {/* the playground: children, and a parent on the bench */}
          <Stander url={person('male-child-01')} seed={800} x={-31} z={60.4} y={0.1} ry={0.6} clips={KIDS} />
          <Stander url={person('female-child-01')} seed={801} x={-30.2} z={61.3} y={0.1} ry={-2.4} clips={KIDS} />
          <Stander url={person('female-adult-06')} seed={802} x={-35.25} z={45.55} ry={0} clips={SIT} />
          <Stander url={person('male-adult-09')} seed={803} x={30} z={SOUTH_ROAD + ROAD + 1} y={0.14} ry={2.6} clips={PHONE} />
        </>
      )}
    </>
  );
}
const KIDS = ['laugh', 'cheer', 'idle'];
