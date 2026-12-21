import { useFrame } from '@react-three/fiber';
import { memo, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { STATION_THRESHOLDS } from '../../config/stationThresholds';
import type { FloorSpec, StationData } from '../../types';
import { heatColor, normalise, type ThermalPalette } from '../../utils/overlays';
import { SCENE_FLOOR_Y, SCENE_FLOOR_Z_OFFSET, type SimulatedStationState } from '../../utils/dcimSimulation';

const LAYERS_Y = [0.35, 1.05, 1.75, 2.35];

interface ThermalVoxel {
  x: number;
  y: number;
  z: number;
  norm: number;
  cellW: number;
  cellD: number;
  phase: number;
}

/**
 * 3D Volumetric Thermal Plume Field rendered in a single InstancedMesh draw call.
 * Models vertical thermal stratification (cool intake near floor -> warm mid-rack -> hot rising exhaust)
 * and responds live to both real telemetry and What-If CRAC cooling failure ΔT predictions.
 */
export const VolumetricThermalLayer = memo(function VolumetricThermalLayer({
  stations,
  simulatedStations,
  floor,
  palette = 'classic',
}: {
  stations: StationData[];
  simulatedStations: Record<number, SimulatedStationState>;
  floor: FloorSpec;
  palette?: ThermalPalette;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const voxels = useMemo<ThermalVoxel[]>(() => {
    const sources = stations
      .map((st) => {
        if (!st.position) return null;
        const sim = simulatedStations[st.id];
        const temp = sim?.simulatedTempC ?? st.temperature;
        if (temp == null) return null;
        return {
          x: st.position[0],
          z: st.position[2],
          temp,
          delta: sim?.deltaTempC ?? 0,
        };
      })
      .filter((s): s is NonNullable<typeof s> => s != null);

    if (!sources.length) return [];

    const nx = Math.max(8, Math.min(20, Math.round(floor.floorWidth * 1.1)));
    const nz = Math.max(6, Math.min(18, Math.round(floor.floorDepth * 1.1)));
    const cellW = floor.floorWidth / nx;
    const cellD = floor.floorDepth / nz;
    const radius = Math.max(2.2, Math.min(floor.floorWidth, floor.floorDepth) * 0.2);
    const domain: [number, number] = [18, STATION_THRESHOLDS.temperature.critical + 5];

    const list: ThermalVoxel[] = [];
    for (let iz = 0; iz < nz; iz++) {
      const wz = SCENE_FLOOR_Z_OFFSET - floor.floorDepth / 2 + (iz + 0.5) * cellD;
      for (let ix = 0; ix < nx; ix++) {
        const wx = -floor.floorWidth / 2 + (ix + 0.5) * cellW;
        let weighted = 0;
        let weights = 0;
        let nearest = Infinity;
        for (const src of sources) {
          const dist = Math.hypot(src.x - wx, src.z - wz);
          nearest = Math.min(nearest, dist);
          const w = 1 / (dist * dist + 0.4);
          weighted += src.temp * w;
          weights += w;
        }
        if (!weights || nearest > radius * 1.15) continue;
        const baseTemp = weighted / weights;
        for (let iy = 0; iy < LAYERS_Y.length; iy++) {
          // Vertical buoyancy stratification: upper layers accumulate hotter exhaust plumes.
          const stratifiedTemp = baseTemp + iy * 2.4;
          const norm = normalise(stratifiedTemp, domain);
          if (norm < 0.22 && iy > 1) continue; // Keep upper air clear over cool zones.
          list.push({
            x: wx,
            y: SCENE_FLOOR_Y + LAYERS_Y[iy],
            z: wz,
            norm,
            cellW: cellW * 0.78,
            cellD: cellD * 0.78,
            phase: (ix * 0.37 + iz * 0.61 + iy * 0.9) % (Math.PI * 2),
          });
        }
      }
    }
    return list;
  }, [stations, simulatedStations, floor]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh || !voxels.length) return;
    const color = new THREE.Color();
    voxels.forEach((v, i) => {
      const [r, g, b] = heatColor(v.norm, palette);
      color.setRGB(r / 255, g / 255, b / 255);
      mesh.setColorAt(i, color);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [voxels, palette]);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh || !voxels.length) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < voxels.length; i++) {
      const v = voxels[i];
      const breathe = 0.88 + 0.12 * Math.sin(t * 1.4 + v.phase);
      const lift = Math.sin(t * 0.9 + v.phase) * 0.04;
      dummy.position.set(v.x, v.y + lift, v.z);
      dummy.scale.set(v.cellW * breathe, (0.28 + v.norm * 0.24) * breathe, v.cellD * breathe);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (!voxels.length) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, voxels.length]}
      frustumCulled={false}
      renderOrder={3}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial transparent opacity={0.18} depthWrite={false} toneMapped={false} />
    </instancedMesh>
  );
});
