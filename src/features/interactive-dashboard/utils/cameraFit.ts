/** Vertical field of view of the dashboard's perspective camera, in degrees (Screen.tsx). */
export const PERSPECTIVE_FOV_DEG = 42;
/** Direction of the isometric preset: equal parts right and front, raised by 0.88 of that. */
const ISO_DIRECTION: [number, number, number] = [1, 0.88, 1];

/**
 * Camera distance that fits a `width` x `depth` floor with equipment up to `height` in the isometric perspective
 * view, with `margin` to spare, using only `heightShare` of the frame's height (overlays cover the rest). It fits
 * the floor's projected extent, not a bounding sphere, so a flat room fills the frame: seen from 45 degrees across,
 * the floor spans (w + d) / sqrt 2 on screen, and up the screen that diagonal shortened by the elevation plus the
 * equipment height.
 */
export function isometricFitDistance(
  width: number,
  depth: number,
  aspect: number,
  { height = 2.6, margin = 1.1, heightShare = 1 }: { height?: number; margin?: number; heightShare?: number } = {},
) {
  const [x, y, z] = ISO_DIRECTION;
  const elevation = Math.atan2(y, Math.hypot(x, z));
  const across = (width + depth) / Math.SQRT2;
  const upward = across * Math.sin(elevation) + height * Math.cos(elevation);
  const tanV = Math.tan((PERSPECTIVE_FOV_DEG / 2) * (Math.PI / 180));
  const tanH = tanV * Math.max(0.1, aspect);
  const clear = Math.min(1, Math.max(0.2, heightShare));
  return Math.max(across / 2 / tanH, upward / 2 / (tanV * clear)) * margin;
}

/** Unit vector of the isometric preset, for placing the camera at a fitted distance. */
export function isometricDirection(): [number, number, number] {
  const [x, y, z] = ISO_DIRECTION;
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

