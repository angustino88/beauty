import { Line } from '@react-three/drei';
import { SceneHtml } from './SceneHtml';
import { memo, useState } from 'react';
import type { FloorSpec } from '../../types';
import { SCENE_FLOOR_Y, SCENE_FLOOR_Z_OFFSET } from '../../utils/dcimSimulation';

export interface MeasurementSegment {
  id: number;
  start: [number, number, number];
  end: [number, number, number];
}

function formatDistance(a: [number, number, number], b: [number, number, number]) {
  const dx = Math.abs(b[0] - a[0]);
  const dy = Math.abs(b[1] - a[1]);
  const dz = Math.abs(b[2] - a[2]);
  const dist = Math.hypot(dx, dy, dz);
  return {
    distM: dist,
    distMm: Math.round(dist * 1000),
    dxM: dx,
    dzM: dz,
    dyM: dy,
  };
}

/**
 * Interactive 3D Laser Tape Measure tool:
 * Click any two points on the raised floor to pin a glowing cyan laser dimension line
 * reporting exact distance in metres & millimetres plus ΔX / ΔZ clearance axes.
 */
export const MeasurementLayer = memo(function MeasurementLayer({
  active,
  floor,
  segments,
  onAddSegment,
}: {
  active: boolean;
  floor: FloorSpec;
  segments: MeasurementSegment[];
  onAddSegment: (start: [number, number, number], end: [number, number, number]) => void;
}) {
  const [anchor, setAnchor] = useState<[number, number, number] | null>(null);
  const [cursor, setCursor] = useState<[number, number, number] | null>(null);

  const pickY = SCENE_FLOOR_Y + 0.04;

  return (
    <group name="dcim-measurement-layer">
      {/* Interactive floor pick plane when laser ruler is armed */}
      {active && (
        <mesh
          position={[0, pickY, SCENE_FLOOR_Z_OFFSET]}
          rotation={[-Math.PI / 2, 0, 0]}
          onPointerMove={(e) => {
            e.stopPropagation();
            // Snap gently to 50 mm increments for clean floor measurements.
            const sx = Math.round(e.point.x * 20) / 20;
            const sz = Math.round(e.point.z * 20) / 20;
            setCursor([sx, pickY, sz]);
          }}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.stopPropagation();
            const pt: [number, number, number] = [
              Math.round(e.point.x * 20) / 20,
              pickY,
              Math.round(e.point.z * 20) / 20,
            ];
            if (!anchor) {
              setAnchor(pt);
            } else {
              onAddSegment(anchor, pt);
              setAnchor(null);
            }
          }}
        >
          <planeGeometry args={[floor.floorWidth + 2, floor.floorDepth + 2]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {/* Live preview cursor reticle */}
      {active && cursor && (
        <mesh position={cursor} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.08, 0.14, 24]} />
          <meshBasicMaterial color="#22d3ee" toneMapped={false} />
        </mesh>
      )}

      {/* Live rubber-band laser segment */}
      {active && anchor && cursor && (
        <DimensionSegment start={anchor} end={cursor} preview />
      )}

      {/* Pinned measurement segments */}
      {segments.map((seg) => (
        <DimensionSegment key={seg.id} start={seg.start} end={seg.end} />
      ))}
    </group>
  );
});

function DimensionSegment({
  start,
  end,
  preview = false,
}: {
  start: [number, number, number];
  end: [number, number, number];
  preview?: boolean;
}) {
  const m = formatDistance(start, end);
  const mid: [number, number, number] = [
    (start[0] + end[0]) / 2,
    Math.max(start[1], end[1]) + 0.18,
    (start[2] + end[2]) / 2,
  ];
  const color = preview ? '#fde047' : '#22d3ee';

  return (
    <group>
      <Line points={[start, end]} color={color} lineWidth={preview ? 2.5 : 3} dashed={preview} dashSize={0.15} gapSize={0.08} />
      <mesh position={start}>
        <sphereGeometry args={[0.07, 12, 12]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh position={end}>
        <sphereGeometry args={[0.07, 12, 12]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      {m.distM > 0.05 && (
        <SceneHtml position={mid} center style={{ pointerEvents: 'none' }} zIndexRange={[14, 0]}>
          <div className={`dcim-measure-pill${preview ? ' is-preview' : ''}`}>
            <strong>{m.distM.toFixed(2)} m</strong>
            <span>
              {m.distMm} mm (ΔX {m.dxM.toFixed(2)} · ΔZ {m.dzM.toFixed(2)})
            </span>
          </div>
        </SceneHtml>
      )}
    </group>
  );
}
