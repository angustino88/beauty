import { heatHex } from "../../utils/overlays";
import { COLUMN_BASE_MATERIAL, colorStep, glowMaterial, UNIT_CYLINDER } from "../../utils/sceneMaterials";
import { SharedMesh } from "./SharedMesh";

/** Glowing column beside a station whose height and colour show the selected metric (0–1). */
export function MetricColumn({ level, offset }: { level: number; offset: [number, number] }) {
  const height = 0.25 + level * 2.6;
  return (
    <group position={[offset[0], -1.4, offset[1]]}>
      <SharedMesh geometry={UNIT_CYLINDER} material={COLUMN_BASE_MATERIAL} position={[0, 0.02, 0]} scale={[0.2, 0.04, 0.2]} />
      <SharedMesh
        geometry={UNIT_CYLINDER}
        material={glowMaterial(heatHex(colorStep(level)), 1.4)}
        position={[0, height / 2 + 0.04, 0]}
        scale={[0.11, height, 0.11]}
      />
    </group>
  );
}
