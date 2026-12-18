import { useCallback, useEffect, useState } from "react";

/** Floor colours offered for shelf, drawer and bench surfaces, chosen to contrast with light and dark racks. */
export const SURFACE_COLORS = [
  { key: "slate", label: "Slate", color: "#334155" },
  { key: "teal", label: "Teal", color: "#1f6f6b" },
  { key: "blue", label: "Blue", color: "#2f5f8a" },
  { key: "green", label: "ESD green", color: "#2f6b3f" },
  { key: "sand", label: "Sand", color: "#b8a27a" },
] as const;

export type SurfaceColorKey = (typeof SURFACE_COLORS)[number]["key"];

const STORAGE_KEY = "dcim.surfaceColor";
const EVENT = "dcim-surface-color";

function read(): SurfaceColorKey {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (SURFACE_COLORS.some((option) => option.key === saved)) return saved as SurfaceColorKey;
  } catch {
    // Storage can be unavailable (private mode); fall back to the default.
  }
  return "slate";
}

/** The surface colour the user picked, shared by the storage and bench inspectors and kept in this browser. */
export function useSurfaceColor() {
  const [key, setKey] = useState<SurfaceColorKey>(read);
  useEffect(() => {
    const sync = () => setKey(read());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const choose = useCallback((next: SurfaceColorKey) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Keep the choice for this session only.
    }
    setKey(next);
    window.dispatchEvent(new Event(EVENT));
  }, []);
  const color = SURFACE_COLORS.find((option) => option.key === key)?.color ?? SURFACE_COLORS[0].color;
  return { key, color, choose };
}
