import type { IStation } from "../../spaces/station/types";
import type { StationData } from "../types";

export const TYPE_COLORS = {
  rack: "#63b3ed",
  table: "#c4a574",
  cabinet: "#a69af5",
  shelf: "#5ed3c5",
  generic: "#94a3b8",
};
export const STATUS_COLORS = {
  ok: "#34d399",
  warning: "#fbbf24",
  critical: "#fb7185",
  unknown: "#94a3b8",
};
export const TYPE_LABELS = {
  rack: "Rack",
  table: "Table / workbench",
  cabinet: "Cabinet",
  shelf: "Shelving",
  generic: "Other / unspecified",
};

export type StationKind = StationData["modelKind"];

const STATION_KINDS: readonly StationKind[] = ["rack", "table", "cabinet", "shelf", "generic"];

/** A station type as the API sends it. `kind` comes from newer APIs: a plain string or a `{ value }` choice. */
export interface StationTypeRef {
  id?: number;
  name?: string | null;
  kind?: string | { value: string } | null;
  default_rack_units?: number | null;
}

/** The backend's kind when the API sends a known one, otherwise `null`. */
export function apiStationKind(kind: StationTypeRef["kind"]): StationKind | null {
  const value = typeof kind === "string" ? kind : kind?.value;
  return STATION_KINDS.find((known) => known === value) ?? null;
}

/** Fallback for older APIs without `kind`: guess it from words in the type name. */
export function guessStationKind(name: string | null | undefined): StationKind {
  const tokens = (name ?? "").toLowerCase().split(/[^a-z0-9]+/);
  const has = (...words: string[]) =>
    words.some((word) => tokens.includes(word));
  return has(
    "rack",
    "racks",
    "hil",
    "simulator",
    "testbench",
  )
    ? "rack"
    : has(
          "table",
          "desk",
          "bench",
          "workbench",
          "workstation",
          "fume",
          "hood",
          "cart",
          "trolley",
          "gantry",
        )
      ? "table"
      : has("cabinet", "enclosure", "locker", "flammable", "safety", "drawer", "drawers")
        ? "cabinet"
        : has("shelf", "shelves", "shelving")
          ? "shelf"
          : "generic";
}

/** Footprint diagonal that turns freely in the default 2.8 × 2.0 m grid cell. */
const GRID_REACH_M = 1.9;
const MAX_GRID_HEIGHT_M = 2.8;

export function stationVisual(
  station: Pick<IStation, "width_mm" | "height_mm" | "depth_mm"> & {
    type?: StationTypeRef | null;
    orientation_degrees?: number | null;
  },
  {
    trueScale = false,
    kind,
    cell,
  }: {
    trueScale?: boolean;
    kind?: StationTypeRef["kind"];
    /** Grid cell the station stands in, in metres; it is shrunk only when it would not fit there in any turn. */
    cell?: [number, number];
  } = {},
) {
  const name = station.type?.name?.trim() || null;
  const modelKind: StationKind =
    apiStationKind(station.type?.kind ?? kind) ?? guessStationKind(name);
  const defaults = {
    rack: [0.8, 2.2, 1],
    table: [1.8, 0.9, 0.85],
    cabinet: [1.1, 1.8, 0.8],
    shelf: [1.5, 1.8, 0.65],
    generic: [1.1, 1.1, 0.85],
  }[modelKind];
  const dimension = (mm: number | null | undefined, fallback: number) =>
    mm != null && Number.isFinite(mm) && mm > 0 ? mm / 1000 : fallback;
  const dimensions: [number, number, number] = [
    dimension(station.width_mm, defaults[0]),
    dimension(station.height_mm, defaults[1]),
    dimension(station.depth_mm, defaults[2]),
  ];
  // Grid view: real size unless the footprint cannot turn inside its cell; then proportions are kept while it shrinks
  // to fit. A measured plan is always true to scale.
  const reach = cell ? Math.min(cell[0], cell[1]) * 0.95 : GRID_REACH_M;
  const scale = trueScale ? 1 : Math.min(1, reach / Math.hypot(dimensions[0], dimensions[2]), MAX_GRID_HEIGHT_M / dimensions[1]);
  return {
    stationType: name,
    modelKind,
    dimensions: dimensions.map((value) => value * scale) as [
      number,
      number,
      number,
    ],
    rotation: Number.isFinite(station.orientation_degrees)
      ? -((station.orientation_degrees! * Math.PI) / 180)
      : 0,
  };
}
