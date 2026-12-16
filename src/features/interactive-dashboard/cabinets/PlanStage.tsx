import { useLayoutEffect, useRef } from "react";
import {
  Canvas,
  useFrame,
  useThree,
  type ThreeEvent,
} from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as T from "three";
import { assembly } from "./assembly";
import { type Rig } from "./mechanism";
import { bounded, Motion, snap, type Joint, type Pose } from "./joints";
import { floorY, topY, type Plan } from "./rackPlan";
import { disposeCabinet } from "./buildCabinet";

const views = {
  Isometric: [4, 2, 8],
  Front: [0, 0, 8],
  Rear: [0, 0, -8],
  Left: [-8, 0, 0],
  Right: [8, 0, 0],
  Top: [0, 8, 0.001],
} satisfies Record<string, [number, number, number]>;
export type View = keyof typeof views;

interface Props {
  plan: Plan;
  pose: Pose;
  report: (pose: Pose) => void;
  request: (joint: Joint, to: number) => void;
  select: (id: string, multi: boolean) => void;
  view: View;
  xray: boolean;
  focus?: number;
}
function Scene({
  plan,
  pose,
  report,
  request,
  view,
  focus,
  xray,
  select,
}: Props) {
  const host = useRef<T.Group>(null),
    ref = useRef<Rig | null>(null);
  const spring = useRef(new Motion());
  const { get, size, invalidate } = useThree();
  const drag = useRef<{
    j: Joint;
    x: number;
    y: number;
    start: number;
    value: number;
  } | null>(null);
  const controls = useRef<React.ComponentRef<typeof OrbitControls>>(null);
  const h = topY(plan),
    y = focus ? floorY(focus) + 0.022 : h / 2;
  useLayoutEffect(() => {
    const parent = host.current!,
      r = assembly(plan, false, xray);
    ref.current = r;
    parent.add(r.root);
    const ids = new Set(r.joints.map((j) => j.id));
    for (const k of Object.keys(spring.current.values))
      if (!ids.has(k)) {
        delete spring.current.values[k];
        delete spring.current.velocity[k];
      }
    r.apply(spring.current.values);
    invalidate();
    return () => {
      parent.remove(r.root);
      disposeCabinet(r.root);
      ref.current = null;
    };
  }, [plan, xray, invalidate]);
  useLayoutEffect(() => {
    invalidate();
  }, [pose, invalidate]);
  useLayoutEffect(() => {
    const camera = get().camera;
    camera.position.set(...views[view]);
    camera.position.y += y;
    camera.lookAt(0, y, 0);
    camera.zoom =
      Math.min(
        size.width / 2.15,
        size.height / (view === "Top" ? 1.94 : h + 0.36),
      ) * (focus ? 1.77 : 1);
    camera.updateProjectionMatrix();
    controls.current?.target.set(0, y, 0);
    controls.current?.update();
    invalidate();
  }, [get, view, focus, h, y, size, invalidate]);
  useFrame((state, dt) => {
    const r = ref.current;
    if (!r) return;
    const more = spring.current.advance(r.joints, pose, dt);
    report(spring.current.values);
    r.apply(spring.current.values);
    if (more) state.invalidate();
  });
  function start(e: ThreeEvent<PointerEvent>) {
    let part: T.Object3D | null = e.object,
      id: string | undefined,
      j: Joint | undefined;
    while (part) {
      id ??= part.userData.mountId;
      j ??= part.userData.joint;
      part = part.parent;
    }
    if (id) select(id, e.shiftKey || e.ctrlKey || e.metaKey);
    if (!j) return;
    e.stopPropagation();
    if (controls.current) controls.current.enabled = false;
    (e.target as Element).setPointerCapture(e.pointerId);
    const value = spring.current.values[j.id] ?? 0;
    drag.current = { j, x: e.clientX, y: e.clientY, start: value, value };
  }
  function end(e: ThreeEvent<PointerEvent>) {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    e.stopPropagation();
    (e.target as Element).releasePointerCapture(e.pointerId);
    if (controls.current) controls.current.enabled = true;
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5;
    const open = d.j.snaps?.[2] ?? d.j.max;
    request(
      d.j,
      moved
        ? snap(d.j, d.value)
        : e.detail >= 2
          ? open
          : (pose[d.j.id] ?? 0) > 0
            ? 0
            : open,
    );
  }
  return (
    <>
      <group
        ref={host}
        onPointerDown={start}
        onPointerUp={end}
        onPointerCancel={end}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          e.stopPropagation();
          const dx = e.clientX - d.x,
            dy = e.clientY - d.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 5) return;
          d.value = bounded(
            d.j,
            d.start + ((Math.abs(dx) > Math.abs(dy) ? dx : dy) * d.j.max) / 165,
          );
          request(d.j, d.value);
        }}
      />
      <OrbitControls
        ref={controls}
        makeDefault
        enableDamping={false}
        enablePan={false}
      />
    </>
  );
}
export default function PlanStage(props: Props) {
  return (
    <Canvas
      orthographic
      dpr={[1, 1.5]}
      frameloop="demand"
      camera={{ near: 0.01, far: 60, position: [4, 2, 8] }}
    >
      <hemisphereLight args={["#eef5ff", "#c6d3eb", 2]} />
      <directionalLight position={[4, 8, 5]} intensity={2.1} />
      <directionalLight position={[-4, 4, -6]} intensity={1.7} />
      <Scene {...props} />
    </Canvas>
  );
}
