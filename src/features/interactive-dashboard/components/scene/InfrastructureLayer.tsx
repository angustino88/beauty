import { SceneHtml } from './SceneHtml';
import { useFrame } from '@react-three/fiber';
import { memo, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { DcimInfrastructureNode, PowerFeedBus } from '../../api/dcimTopologyApi';
import type { FloorSpec } from '../../types';
import { isCoolingKind, roomMmToScene, type SimulatedNodeState } from '../../utils/dcimSimulation';
import { ImportedModel } from '../../models/ImportedModel';
import { useVisualModel } from '../../models/useVisualModel';
import { useSceneLabel } from '../../hooks/useSceneLabel';
import { LABEL_ALWAYS, LABEL_PRIORITY, labelSize } from '../../utils/labelLayout';
import { flatMaterial, surfaceMaterial, UNIT_BOX } from '../../utils/sceneMaterials';
import { SharedMesh } from './SharedMesh';

const FEED_COLORS: Record<PowerFeedBus, string> = {
  feed_a: '#38bdf8',
  feed_b: '#f59e0b',
  dual: '#a78bfa',
  none: '#64748b',
};

const ENCLOSURE_COLORS: Partial<Record<string, string>> = {
  fire_panel: '#4a1d1d',
  ups: '#1c293c',
  patch_panel: '#251e3d',
};

function stateColor(sim: SimulatedNodeState): string {
  if (sim.state === 'failed') return '#ef4444';
  if (sim.state === 'overloaded') return '#f43f5e';
  if (sim.state === 'deenergized') return '#475569';
  if (sim.state === 'warning') return '#fbbf24';
  if (isCoolingKind(sim.node.kind.value)) return '#22d3ee';
  if (sim.node.kind.value === 'fire_panel') return '#f87171';
  if (sim.node.kind.value === 'leak_sensor') return '#60a5fa';
  if (sim.node.kind.value === 'patch_panel') return '#e879f9';
  if (sim.node.kind.value === 'cable_tray') return '#94a3b8';
  return FEED_COLORS[sim.node.power_feed.value] ?? '#38bdf8';
}

function CracFan({ radius, y, active }: { radius: number; y: number; active: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_state, delta) => {
    if (ref.current && active) {
      ref.current.rotation.y += delta * 6.5;
    }
  });
  return (
    <group ref={ref} position={[0, y, 0]}>
      {[0, 1, 2, 3].map((idx) => (
        <mesh key={idx} rotation={[0, (idx * Math.PI) / 2, 0]} position={[0, 0, 0]}>
          <boxGeometry args={[radius * 1.7, 0.02, radius * 0.28]} />
          <meshStandardMaterial color={active ? '#7dd3fc' : '#475569'} metalness={0.7} roughness={0.3} />
        </mesh>
      ))}
      <mesh>
        <cylinderGeometry args={[radius * 0.25, radius * 0.25, 0.04, 16]} />
        <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.25} />
      </mesh>
    </group>
  );
}

function FaultBeacon({ y, color }: { y: number; color: string }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const pulse = 0.7 + 0.55 * Math.sin(clock.elapsedTime * 7);
    ref.current.scale.setScalar(pulse);
  });
  return (
    <mesh ref={ref} position={[0, y, 0]}>
      <octahedronGeometry args={[0.16, 0]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.2} toneMapped={false} />
    </mesh>
  );
}

/** Places of a cable tray's rungs along its length. */
function rungs(length: number) {
  const count = Math.max(4, Math.min(22, Math.round(length * 2.5)));
  return Array.from({ length: count }, (_, index) => ((index + 0.5) / count - 0.5) * length);
}

function nodeReading({ node, state, utilization, ratedW, loadW }: SimulatedNodeState) {
  if (state === 'failed') return 'TRIPPED';
  if (state === 'overloaded') return `OVERLOAD ${Math.round((utilization ?? 0) * 100)}%`;
  if (state === 'deenergized') return 'NO POWER';
  return ratedW ? `${(loadW / 1000).toFixed(1)}/${(ratedW / 1000).toFixed(0)} kW` : node.kind.label;
}

function badgePriority(state: SimulatedNodeState['state'], selected: boolean) {
  if (selected) return LABEL_ALWAYS;
  if (state === 'failed' || state === 'overloaded') return LABEL_PRIORITY.critical;
  return state === 'warning' || state === 'deenergized' ? LABEL_PRIORITY.warning : LABEL_PRIORITY.plain;
}

/** Code and load of a cabinet or tray. In a crowded view it gives way to more important labels. */
function NodeBadge({ sim, accent, at, height, selected, hovered }: {
  sim: SimulatedNodeState;
  accent: string;
  at: readonly [number, number, number];
  height: number;
  selected: boolean;
  hovered: boolean;
}) {
  const { node, state } = sim;
  const reading = nodeReading(sim);
  const shown = useSceneLabel(
    `node:${node.id}`,
    [at[0], at[1] + height, at[2]],
    labelSize([node.code, reading]),
    badgePriority(state, selected),
  );
  if (!shown && !hovered) return null;
  return (
    <SceneHtml
      key={shown ? 'placed' : 'hover'}
      position={[0, height, 0]}
      center
      style={{ pointerEvents: 'none' }}
      zIndexRange={shown ? [11, 0] : [20, 20]}
    >
      <div className={`dcim-infra-badge is-${state}`} style={{ borderLeftColor: accent }}>
        <strong>{node.code}</strong>
        <span>{reading}</span>
      </div>
    </SceneHtml>
  );
}

function NodeMesh({
  sim,
  floor,
  selected,
  traced,
  dimmed,
  showLabels,
  onSelect,
}: {
  sim: SimulatedNodeState;
  floor: FloorSpec;
  selected: boolean;
  traced: boolean;
  dimmed: boolean;
  showLabels: boolean;
  onSelect: (nodeId: number) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const { node } = sim;
  const w = Math.max(0.18, node.width_mm / 1000);
  const d = Math.max(0.18, node.depth_mm / 1000);
  const h = Math.max(0.08, node.height_mm / 1000);
  const basePos = useMemo(
    () => roomMmToScene(node.position_x_mm, node.position_y_mm, node.elevation_mm, floor),
    [node.position_x_mm, node.position_y_mm, node.elevation_mm, floor],
  );
  const rotY = -((node.orientation_degrees * Math.PI) / 180);
  const accent = stateColor(sim);
  const kind = node.kind.value;
  const opacity = dimmed ? 0.25 : 1;
  const util = sim.utilization != null ? Math.min(1.2, Math.max(0, sim.utilization)) : 0;
  const alarm = sim.state === 'failed' || sim.state === 'overloaded';

  const model = useVisualModel(node.visual_model_id);
  // Plinth and body of a floor-standing cabinet; a library model replaces them when the node has one.
  const enclosure = (
    <>
      {/* Base plinth */}
      <SharedMesh
        geometry={UNIT_BOX}
        material={surfaceMaterial({ color: '#111e2e', metalness: 0.5, roughness: 0.5, opacity })}
        position={[0, 0.05, 0]}
        scale={[w + 0.06, 0.1, d + 0.06]}
        castShadow
        receiveShadow
      />
      {/* Main enclosure */}
      <SharedMesh
        geometry={UNIT_BOX}
        material={surfaceMaterial({
          color: isCoolingKind(kind) ? '#1e3a4c' : (ENCLOSURE_COLORS[kind] ?? '#1b2d42'),
          metalness: 0.55,
          roughness: 0.4,
          emissive: selected || traced ? accent : alarm ? '#ef4444' : '#000000',
          emissiveIntensity: selected ? 0.28 : alarm ? 0.35 : traced ? 0.14 : 0,
          opacity,
        })}
        position={[0, h / 2 + 0.04, 0]}
        scale={[w, h - 0.08, d]}
        castShadow
        receiveShadow
      />
    </>
  );

  return (
    <group
      position={basePos}
      rotation={[0, rotY, 0]}
      onClick={(e) => {
        if (e.delta < 5) {
          e.stopPropagation();
          onSelect(node.id);
        }
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = '';
      }}
    >
      {/* Overhead busway or ladder cable tray */}
      {kind === 'busway' || kind === 'cable_tray' ? (
        <group position={[0, h / 2, 0]}>
          {/* Left & right rails */}
          {[-1, 1].map((side) => (
            <SharedMesh
              key={side}
              geometry={UNIT_BOX}
              material={surfaceMaterial({
                color: kind === 'busway' ? '#24364a' : '#475569', metalness: 0.75, roughness: 0.35, opacity,
              })}
              position={[0, 0, side * (d * 0.42)]}
              scale={[w, h * 0.85, Math.max(0.04, d * 0.16)]}
              castShadow
            />
          ))}
          {kind === 'busway' ? (
            /* Glowing copper/aluminum power bus bar strip */
            <SharedMesh
              geometry={UNIT_BOX}
              material={surfaceMaterial({
                color: accent,
                metalness: 0,
                roughness: 1,
                emissive: accent,
                emissiveIntensity: sim.state === 'failed' || sim.state === 'deenergized' ? 0.1 : selected || traced ? 1.8 : 0.85,
                toneMapped: false,
                opacity,
              })}
              position={[0, -h * 0.15, 0]}
              scale={[w * 0.98, h * 0.35, d * 0.5]}
            />
          ) : (
            /* Metallic ladder rungs */
            rungs(w).map((x) => (
              <SharedMesh
                key={x}
                geometry={UNIT_BOX}
                material={surfaceMaterial({ color: '#64748b', metalness: 0.8, roughness: 0.3, opacity })}
                position={[x, 0, 0]}
                scale={[0.035, h * 0.45, d * 0.84]}
              />
            ))
          )}
        </group>
      ) : (
        /* Floor-standing cabinet: UPS, PDU, CRAC/CRAH, or Core Switch / Patch Panel */
        <group>
          {model ? (
            <ImportedModel model={model} dimensions={[w, h, d]} fallback={enclosure} />
          ) : (
            enclosure
          )}
          {/* Front vertical status & feed stripe */}
          <SharedMesh
            geometry={UNIT_BOX}
            material={surfaceMaterial({
              color: accent,
              metalness: 0,
              roughness: 1,
              emissive: accent,
              emissiveIntensity: sim.state === 'deenergized' ? 0.1 : 1.4,
              toneMapped: false,
              opacity,
            })}
            position={[-w * 0.36, h * 0.52, d / 2 + 0.012]}
            scale={[0.045, h * 0.78, 0.016]}
          />
          {/* Live load / utilization meter bar on cabinet front */}
          {sim.ratedW != null && (
            <group position={[w * 0.1, h * 0.56, d / 2 + 0.015]}>
              <SharedMesh geometry={UNIT_BOX} material={flatMaterial('#0b1523')} scale={[w * 0.52, 0.08, 0.012]} />
              <SharedMesh
                geometry={UNIT_BOX}
                material={flatMaterial(util > 1 ? '#f43f5e' : util > 0.8 ? '#fbbf24' : '#34d399')}
                position={[-(w * 0.5) * (1 - Math.min(1, util)) * 0.5, 0, 0.008]}
                scale={[Math.max(0.02, w * 0.5 * Math.min(1, util)), 0.055, 0.01]}
              />
            </group>
          )}
          {/* CRAC / CRAH top discharge fan + intake grille */}
          {(kind === 'crac' || kind === 'crah' || kind === 'in_row_cooler') && !model && (
            <>
              <mesh position={[0, h + 0.01, 0]}>
                <cylinderGeometry args={[Math.min(w, d) * 0.36, Math.min(w, d) * 0.38, 0.04, 24]} />
                <meshStandardMaterial color="#0f1e2e" metalness={0.7} roughness={0.3} />
              </mesh>
              <CracFan radius={Math.min(w, d) * 0.32} y={h + 0.04} active={sim.state !== 'failed' && sim.state !== 'deenergized'} />
              <mesh position={[0, h * 0.25, d / 2 + 0.012]}>
                <boxGeometry args={[w * 0.68, h * 0.28, 0.016]} />
                <meshStandardMaterial
                  color={sim.state === 'failed' ? '#7f1d1d' : '#0ea5e9'}
                  emissive={sim.state === 'failed' ? '#ef4444' : '#38bdf8'}
                  emissiveIntensity={sim.state === 'failed' ? 0.6 : 0.45}
                  roughness={0.35}
                />
              </mesh>
            </>
          )}
          {/* Selection ring */}
          {(selected || hovered || traced || alarm) && (
            <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[Math.hypot(w, d) * 0.55, Math.hypot(w, d) * 0.55 + 0.07, 48]} />
              <meshBasicMaterial
                color={alarm ? '#ef4444' : accent}
                toneMapped={false}
                transparent
                opacity={selected || sim.state === 'failed' ? 0.95 : 0.6}
                depthWrite={false}
              />
            </mesh>
          )}
        </group>
      )}

      {alarm && (
        <FaultBeacon y={h + 0.32} color={sim.state === 'failed' ? '#ef4444' : '#f43f5e'} />
      )}

      {(showLabels || alarm) && !dimmed && (
        <NodeBadge sim={sim} accent={accent} at={basePos} height={h + 0.26} selected={selected} hovered={hovered} />
      )}
    </group>
  );
}

const ELECTRICAL_CLEARANCE_KINDS = new Set(['ups', 'pdu', 'rpp', 'transformer', 'ats', 'transfer_switch', 'battery', 'panel', 'switchgear']);

function NecClearanceZone({ width, depth }: { width: number; depth: number }) {
  // NEC 110.26(A): minimum 914 mm (36 in) clear working depth x max(762 mm, equipment width) front clearance.
  const clearW = Math.max(0.762, width);
  const clearD = 0.914;
  return (
    <group position={[0, 0.014, depth / 2 + clearD / 2]} name="nec-110-26-clearance">
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <planeGeometry args={[clearW, clearD]} />
        <meshBasicMaterial color="#facc15" transparent opacity={0.14} depthWrite={false} toneMapped={false} />
      </mesh>
      <lineLoop position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <bufferGeometry
          attach="geometry"
          onUpdate={(geom) => {
            const hw = clearW / 2;
            const hd = clearD / 2;
            geom.setFromPoints([
              new THREE.Vector3(-hw, -hd, 0),
              new THREE.Vector3(hw, -hd, 0),
              new THREE.Vector3(hw, hd, 0),
              new THREE.Vector3(-hw, hd, 0),
            ]);
          }}
        />
        <lineBasicMaterial color="#facc15" transparent opacity={0.78} />
      </lineLoop>
    </group>
  );
}

export const InfrastructureLayer = memo(function InfrastructureLayer({
  nodes,
  nodesById,
  floor,
  selectedNodeId,
  tracedNodeIds,
  showLabels,
  onSelectNode,
  hiddenKinds,
  showClearanceZones = false,
}: {
  nodes: DcimInfrastructureNode[];
  nodesById: Record<number, SimulatedNodeState>;
  floor: FloorSpec;
  selectedNodeId: number | null;
  tracedNodeIds: ReadonlySet<number>;
  showLabels: boolean;
  onSelectNode: (nodeId: number) => void;
  /** Node kinds switched off in the room panel's layers. */
  hiddenKinds?: ReadonlySet<string>;
  /** Draw NEC 110.26 914×762 mm working-space clearance zones in front of electrical cabinets. */
  showClearanceZones?: boolean;
}) {
  const hasTrace = tracedNodeIds.size > 0;
  return (
    <group name="dcim-infrastructure-layer">
      {nodes.map((node) => {
        const sim = nodesById[node.id];
        if (!sim || hiddenKinds?.has(node.kind.value)) return null;
        const selected = selectedNodeId === node.id;
        const traced = tracedNodeIds.has(node.id);
        const w = Math.max(0.18, node.width_mm / 1000);
        const d = Math.max(0.18, node.depth_mm / 1000);
        const pos = roomMmToScene(node.position_x_mm, node.position_y_mm, node.elevation_mm, floor);
        const rotY = -((node.orientation_degrees * Math.PI) / 180);
        return (
          <group key={node.id}>
            <NodeMesh
              sim={sim}
              floor={floor}
              selected={selected}
              traced={traced}
              dimmed={hasTrace && !traced && !selected}
              showLabels={showLabels}
              onSelect={onSelectNode}
            />
            {showClearanceZones && ELECTRICAL_CLEARANCE_KINDS.has(node.kind.value) && (
              <group position={pos} rotation={[0, rotY, 0]}>
                <NecClearanceZone width={w} depth={d} />
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
});
