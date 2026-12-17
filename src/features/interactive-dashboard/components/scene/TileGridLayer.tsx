import { useState } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import type { FloorSpec } from "../../types";
import { roomMmToScene } from "../../utils/dcimSimulation";
import { TILE_MM, tileAtScene, tileColumnLabel, tileCounts, tileLabelStep, tileRowLabel } from "../../utils/floorTiles";
import { SceneText } from "./SceneText";

const FLAT: [number, number, number] = [-Math.PI / 2, 0, 0];
const LABEL_Y = -1.388;
const TILE_M = TILE_MM / 1000;

/**
 * TIA-606 floor grid of a measured room: column letters along the back wall, row numbers along the left wall,
 * and the tile under the pointer. The labels match the placement review's `grid_location`.
 * On an unmeasured floor the room keeps its row and column slot grid instead.
 */
export function TileGridLayer({
  floor,
  hover = true,
  onFloorClick,
}: {
  floor: FloorSpec;
  hover?: boolean;
  /** Clicks on bare floor (the hover plane takes them, so the scene's "clicked nothing" handler would not run). */
  onFloorClick?: () => void;
}) {
  const [hovered, setHovered] = useState<{ column: number; row: number; label: string } | null>(null);
  if (!floor.measured) return null;
  const { columns, rows } = tileCounts(floor);
  const columnStep = tileLabelStep(columns);
  const rowStep = tileLabelStep(rows);
  const fontSize = Math.min(0.2, TILE_M * 0.34);
  const backZ = roomMmToScene(0, 0, 0, floor)[2] - 0.22;
  const leftX = roomMmToScene(0, 0, 0, floor)[0] - 0.3;
  const centre = roomMmToScene((floor.floorWidth * 1000) / 2, (floor.floorDepth * 1000) / 2, 0, floor);
  const tileCentre = (column: number, row: number) =>
    roomMmToScene((column + 0.5) * TILE_MM, (row + 0.5) * TILE_MM, 0, floor);

  function move(event: ThreeEvent<PointerEvent>) {
    const next = tileAtScene(event.point.x, event.point.z, floor);
    if (next?.label !== hovered?.label) setHovered(next);
  }

  return (
    <group name="dcim-tile-grid">
      {Array.from({ length: Math.ceil(columns / columnStep) }, (_, index) => index * columnStep).map((column) => (
        <SceneText
          key={`c${column}`}
          position={[tileCentre(column, 0)[0], LABEL_Y, backZ]}
          rotation={FLAT}
          fontSize={fontSize}
          color="#8fb3c9"
        >
          {tileColumnLabel(column)}
        </SceneText>
      ))}
      {Array.from({ length: Math.ceil(rows / rowStep) }, (_, index) => index * rowStep).map((row) => (
        <SceneText
          key={`r${row}`}
          position={[leftX, LABEL_Y, tileCentre(0, row)[2]]}
          rotation={FLAT}
          fontSize={fontSize}
          color="#8fb3c9"
        >
          {tileRowLabel(row)}
        </SceneText>
      ))}
      {hover && (
        <mesh
          position={[centre[0], LABEL_Y - 0.004, centre[2]]}
          rotation={FLAT}
          onPointerMove={move}
          onPointerOut={() => setHovered(null)}
          onClick={(event) => {
            if (event.delta < 5) onFloorClick?.();
          }}
        >
          <planeGeometry args={[floor.floorWidth, floor.floorDepth]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
      {hover && hovered && (
        <group position={tileCentre(hovered.column, hovered.row)}>
          <mesh position={[0, 0.012, 0]} rotation={FLAT}>
            <planeGeometry args={[TILE_M * 0.96, TILE_M * 0.96]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.28} depthWrite={false} />
          </mesh>
          <SceneText position={[0, 0.02, 0]} rotation={FLAT} fontSize={fontSize * 0.9} color="#0b3b57">
            {hovered.label}
          </SceneText>
        </group>
      )}
    </group>
  );
}
