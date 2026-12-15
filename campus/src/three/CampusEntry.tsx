'use client';
import { useMemo } from 'react';
import type { PlacedBuilding } from '@/lib/layout';
import { canEmbed } from '@/data/floors';
import { useCampus } from '@/store/useCampus';
import { WalkIn, type WalkDone } from './district/Walkthrough';

/** The floor the lift takes you to in a campus building (its display shows it). */
const ENTRY_LEVEL = 2;

/**
 * Walking into one of the eight campus buildings in first person: up to the entrance, through
 * the lobby, the lift up to the second floor, the corridor and the door with the site's name.
 * Behind that door the building's own view opens (rooms in the cutaway) with the site in front.
 */
export default function CampusEntry({ p, onInside }: { p: PlacedBuilding; onInside: (inside: boolean) => void }) {
  const id = p.def.id;
  const layout = useMemo(() => ({ W: Math.max(p.width, 13), D: Math.max(p.depth, 11), doorX: 0 }), [p.width, p.depth]);
  const frame = useMemo(() => ({ position: p.position, rotationY: p.rotationY, name: p.def.name }), [p.position, p.rotationY, p.def.name]);
  const dest = useMemo(() => ({ number: ENTRY_LEVEL, title: p.def.name, color: p.def.color }), [p.def.name, p.def.color]);

  const run = () => {
    const e = useCampus.getState().entry;
    return e && e.building === id ? e : null;
  };
  const onDone = ({ camera, controls, toWorld, D }: WalkDone) => {
    const g = useCampus.getState();
    g.endEntry();
    g.setFlying(false);
    // step back outside in front of the building, then the usual flight into its cutaway view
    if (controls) {
      controls.target.set(0, 4, 0).applyMatrix4(toWorld);
      camera.position.set(0, 7, D / 2 + 18).applyMatrix4(toWorld);
      controls.enabled = true;
      controls.update();
    }
    g.goBuilding(id);
    const url = p.def.url;
    if (url && canEmbed(url) && !g.embed) g.openEmbed({ url, title: p.def.name });
  };

  return <WalkIn frame={frame} layout={layout} dest={dest} run={run} onDone={onDone} bridge onInside={onInside} />;
}
