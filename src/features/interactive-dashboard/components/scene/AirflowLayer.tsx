import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { FloorSpec, StationData } from "../../types";
import { STATION_THRESHOLDS } from "../../config/stationThresholds";
import { heatColor, normalise } from "../../utils/overlays";
import {
  roomMmToScene,
  type SimulatedNodeState,
  type SimulatedStationState,
  isCoolingKind,
} from "../../utils/dcimSimulation";

const FLOOR_Y = -1.4;
const PARTICLES_PER_STATION = 14;
const PARTICLES_PER_CRAC = 12;

interface ParticleSeed {
  stationPos: [number, number, number];
  rotation: number;
  width: number;
  height: number;
  depth: number;
  kind: "intake" | "exhaust" | "crac_supply";
  phase: number;
  laneX: number;
  laneY: number;
  speed: number;
  tempNorm: number;
}

/**
 * Animated 3D DCIM thermal airflow visualization using a single instanced draw call:
 * cool blue intake streams enter the front (+Z) of each station, warm-to-hot exhaust
 * plumes rise from the rear/top scaled by live + simulated temperature, and active CRAC/CRAH
 * units project cold air streams across the floor plenum.
 */
export function AirflowLayer({
  stations,
  simulatedStations,
  simulatedNodes,
  floor,
}: {
  stations: StationData[];
  simulatedStations?: Record<number, SimulatedStationState>;
  simulatedNodes?: Record<number, SimulatedNodeState>;
  floor?: FloorSpec;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => {
    const particle = new THREE.Object3D();
    particle.rotation.order = "YXZ";
    return particle;
  }, []);

  const seeds = useMemo<ParticleSeed[]>(() => {
    const list: ParticleSeed[] = [];
    for (const station of stations) {
      if (!station.position) continue;
      const sim = simulatedStations?.[station.id];
      if (sim?.failoverState === "blackout") continue; // Powered-off rack has no active fan exhaust.

      const effectiveTemp = sim?.simulatedTempC ?? station.temperature;
      const isThermalRelevant =
        station.modelKind === "rack" ||
        effectiveTemp != null ||
        (station.powerUsage != null && station.powerUsage > 0);
      if (!isThermalRelevant) continue;

      const tempNorm =
        effectiveTemp != null
          ? normalise(effectiveTemp, [18, STATION_THRESHOLDS.temperature.critical])
          : 0.35;
      const [w, h, d] = station.dimensions;

      for (let i = 0; i < PARTICLES_PER_STATION; i++) {
        const intake = i < PARTICLES_PER_STATION / 2;
        const idx = intake ? i : i - PARTICLES_PER_STATION / 2;
        const half = PARTICLES_PER_STATION / 2;
        list.push({
          stationPos: station.position,
          rotation: station.rotation,
          width: w,
          height: h,
          depth: d,
          kind: intake ? "intake" : "exhaust",
          phase: idx / half + ((station.id * 0.17) % 1),
          laneX: (((idx * 37) % 11) / 10 - 0.5) * Math.min(w * 0.68, 0.7),
          laneY: 0.18 + (((idx * 53) % 10) / 10) * Math.max(0.4, h * 0.62),
          speed: intake ? 0.42 : 0.48 + tempNorm * 0.4,
          tempNorm,
        });
      }
    }

    // Active CRAC/CRAH cooling supply streams across the floor toward center hall.
    if (simulatedNodes && floor) {
      for (const simNode of Object.values(simulatedNodes)) {
        const kind = simNode.node.kind.value;
        if (!isCoolingKind(kind) || simNode.state === "failed" || simNode.state === "deenergized") {
          continue;
        }
        const pos = roomMmToScene(simNode.node.position_x_mm, simNode.node.position_y_mm, 0, floor);
        const rot = -((simNode.node.orientation_degrees * Math.PI) / 180);
        const w = simNode.node.width_mm / 1000;
        const d = simNode.node.depth_mm / 1000;
        for (let i = 0; i < PARTICLES_PER_CRAC; i++) {
          list.push({
            stationPos: [pos[0], 0, pos[2]],
            rotation: rot,
            width: w,
            height: 0.5,
            depth: d,
            kind: "crac_supply",
            phase: i / PARTICLES_PER_CRAC + ((simNode.node.id * 0.23) % 1),
            laneX: ((i % 4) / 3 - 0.5) * Math.min(w * 0.75, 0.8),
            laneY: 0.12 + (i % 3) * 0.1,
            speed: 0.55,
            tempNorm: 0,
          });
        }
      }
    }
    return list;
  }, [stations, simulatedStations, simulatedNodes, floor]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh || !seeds.length) return;
    const color = new THREE.Color();
    seeds.forEach((seed, index) => {
      if (seed.kind === "crac_supply") {
        color.set("#22d3ee");
      } else if (seed.kind === "intake") {
        color.set("#38bdf8");
      } else {
        const [r, g, b] = heatColor(Math.max(0.45, seed.tempNorm));
        color.setRGB(r / 255, g / 255, b / 255);
      }
      mesh.setColorAt(index, color);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [seeds]);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh || !seeds.length) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i];
      const u = (t * s.speed + s.phase) % 1;
      let lx = s.laneX;
      let ly: number;
      let lz: number;
      let scaleY: number;

      if (s.kind === "crac_supply") {
        lz = s.depth * 0.5 + 0.15 + u * 2.4;
        ly = s.laneY;
        scaleY = 0.06 + Math.sin(u * Math.PI) * 0.08;
      } else if (s.kind === "intake") {
        lz = s.depth * 0.5 + 0.78 * (1 - u);
        ly = s.laneY;
        scaleY = 0.05 + Math.sin(u * Math.PI) * 0.06;
      } else {
        lz = -(s.depth * 0.5 + 0.14 + u * 0.52);
        ly = s.laneY + u * (0.75 + s.tempNorm * 0.65);
        lx += Math.sin(u * Math.PI * 2 + s.phase * 6) * 0.04;
        scaleY = 0.07 + Math.sin(u * Math.PI) * 0.12;
      }

      const cos = Math.cos(s.rotation);
      const sin = Math.sin(s.rotation);
      const wx = s.stationPos[0] + lx * cos + lz * sin;
      const wz = s.stationPos[2] - lx * sin + lz * cos;
      const wy = FLOOR_Y + ly;

      dummy.position.set(wx, wy, wz);
      if (s.kind === "crac_supply") {
        // Local +Z maps to (sin(rotation), 0, cos(rotation)); YXZ rotates +Y cone tip onto +Z then yaws around world Y.
        dummy.rotation.set(Math.PI / 2, s.rotation, 0);
        dummy.scale.set(0.05, 0.34 * Math.sin(u * Math.PI) + 0.05, 0.05);
      } else if (s.kind === "intake") {
        // Intake travels in -Z local (toward the rack front face).
        dummy.rotation.set(Math.PI / 2, s.rotation + Math.PI, 0);
        dummy.scale.set(0.035, 0.24 * Math.sin(u * Math.PI) + 0.04, 0.035);
      } else {
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.048, scaleY * 2.2, 0.048);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (!seeds.length) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, seeds.length]}
      frustumCulled={false}
      renderOrder={2}
    >
      <coneGeometry args={[0.7, 1.8, 6]} />
      <meshBasicMaterial transparent opacity={0.72} depthWrite={false} toneMapped={false} />
    </instancedMesh>
  );
}
