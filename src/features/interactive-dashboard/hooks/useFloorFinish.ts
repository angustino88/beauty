import { useCallback, useEffect, useState } from "react";

/**
 * Neutral floor finishes for the room view. `roughness` keeps them matte and `sheen` is how much of the studio
 * environment light they pick up: a floor faces the large overhead light panel, so at full strength it washes out
 * to near-white and blooms. Each stays grey or warm-grey so racks (blue, purple, teal), selection
 * outlines (cyan) and the heat and airflow overlays read clearly on top of it.
 */
export const FLOOR_FINISHES = [
  { key: "raised", label: "Raised floor", base: "#aab1b8", seam: "#8a939c", fastener: "#717b85", tileMm: null, fasteners: true, roughness: 0.9, sheen: 0.3 },
  { key: "concrete", label: "Sealed concrete", base: "#a7abaf", seam: "#8f9499", fastener: null, tileMm: 1200, fasteners: false, roughness: 0.95, sheen: 0.25 },
  { key: "vinyl", label: "Anti-static vinyl", base: "#bdb6aa", seam: "#a59e92", fastener: null, tileMm: 600, fasteners: false, roughness: 0.85, sheen: 0.3 },
  { key: "epoxy", label: "Dark epoxy", base: "#4d5560", seam: "#5f6872", fastener: null, tileMm: 1200, fasteners: false, roughness: 0.6, sheen: 0.45 },
] as const;

export type FloorFinish = (typeof FLOOR_FINISHES)[number];
export type FloorFinishKey = FloorFinish["key"];

/** Tile edge in metres the floor texture repeats at: the finish's own joint, else the room's raised-floor tile. */
export function floorTileMetres(finish: FloorFinish, tileMm?: number | null): number {
  const mm = finish.tileMm ?? (tileMm && tileMm > 0 ? tileMm : 600);
  return mm / 1000;
}

const PREFIX = "dcim.floorFinish.";
const EVENT = "dcim-floor-finish";

export function floorFinish(key: string | null | undefined): FloorFinish {
  return FLOOR_FINISHES.find((finish) => finish.key === key) ?? FLOOR_FINISHES[0];
}

function read(roomId: number | null | undefined): FloorFinishKey {
  if (roomId == null) return FLOOR_FINISHES[0].key;
  try {
    return floorFinish(localStorage.getItem(`${PREFIX}${roomId}`)).key;
  } catch {
    return FLOOR_FINISHES[0].key;
  }
}

/** The floor finish chosen for a room, kept in this browser per room. */
export function useFloorFinish(roomId: number | null | undefined) {
  const [state, setState] = useState(() => ({ roomId, key: read(roomId) }));
  // Follow room changes during render rather than in an effect, so a new room never draws the old room's finish.
  const current = state.roomId === roomId ? state : { roomId, key: read(roomId) };
  if (current !== state) setState(current);
  useEffect(() => {
    const sync = () => setState({ roomId, key: read(roomId) });
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [roomId]);
  const choose = useCallback(
    (next: FloorFinishKey) => {
      if (roomId != null) {
        try {
          localStorage.setItem(`${PREFIX}${roomId}`, next);
        } catch {
          // Keep the choice for this session only.
        }
      }
      setState({ roomId, key: next });
      window.dispatchEvent(new Event(EVENT));
    },
    [roomId],
  );
  return { key: current.key, finish: floorFinish(current.key), choose };
}
