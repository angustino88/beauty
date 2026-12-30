import { createContext, useContext, useEffect, useSyncExternalStore } from "react";
import type { LabelRegistry } from "../utils/labelRegistry";

/** The room's labels; null outside the room, where every label is shown. */
export const LabelContext = createContext<LabelRegistry | null>(null);

const never = () => () => {};

/** Enters a label for a place on the screen; true while it has one. */
export function useSceneLabel(
  id: string,
  [x, y, z]: readonly [number, number, number],
  { width, height }: { width: number; height: number },
  priority: number,
): boolean {
  const registry = useContext(LabelContext);
  useEffect(() => {
    registry?.set(id, { anchor: [x, y, z], width, height, priority });
  }, [registry, id, x, y, z, width, height, priority]);
  useEffect(() => () => registry?.delete(id), [registry, id]);
  return useSyncExternalStore(registry?.subscribe ?? never, () => registry?.isShown(id) ?? true);
}
