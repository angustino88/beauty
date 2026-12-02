import { Component, Suspense, useMemo, type ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { Box3, Vector3 } from "three";
import type { VisualModel } from "./api";
import { DRACO_DECODER_PATH, withKtx2 } from "./decoders";

class ModelBoundary extends Component<
  { children: ReactNode; fallback: ReactNode; onError?: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError?.();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function LoadedModel({
  model,
  dimensions,
  fitFootprint = false,
  children,
}: {
  model: VisualModel;
  dimensions: [number, number, number];
  fitFootprint?: boolean;
  children?: (surfaceHeight: number, footprint: [number, number]) => ReactNode;
}) {
  const gl = useThree((state) => state.gl);
  // Draco (local decoder), Meshopt (bundled with three) and KTX2 textures; nothing is fetched from a CDN.
  const { scene } = useGLTF(model.url, DRACO_DECODER_PATH, true, withKtx2(gl));
  const [w, h, d] = dimensions;
  const { object, scale, center, bottom, height, footprint } = useMemo(() => {
    const object = scene.clone(true);
    object.rotation.y += (model.rotation * Math.PI) / 180;
    object.updateMatrixWorld(true);
    const box = new Box3().setFromObject(object);
    const size = box.getSize(new Vector3());
    if (
      ![size.x, size.y, size.z].every(
        (value) => Number.isFinite(value) && value > 0,
      )
    )
      throw new Error("Model has invalid bounds");
    const factor = Math.min(w / size.x, h / size.y, d / size.z) * model.scale;
    const scale: [number, number, number] = fitFootprint
      ? [w / size.x, Math.min(w / size.x, d / size.z), d / size.z]
      : [factor, factor, factor];
    object.traverse((node) => {
      node.castShadow = true;
      node.receiveShadow = true;
    });
    return {
      object,
      scale,
      center: box.getCenter(new Vector3()),
      bottom: box.min.y,
      height: size.y * scale[1],
      footprint: [size.x * scale[0], size.z * scale[2]] as [number, number],
    };
  }, [scene, model.rotation, model.scale, w, h, d, fitFootprint]);
  return (
    <group
      position={fitFootprint ? [0, 0, 0] : [
        (model.offset_x ?? 0) * w,
        (model.offset_y ?? 0) * h,
        (model.offset_z ?? 0) * d,
      ]}
    >
      <group scale={scale}>
        <group position={[-center.x, -bottom, -center.z]}>
          <primitive object={object} />
        </group>
      </group>
      {children?.(height * model.surface, footprint)}
    </group>
  );
}
export function ImportedModel({
  fallback,
  onError,
  ...props
}: {
  model: VisualModel;
  dimensions: [number, number, number];
  fitFootprint?: boolean;
  fallback: ReactNode;
  onError?: () => void;
  children?: (surfaceHeight: number, footprint: [number, number]) => ReactNode;
}) {
  return (
    <ModelBoundary
      key={props.model.cacheKey}
      fallback={fallback}
      onError={onError}
    >
      <Suspense fallback={fallback}>
        <LoadedModel {...props} />
      </Suspense>
    </ModelBoundary>
  );
}
