import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { Box3, Vector3 } from "three";
import { markModelLoaded, modelLoadUrl, type VisualModel } from "./resolve";
import { DRACO_DECODER_PATH, withKtx2 } from "./decoders";
import { readRackZone, type RackZone } from "./rackZone";

/** How a rack model's rails map into the drawn model: its zone, vertical scale and lowest point (model metres). */
export interface RackFit {
  zone: RackZone | null;
  scale: number;
  floor: number;
}

type ModelChildren = (surfaceHeight: number, footprint: [number, number], rack: RackFit) => ReactNode;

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
  url,
  dimensions,
  fitFootprint = false,
  onLoaded,
  children,
}: {
  model: VisualModel;
  url: string;
  dimensions: [number, number, number];
  fitFootprint?: boolean;
  onLoaded?: () => void;
  children?: ModelChildren;
}) {
  const gl = useThree((state) => state.gl);
  // Draco (local decoder), Meshopt (bundled with three) and KTX2 textures; nothing is fetched from a CDN.
  const { scene, asset } = useGLTF(url, DRACO_DECODER_PATH, true, withKtx2(gl));
  const zone = useMemo(() => readRackZone(asset?.extras), [asset]);
  const onLoadedRef = useRef(onLoaded);
  useEffect(() => {
    onLoadedRef.current = onLoaded;
  }, [onLoaded]);
  useEffect(() => {
    onLoadedRef.current?.();
  }, [scene]);
  useEffect(() => { markModelLoaded(model.cacheKey, url); }, [model.cacheKey, url]);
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
      {children?.(height * model.surface, footprint, { zone, scale: scale[1], floor: bottom })}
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
  onLoaded?: () => void;
  fallback: ReactNode;
  onError?: () => void;
  children?: ModelChildren;
}) {
  const url = modelLoadUrl(props.model);
  return (
    <ModelBoundary
      key={`${props.model.cacheKey}:${url}`}
      fallback={fallback}
      onError={onError}
    >
      <Suspense fallback={fallback}>
        <LoadedModel {...props} url={url} />
      </Suspense>
    </ModelBoundary>
  );
}
