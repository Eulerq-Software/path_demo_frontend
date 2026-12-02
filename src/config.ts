export const APP_CONFIG = {
  APP_NAME: "Path Demo",

  DEFAULT_CENTER: {
    lat: 12.9716,
    lng: 77.5946,
  },

  DEFAULT_ZOOM: 11,

  MIN_VEHICLES: 1,

  MAX_VEHICLES: 50,

  MIN_PICKUPS: 1,

  MAX_PICKUPS: 500,

  API_TIMEOUT: 30000,

  COLORS: {
    background: "#020817",

    panel: "#081225",

    border: "#13213a",

    teal: "#2dd4bf",

    orange: "#fb923c",
  },
};

export const BENGALURU_BOUNDS = {
  minLat: 12.834,

  maxLat: 13.1437,

  minLng: 77.46,

  maxLng: 77.784,
};


function readEnv(key: string): string {
  const value = import.meta.env[key];
  if (!value) {
    console.warn(`[config] Missing env var "${key}".`);
    return "";
  }
  return value;
}

export interface ApiConfig {
  ENV: string;
  IS_STAGING: boolean;
  BASE_URL: string;
  OPTIMIZE_ENDPOINT: string;
  FLEET_SIZE_ENDPOINT: string;
  STAGING_TOKEN: string;
}

export const API_CONFIG: ApiConfig = {
  ENV: import.meta.env.VITE_ENV ?? "staging",
  IS_STAGING: (import.meta.env.VITE_ENV ?? "staging") === "staging",
  BASE_URL: readEnv("VITE_API_BASE_URL"),
  OPTIMIZE_ENDPOINT: readEnv("VITE_OPTIMIZE_ENDPOINT"),
  FLEET_SIZE_ENDPOINT: readEnv("VITE_FLEET_SIZE_ENDPOINT"),
  STAGING_TOKEN: import.meta.env.VITE_STAGING_TOKEN ?? "",
};

// ─────────────────────────────────────────────────────────────
// OSRM road-routing configuration
// ─────────────────────────────────────────────────────────────

function readNumberEnv(key: string, fallback: number): number {
  const raw = import.meta.env[key];
  if (raw === undefined || raw === "") return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    console.warn(`[config] Invalid number for "${key}" — using ${fallback}.`);
    return fallback;
  }
  return parsed;
}

export interface OsrmConfig {
  ENABLED: boolean;
  
  BASE_URL: string;
  
  PROFILE: string;
  
  MAX_WAYPOINTS_PER_REQUEST: number;
  
  MAX_CONCURRENT_REQUESTS: number;
  
  REQUEST_TIMEOUT_MS: number;
  
  MAX_RETRIES: number;
  
  RETRY_DELAY_MS: number;
}

export const OSRM_CONFIG: OsrmConfig = {
  ENABLED: (import.meta.env.VITE_OSRM_ENABLED ?? "true") !== "false",
  BASE_URL: (
    import.meta.env.VITE_OSRM_BASE_URL ?? "https://router.project-osrm.org"
  ).replace(/\/+$/, ""),
  PROFILE: import.meta.env.VITE_OSRM_PROFILE ?? "driving",
  MAX_WAYPOINTS_PER_REQUEST: readNumberEnv(
    "VITE_OSRM_MAX_WAYPOINTS_PER_REQUEST",
    24,
  ),
  MAX_CONCURRENT_REQUESTS: readNumberEnv("VITE_OSRM_MAX_CONCURRENT", 4),
  REQUEST_TIMEOUT_MS: readNumberEnv("VITE_OSRM_TIMEOUT_MS", 15000),
  MAX_RETRIES: 1,
  RETRY_DELAY_MS: 600,
};

// ─────────────────────────────────────────────────────────────
// Basemap tiles
// ─────────────────────────────────────────────────────────────

export interface BasemapLayer {
  id: string;
  name: string;
  styleUrl: string;
  attribution: string;
}

export const MAP_MAX_ZOOM = 22;

const OPENFREEMAP_ATTRIBUTION =
  '<a href="https://openfreemap.org">OpenFreeMap</a> ' +
  '&copy; <a href="https://www.openmaptiles.org/">OpenMapTiles</a> ' +
  'Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

export const MAP_RASTER_TILE_URL =
  import.meta.env.VITE_MAP_RASTER_TILE_URL ??
  "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export const DEFAULT_BASEMAP_ID: string =
  import.meta.env.VITE_MAP_DEFAULT_BASEMAP ?? "street";

export const BASEMAPS: BasemapLayer[] = [
  {
    id: "street",
    name: "Street",
    styleUrl: import.meta.env.VITE_MAP_LIBERTY_STYLE_URL ??
      "https://tiles.openfreemap.org/styles/liberty",
    attribution: OPENFREEMAP_ATTRIBUTION,
  },
  {
    id: "muted",
    name: "Muted",
    styleUrl: import.meta.env.VITE_MAP_POSITRON_STYLE_URL ??
      "https://tiles.openfreemap.org/styles/positron",
    attribution: OPENFREEMAP_ATTRIBUTION,
  },
  {
    id: "dark",
    name: "Dark",
    styleUrl: import.meta.env.VITE_MAP_DARK_STYLE_URL ??
      "https://tiles.openfreemap.org/styles/dark",
    attribution: OPENFREEMAP_ATTRIBUTION,
  },
];

export function defaultBasemapIndex(): number {
  const index = BASEMAPS.findIndex((layer) => layer.id === DEFAULT_BASEMAP_ID);
  return index >= 0 ? index : 0;
}