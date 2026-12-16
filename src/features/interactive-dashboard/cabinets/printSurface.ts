import { CanvasTexture, SRGBColorSpace } from "three";

// Redraw the artwork at its final resolution. Do not enlarge a preview bitmap.
// Multi-device racks share one map per device type and use a smaller working set.
export const printWidth = {
  room: 512,
  mounted: 2048,
  standalone: 4096,
} as const;

export function printSurface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.ceil(height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not allocate the model texture.");
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return { canvas, ctx, texture };
}
