import { useEffect, useState, type ReactNode } from "react";
import { useThree } from "@react-three/fiber";
import { BatcherContext } from "../../hooks/useBatchedMeshes";
import { InstanceBatcher, PICK_ONLY_LAYER } from "../../utils/instanceBatcher";

/**
 * Everything in the room that repeats from station to station. Parts and models in here that share a geometry and a
 * material are drawn in one call, so a hall of 400 racks costs about as much as one with four.
 */
export function SceneBatch({ children }: { children: ReactNode }) {
  const [batcher] = useState(() => new InstanceBatcher());
  const raycaster = useThree((state) => state.raycaster);
  useEffect(() => {
    // The meshes a batch draws are off the camera's layer but still take the pointer.
    raycaster.layers.enable(PICK_ONLY_LAYER);
  }, [raycaster]);
  useEffect(() => () => batcher.dispose(), [batcher]);
  return (
    <BatcherContext value={batcher}>
      {children}
      {/* After the stations: it reads the world matrices the scene has just updated. */}
      <primitive object={batcher} dispose={null} />
    </BatcherContext>
  );
}
