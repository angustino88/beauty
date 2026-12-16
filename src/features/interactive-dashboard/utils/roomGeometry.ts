import type { IRoomFloorTiles, IRoomGeometry } from "@/features/spaces/room/types";
import type { FloorSpec } from "../types";
import { roomMmToScene } from "./dcimSimulation.ts";
import { tileLabel } from "./floorTiles.ts";

/**
 * Walls are drawn cut away at this height so the camera still sees the racks; openings above it are not drawn.
 * Doors and windows below it stay visible as gaps and glass.
 */
export const WALL_CUTAWAY_MM = 1200;

export type WallPieceKind = "wall" | "glass" | "threshold";

/** One box of a drawn wall, in scene units (metres): centre, size along/up/across the wall, and its turn about Y. */
export interface WallPiece {
  kind: WallPieceKind;
  position: [number, number, number];
  size: [number, number, number];
  rotationY: number;
}

export interface ColumnBox {
  position: [number, number, number];
  size: [number, number, number];
}

export interface TileMark {
  kind: IRoomFloorTiles["tiles"][number]["kind"];
  openPercent: number | null;
  label: string;
  position: [number, number, number];
  sizeM: number;
}

interface Span {
  kind: WallPieceKind;
  /** Along the wall, from its `from` end. */
  start: number;
  end: number;
  /** Height above the floor. */
  bottom: number;
  top: number;
}

/** Spans of one wall in wall-local millimetres: solid stretches, glass in windows, and a threshold in each door. */
export function wallSpans(
  lengthMm: number,
  openings: IRoomGeometry["walls"][number]["openings"],
  cutawayMm: number = WALL_CUTAWAY_MM,
): Span[] {
  const spans: Span[] = [];
  const solid = (start: number, end: number, bottom: number, top: number, kind: WallPieceKind = "wall") => {
    if (end - start > 0.5 && top - bottom > 0.5) spans.push({ kind, start, end, bottom, top });
  };
  let cursor = 0;
  for (const opening of [...openings].sort((a, b) => a.offset_mm - b.offset_mm)) {
    const start = Math.max(cursor, opening.offset_mm);
    const end = Math.min(lengthMm, opening.offset_mm + opening.width_mm);
    solid(cursor, start, 0, cutawayMm);
    const head = Math.min(cutawayMm, opening.sill_mm + opening.height_mm);
    if (opening.kind === "window") {
      solid(start, end, 0, Math.min(cutawayMm, opening.sill_mm));
      solid(start, end, opening.sill_mm, head, "glass");
    } else {
      spans.push({ kind: "threshold", start, end, bottom: 0, top: 20 });
    }
    solid(start, end, head, cutawayMm);
    cursor = Math.max(cursor, end);
  }
  solid(cursor, lengthMm, 0, cutawayMm);
  return spans;
}

/** Boxes for every wall of a room's geometry on a measured floor, or none when the floor is not measured. */
export function wallPieces(geometry: IRoomGeometry | null | undefined, floor: FloorSpec, cutawayMm?: number): WallPiece[] {
  if (!geometry || !floor.measured) return [];
  return geometry.walls.flatMap((wall) => {
    const [x0, y0] = wall.from;
    const [x1, y1] = wall.to;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const length = Math.hypot(dx, dy);
    if (length < 1) return [];
    const ux = dx / length;
    const uy = dy / length;
    // A box's +X axis turned by θ about +Y points along (cos θ, 0, −sin θ); the wall runs along (ux, 0, uy).
    const rotationY = Math.atan2(-uy, ux) || 0;
    return wallSpans(length, wall.openings, cutawayMm).map((span) => {
      const along = (span.start + span.end) / 2;
      const thickness = span.kind === "glass" ? wall.thickness_mm * 0.3 : wall.thickness_mm;
      return {
        kind: span.kind,
        position: roomMmToScene(x0 + ux * along, y0 + uy * along, (span.bottom + span.top) / 2, floor),
        size: [(span.end - span.start) / 1000, (span.top - span.bottom) / 1000, thickness / 1000],
        rotationY,
      } satisfies WallPiece;
    });
  });
}

/** Building columns, cut away at the same height as the walls. */
export function columnBoxes(geometry: IRoomGeometry | null | undefined, floor: FloorSpec, cutawayMm: number = WALL_CUTAWAY_MM): ColumnBox[] {
  if (!geometry || !floor.measured) return [];
  return geometry.columns.map((column) => ({
    position: roomMmToScene(column.x_mm + column.width_mm / 2, column.y_mm + column.depth_mm / 2, cutawayMm / 2, floor),
    size: [column.width_mm / 1000, cutawayMm / 1000, column.depth_mm / 1000],
  }));
}

/** Perforated, grate and cut-out tiles that lie on the floor, with their grid label. */
export function tileMarks(tiles: IRoomFloorTiles | null | undefined, floor: FloorSpec): TileMark[] {
  if (!tiles || !floor.measured) return [];
  const widthMm = floor.floorWidth * 1000;
  const depthMm = floor.floorDepth * 1000;
  return tiles.tiles
    .filter((tile) => tile.col * tiles.tile_mm < widthMm && tile.row * tiles.tile_mm < depthMm)
    .map((tile) => {
      const x = (tile.col + 0.5) * tiles.tile_mm;
      const y = (tile.row + 0.5) * tiles.tile_mm;
      return {
        kind: tile.kind,
        openPercent: tile.open_percent ?? null,
        label: tileLabel(tile.col * tiles.tile_mm, tile.row * tiles.tile_mm, tiles.tile_mm),
        position: roomMmToScene(x, y, 0, floor),
        sizeM: tiles.tile_mm / 1000,
      };
    });
}

/** Counts for the layer switches and the capacity panel. */
export function geometryCounts(geometry: IRoomGeometry | null | undefined, tiles: IRoomFloorTiles | null | undefined) {
  const openings = geometry?.walls.flatMap((wall) => wall.openings) ?? [];
  return {
    walls: geometry?.walls.length ?? 0,
    doors: openings.filter((opening) => opening.kind !== "window").length,
    windows: openings.filter((opening) => opening.kind === "window").length,
    columns: geometry?.columns.length ?? 0,
    perforated: tiles?.tiles.filter((tile) => tile.kind === "perforated" || tile.kind === "grate").length ?? 0,
    cutouts: tiles?.tiles.filter((tile) => tile.kind === "cutout").length ?? 0,
  };
}
