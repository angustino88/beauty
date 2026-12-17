import type { FloorSpec } from "../types";
import { sceneToRoomMm } from "./dcimSimulation.ts";

/** Raised-floor tile size; the backend's placement review uses the same 600 mm grid. */
export const TILE_MM = 600;

/** Column letters of the TIA-606 floor grid: two letters, from `AA` (same rule as the backend). */
export function tileColumnLabel(column: number): string {
  const index = Math.max(0, Math.floor(column));
  return String.fromCharCode(65 + (Math.floor(index / 26) % 26)) + String.fromCharCode(65 + (index % 26));
}

/** Row numbers of the floor grid: two digits, from `01`. */
export function tileRowLabel(row: number): string {
  return String(Math.max(0, Math.floor(row)) + 1).padStart(2, "0");
}

/**
 * Grid location of the tile under a room point (millimetres from the back-left corner), e.g. `AE04`.
 * Matches `grid_location` in `GET /rooms/{id}/placement-review` for a footprint's back-left corner.
 */
export function tileLabel(xMm: number, yMm: number, tileMm: number = TILE_MM): string {
  const column = Math.max(0, Math.floor(xMm / tileMm));
  const row = Math.max(0, Math.floor(yMm / tileMm));
  return `${tileColumnLabel(column)}${tileRowLabel(row)}`;
}

/** Tile under a scene point, or `null` outside the room. */
export function tileAtScene(
  x: number,
  z: number,
  floor: FloorSpec,
  tileMm: number = TILE_MM,
): { column: number; row: number; label: string } | null {
  const [xMm, yMm] = sceneToRoomMm(x, z, floor);
  if (xMm < 0 || yMm < 0 || xMm > floor.floorWidth * 1000 || yMm > floor.floorDepth * 1000) return null;
  const column = Math.floor(xMm / tileMm);
  const row = Math.floor(yMm / tileMm);
  return { column, row, label: tileLabel(xMm, yMm, tileMm) };
}

/** Number of tile columns and rows that cover a measured floor (partial tiles count). */
export function tileCounts(floor: Pick<FloorSpec, "floorWidth" | "floorDepth">, tileMm: number = TILE_MM) {
  return {
    columns: Math.max(1, Math.ceil((floor.floorWidth * 1000) / tileMm - 1e-6)),
    rows: Math.max(1, Math.ceil((floor.floorDepth * 1000) / tileMm - 1e-6)),
  };
}

/** Label every tile on small floors and every 2nd or 5th one on large floors, so edge labels never overlap. */
export function tileLabelStep(count: number): number {
  if (count <= 30) return 1;
  if (count <= 60) return 2;
  return 5;
}

/** Parse a grid location such as `ae4` or `AE04` (search input), or `null`. */
export function parseTileLabel(text: string): { column: number; row: number } | null {
  const match = /^([a-z])([a-z])\s*0*(\d{1,3})$/i.exec(text.trim());
  if (!match) return null;
  const [first, second] = [match[1].toUpperCase(), match[2].toUpperCase()];
  const row = Number(match[3]) - 1;
  if (row < 0) return null;
  return { column: (first.charCodeAt(0) - 65) * 26 + (second.charCodeAt(0) - 65), row };
}
