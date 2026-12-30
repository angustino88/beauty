import { useEffect, useState } from "react";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** Whether the person asked their system for less movement on the screen. */
export function useReducedMotion() {
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia(REDUCED_MOTION).matches);
  useEffect(() => {
    const preference = window.matchMedia(REDUCED_MOTION);
    const handleChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    preference.addEventListener("change", handleChange);
    return () => preference.removeEventListener("change", handleChange);
  }, []);
  return reducedMotion;
}
