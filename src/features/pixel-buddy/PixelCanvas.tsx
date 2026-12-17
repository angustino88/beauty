import { memo, useLayoutEffect, useRef } from 'react';
import type { PixelRun } from './mangoTypes';
import styles from './PixelBuddy.module.css';

export interface PixelLayer {
  runs: readonly PixelRun[];
  /** Moves the whole layer, in art pixels. */
  dx?: number;
  dy?: number;
  /** Paints these colours instead, for the dark theme. */
  recolor?: Readonly<Record<string, string>>;
}

interface PixelCanvasProps {
  /** Size in art pixels. */
  width: number;
  height: number;
  /** CSS pixels per art pixel. Whole numbers keep every pixel the same size. */
  scale: number;
  layers: readonly PixelLayer[];
  className?: string;
}

/**
 * Paints pixel layers on a canvas. Each art pixel is a whole number of device pixels, so edges
 * stay sharp on any screen. Always decorative: callers describe the picture in text.
 */
export const PixelCanvas = memo(function PixelCanvas({ width, height, scale, layers, className }: PixelCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const unit = Math.max(1, Math.round(scale * (window.devicePixelRatio || 1)));
    if (canvas.width !== width * unit) canvas.width = width * unit;
    if (canvas.height !== height * unit) canvas.height = height * unit;
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (const layer of layers) {
      const dx = layer.dx ?? 0;
      const dy = layer.dy ?? 0;
      for (const [x, y, w, color] of layer.runs) {
        context.fillStyle = layer.recolor?.[color] ?? color;
        context.fillRect((x + dx) * unit, (y + dy) * unit, w * unit, unit);
      }
    }
  }, [width, height, scale, layers]);

  return (
    <canvas
      ref={ref}
      className={[styles.canvas, className].filter(Boolean).join(' ')}
      style={{ width: width * scale, aspectRatio: `${width} / ${height}` }}
      aria-hidden="true"
    />
  );
});
