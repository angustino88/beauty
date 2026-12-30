import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { Box3, Matrix4, Vector3 } from "three";
import { markModelLoaded, pickModelFile, type ModelFile, type VisualModel } from "./resolve";
import { useDetailLifetime, useModelDetail } from "./modelDetail";
import { useBatchedModel } from "../hooks/useBatchedMeshes";
import { DRACO_DECODER_PATH, withKtx2 } from "./decoders";
import { readRackZone, type RackZone } from "./rackZone";
import type { StorageCompartment } from "./api";
import { modelScale, type ExactAxes } from "./modelScale";

/** How a rack model's rails map into the drawn model: its zone, vertical scale and lowest point (model metres). */
export interface RackFit {
  zone: RackZone | null;
  scale: number;
  floor: number;
}

export type ModelAnchor = "center" | "front";

/**
 * Draws a storage compartment's contents in metres, with the origin at the centre of the compartment floor.
 * `frontZ` is where the whole model ends in front of it, so what is drawn there clears any drawer front or door.
 */
export type RenderCompartment = (compartment: StorageCompartment, frontZ: number) => ReactNode;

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
  file,
  dimensions,
  fitFootprint = false,
  fitHeight = false,
  exactAxes,
  anchor = "center",
  onLoaded,
  renderCompartment,
  children,
}: {
  model: VisualModel;
  file: ModelFile;
  dimensions: [number, number, number];
  fitFootprint?: boolean;
  /** With `fitFootprint`: stretch to the given height too, when the device's real height is known. */
  fitHeight?: boolean;
  exactAxes?: ExactAxes;
  /** `front`: the model's front face (+Z) sits at z = 0 and it reaches back into -Z, like a device on its rails. */
  anchor?: ModelAnchor;
  onLoaded?: () => void;
  renderCompartment?: RenderCompartment;
  children?: ModelChildren;
}) {
  const { url } = file;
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
  useEffect(() => { markModelLoaded(file.cacheKey, url); }, [file.cacheKey, url]);
  useDetailLifetime(url, scene, file.level);
  const [w, h, d] = dimensions;
  const { object, scale, center, front, bottom, height, footprint, compartments } = useMemo(() => {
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
    const scale: [number, number, number] = fitFootprint
      ? [w / size.x, fitHeight ? h / size.y : Math.min(w / size.x, d / size.z), d / size.z]
      : modelScale([size.x, size.y, size.z], [w, h, d], model.scale, exactAxes);
    object.traverse((node) => {
      node.castShadow = true;
      node.receiveShadow = true;
    });
    // Taken now, while the clone has no parent: later its world matrices include the station's place in the room.
    const compartments = (model.storageSpec?.compartments ?? []).map((compartment) => {
      const node = compartment.attach_to_node ? object.getObjectByName(compartment.attach_to_node) : undefined;
      const matrix = new Matrix4().makeTranslation(...compartment.surface_origin_m).premultiply((node ?? object).matrixWorld);
      return { compartment, matrix, frontZ: box.clone().applyMatrix4(matrix.clone().invert()).max.z };
    });
    return {
      object,
      compartments,
      scale,
      center: box.getCenter(new Vector3()),
      front: box.max.z,
      bottom: box.min.y,
      height: size.y * scale[1],
      footprint: [size.x * scale[0], size.z * scale[2]] as [number, number],
    };
  }, [scene, model.rotation, model.scale, model.storageSpec, w, h, d, fitFootprint, fitHeight, exactAxes]);
  useBatchedModel(object);
  return (
    <group
      position={fitFootprint ? [0, 0, 0] : [
        (model.offset_x ?? 0) * w,
        (model.offset_y ?? 0) * h,
        (model.offset_z ?? 0) * d,
      ]}
    >
      <group scale={scale}>
        <group position={[-center.x, -bottom, anchor === "front" ? -front : -center.z]}>
          <primitive object={object} />
          {renderCompartment && compartments.map(({ compartment, matrix, frontZ }) => (
            <group key={compartment.id} matrix={matrix} matrixAutoUpdate={false}>
              {renderCompartment(compartment, frontZ)}
            </group>
          ))}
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
  fitHeight?: boolean;
  exactAxes?: ExactAxes;
  anchor?: ModelAnchor;
  onLoaded?: () => void;
  fallback: ReactNode;
  onError?: () => void;
  /** Draws into the model's storage compartments, at their place with every door and drawer closed. */
  renderCompartment?: RenderCompartment;
  children?: ModelChildren;
}) {
  const detail = useModelDetail();
  const room = pickModelFile(props.model, false);
  const roomModel = (
    <ModelBoundary key={`${room.cacheKey}:${room.url}`} fallback={fallback} onError={onError}>
      <Suspense fallback={fallback}>
        <LoadedModel {...props} file={room} />
      </Suspense>
    </ModelBoundary>
  );
  const file = pickModelFile(props.model, detail);
  if (file.level === "room") return roomModel;
  // The room file stands in while the close-up file loads, and stays if it fails.
  return (
    <ModelBoundary key={`${file.cacheKey}:${file.url}`} fallback={roomModel}>
      <Suspense fallback={roomModel}>
        <LoadedModel {...props} file={file} />
      </Suspense>
    </ModelBoundary>
  );
}
