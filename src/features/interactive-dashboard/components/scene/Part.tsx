import { MeshStandardMaterial } from "three";
import { UNIT_BOX } from "../../utils/sceneMaterials";
import { SharedMesh } from "./SharedMesh";

type Vector = [number, number, number];

// Every schematic part is a scaled unit box. Sharing one geometry and one material per colour keeps GPU memory
// and shader programs constant however many stations, benches and devices a room shows.
const materials = new Map<string, MeshStandardMaterial>();

function material(color: string, glow: boolean, overlay: boolean) {
  const key = `${color}:${glow ? 1 : 0}:${overlay ? 1 : 0}`;
  let cached = materials.get(key);
  if (!cached) {
    cached = new MeshStandardMaterial({
      color,
      roughness: 0.58,
      metalness: 0.35,
      emissive: glow ? color : "#000000",
      // Above the bloom threshold, so status strips glow softly.
      emissiveIntensity: glow ? 1.6 : 0,
      toneMapped: !glow,
      // A mat laid on a model's shelf shares its top face with that shelf; pulling it towards the camera in the
      // depth test makes it win every pixel, so the two never swap (flicker) as the camera moves.
      ...(overlay ? { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 } : {}),
    });
    materials.set(key, cached);
  }
  return cached;
}

export function Part({
  position,
  size,
  color,
  glow = false,
  overlay = false,
}: {
  position: Vector;
  size: Vector;
  color: string;
  glow?: boolean;
  /** Drawn in front of any surface it touches, for mats and plates that sit on another part or a model's shelf. */
  overlay?: boolean;
}) {
  return (
    <SharedMesh
      position={position}
      scale={size}
      geometry={UNIT_BOX}
      material={material(color, glow, overlay)}
      castShadow
      receiveShadow
    />
  );
}
