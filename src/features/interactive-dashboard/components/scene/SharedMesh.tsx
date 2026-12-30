import { useRef } from "react";
import type { ThreeElements } from "@react-three/fiber";
import type { BufferGeometry, Material, Mesh } from "three";
import { useBatchedMesh } from "../../hooks/useBatchedMeshes";

type Props = Omit<ThreeElements["mesh"], "ref" | "geometry" | "material" | "children"> & {
  geometry: BufferGeometry;
  material: Material;
  /** False for a mesh whose material changes from frame to frame. */
  batched?: boolean;
};

/**
 * A mesh whose geometry and material other meshes use too, such as a status light. In the room it is drawn together
 * with them. Size it with `scale`, not with its own geometry.
 */
export function SharedMesh({ geometry, material, batched = true, ...props }: Props) {
  const ref = useRef<Mesh>(null);
  useBatchedMesh(ref, material, batched);
  return <mesh ref={ref} geometry={geometry} material={material} {...props} />;
}
