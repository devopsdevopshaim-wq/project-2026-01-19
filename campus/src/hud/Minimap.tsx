'use client';
import { placedBuildings } from '@/lib/layout';
import { districts } from '@/data/districts';
import { LAKE, OUTER } from '@/three/world/plan';
import { useCampus, useCameraHud } from '@/store/useCampus';

const EXTENT = 158;
const SIZE = 168;
const k = SIZE / (EXTENT * 2);
const tx = (x: number) => SIZE / 2 + x * k;
// RTL-agnostic top-down map: north (−z) up, same handedness as the scene.
const tz = (z: number) => SIZE / 2 + z * k;

export default function Minimap() {
  const buildingId = useCampus((s) => s.buildingId);
  const hovered = useCampus((s) => s.hoveredBuilding);
  const cam = useCameraHud();

  return (
    <div className="glass pointer-events-auto absolute bottom-4 left-4 z-20 hidden rounded-2xl p-2 md:block" aria-label="מפת הקמפוס">
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label="מפה מלמעלה">
        <ellipse cx={tx(LAKE.x)} cy={tz(LAKE.z)} rx={LAKE.rx * k} ry={LAKE.rz * k} fill="#1d5f70" fillOpacity={0.75} />
        <circle cx={SIZE / 2} cy={SIZE / 2} r={74 * k} fill="none" stroke="#64748b" strokeOpacity={0.6} strokeWidth={2} />
        <circle cx={SIZE / 2} cy={SIZE / 2} r={OUTER.r * k} fill="none" stroke="#475569" strokeOpacity={0.5} strokeWidth={1.5} />
        <circle cx={SIZE / 2} cy={SIZE / 2} r={22 * k} fill="#131c30" stroke="#38bdf8" strokeOpacity={0.6} strokeWidth={1} />
        {districts.map((d) => (
          <g
            key={d.id}
            transform={`translate(${tx(d.position[0])} ${tz(d.position[1])}) rotate(${(-d.rotationY * 180) / Math.PI})`}
            onClick={() => {
              const st = useCampus.getState();
              if (st.buildingId) st.goCampus();
              st.setDirectoryOpen(true);
            }}
            className="cursor-pointer"
          >
            <title>{`${d.name} · ${d.floors.length} קומות`}</title>
            <rect x={(-d.width / 2) * k} y={(-d.depth / 2) * k} width={d.width * k} height={d.depth * k} rx={1.5} fill={d.color} fillOpacity={0.75} />
          </g>
        ))}
        {placedBuildings.map((p) => {
          const active = p.def.id === buildingId;
          const hot = p.def.id === hovered;
          return (
            <g
              key={p.def.id}
              transform={`translate(${tx(p.position[0])} ${tz(p.position[1])}) rotate(${(-p.rotationY * 180) / Math.PI})`}
              onClick={() => useCampus.getState().goBuilding(p.def.id)}
              onMouseEnter={() => !buildingId && useCampus.getState().setHoveredBuilding(p.def.id)}
              onMouseLeave={() => useCampus.getState().setHoveredBuilding(null)}
              className="cursor-pointer"
            >
              <title>{p.def.name}</title>
              <rect
                x={(-p.width / 2) * k}
                y={(-p.depth / 2) * k}
                width={p.width * k}
                height={p.depth * k}
                rx={2}
                fill={p.def.color}
                fillOpacity={active || hot ? 0.9 : 0.4}
                stroke={active ? '#fff' : p.def.color}
                strokeWidth={active ? 1.5 : 0.75}
              />
            </g>
          );
        })}
        <line x1={tx(cam.x)} y1={tz(cam.z)} x2={tx(cam.tx)} y2={tz(cam.tz)} stroke="#f8fafc" strokeOpacity={0.5} strokeDasharray="3 3" />
        <circle cx={Math.max(4, Math.min(SIZE - 4, tx(cam.x)))} cy={Math.max(4, Math.min(SIZE - 4, tz(cam.z)))} r={4} fill="#f8fafc" />
      </svg>
    </div>
  );
}
