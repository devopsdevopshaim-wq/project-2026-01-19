/**
 * Campus data model. Everything the 3D engine draws comes from these types,
 * so adding a site or a room never requires touching the engine code.
 */

/**
 * Exterior architecture of a building. Each one is a distinct design:
 * spire     – multi-tier command spire with rotating rings and a data beam
 * terraces  – stepped glass tiers with roof gardens
 * cantilever– recessed glass ground floor under a floating upper volume
 * solar     – low pavilion with vertical fins and a sawtooth solar roof
 * dome      – stone podium with a geodesic glass dome and oculus
 * ring      – oval ring building around a courtyard
 * datacenter– clad block with light slits, dishes, antennas and HVAC
 * arena     – rounded arena with neon bands and a front LED screen
 * construction – a site under construction (projects with no live URL yet)
 */
export type Archetype = 'spire' | 'terraces' | 'cantilever' | 'solar' | 'dome' | 'ring' | 'datacenter' | 'arena' | 'construction';

/** Decides which 3D props are placed in a room. */
export type RoomKind =
  | 'dashboard' // big wall screen + desks
  | 'analytics' // animated chart wall + holo table
  | 'clients' // meeting table + chairs
  | 'admin' // server racks + console
  | 'data' // terminals + racks
  | 'preview' // glowing portal to the live site
  | 'lab'; // research benches

export interface MetricField {
  /** Dotted path inside the JSON, e.g. "eval.combined.acc". */
  key: string;
  label: string;
  format?: 'number' | 'percent' | 'date' | 'text';
}

export type ActionDef =
  /** Opens a URL in a new browser tab. */
  | { type: 'open-url'; label: string; url: string }
  /** Opens the URL inside an in-app modal (iframe), with a fallback if the site blocks framing. */
  | { type: 'embed'; label: string; url: string }
  /**
   * Calls a webhook from the browser. The URL is public to anyone who loads the campus,
   * so never put secrets or tokens here. Empty url = shown as "waiting for setup".
   */
  | {
      type: 'webhook';
      label: string;
      url: string;
      method?: 'POST' | 'GET';
      body?: Record<string, unknown>;
      /** Ask the user to confirm before sending. Default true. */
      confirm?: boolean;
    }
  /** Real reachability check (latency) of a URL. */
  | { type: 'status'; label: string; url: string }
  /** Reads a public JSON file and shows selected fields. */
  | { type: 'json-metrics'; label: string; url: string; fields: MetricField[] };

export interface RoomDef {
  id: string;
  name: string;
  kind: RoomKind;
  description: string;
  actions: ActionDef[];
}

export interface BuildingDef {
  id: string;
  name: string;
  /** Short line shown on the holographic sign. */
  tagline: string;
  /** Live site URL. Empty string = not connected yet (shown grey, never as online). */
  url: string;
  /** Accent colour (hex). */
  color: string;
  archetype: Archetype;
  /** Icon name from lucide-react, used in the dock and search. */
  icon: IconName;
  /**
   * Explicit position on the ground plane [x, z]. When omitted the building is
   * placed automatically on the ring around the plaza.
   */
  position?: [number, number];
  rooms: RoomDef[];
  /** District (SPIDER category) for buildings generated from the portfolio. Core buildings have none. */
  district?: string;
  /** 'construction' = the project has no live URL yet. */
  status?: 'live' | 'construction';
  /** The project's id in SPIDER's projects.json, when it differs from `id`. */
  portfolioId?: string;
}

export interface DistrictDef {
  id: string;
  name: string;
  color: string;
  icon: IconName;
}

export type IconName =
  | 'Radar'
  | 'Bot'
  | 'Magnet'
  | 'ParkingSquare'
  | 'Compass'
  | 'Trophy'
  | 'Network'
  | 'Gamepad2'
  | 'Building2'
  | 'Globe'
  | 'Brain'
  | 'Server'
  | 'Wrench'
  | 'House'
  | 'Database'
  | 'Dices'
  | 'BookOpen'
  | 'Presentation';
