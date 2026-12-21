import { useMemo } from "react";
import type { IRoomFloorTiles, IRoomGeometry } from "@/features/spaces/room/types";
import type { FloorSpec } from "../../types";
import { columnBoxes, tileMarks, wallPieces } from "../../utils/roomGeometry";
import { SceneText } from "./SceneText";

const FLAT: [number, number, number] = [-Math.PI / 2, 0, 0];

const TILE_COLORS = { perforated: "#38bdf8", grate: "#22d3ee", cutout: "#0b1220" } as const;

/**
 * The room's own walls, doors, windows and columns from `Room.geometry`, cut away at a fixed height so the
 * camera still sees the racks. Drawn only on a measured floor, where millimetres map to the scene.
 */
export function RoomWallsLayer({ geometry, floor, cutawayMm }: {
  geometry: IRoomGeometry | null | undefined;
  floor: FloorSpec;
  /** Height the walls and columns are cut at; the default lets the overview camera see over them. */
  cutawayMm?: number;
}) {
  const pieces = useMemo(() => wallPieces(geometry, floor, cutawayMm), [geometry, floor, cutawayMm]);
  const columns = useMemo(() => columnBoxes(geometry, floor, cutawayMm), [geometry, floor, cutawayMm]);
  if (pieces.length === 0 && columns.length === 0) return null;
  return (
    <group name="dcim-room-walls">
      {pieces.map((piece, index) => (
        <mesh
          key={`w${index}`}
          position={piece.position}
          rotation={[0, piece.rotationY, 0]}
          castShadow={piece.kind === "wall"}
          receiveShadow
        >
          <boxGeometry args={piece.size} />
          {piece.kind === "glass" ? (
            <meshPhysicalMaterial color="#9cd8f0" transparent opacity={0.28} roughness={0.06} depthWrite={false} />
          ) : piece.kind === "threshold" ? (
            <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.8} toneMapped={false} />
          ) : (
            <meshStandardMaterial color="#c9d3dc" roughness={0.85} metalness={0.05} />
          )}
        </mesh>
      ))}
      {columns.map((column, index) => (
        <mesh key={`c${index}`} position={column.position} castShadow receiveShadow>
          <boxGeometry args={column.size} />
          <meshStandardMaterial color="#9aa8b5" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

/** Perforated, grate and cut-out raised-floor tiles from `Room.floor_tiles`, with their open area. */
export function FloorTileKindsLayer({
  tiles,
  floor,
  showLabels,
}: {
  tiles: IRoomFloorTiles | null | undefined;
  floor: FloorSpec;
  showLabels: boolean;
}) {
  const marks = useMemo(() => tileMarks(tiles, floor), [tiles, floor]);
  if (marks.length === 0) return null;
  return (
    <group name="dcim-floor-tile-kinds">
      {marks.map((mark) => (
        <group key={mark.label} position={mark.position}>
          <mesh position={[0, 0.006, 0]} rotation={FLAT}>
            <planeGeometry args={[mark.sizeM * 0.94, mark.sizeM * 0.94]} />
            <meshBasicMaterial
              color={TILE_COLORS[mark.kind]}
              transparent
              opacity={mark.kind === "cutout" ? 0.85 : 0.18 + ((mark.openPercent ?? 25) / 100) * 0.5}
              depthWrite={false}
            />
          </mesh>
          {showLabels && mark.openPercent != null && (
            <SceneText position={[0, 0.014, 0]} rotation={FLAT} fontSize={mark.sizeM * 0.22} color="#0b3b57">
              {`${mark.openPercent}%`}
            </SceneText>
          )}
        </group>
      ))}
    </group>
  );
}
