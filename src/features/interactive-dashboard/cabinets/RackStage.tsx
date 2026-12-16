import { Motion, hinge, joint, type Pose } from "./joints";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import { Group, MathUtils } from "three";
import { disposeCabinet } from "./buildCabinet";
import {
  buildRack,
  buildTray,
  placeTray,
  floorY,
  pitch,
  swing,
  travel,
} from "./buildRack";
import { heightOf, type Cabinet } from "./catalog";
import type { Mount } from "./rack";

interface StageProps {
  rack: Cabinet;
  layout: Mount[];
  unit: number;
  units: number;
  open: boolean;
  extended: boolean;
  toggleDoor: () => void;
  select: (unit: number) => void;
  report: (pose: Pose) => void;
}

function Assembly({
  rack,
  layout,
  unit,
  units,
  open,
  extended,
  toggleDoor,
  select,
  report,
}: StageProps) {
  const host = useRef<Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const motion = useRef(new Motion());
  useLayoutEffect(() => {
    const parent = host.current!;
    const group = buildRack(rack, layout, true);
    parent.add(group);
    return () => {
      parent.remove(group);
      disposeCabinet(group);
    };
  }, [rack, layout]);

  useLayoutEffect(() => {
    const parent = host.current!;
    const group = parent.children[0];
    const tray = group.getObjectByName("Tray_U" + unit);
    const spare = tray ? undefined : buildTray(rack);
    if (spare) {
      placeTray(spare, rack, unit);
      spare.userData.preview = true;
      group.add(spare);
    }
    const door = group.getObjectByName("Rack_door")!;
    door.rotation.y = -(motion.current.values["door.front"] ?? 0);
    const active = tray ?? spare!;
    active.position.z =
      rack.depth / 2 -
      0.084 +
      (motion.current.values["rail.front.1"] ?? 0) * travel(rack);
    invalidate();
    return () => {
      if (spare) {
        group.remove(spare);
        disposeCabinet(spare);
      }
    };
  }, [rack, layout, unit, invalidate]);

  useLayoutEffect(() => {
    invalidate();
  }, [open, extended, invalidate]);

  useFrame((state, dt) => {
    const group = host.current!.children[0];
    const door = group.getObjectByName("Rack_door")!;
    const tray = group.getObjectByName("Tray_U" + unit)!;
    const doorJoint = hinge("front"),
      slide = joint("rail.front.1", "prismatic", "z", 1);
    const active = motion.current.advance(
      [doorJoint, slide],
      { [doorJoint.id]: open ? -swing : 0, [slide.id]: extended ? 1 : 0 },
      dt,
    );
    report(motion.current.values);
    if (tray.userData.preview) tray.visible = open;
    door.rotation.y = -motion.current.values[doorJoint.id];
    tray.position.z =
      rack.depth / 2 - 0.084 + motion.current.values[slide.id] * travel(rack);
    if (active) state.invalidate();
  });

  return (
    <group position={[0, -heightOf(rack) / 2, 0]}>
      <group
        ref={host}
        dispose={null}
        onClick={(event) => {
          if (event.delta > 4) return;
          event.stopPropagation();
          let part = event.object;
          while (part.parent && part.parent !== host.current?.children[0])
            part = part.parent;
          if (part.name === "Rack_door") toggleDoor();
          else if (open && part.userData.unit) select(part.userData.unit);
        }}
      />
      {open && !extended && (
        <>
          <mesh
            position={[
              0,
              floorY(unit) + (pitch * units) / 2,
              rack.depth / 2 + 0.026,
            ]}
          >
            <boxGeometry args={[0.86, pitch * units, 0.006]} />
            <meshBasicMaterial
              color="#439eff"
              transparent
              opacity={0.28}
              depthWrite={false}
            />
          </mesh>
          <mesh
            position={[0, heightOf(rack) / 2, rack.depth / 2 - 0.12]}
            onClick={(event) => {
              if (event.delta > 4) return;
              event.stopPropagation();
              const y = event.point.y + heightOf(rack) / 2;
              select(Math.floor((y - 0.14) / pitch) + 1);
            }}
          >
            <planeGeometry args={[0.86, heightOf(rack) - 0.28]} />
            <meshBasicMaterial visible={false} />
          </mesh>
        </>
      )}
      <ContactShadows
        position={[0, -0.01, 0]}
        frames={2}
        scale={5}
        far={1.7}
        resolution={512}
        blur={2}
        opacity={0.45}
      />
    </group>
  );
}

function StudioCamera({ rack, reset }: { rack: Cabinet; reset: number }) {
  const { get, size, invalidate } = useThree();
  useLayoutEffect(() => {
    const camera = get().camera;
    camera.position.set(5, 3.2, 10);
    camera.zoom = Math.min(
      size.width / 3.15,
      size.height / (heightOf(rack) + 1.04),
    );
    camera.updateProjectionMatrix();
    invalidate();
  }, [get, rack, size, reset, invalidate]);
  return (
    <OrbitControls
      key={reset}
      target={[-0.19, 0, 0.28]}
      enablePan={false}
      maxPolarAngle={MathUtils.degToRad(92)}
      minZoom={40}
      maxZoom={950}
      enableDamping={false}
    />
  );
}

export function RackStage(props: StageProps & { reset: number }) {
  return (
    <Canvas
      orthographic
      dpr={[1, 2]}
      frameloop="demand"
      camera={{ near: 0.01, far: 100, position: [5, 3.2, 10] }}
      fallback={
        <p>WebGL is unavailable. Use the rack elevation to select a unit.</p>
      }
    >
      <hemisphereLight args={["#f2f8ff", "#b4c8e4", 2]} />
      <directionalLight color="#fffaff" position={[4, 8, 6]} intensity={2.3} />
      <directionalLight color="#dcefff" position={[-4, 4, -5]} intensity={2} />
      <StudioCamera rack={props.rack} reset={props.reset} />
      <Assembly {...props} />
    </Canvas>
  );
}
