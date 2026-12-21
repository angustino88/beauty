import type { FiveSMarkupShape } from '@/shared/api/generated/api';

/** Draws markup shapes (0-1 coordinates) over a photo. The image itself is never changed. */
export function MarkupOverlay({ markup }: { markup: readonly FiveSMarkupShape[] }) {
  if (!markup.length) return null;
  return (
    <svg className="tw:pointer-events-none tw:absolute tw:inset-0 tw:size-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <marker id="five-s-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto">
          <path d="M0,0 L10,5 L0,10 z" fill="context-stroke" />
        </marker>
      </defs>
      {markup.map((shape, index) => {
        const color = shape.color || '#ff3b30';
        const [x, y, w, h] = [shape.x * 100, shape.y * 100, shape.w * 100, shape.h * 100];
        if (shape.type === 'circle')
          return <ellipse key={index} cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} fill="none" stroke={color} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />;
        if (shape.type === 'arrow')
          return <line key={index} x1={x} y1={y} x2={x + w} y2={y + h} stroke={color} strokeWidth={2} markerEnd="url(#five-s-arrow)" vectorEffect="non-scaling-stroke" />;
        return <rect key={index} x={x} y={y} width={w} height={h} fill="none" stroke={color} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />;
      })}
    </svg>
  );
}
