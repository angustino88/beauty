import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { StationStatus } from "../../config/stationThresholds";
import { STATUS_COLORS } from "../../utils/stationVisual";
import { alertLight, glowMaterial, UNIT_SPHERE } from "../../utils/sceneMaterials";
import { SharedMesh } from "./SharedMesh";

const CORE_RADIUS = 0.09;
const HALO_RADIUS = 0.13;

/** Status light above a station. Warnings pulse slowly and critical states fast; both glow through bloom. */
export function StationBeacon({ status, height }: { status: StationStatus; height: number }) {
  const alert = status === "warning" || status === "critical";
  return (
    <group position={[0, height + 0.22, 0]}>
      {alert ? (
        <AlertLight status={status} />
      ) : (
        <SharedMesh
          geometry={UNIT_SPHERE}
          material={glowMaterial(STATUS_COLORS[status], status === "unknown" ? 0.4 : 2)}
          scale={CORE_RADIUS}
        />
      )}
    </group>
  );
}

function AlertLight({ status }: { status: "warning" | "critical" }) {
  const halo = useRef<Group>(null);
  const { core: coreMaterial, halo: haloMaterial } = alertLight(STATUS_COLORS[status]);
  useFrame(({ clock }) => {
    const speed = status === "critical" ? 5 : 2.4;
    const wave = (Math.sin(clock.elapsedTime * speed) + 1) / 2;
    halo.current?.scale.setScalar(1 + wave * 1.4);
    // Every light of this status writes the same values, so sharing the materials changes nothing on screen.
    const materials = alertLight(STATUS_COLORS[status]);
    materials.halo.opacity = 0.45 * (1 - wave);
    materials.core.emissiveIntensity = 2 + wave * 2.5;
  });
  return (
    <>
      <SharedMesh geometry={UNIT_SPHERE} material={coreMaterial} scale={CORE_RADIUS} />
      <group ref={halo}>
        <SharedMesh geometry={UNIT_SPHERE} material={haloMaterial} scale={HALO_RADIUS} />
      </group>
    </>
  );
}
