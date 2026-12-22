import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { StorageActuator, StorageCompartment } from "../../models/api";
import { markModelLoaded, pickModelFile, type ModelFile, type VisualModel } from "../../models/resolve";
import { useDetailLifetime, useModelDetail } from "../../models/modelDetail";
import { DRACO_DECODER_PATH, withKtx2 } from "../../models/decoders";
import type { RackFit } from "../../models/ImportedModel";
import { modelScale, type ExactAxes } from "../../models/modelScale";
import { readRackZone } from "../../models/rackZone";

export interface ArticulatedModelBounds {
  width: number;
  height: number;
  depth: number;
  /** Offset applied to center the cabinet in X/Z and ground it on y = 0. */
  offset: [number, number, number];
  /** Rest local position [x, y, z] of each articulated node inside the GLB. */
  nodeRestPositions?: Record<string, [number, number, number]>;
}

/** Drawn in the grounded, centred frame of the model: units on its rails, labels, overlays. */
type ArticulatedChildren = (rack: RackFit, bounds: ArticulatedModelBounds) => ReactNode;

interface SavedMaterialState {
  material: THREE.MeshStandardMaterial;
  transparent: boolean;
  opacity: number;
  depthWrite: boolean;
  emissive: THREE.Color;
  emissiveIntensity: number;
  actuatorNode: string | null;
}

class ArticulatedModelBoundary extends Component<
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

function findActuatorAncestor(
  start: THREE.Object3D | null,
  stopAt: THREE.Object3D,
  actuatorMap: ReadonlyMap<string, StorageActuator>,
): string | null {
  let cur: THREE.Object3D | null = start;
  while (cur && cur !== stopAt) {
    if (cur.name && actuatorMap.has(cur.name)) return cur.name;
    cur = cur.parent;
  }
  return null;
}

function LoadedArticulatedModel({
  model,
  file,
  compartments,
  actuators,
  openNodes,
  actuatorAngles,
  xray,
  onToggleActuator,
  onHoverActuator,
  onBoundsReady,
  renderCompartment,
  children,
}: {
  model: VisualModel;
  file: ModelFile;
  compartments: readonly StorageCompartment[];
  actuators: readonly StorageActuator[];
  openNodes: ReadonlySet<string>;
  actuatorAngles?: ReadonlyMap<string, number>;
  xray: boolean;
  onToggleActuator: (nodeName: string) => void;
  onHoverActuator?: (nodeName: string | null) => void;
  onBoundsReady?: (bounds: ArticulatedModelBounds) => void;
  renderCompartment: (compartment: StorageCompartment) => ReactNode;
  children?: ArticulatedChildren;
}) {
  const { url } = file;
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const { scene, asset } = useGLTF(url, DRACO_DECODER_PATH, true, withKtx2(gl));
  // Backend rack shells record their rail span; the model is drawn at its own size, so the scale is 1.
  const zone = useMemo(() => readRackZone(asset?.extras), [asset]);
  useEffect(() => {
    markModelLoaded(file.cacheKey, url);
  }, [file.cacheKey, url]);
  useDetailLifetime(url, scene, file.level);

  const actuatorMap = useMemo(
    () => new Map(actuators.map((a) => [a.node, a])),
    [actuators],
  );

  // Clone the scene and its materials so animations, hover tint, and X-Ray never mutate cached room assets.
  const prepared = useMemo(() => {
    const object = scene.clone(true);
    object.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    if (![size.x, size.y, size.z].every((v) => Number.isFinite(v) && v > 0)) {
      throw new Error("Articulated model has invalid bounds");
    }
    const center = box.getCenter(new THREE.Vector3());
    const offset: [number, number, number] = [-center.x, -box.min.y, -center.z];

    const materialStates: SavedMaterialState[] = [];
    const restPositions = new Map<string, THREE.Vector3>();
    const restRotations = new Map<string, THREE.Euler>();
    const nodesByName = new Map<string, THREE.Object3D>();

    object.traverse((node) => {
      node.castShadow = true;
      node.receiveShadow = true;
      if (node.name) {
        nodesByName.set(node.name, node);
        if (actuatorMap.has(node.name)) {
          restPositions.set(node.name, node.position.clone());
          restRotations.set(node.name, node.rotation.clone());
        }
      }
      if (node instanceof THREE.Mesh && node.material) {
        const ownerActuator = findActuatorAncestor(node, object, actuatorMap);
        const cloneMat = (mat: THREE.Material) => {
          const cloned = mat.clone();
          if (cloned instanceof THREE.MeshStandardMaterial) {
            const saved: SavedMaterialState = {
              material: cloned,
              transparent: cloned.transparent,
              opacity: cloned.opacity,
              depthWrite: cloned.depthWrite,
              emissive: cloned.emissive.clone(),
              emissiveIntensity: cloned.emissiveIntensity,
              actuatorNode: ownerActuator,
            };
            cloned.userData.__storageOrig = saved;
            materialStates.push(saved);
          }
          return cloned;
        };
        node.material = Array.isArray(node.material)
          ? node.material.map(cloneMat)
          : cloneMat(node.material);
      }
    });

    const nodeRestPositions: Record<string, [number, number, number]> = {};
    for (const [name, vec] of restPositions) {
      nodeRestPositions[name] = [vec.x, vec.y, vec.z];
    }

    return {
      object,
      bounds: {
        width: size.x,
        height: size.y,
        depth: size.z,
        offset,
        nodeRestPositions,
      } satisfies ArticulatedModelBounds,
      materialStates,
      restPositions,
      restRotations,
      nodesByName,
    };
  }, [scene, actuatorMap]);

  // Dispose cloned materials when unmounted or replaced.
  useEffect(() => {
    const states = prepared.materialStates;
    return () => {
      for (const s of states) s.material.dispose();
    };
  }, [prepared]);

  useEffect(() => {
    onBoundsReady?.(prepared.bounds);
  }, [prepared.bounds, onBoundsReady]);

  const rootGroupRef = useRef<THREE.Group>(null);
  const hoveredRef = useRef<string | null>(null);
  const visualDirtyRef = useRef(true);
  const mountRefs = useRef(new Map<string, THREE.Group>());
  const scratchInvRoot = useMemo(() => new THREE.Matrix4(), []);
  const scratchRel = useMemo(() => new THREE.Matrix4(), []);
  const hoverColor = useMemo(() => new THREE.Color("#38bdf8"), []);

  useEffect(() => {
    visualDirtyRef.current = true;
    invalidate();
  }, [xray, prepared, openNodes, actuatorAngles, invalidate]);

  useEffect(() => {
    return () => {
      document.body.style.cursor = "";
    };
  }, []);

  // Smooth 60fps damped actuator animation, detach fade-out, visual states (X-Ray/hover), and 0-lag mounts.
  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.1);
    const alphaSlide = 1 - Math.exp(-dt * 10);
    const alphaHinge = 1 - Math.exp(-dt * 9);
    const alphaDetach = 1 - Math.exp(-dt * 12);

    if (visualDirtyRef.current && rootGroupRef.current) {
      visualDirtyRef.current = false;
      const hovered = hoveredRef.current;
      rootGroupRef.current.traverse((node) => {
        if (!(node instanceof THREE.Mesh) || !node.material) return;
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        for (const mat of mats) {
          if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
          const saved = mat.userData.__storageOrig as SavedMaterialState | undefined;
          if (!saved) continue;
          if (xray) {
            if (saved.actuatorNode === null) {
              mat.transparent = true;
              mat.opacity = Math.min(saved.opacity, 0.16);
              mat.depthWrite = false;
            } else {
              const act = actuatorMap.get(saved.actuatorNode);
              if (act?.kind === "hinge" || act?.kind === "detach") {
                mat.transparent = true;
                mat.opacity = Math.min(saved.opacity, 0.24);
                mat.depthWrite = false;
              } else {
                mat.transparent = saved.transparent;
                mat.opacity = saved.opacity;
                mat.depthWrite = saved.depthWrite;
              }
            }
          } else {
            mat.transparent = saved.transparent;
            mat.opacity = saved.opacity;
            mat.depthWrite = saved.depthWrite;
          }
          if (hovered && saved.actuatorNode === hovered) {
            mat.emissive.copy(hoverColor);
            mat.emissiveIntensity = 0.28;
          } else {
            mat.emissive.copy(saved.emissive);
            mat.emissiveIntensity = saved.emissiveIntensity;
          }
          mat.needsUpdate = true;
        }
      });
    }

    // How far a part is from closed, 0 to 1, relative to its current target stop.
    const openness = (act: StorageActuator) => {
      const node = prepared.nodesByName.get(act.node);
      if (act.kind === "hinge") {
        const rest = prepared.restRotations.get(act.node);
        const angleDeg = actuatorAngles?.get(act.node) ?? act.open_angle_deg ?? 0;
        const angle = THREE.MathUtils.degToRad(angleDeg);
        return node && rest && angle ? (node.rotation[act.axis] - rest[act.axis]) / angle : 0;
      }
      const rest = prepared.restPositions.get(act.node);
      return node && rest && act.travel_m ? (node.position[act.axis] - rest[act.axis]) / act.travel_m : 0;
    };
    let moved = false;
    for (const act of actuators) {
      const node = prepared.nodesByName.get(act.node);
      if (!node) continue;
      let isOpen = openNodes.has(act.node);
      // Moves run in order: a part waits until what it needs is open (e.g. folding screen after drawer slides out),
      // and stays open until dependants have closed so parts never clip through the enclosure.
      if (isOpen && act.requires?.some((needed) => {
        const other = actuatorMap.get(needed);
        return other !== undefined && openness(other) < 0.96;
      })) isOpen = false;
      if (!isOpen && actuators.some((other) => other.requires?.includes(act.node) && openness(other) > 0.02)) isOpen = true;
      if (act.kind === "slide" || act.kind === "detach") {
        const rest = prepared.restPositions.get(act.node);
        if (!rest) continue;
        const target = rest[act.axis] + (isOpen ? (act.travel_m ?? 0) : 0);
        const cur = node.position[act.axis];
        const alpha = act.kind === "detach" ? alphaDetach : alphaSlide;
        if (Math.abs(target - cur) < 1e-4) {
          node.position[act.axis] = target;
        } else {
          node.position[act.axis] = THREE.MathUtils.lerp(cur, target, alpha);
          moved = true;
        }
        // Detachable parts (side panels, key fobs, tray inserts) slide clear and fade out cleanly instead of hovering.
        if (act.kind === "detach") {
          const frac = Math.min(1, Math.max(0, openness(act)));
          const fade = frac <= 0.35 ? 1 : Math.max(0, 1 - (frac - 0.35) / 0.65);
          node.visible = frac < 0.96;
          for (const state of prepared.materialStates) {
            if (state.actuatorNode !== act.node) continue;
            const baseOpacity = xray ? Math.min(state.opacity, 0.24) : state.opacity;
            state.material.setValues({
              transparent: fade < 0.99 || xray || state.transparent,
              opacity: baseOpacity * fade,
              depthWrite: fade >= 0.99 && !xray && state.depthWrite,
            });
          }
        }
      } else if (act.kind === "hinge") {
        const rest = prepared.restRotations.get(act.node);
        if (!rest) continue;
        const targetDeg = isOpen ? (actuatorAngles?.get(act.node) ?? act.open_angle_deg ?? 0) : 0;
        const target = rest[act.axis] + THREE.MathUtils.degToRad(targetDeg);
        const cur = node.rotation[act.axis];
        if (Math.abs(target - cur) < 1e-4) {
          node.rotation[act.axis] = target;
        } else {
          node.rotation[act.axis] = THREE.MathUtils.lerp(cur, target, alphaHinge);
          moved = true;
        }
      }
    }
    if (moved) invalidate();

    // Sync every drawer-attached compartment mount directly in object's local coordinate frame (0-frame lag).
    prepared.object.updateMatrixWorld(true);
    scratchInvRoot.copy(prepared.object.matrixWorld).invert();
    for (const comp of compartments) {
      if (!comp.attach_to_node) continue;
      const mount = mountRefs.current.get(comp.id);
      const targetNode = prepared.nodesByName.get(comp.attach_to_node);
      if (!mount || !targetNode) continue;
      scratchRel.multiplyMatrices(scratchInvRoot, targetNode.matrixWorld);
      scratchRel.decompose(mount.position, mount.quaternion, mount.scale);
    }
  });

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    const found = findActuatorAncestor(e.object, prepared.object, actuatorMap);
    if (found) {
      e.stopPropagation();
    }
    if (found !== hoveredRef.current) {
      hoveredRef.current = found;
      visualDirtyRef.current = true;
      onHoverActuator?.(found);
      document.body.style.cursor = found ? "pointer" : "";
    }
  };

  const handlePointerOut = () => {
    if (hoveredRef.current !== null) {
      hoveredRef.current = null;
      visualDirtyRef.current = true;
      onHoverActuator?.(null);
      document.body.style.cursor = "";
    }
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta >= 5) return;
    const found = findActuatorAncestor(e.object, prepared.object, actuatorMap);
    if (!found) return;
    e.stopPropagation();
    onToggleActuator(found);
  };

  const rotY = (model.rotation * Math.PI) / 180;

  return (
    <group rotation={[0, rotY, 0]}>
      <group ref={rootGroupRef} position={prepared.bounds.offset}>
        <primitive
          object={prepared.object}
          onPointerMove={handlePointerMove}
          onPointerOut={handlePointerOut}
          onClick={handleClick}
        />
        {compartments.map((comp) => (
          <group
            key={comp.id}
            name={`compartment-mount-${comp.id}`}
            ref={(el) => {
              if (el) {
                if (!mountRefs.current.has(comp.id) && comp.attach_to_node) {
                  const targetNode = prepared.nodesByName.get(comp.attach_to_node);
                  if (targetNode) {
                    prepared.object.updateMatrixWorld(true);
                    scratchInvRoot.copy(prepared.object.matrixWorld).invert();
                    scratchRel.multiplyMatrices(scratchInvRoot, targetNode.matrixWorld);
                    scratchRel.decompose(el.position, el.quaternion, el.scale);
                  }
                }
                mountRefs.current.set(comp.id, el);
              } else {
                mountRefs.current.delete(comp.id);
              }
            }}
          >
            {renderCompartment(comp)}
          </group>
        ))}
      </group>
      {children?.({ zone, scale: 1, floor: -prepared.bounds.offset[1] }, prepared.bounds)}
    </group>
  );
}

/** Procedural 3D open-shelving rack shown when a storage station has no GLB storage_spec (or GLB load fails). */
export function SchematicStorageCabinet({
  compartments,
  xray,
  onBoundsReady,
  renderCompartment,
}: {
  compartments: readonly StorageCompartment[];
  xray: boolean;
  onBoundsReady?: (bounds: ArticulatedModelBounds) => void;
  renderCompartment: (compartment: StorageCompartment) => ReactNode;
}) {
  const dims = useMemo(() => {
    const maxW = Math.max(0.6, ...compartments.map((c) => c.width_mm / 1000)) + 0.08;
    const maxD = Math.max(0.4, ...compartments.map((c) => c.depth_mm / 1000)) + 0.06;
    const maxH = Math.max(
      1.2,
      ...compartments.map((c) => c.surface_origin_m[1] + c.height_mm / 1000 + 0.06),
    );
    return { width: maxW, height: maxH, depth: maxD };
  }, [compartments]);

  useEffect(() => {
    onBoundsReady?.({
      width: dims.width,
      height: dims.height,
      depth: dims.depth,
      offset: [0, 0, 0],
    });
  }, [dims, onBoundsReady]);

  const postSize = 0.036;
  const shelfThickness = 0.022;

  return (
    <group name="schematic-storage-cabinet">
      {/* 4 vertical steel uprights */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <group key={`post-${sx}-${sz}`}>
            <mesh
              position={[
                sx * (dims.width / 2 - postSize / 2),
                dims.height / 2,
                sz * (dims.depth / 2 - postSize / 2),
              ]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[postSize, dims.height, postSize]} />
              <meshStandardMaterial
                color="#3b536e"
                metalness={0.6}
                roughness={0.4}
                transparent={xray}
                opacity={xray ? 0.25 : 1}
                depthWrite={!xray}
              />
            </mesh>
            <mesh
              position={[
                sx * (dims.width / 2 - postSize / 2),
                0.012,
                sz * (dims.depth / 2 - postSize / 2),
              ]}
            >
              <boxGeometry args={[postSize + 0.014, 0.024, postSize + 0.014]} />
              <meshStandardMaterial color="#1b2634" roughness={0.85} />
            </mesh>
          </group>
        )),
      )}
      {/* Top canopy bar */}
      <mesh position={[0, dims.height - 0.014, 0]} castShadow receiveShadow>
        <boxGeometry args={[dims.width, 0.028, dims.depth]} />
        <meshStandardMaterial
          color="#283d54"
          metalness={0.5}
          roughness={0.48}
          transparent={xray}
          opacity={xray ? 0.16 : 0.92}
          depthWrite={!xray}
        />
      </mesh>
      {/* Shelf decks aligned precisely under each compartment's surface_origin_m[1] */}
      {compartments.map((comp) => {
        const [ox, oy, oz] = comp.surface_origin_m;
        const sw = comp.width_mm / 1000 + 0.02;
        const sd = comp.depth_mm / 1000 + 0.02;
        return (
          <group key={comp.id}>
            <mesh position={[ox, oy - shelfThickness / 2, oz]} castShadow receiveShadow>
              <boxGeometry args={[sw, shelfThickness, sd]} />
              <meshStandardMaterial color="#647d96" metalness={0.55} roughness={0.42} />
            </mesh>
            {renderCompartment(comp)}
          </group>
        );
      })}
    </group>
  );
}

export function ArticulatedModel({
  model,
  compartments,
  actuators,
  openNodes,
  actuatorAngles,
  xray,
  onToggleActuator,
  onHoverActuator,
  onBoundsReady,
  renderCompartment,
  fallback: customFallback,
  children,
}: {
  model: VisualModel | undefined;
  compartments: readonly StorageCompartment[];
  actuators: readonly StorageActuator[];
  openNodes: ReadonlySet<string>;
  actuatorAngles?: ReadonlyMap<string, number>;
  xray: boolean;
  onToggleActuator: (nodeName: string) => void;
  onHoverActuator?: (nodeName: string | null) => void;
  onBoundsReady?: (bounds: ArticulatedModelBounds) => void;
  renderCompartment: (compartment: StorageCompartment) => ReactNode;
  /** Shown while loading, when the file fails, or with no model; the schematic storage cabinet by default. */
  fallback?: ReactNode;
  /** Drawn in the model's grounded frame with its rack rails, e.g. the units of a rack shell. */
  children?: ArticulatedChildren;
}) {
  const fallback = customFallback ?? (
    <SchematicStorageCabinet
      compartments={compartments}
      xray={xray}
      onBoundsReady={onBoundsReady}
      renderCompartment={renderCompartment}
    />
  );
  const detail = useModelDetail();

  if (!model) return fallback;

  return (
    <ArticulatedFile
      model={model}
      file={pickModelFile(model, false)}
      fallback={fallback}
      detail={detail}
      compartments={compartments}
      actuators={actuators}
      openNodes={openNodes}
      actuatorAngles={actuatorAngles}
      xray={xray}
      onToggleActuator={onToggleActuator}
      onHoverActuator={onHoverActuator}
      onBoundsReady={onBoundsReady}
      renderCompartment={renderCompartment}
    >
      {children}
    </ArticulatedFile>
  );
}

function ArticulatedFile({
  model,
  file,
  fallback,
  detail,
  compartments,
  actuators,
  openNodes,
  actuatorAngles,
  xray,
  onToggleActuator,
  onHoverActuator,
  onBoundsReady,
  renderCompartment,
  children,
}: Omit<Parameters<typeof LoadedArticulatedModel>[0], "children"> & {
  fallback: ReactNode;
  detail: boolean;
  children?: ArticulatedChildren;
}) {
  const props = {
    compartments,
    actuators,
    openNodes,
    actuatorAngles,
    xray,
    onToggleActuator,
    onHoverActuator,
    onBoundsReady,
    renderCompartment,
  };
  const room = (
    <ArticulatedModelBoundary key={`${file.cacheKey}:${file.url}`} fallback={fallback}>
      <Suspense fallback={fallback}>
        <LoadedArticulatedModel model={model} file={file} {...props}>
          {children}
        </LoadedArticulatedModel>
      </Suspense>
    </ArticulatedModelBoundary>
  );
  const close = detail ? pickModelFile(model, true) : null;
  if (!close || close.level === "room") return room;
  // The room file stands in while the close-up file loads, and stays if it fails.
  return (
    <ArticulatedModelBoundary key={`${close.cacheKey}:${close.url}`} fallback={room}>
      <Suspense fallback={room}>
        <LoadedArticulatedModel model={model} file={close} {...props}>
          {children}
        </LoadedArticulatedModel>
      </Suspense>
    </ArticulatedModelBoundary>
  );
}

const EMPTY_COMPARTMENTS: readonly StorageCompartment[] = [];
const renderNoDeviceCompartment = () => null;

/**
 * Scaled articulated 3D device renderer for items placed inside Rack, Bench, or Storage inspectors.
 * Fits the GLB inside `dimensions` (bottom-grounded or front-flange anchored for 19-inch rack units)
 * while letting operators click or trigger the device's own slide/hinge/fold actuators (e.g. 1U/2U KVM
 * folding consoles, sliding rack drawers/splice trays, collapsible crates, laptops, and hinged tool cases).
 */
export function ArticulatedDeviceModel({
  model,
  dimensions,
  exactAxes,
  anchor = "bottom",
  openNodes,
  onToggleActuator,
  fallback,
}: {
  model: VisualModel;
  dimensions: [number, number, number];
  /** The axes whose size is recorded: matched exactly instead of fitted. */
  exactAxes?: ExactAxes;
  anchor?: "bottom" | "front";
  openNodes: ReadonlySet<string>;
  onToggleActuator: (nodeName: string) => void;
  fallback: ReactNode;
}) {
  const actuators = model.storageSpec?.actuators ?? [];
  const groupRef = useRef<THREE.Group>(null);
  const [dimW, dimH, dimD] = dimensions;
  const applyScale = useMemo(
    () => (bounds: ArticulatedModelBounds) => {
      const g = groupRef.current;
      if (!g) return;
      const size = [bounds.width, bounds.height, bounds.depth].map((value) => Math.max(value, 1e-4)) as [number, number, number];
      const scale = modelScale(size, [dimW, dimH, dimD], 1, exactAxes);
      g.scale.set(...scale);
      g.position.set(0, 0, anchor === "front" ? (-bounds.depth / 2) * scale[2] : 0);
    },
    [dimW, dimH, dimD, exactAxes, anchor],
  );
  return (
    <group ref={groupRef}>
      <ArticulatedModel
        model={model}
        compartments={EMPTY_COMPARTMENTS}
        actuators={actuators}
        openNodes={openNodes}
        xray={false}
        onToggleActuator={onToggleActuator}
        onBoundsReady={applyScale}
        renderCompartment={renderNoDeviceCompartment}
        fallback={fallback}
      />
    </group>
  );
}

