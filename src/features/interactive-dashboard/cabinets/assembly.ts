import * as T from "three";
import { makeFrame, repeated } from "./frame";
import { hardwareKit } from "./buildCabinet";
import { buildDevice } from "./buildRack";
import { buildComputer } from "./buildComputer";
import { deviceById } from "./rack";
import { extension, folding, movable, type Rig } from "./mechanism";
import {
  bay,
  base,
  family,
  floorY,
  mm,
  occupied,
  pitch,
  spanMm,
  spec,
  widthMm,
  type Placement,
  type Plan,
} from "./rackPlan";

const steel = "#93a9ba",
  dark = "#111b29",
  blue = "#3283cb";
const parts = () => hardwareKit(false, blue);
function pivot(parent: T.Object3D, name: string, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.name = name;
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function slide(r: Rig, p: Plan, m: Placement, slot: T.Group) {
  const id = "rail." + bay(m),
    distance = extension(p, m);
  const runner = parts(),
    shelf = m.mountType === "shelf";
  const depth = (shelf ? spanMm(p) - 40 : m.depthMm) * mm;
  for (let i = 0; i < 3; i++) {
    const rails = parts();
    for (const s of [-1, 1])
      rails.box(
        i === 1 ? steel : "#455368",
        s * (0.23 - i * 0.0025),
        0.016,
        -depth / 2,
        0.004,
        0.018,
        depth,
      );
    const stage = rails.mesh();
    stage.name = "Runner_" + bay(m) + "_" + i;
    slot.add(stage);
    if (i)
      r.bind(stage, id, (v) => (stage.position.z = (v * i * distance) / 2), {
        travelM: (i * distance) / 2,
      });
  }
  const tray = pivot(slot, "Carrier_" + bay(m));
  if (shelf) {
    runner.box(steel, 0, 0.003, -depth / 2, 0.45, 0.006, depth);
    runner.box(dark, 0, 0.006, 0.002, 0.452, 0.012, 0.005);
    for (const s of [-1, 1])
      runner.box(steel, s * 0.225, 0.01, -depth / 2, 0.003, 0.02, depth);
    tray.add(runner.mesh());
  }
  if (!movable(m)) return tray;
  r.bind(tray, id, (v) => (tray.position.z = v * distance), {
    travelM: distance,
  });
  // Four equal links share the longitudinal travel. Alternate elbows
  // remain inside the frame even at full compression.
  const length = (distance + 0.026) / 4;
  for (let i = 0; i < 4; i++) {
    const link = pivot(slot, "Arm_" + bay(m) + "_" + i);
    const bar = parts();
    bar.box("#41546b", length / 2, 0, 0, length, 0.012, 0.008);
    bar.add(new T.CylinderGeometry(0.007, 0.007, 0.015, 12), steel, 0, 0, 0);
    link.add(bar.mesh());
    r.bind(
      link,
      id,
      (v) => {
        const dz = (0.022 + distance * v) / 4;
        const dx = Math.sqrt(Math.max(0, length * length - dz * dz));
        link.position.set(-0.19 + (i % 2) * dx, 0.023, -depth - 0.026 + i * dz);
        link.rotation.y = -Math.atan2(dz, i % 2 ? -dx : dx);
      },
      { link: i, lengthM: length, travelM: distance },
    );
  }
  return tray;
}

function populate(
  r: Rig,
  m: Placement,
  parent: T.Group,
  templates: Map<string, T.Group>,
  high: boolean,
) {
  const item = pivot(parent, "Device_" + m.id);
  item.userData.mountId = m.id;
  const label = m.deviceId;
  const laptop = family(label) === "Laptops";
  if (m.mountType === "shelf")
    item.position.set(
      (m.xMm + widthMm(label) / 2 - 225) * mm,
      0.006,
      -m.zMm * mm,
    );
  const unit = spec(label)!.units;
  const raw = deviceById(label);
  const h = unit * pitch - 0.004;
  if (raw || label.startsWith("server") || label === "patch") {
    const original =
      raw ?? deviceById(label === "patch" ? "switch" : "server")!;
    let template = templates.get(label);
    if (!template) {
      template =
        laptop && "family" in original
          ? buildComputer(original, high ? 1024 : 512, false, true)
          : buildDevice(original, high, true);
      const bounds = new T.Box3()
        .setFromObject(template)
        .getSize(new T.Vector3());
      const vertical = laptop
        ? 0.56
        : m.mountType === "shelf"
          ? Math.min(0.56, (h - 0.006) / bounds.y)
          : h / bounds.y;
      template.scale.multiply(
        new T.Vector3(
          (widthMm(label) * mm) / bounds.x,
          vertical,
          laptop ? 0.56 : (m.depthMm * mm) / bounds.z,
        ),
      );
      templates.set(label, template);
    }
    const model = template.clone();
    item.add(model);
    if (laptop) {
      const screen = model.getObjectByName("Display_hinge")!;
      screen.name = "Laptop_lid_" + m.id;
      if (movable(m))
        r.bind(
          screen,
          "fold." + bay(m) + "." + m.id,
          (v) => (screen.rotation.x = Math.PI / 2 - v),
          { offset: Math.PI / 2, direction: -1 },
        );
      else screen.rotation.x = Math.PI / 2;
    }
  }
  const kit = parts();
  if (m.mountType === "ears") {
    for (const s of [-1, 1])
      kit.box(steel, s * 0.231, h / 2, 0, 0.019, h, 0.004);
    item.add(kit.mesh());
  }
  if (label === "kvm-drawer") {
    kit.box(dark, 0, 0.009, -0.24, 0.441, 0.018, 0.48);
    kit.box(steel, 0, 0.016, 0, 0.441, 0.032, 0.01);
    kit.box(dark, 0, 0.016, 0.01, 0.116, 0.01, 0.011);
    kit.box("#42536a", 0, 0.019, -0.055, 0.106, 0.003, 0.073);
    item.add(kit.mesh());
    const keys: number[][] = [];
    for (let row = 0; row < 6; row++)
      for (let col = 0; col < 16; col++)
        keys.push([-0.18 + col * 0.024, 0.021, -0.122 - row * 0.024]);
    repeated(item, "Keycaps", [0.021, 0.006, 0.021], keys, "#50617a");
  }
  if (!laptop && folding(m)) {
    const drawer = label === "kvm-drawer";
    const cover = pivot(
      item,
      "Cover_" + m.id,
      0,
      drawer ? 0.03 : h,
      drawer ? -0.405 : 0.035,
    );
    const panel = parts();
    if (drawer) {
      panel.box(dark, 0, 0.145, 0, 0.416, 0.29, 0.014);
      panel.box("#286db6", 0, 0.145, 0.008, 0.387, 0.26, 0.003);
      for (let i = 0; i < 7; i++)
        panel.box(
          steel,
          -0.085,
          0.248 - i * 0.018,
          0.011,
          0.165 - i * 0.016,
          0.004,
          0.001,
        );
    } else {
      panel.box("#34465b", 0, -h / 2, 0, 0.443, h, 0.009);
      panel.box(steel, 0, -h * 0.8, 0.005, 0.128, 0.009, 0.006);
    }
    cover.add(panel.mesh());
    const offset = drawer ? Math.PI / 2 : 0;
    r.bind(
      cover,
      "fold." + bay(m) + "." + m.id,
      (v) => (cover.rotation.x = offset - v),
      { offset, direction: -1 },
    );
  }
}
export function assembly(p: Plan, high = true, xray = false) {
  const r = makeFrame(p, xray),
    templates = new Map<string, T.Group>(),
    slots = new Map<string, T.Group>();
  r.root.name = p.frame + " assembly";
  const w = p.widthMm * mm,
    d = p.depthMm * mm;
  const covers = parts();
  if (p.blanks) {
    for (let u = 1; u <= p.units; u++)
      if (!p.mounts.some((m) => m.face === "front" && occupied(m, u))) {
        covers.box(
          "#4f6075",
          0,
          floorY(u) + pitch / 2,
          d / 2 - p.frontMm * mm + 0.014,
          0.48,
          pitch - 0.002,
          0.006,
        );
      }
    if (
      !p.mounts.some((m) => m.face === "front") ||
      Array.from({ length: p.units }, (_, i) => i + 1).some(
        (u) => !p.mounts.some((m) => m.face === "front" && occupied(m, u)),
      )
    )
      r.root.add(covers.mesh());
  }
  for (const m of p.mounts) {
    if (m.mountType === "zeroU") {
      const channel = pivot(
        r.root,
        "Channel_" + m.id,
        (m.side === "left" ? -1 : 1) * (w / 2 - 0.047),
        base,
        -d / 2 + 0.047,
      );
      channel.userData.mountId = m.id;
      const strip = parts();
      strip.box(
        dark,
        0,
        (pitch * p.units) / 2,
        0,
        0.038,
        pitch * p.units,
        0.052,
      );
      channel.add(strip.mesh());
      const outlets = Array.from(
        { length: Math.floor(p.units / 2) },
        (_, i) => [0, (i * 2 + 1) * pitch, -0.027],
      );
      repeated(
        channel,
        "Outlets",
        [0.03, 0.037, 0.008],
        outlets,
        m.deviceId === "pdu" ? "#3985ce" : steel,
      );
      continue;
    }
    let tray = slots.get(bay(m));
    if (!tray) {
      const front = m.face === "front";
      const slot = pivot(
        r.root,
        "Bay_" + bay(m),
        0,
        floorY(m.uStart),
        (front ? 1 : -1) * (d / 2 - mm * (front ? p.frontMm : p.rearMm)),
      );
      slot.rotation.y = front ? 0 : Math.PI;
      slot.userData.mountId = m.id;
      tray = m.mountType === "ears" ? slot : slide(r, p, m, slot);
      slots.set(bay(m), tray);
    }
    populate(r, m, tray, templates, high);
  }
  r.apply(p.joints);
  return r;
}

export function assembled(p: Plan, high: boolean) {
  const r = assembly({ ...p, joints: {} }, high);
  r.root.userData.rackLayout = p;
  return r.root;
}
