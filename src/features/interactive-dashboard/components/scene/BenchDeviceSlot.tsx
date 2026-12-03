import { useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Group, Plane, Vector3 } from "three";
import {
  benchPoint, dragPosition, fitsSurface, overlap, pointOnSurface,
  type BenchPosition, type Footprint, type PlacedDevice, type Surface,
} from "../../utils/benchGeometry";
import { Part } from "./Part";

function FootprintOutline({ footprint, color }: { footprint: Footprint; color: string }) {
  const { width, depth } = footprint;
  const thickness = Math.min(3, width / 12, depth / 12);
  return <>
    {[-1, 1].map(sign => <group key={sign}>
      <Part position={[0, 1, sign * depth / 2]} size={[width, 2, thickness]} color={color} glow />
      <Part position={[sign * width / 2, 1, 0]} size={[thickness, 2, depth]} color={color} glow />
    </group>)}
  </>;
}

interface Props {
  name: string;
  position: BenchPosition;
  footprint: Footprint;
  surface: Surface;
  base: Surface;
  neighbours: PlacedDevice[];
  editable: boolean;
  selected: boolean;
  onSelect?: () => void;
  onMove?: (position: BenchPosition) => void;
  children: ReactNode;
}

export function BenchDeviceSlot({
  name, position, footprint, surface, base, neighbours, editable, selected, onSelect, onMove, children,
}: Props) {
  const ref = useRef<Group>(null);
  const getState = useThree(state => state.get);
  const drag = useRef<{ plane: Plane; offset: Vector3; pointerId: number; latest?: BenchPosition; restore: () => void } | null>(null);
  const [live, setLive] = useState<ReturnType<typeof dragPosition> | null>(null);
  const current = (editable ? live?.position : undefined) ?? position;

  useEffect(() => () => {
    drag.current?.restore();
    drag.current = null;
  }, []);

  function start(event: ThreeEvent<PointerEvent>) {
    if (drag.current || !ref.current || event.button !== 0) return;
    event.stopPropagation();
    const world = ref.current.getWorldPosition(new Vector3());
    const plane = new Plane(new Vector3(0, 1, 0), -world.y);
    const hit = event.ray.intersectPlane(plane, new Vector3());
    if (!hit) return;
    const controls = getState().controls as { enabled: boolean } | null;
    const enabled = controls?.enabled ?? true;
    const { pointerId } = event;
    const target = event.target as Element;
    drag.current = {
      plane, offset: world.sub(hit), pointerId,
      restore: () => {
        if (target.hasPointerCapture?.(pointerId)) target.releasePointerCapture?.(pointerId);
        if (controls) controls.enabled = enabled;
        document.body.style.cursor = "";
      },
    };
    target.setPointerCapture?.(pointerId);
    if (controls) controls.enabled = false;
    document.body.style.cursor = "grabbing";
    onSelect?.();
  }

  function move(event: ThreeEvent<PointerEvent>) {
    const state = drag.current;
    const parent = ref.current?.parent;
    if (!parent || !state || state.pointerId !== event.pointerId) return;
    event.stopPropagation();
    const hit = event.ray.intersectPlane(state.plane, new Vector3());
    if (!hit) return;
    const local = parent.worldToLocal(hit.add(state.offset));
    const point = pointOnSurface(local.x, local.z, surface, base);
    const next = dragPosition({ ...position, ...point }, surface, footprint, neighbours, event.altKey);
    state.latest = next.position;
    setLive(next);
  }

  function finish(event: ThreeEvent<PointerEvent>, commit: boolean) {
    const state = drag.current;
    if (!state || event.pointerId !== state.pointerId) return;
    event.stopPropagation();
    drag.current = null;
    state.restore();
    setLive(null);
    if (commit && editable && state.latest && fitsSurface(state.latest, surface, footprint)) onMove?.(state.latest);
  }

  const collision = editable && neighbours.some(other => overlap({ position: current, footprint }, other));
  const xCentre = surface.origin_x_mm + (surface.width_mm - base.width_mm) / 2;
  const zCentre = (base.depth_mm - surface.depth_mm) / 2 - surface.origin_y_mm;
  return <>
    {editable && live?.guideX != null && <Part
      position={[surface.origin_x_mm + live.guideX - base.width_mm / 2, surface.height_mm + 2, zCentre]}
      size={[1.5, 1, surface.depth_mm]} color="#66ffe3" glow />}
    {editable && live?.guideY != null && <Part
      position={[xCentre, surface.height_mm + 2, base.depth_mm / 2 - surface.origin_y_mm - live.guideY]}
      size={[surface.width_mm, 1, 1.5]} color="#66ffe3" glow />}
    <group
      ref={ref} name={name} position={benchPoint(current, surface, base)}
      rotation-y={-current.rotation_deg * Math.PI / 180}
      onPointerDown={editable ? start : undefined}
      onPointerMove={editable ? move : undefined}
      onPointerUp={event => finish(event, true)}
      onPointerCancel={event => finish(event, false)}
      onLostPointerCapture={event => finish(event, false)}
      onClick={onSelect ? event => {
        if (event.delta < 5) { event.stopPropagation(); onSelect(); }
      } : undefined}
    >
      {(selected || collision) && <FootprintOutline footprint={footprint} color={collision ? "#fa8769" : "#ffd06d"} />}
      {children}
    </group>
  </>;
}
