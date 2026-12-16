import * as T from "three";
import { bounded, hinge, joint, rad, type Joint, type Pose } from "./joints";
import { bay, family, spanMm, type Plan, type Placement } from "./rackPlan";

export function movable(m: Placement) {
  return m.mountType === "rails" || (m.mountType === "shelf" && !m.fixed);
}
export function folding(m: Placement) {
  return (
    family(m.deviceId) === "Laptops" ||
    m.deviceId === "kvm-drawer" ||
    m.deviceId === "disk"
  );
}
export function mechanisms(p: Plan) {
  const list: Joint[] = [
    hinge("front"),
    hinge("rear"),
    joint("roof", "revolute", "x", 105 * rad),
    joint("brush", "toggle", "x", 1),
  ];
  for (const side of ["left", "right"])
    list.push(joint("panel." + side, "prismatic", "y", 1, [0, 0.2, 1]));
  for (const m of p.mounts) {
    if (!movable(m)) continue;
    const id = "rail." + bay(m);
    if (!list.some((j) => j.id === id))
      list.push(joint(id, "prismatic", "z", 1));
    if (folding(m))
      list.push(
        joint(
          "fold." + bay(m) + "." + m.id,
          "revolute",
          "x",
          m.deviceId === "disk" ? 85 * rad : 104 * rad,
        ),
      );
  }
  return list;
}
export const extension = (p: Plan, m: Placement) =>
  ((m.mountType === "shelf" ? spanMm(p) - 40 : m.depthMm) +
    (m.face === "front" ? p.frontMm : p.rearMm) +
    20) /
  1000;
export function rig(p: Plan) {
  const root = new T.Group();
  const joints = mechanisms(p);
  const bindings: ((values: Pose) => void)[] = [];
  function bind(
    node: T.Object3D,
    id: string,
    update: (value: number) => void,
    extra: Record<string, unknown> = {},
  ) {
    const j = joints.find((part) => part.id === id);
    if (!j) throw Error("Unknown joint " + id);
    const data = { ...j, ...extra };
    node.userData.joint = data;
    if (!node.name) node.name = id;
    bindings.push((values) => {
      data.value = bounded(j, values[id] ?? 0);
      update(data.value);
    });
  }
  function apply(pose: Pose) {
    for (const update of bindings) update(pose);
  }
  return { root, joints, bind, apply };
}
export type Rig = ReturnType<typeof rig>;
