import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { RackLayout } from "../../models/rackZone";
import { easeToward } from "../../utils/easing";
import {
  RACK_DEVICE_WIDTH_M,
  RACK_END_M,
  SCHEMATIC_DOORS,
  cageNutHeights,
  labelledUnits,
  railPlanes,
  unitCentre,
} from "../../utils/rackGeometry";
import { SceneText } from "./SceneText";

/** Drawn size of the rack frame in metres (the shell's own size, or the schematic rack's). */
export interface RackFrame {
  width: number;
  depth: number;
  height: number;
}

function SchematicDoor({
  hinge,
  width,
  height,
  angleDeg,
  open,
  xray,
  onToggle,
}: {
  hinge: [number, number, number];
  width: number;
  height: number;
  angleDeg: number;
  open: boolean;
  xray: boolean;
  onToggle: () => void;
}) {
  const leaf = useRef<THREE.Group>(null);
  const target = open ? THREE.MathUtils.degToRad(angleDeg) : 0;
  useFrame((_state, delta) => {
    const node = leaf.current;
    if (node) node.rotation.y = easeToward(node.rotation.y, target, delta);
  });
  const side = Math.sign(width);
  return (
    <group position={hinge} ref={leaf}>
      <group
        position={[width / 2, 0, 0]}
        onClick={(e) => {
          if (e.delta < 5) {
            e.stopPropagation();
            onToggle();
          }
        }}
      >
        {/* Perforated steel: drawn see-through so the units stay visible with the door shut. */}
        <mesh>
          <boxGeometry args={[Math.abs(width), height, 0.012]} />
          <meshStandardMaterial
            color="#2b3f57"
            metalness={0.55}
            roughness={0.45}
            transparent
            opacity={xray ? 0.08 : 0.32}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[side * (Math.abs(width) / 2 - 0.035), 0, 0.016]}>
          <boxGeometry args={[0.018, Math.min(0.32, height * 0.18), 0.022]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
}

/** Schematic rack shell at its real size: plinth, roof, uprights, side panels and hinged doors. */
export function SchematicRackShell({
  frame,
  openParts,
  xray,
  onTogglePart,
  sidePanelOpacity = 1,
}: {
  frame: RackFrame;
  openParts: ReadonlySet<string>;
  xray: boolean;
  onTogglePart: (id: string) => void;
  /** Below 1 the side panels are drawn see-through, so a view from the side still shows the interior. */
  sidePanelOpacity?: number;
}) {
  const { width: w, depth: d, height: h } = frame;
  const doorH = h - 2 * RACK_END_M;
  return (
    <group name="schematic-rack-shell">
      {[RACK_END_M / 2, h - RACK_END_M / 2].map((y) => (
        <mesh key={y} position={[0, y, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, RACK_END_M, d]} />
          <meshStandardMaterial color="#1e2f44" metalness={0.5} roughness={0.45} />
        </mesh>
      ))}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}-${sz}`} position={[sx * (w / 2 - 0.022), h / 2, sz * (d / 2 - 0.022)]} castShadow>
            <boxGeometry args={[0.04, h - 2 * RACK_END_M, 0.04]} />
            <meshStandardMaterial color="#2b3f57" metalness={0.6} roughness={0.4} />
          </mesh>
        )),
      )}
      {/* Side panels: static until the storage_spec has a detach actuator (see docs/dcim-api-requests.md). */}
      {[-1, 1].map((sx) => (
        <mesh key={sx} name={sx < 0 ? "panel_left" : "panel_right"} position={[sx * (w / 2 - 0.006), h / 2, 0]}>
          <boxGeometry args={[0.012, doorH, d - 0.06]} />
          <meshStandardMaterial
            color="#263950"
            metalness={0.45}
            roughness={0.5}
            transparent={xray || sidePanelOpacity < 1}
            opacity={xray ? 0.12 : sidePanelOpacity}
            depthWrite={!xray && sidePanelOpacity >= 1}
          />
        </mesh>
      ))}
      <SchematicDoor
        hinge={[-w / 2 + 0.01, h / 2, d / 2 + 0.008]}
        width={w - 0.02}
        height={doorH}
        angleDeg={SCHEMATIC_DOORS[0].open_angle_deg ?? -110}
        open={openParts.has("door_front")}
        xray={xray}
        onToggle={() => onTogglePart("door_front")}
      />
      <SchematicDoor
        hinge={[-w / 2 + 0.01, h / 2, -d / 2 - 0.008]}
        width={w - 0.02}
        height={doorH}
        angleDeg={SCHEMATIC_DOORS[1].open_angle_deg ?? 110}
        open={openParts.has("door_rear")}
        xray={xray}
        onToggle={() => onTogglePart("door_rear")}
      />
    </group>
  );
}

/** Four vertical rails with cage-nut holes, U numbers on the front and rear, and the rail depth. */
export function RackRails({ units, layout, frame }: { units: number; layout: RackLayout; frame: RackFrame }) {
  const holes = useMemo(() => cageNutHeights(units, layout), [units, layout]);
  const { front, rear, railDepth } = railPlanes(frame.depth);
  const railX = RACK_DEVICE_WIDTH_M / 2 - 0.004;
  const span = units * layout.pitch;
  const holeMesh = useRef<THREE.InstancedMesh>(null);
  const holePlacements = useMemo(
    () =>
      [-1, 1].flatMap((sx) =>
        [front, rear].flatMap((z) => holes.map((y) => [sx * railX, y, z + (z === front ? 0.008 : -0.008)] as const)),
      ),
    [holes, front, rear, railX],
  );
  useLayoutEffect(() => {
    const mesh = holeMesh.current;
    if (!mesh) return;
    const matrix = new THREE.Matrix4();
    holePlacements.forEach(([x, y, z], index) => {
      mesh.setMatrixAt(index, matrix.makeTranslation(x, y, z));
    });
    mesh.count = holePlacements.length;
    mesh.instanceMatrix.needsUpdate = true;
  }, [holePlacements]);

  return (
    <group name="rack-rails">
      {[-1, 1].flatMap((sx) =>
        [front, rear].map((z) => (
          <mesh key={`${sx}-${z}`} position={[sx * railX, layout.bottom + span / 2, z]}>
            <boxGeometry args={[0.016, span, 0.014]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.3} />
          </mesh>
        )),
      )}
      <instancedMesh ref={holeMesh} args={[undefined, undefined, Math.max(1, holePlacements.length)]}>
        <boxGeometry args={[0.0095, 0.0095, 0.004]} />
        <meshBasicMaterial color="#0b1523" />
      </instancedMesh>
      {/* U numbers printed on the rail faces, reading inward, so the uprights never hide them. */}
      {labelledUnits(units).map((u) => {
        const y = unitCentre(layout, u);
        const fontSize = Math.min(0.024, layout.pitch * 0.6);
        return (
          <group key={`u-${u}`}>
            <SceneText
              position={[-railX + 0.01, y, front + 0.014]}
              fontSize={fontSize}
              color="#7dd3fc"
              anchorX="left"
              anchorY="middle"
            >
              {`U${u}`}
            </SceneText>
            <SceneText
              position={[railX - 0.01, y, rear - 0.014]}
              rotation={[0, Math.PI, 0]}
              fontSize={fontSize}
              color="#7dd3fc"
              anchorX="left"
              anchorY="middle"
            >
              {`U${u}`}
            </SceneText>
          </group>
        );
      })}
      <SceneText
        position={[0, layout.bottom + span + 0.03, (front + rear) / 2]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.035}
        color="#94a3b8"
        anchorX="center"
        anchorY="middle"
      >
        {`Rail depth ${Math.round(railDepth * 1000)} mm`}
      </SceneText>
      {/* A/B rack PDUs (0U) behind the rear rails: feed A cyan on the left, feed B amber on the right. */}
      {[
        [-1, "#0c4a6e", "#38bdf8"],
        [1, "#78350f", "#f59e0b"],
      ].map(([sx, color, glow]) => (
        <mesh
          key={String(sx)}
          position={[(sx as number) * (frame.width / 2 - 0.05), layout.bottom + span / 2, rear - 0.12]}
        >
          <boxGeometry args={[0.03, span * 0.92, 0.03]} />
          <meshStandardMaterial color={color as string} emissive={glow as string} emissiveIntensity={0.65} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}
