import { Motion, hinge, joint, type Pose } from "./joints";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import { Group, MathUtils } from "three";
import { disposeCabinet } from "./buildCabinet";
import {
  buildRack,
  buildTray,
  floorY,
  pitch,
  placeTray,
  swing,
  travel,
} from "./buildRack";
import { depthOf, heightOf, unitCount, type Cabinet } from "./catalog";
import {
  CABINET_BASE_MM,
  RACK_FRONT_SETBACK_MM,
  RACK_OPENING_WIDTH_MM,
  mm,
} from "./dimensions";
import type { Mount } from "./rack";
import { NODE_DOOR_FRONT, trayNodeName } from "./storageSpec";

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
  const d = depthOf(rack);
  const h = heightOf(rack);
  const trayRestZ = d / 2 - mm(RACK_FRONT_SETBACK_MM);

  useLayoutEffect(() => {
    const parent = host.current;
    if (!parent) return;
    const group = buildRack(rack, layout, true);
    parent.add(group);
    return () => {
      parent.remove(group);
      disposeCabinet(group);
    };
  }, [rack, layout]);

  useLayoutEffect(() => {
    const group = host.current?.children[0];
    if (!group) return;
    const tray = group.getObjectByName(trayNodeName(unit));
    const spare = tray ? undefined : buildTray(rack, unit);
    if (spare) {
      placeTray(spare, rack, unit);
      spare.userData.preview = true;
      group.add(spare);
    }
    const door = group.getObjectByName(NODE_DOOR_FRONT);
    if (door) {
      door.rotation.y = -(motion.current.values["door.front"] ?? 0);
    }
    const active = tray ?? spare;
    if (active) {
      active.position.z =
        trayRestZ + (motion.current.values["rail.front.1"] ?? 0) * travel(rack);
    }
    invalidate();
    return () => {
      if (spare) {
        group.remove(spare);
        disposeCabinet(spare);
      }
    };
  }, [rack, layout, unit, trayRestZ, invalidate]);

  useLayoutEffect(() => {
    invalidate();
  }, [open, extended, invalidate]);

  useFrame((state, dt) => {
    const group = host.current?.children[0];
    if (!group) return;
    const door = group.getObjectByName(NODE_DOOR_FRONT);
    const tray = group.getObjectByName(trayNodeName(unit));
    const doorJoint = hinge("front");
    const slide = joint("rail.front.1", "prismatic", "z", 1);
    const active = motion.current.advance(
      [doorJoint, slide],
      { [doorJoint.id]: open ? -swing : 0, [slide.id]: extended ? 1 : 0 },
      dt,
    );
    report(motion.current.values);
    if (tray) {
      if (tray.userData.preview) tray.visible = open;
      tray.position.z =
        trayRestZ + motion.current.values[slide.id] * travel(rack);
    }
    if (door) {
      door.rotation.y = -motion.current.values[doorJoint.id];
    }
    if (active) state.invalidate();
  });

  const openingW = mm(RACK_OPENING_WIDTH_MM);
  const openingH = unitCount(rack) * pitch;

  return (
    <group position={[0, -h / 2, 0]}>
      <group
        ref={host}
        dispose={null}
        onClick={(event) => {
          if (event.delta > 4) return;
          event.stopPropagation();
          let part = event.object;
          while (part.parent && part.parent !== host.current?.children[0]) {
            part = part.parent;
          }
          if (part.name === NODE_DOOR_FRONT) toggleDoor();
          else if (open && typeof part.userData.unit === "number") {
            select(part.userData.unit);
          }
        }}
      />
      {open && !extended && (
        <>
          <mesh
            position={[0, floorY(unit) + (pitch * units) / 2, d / 2 + mm(16)]}
          >
            <boxGeometry args={[openingW, pitch * units, mm(4)]} />
            <meshBasicMaterial
              color="#439eff"
              transparent
              opacity={0.28}
              depthWrite={false}
            />
          </mesh>
          <mesh
            position={[0, mm(CABINET_BASE_MM) + openingH / 2, trayRestZ]}
            onClick={(event) => {
              if (event.delta > 4) return;
              event.stopPropagation();
              const y = event.point.y + h / 2;
              select(Math.floor((y - mm(CABINET_BASE_MM)) / pitch) + 1);
            }}
          >
            <planeGeometry args={[openingW, openingH]} />
            <meshBasicMaterial visible={false} />
          </mesh>
        </>
      )}
      <ContactShadows
        position={[0, -0.01, 0]}
        frames={2}
        scale={3.5}
        far={1.4}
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
    camera.position.set(3.8, 2.4, 7.6);
    camera.zoom = Math.min(
      size.width / 2.25,
      size.height / (heightOf(rack) + 0.72),
    );
    camera.updateProjectionMatrix();
    invalidate();
  }, [get, rack, size, reset, invalidate]);
  return (
    <OrbitControls
      key={reset}
      target={[-0.12, 0, 0.2]}
      enablePan={false}
      maxPolarAngle={MathUtils.degToRad(92)}
      minZoom={50}
      maxZoom={1200}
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
      camera={{ near: 0.01, far: 100, position: [3.8, 2.4, 7.6] }}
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
