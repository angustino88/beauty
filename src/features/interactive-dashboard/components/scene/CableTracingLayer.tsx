import { useFrame } from '@react-three/fiber';
import { memo, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { DcimTopologyLink } from '../../api/dcimTopologyApi';
import type { SimulatedLinkState } from '../../utils/dcimSimulation';

function linkColor(sim: SimulatedLinkState): string {
  if (sim.state === 'dead') return '#334155';
  if (sim.state === 'overloaded') return '#f43f5e';
  if (sim.state === 'failover') return '#fb923c';
  const kind = sim.link.link_type.value;
  if (kind === 'power') {
    if (sim.link.power_feed.value === 'feed_b') return '#f59e0b';
    if (sim.link.power_feed.value === 'dual') return '#a78bfa';
    return '#38bdf8';
  }
  if (kind === 'fiber') return '#e879f9';
  if (kind === 'copper') return '#34d399';
  return '#0ea5e9';
}

interface CurveBundle {
  link: DcimTopologyLink;
  sim: SimulatedLinkState;
  curve: THREE.CurvePath<THREE.Vector3>;
  color: string;
  radius: number;
  highlighted: boolean;
  dimmed: boolean;
}

function CableTube({ bundle }: { bundle: CurveBundle }) {
  const geometry = useMemo(() => {
    const segs = Math.max(12, Math.min(48, Math.round(bundle.sim.lengthM * 4)));
    return new THREE.TubeGeometry(bundle.curve, segs, bundle.radius, 7, false);
  }, [bundle.curve, bundle.radius, bundle.sim.lengthM]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const isDead = bundle.sim.state === 'dead';
  const isHot = bundle.sim.state === 'overloaded' || bundle.sim.state === 'failover';

  return (
    <mesh geometry={geometry} renderOrder={bundle.highlighted ? 4 : 2}>
      <meshStandardMaterial
        color={bundle.color}
        emissive={isDead ? '#000000' : bundle.color}
        emissiveIntensity={
          isDead ? 0 : bundle.dimmed ? 0.12 : bundle.highlighted ? 1.75 : isHot ? 1.5 : 0.7
        }
        roughness={0.35}
        metalness={0.4}
        transparent
        opacity={bundle.dimmed ? 0.16 : isDead ? 0.35 : bundle.highlighted ? 0.98 : 0.78}
        toneMapped={false}
      />
    </mesh>
  );
}

/**
 * 3D Power Chain, Fiber Trunk, Copper Patch, and Cooling Loop cable visualization
 * with animated directional energy/data packets rendered in a single InstancedMesh draw call.
 */
export const CableTracingLayer = memo(function CableTracingLayer({
  links,
  linksById,
  tracedLinkIds,
  filterType,
}: {
  links: DcimTopologyLink[];
  linksById: Record<number, SimulatedLinkState>;
  tracedLinkIds: ReadonlySet<number>;
  filterType: 'all' | 'power' | 'network' | 'cooling';
}) {
  const pulseRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const pointVec = useMemo(() => new THREE.Vector3(), []);
  const hasTrace = tracedLinkIds.size > 0;

  const bundles = useMemo<CurveBundle[]>(() => {
    const out: CurveBundle[] = [];
    for (const link of links) {
      const kind = link.link_type.value;
      if (filterType === 'power' && kind !== 'power') continue;
      if (filterType === 'network' && kind !== 'fiber' && kind !== 'copper') continue;
      if (filterType === 'cooling' && kind !== 'cooling') continue;

      const sim = linksById[link.id];
      if (!sim || sim.points.length < 2) continue;

      const path = new THREE.CurvePath<THREE.Vector3>();
      for (let i = 0; i < sim.points.length - 1; i++) {
        const a = new THREE.Vector3(...sim.points[i]);
        const b = new THREE.Vector3(...sim.points[i + 1]);
        if (a.distanceToSquared(b) > 1e-6) {
          path.add(new THREE.LineCurve3(a, b));
        }
      }
      if (!path.curves.length) continue;

      const highlighted = tracedLinkIds.has(link.id);
      const dimmed = hasTrace && !highlighted;
      const baseRadius = kind === 'power' ? 0.03 : kind === 'cooling' ? 0.036 : 0.02;
      out.push({
        link,
        sim,
        curve: path,
        color: linkColor(sim),
        radius: highlighted ? baseRadius * 1.45 : baseRadius,
        highlighted,
        dimmed,
      });
    }
    return out;
  }, [links, linksById, tracedLinkIds, hasTrace, filterType]);

  const activePulses = useMemo(
    () =>
      bundles.flatMap((bundle, bIdx) => {
        if (bundle.sim.state === 'dead' || bundle.dimmed) return [];
        const count = bundle.highlighted ? 3 : 2;
        return Array.from({ length: count }, (_, pIdx) => ({
          bundle,
          phase: (pIdx / count + (bIdx * 0.19) % 1) % 1,
          speed: bundle.sim.state === 'overloaded' ? 0.65 : bundle.highlighted ? 0.42 : 0.28,
        }));
      }),
    [bundles],
  );

  useEffect(() => {
    const mesh = pulseRef.current;
    if (!mesh || !activePulses.length) return;
    const color = new THREE.Color();
    activePulses.forEach((item, idx) => {
      color.set(item.bundle.color);
      mesh.setColorAt(idx, color);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [activePulses]);

  useFrame(({ clock }) => {
    const mesh = pulseRef.current;
    if (!mesh || !activePulses.length) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < activePulses.length; i++) {
      const item = activePulses[i];
      const u = (t * item.speed + item.phase) % 1;
      item.bundle.curve.getPointAt(u, pointVec);
      dummy.position.copy(pointVec);
      const s = item.bundle.highlighted ? 1.35 : 0.95;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (!bundles.length) return null;

  return (
    <group name="dcim-cable-tracing-layer">
      {bundles.map((bundle) => (
        <CableTube key={bundle.link.id} bundle={bundle} />
      ))}
      {activePulses.length > 0 && (
        <instancedMesh
          ref={pulseRef}
          args={[undefined, undefined, activePulses.length]}
          frustumCulled={false}
          renderOrder={5}
        >
          <sphereGeometry args={[0.055, 8, 8]} />
          <meshBasicMaterial toneMapped={false} transparent opacity={0.95} depthWrite={false} />
        </instancedMesh>
      )}
    </group>
  );
});
