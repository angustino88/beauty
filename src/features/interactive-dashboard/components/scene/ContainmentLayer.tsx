import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { DcimContainmentZone } from '../../api/dcimTopologyApi';
import type { FloorSpec } from '../../types';
import { roomMmToScene } from '../../utils/dcimSimulation';
import { SceneText } from './SceneText';
import { easeToward } from '../../utils/easing';

const ZONE_STYLE: Record<string, { tint: string; edge: string; label: string }> = {
  cold_aisle: { tint: '#0ea5e9', edge: '#38bdf8', label: 'COLD AISLE' },
  hot_aisle: { tint: '#f97316', edge: '#fb923c', label: 'HOT AISLE' },
  ambient: { tint: '#94a3b8', edge: '#cbd5e1', label: 'AMBIENT' },
};

function usePerforatedTileTexture(color: string) {
  const tex = useMemo(() => {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'rgba(14, 165, 233, 0.14)';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, size - 4, size - 4);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.7;
    for (let y = 18; y < size - 12; y += 16) {
      for (let x = 18; x < size - 12; x += 16) {
        ctx.fillRect(x, y, 6, 6);
      }
    }
    const result = new THREE.CanvasTexture(canvas);
    result.wrapS = result.wrapT = THREE.RepeatWrapping;
    return result;
  }, [color]);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** One end door: a glass leaf that slides sideways when open. */
function EndDoor({ end, w, d, h, tint, open }: { end: -1 | 1; w: number; d: number; h: number; tint: string; open: boolean }) {
  const leaf = useRef<THREE.Group>(null);
  const invalidate = useThree((state) => state.invalidate);
  // Starts closed; the frame loop eases the leaf to its state, so an open door slides open on first show.
  const progress = useRef(0);
  useEffect(() => {
    invalidate();
  }, [open, invalidate]);
  useFrame((state, delta) => {
    const target = open ? 1 : 0;
    if (progress.current === target || !leaf.current) return;
    progress.current = easeToward(progress.current, target, delta);
    if (Math.abs(progress.current - target) < 1e-3) progress.current = target;
    leaf.current.position.x = progress.current * d * 0.48;
    state.invalidate();
  });
  return (
    <group position={[end * (w / 2), 0, 0]} rotation={[0, Math.PI / 2, 0]}>
      <group ref={leaf}>
        <mesh>
          <planeGeometry args={[d * 0.5, h]} />
          <meshPhysicalMaterial color={tint} transparent opacity={0.16} roughness={0.1} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[d * 0.25, 0, 0]}>
          <boxGeometry args={[0.04, h, 0.04]} />
          <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.3} />
        </mesh>
      </group>
      {/* The fixed leaf stays in place; the door opening is the moving leaf's half. */}
      <mesh position={[-d * 0.25, 0, 0]}>
        <planeGeometry args={[d * 0.5, h]} />
        <meshPhysicalMaterial color={tint} transparent opacity={0.14} roughness={0.1} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function ContainmentBox({
  zone,
  floor,
  doorsOpen,
  showLabels,
}: {
  zone: DcimContainmentZone;
  floor: FloorSpec;
  doorsOpen: boolean;
  showLabels: boolean;
}) {
  const style = ZONE_STYLE[zone.zone_type.value] ?? ZONE_STYLE.ambient;
  const isCold = zone.zone_type.value === 'cold_aisle';
  const w = Math.max(0.4, zone.width_mm / 1000);
  const d = Math.max(0.4, zone.depth_mm / 1000);
  const h = Math.max(0.8, zone.height_mm / 1000);
  const basePos = useMemo(
    () => roomMmToScene(zone.x_mm, zone.y_mm, 0, floor),
    [zone.x_mm, zone.y_mm, floor],
  );
  const perforated = usePerforatedTileTexture(style.edge);
  perforated.repeat.set(Math.max(1, Math.round(w / 0.6)), Math.max(1, Math.round(d / 0.6)));
  const edges = useMemo(() => {
    const box = new THREE.BoxGeometry(w, h, d);
    const geom = new THREE.EdgesGeometry(box);
    box.dispose();
    return geom;
  }, [w, h, d]);
  useEffect(() => () => edges.dispose(), [edges]);

  return (
    <group position={basePos}>
      {/* Raised-floor perforated diffuser tiles (cold aisle) or thermal floor zone tint */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <planeGeometry args={[w, d]} />
        {isCold ? (
          <meshBasicMaterial map={perforated} transparent opacity={0.85} depthWrite={false} toneMapped={false} />
        ) : (
          <meshBasicMaterial color={style.tint} transparent opacity={0.14} depthWrite={false} toneMapped={false} />
        )}
      </mesh>

      {/* Enclosed translucent glass containment roof, struts & end-of-aisle sliding doors */}
      {zone.is_enclosed && (
        <group position={[0, h / 2, 0]}>
          {/* Glazed roof panel */}
          <mesh position={[0, h / 2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[w, d]} />
            <meshPhysicalMaterial
              color={style.tint}
              transparent
              opacity={0.18}
              roughness={0.08}
              metalness={0.1}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* End-of-aisle sliding containment doors (-X and +X ends) */}
          {([-1, 1] as const).map((end) => (
            <EndDoor key={end} end={end} w={w} d={d} h={h} tint={style.tint} open={doorsOpen} />
          ))}
          {/* Corner aluminum containment posts */}
          {[-1, 1].flatMap((sx) =>
            [-1, 1].map((sz) => (
              <mesh key={`${sx}-${sz}`} position={[sx * (w / 2), 0, sz * (d / 2)]}>
                <boxGeometry args={[0.05, h, 0.05]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.3} />
              </mesh>
            )),
          )}
          {/* Crisp perimeter wireframe */}
          <lineSegments geometry={edges}>
            <lineBasicMaterial color={style.edge} transparent opacity={0.55} />
          </lineSegments>
        </group>
      )}

      {showLabels && (
        <>
          {/* Aisle name on the floor (CA-1, HA-1), readable from above and in plan view */}
          <SceneText
            position={[0, 0.03, zone.is_enclosed ? 0 : -Math.min(0.24, d * 0.22)]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={Math.max(0.2, Math.min(0.42, Math.min(w, d) * 0.3))}
            color={isCold ? '#075985' : style.edge}
            anchorX="center"
            anchorY="middle"
          >
            {`${zone.code}${zone.is_enclosed ? ' · contained' : ''}`}
          </SceneText>

          {/* Aisle & ASHRAE class badge */}
          <SceneText
            position={[0, zone.is_enclosed ? h + 0.08 : 0.04, zone.is_enclosed ? 0 : Math.min(0.24, d * 0.22)]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={Math.max(0.14, Math.min(w, d) * 0.13)}
            color={style.edge}
            anchorX="center"
            anchorY="middle"
          >
            {`${zone.code} · ${style.label} · ${zone.ashrae_class.value.toUpperCase()} (${Number(zone.target_temp_min_c)}–${Number(zone.target_temp_max_c)} °C)`}
          </SceneText>
        </>
      )}
    </group>
  );
}

export const ContainmentLayer = memo(function ContainmentLayer({
  zones,
  floor,
  doorsOpen = false,
  showLabels = true,
}: {
  zones: DcimContainmentZone[];
  floor: FloorSpec;
  /** End doors of enclosed aisles slide open. */
  doorsOpen?: boolean;
  showLabels?: boolean;
}) {
  if (!zones.length) return null;
  return (
    <group name="dcim-containment-layer">
      {zones.map((zone) => (
        <ContainmentBox key={zone.id} zone={zone} floor={floor} doorsOpen={doorsOpen} showLabels={showLabels} />
      ))}
    </group>
  );
});
