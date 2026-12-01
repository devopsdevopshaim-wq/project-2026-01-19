'use client';
import { campusRadius, districtLayouts, placedBuildings } from '@/lib/layout';
import { useCampus, useCameraHud } from '@/store/useCampus';

const EXTENT = campusRadius + 6;
const SIZE = 184;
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
        {districtLayouts.map((d) => (
          <circle
            key={d.id}
            cx={tx(d.center[0])}
            cy={tz(d.center[1])}
            r={d.outerR * k}
            fill={d.color}
            fillOpacity={0.08}
            stroke={d.color}
            strokeOpacity={0.5}
            strokeWidth={0.75}
            className="cursor-pointer"
            onClick={() => useCampus.getState().goDistrict(d.id)}
          >
            <title>{`רובע ${d.name}`}</title>
          </circle>
        ))}
        <circle cx={SIZE / 2} cy={SIZE / 2} r={74 * k} fill="none" stroke="#94a3b8" strokeOpacity={0.35} strokeWidth={1.2} />
        <circle cx={SIZE / 2} cy={SIZE / 2} r={22 * k} fill="#131c30" stroke="#38bdf8" strokeOpacity={0.6} strokeWidth={1} />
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
