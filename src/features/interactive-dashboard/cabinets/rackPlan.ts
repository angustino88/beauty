import { z } from "zod";
import { deviceById, devices, rackIds } from "./rack.ts";

export const pitch = 0.04445;
export const base = 0.103;
export const mm = 0.001;
export const floorY = (u: number) => base + (u - 1) * pitch;
export const topY = (p: Plan) => floorY(p.units + 1) + 0.042;
const face = z.enum(["front", "rear"]);
const side = z.enum(["left", "right"]);
const airflow = z.enum(["front-to-rear", "rear-to-front", "passive"]);
const key = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const mount = z.strictObject({
  id: key,
  deviceId: key,
  face,
  uStart: z.int().min(0).max(48),
  uHeight: z.int().min(0).max(8),
  depthMm: z.int().min(1).max(1200),
  mountType: z.enum(["rails", "shelf", "ears", "zeroU"]),
  side: side.optional(),
  xMm: z.number().min(0).max(450),
  zMm: z.number().min(0).max(1200),
  fixed: z.boolean(),
  serial: z.string().max(100),
  assetTag: z.string().max(100),
  watts: z.number().min(0).max(50000),
  kg: z.number().min(0).max(5000),
  airflow,
  pdu: side,
});
export const planSchema = z.strictObject({
  version: z.literal(2),
  frame: z.enum(rackIds),
  widthMm: z.literal([600, 800]),
  depthMm: z.literal([1000, 1100, 1200]),
  units: z.literal([42, 45, 47, 48]),
  frontMm: z.int().min(65).max(350),
  rearMm: z.int().min(65).max(350),
  loadKg: z.number().positive().max(10000),
  pduWatts: z.strictObject({
    left: z.number().positive().max(100000),
    right: z.number().positive().max(100000),
  }),
  hinge: side,
  frontDoor: z.enum(["perforated", "glass", "split"]),
  rearDoor: z.enum(["single", "split"]),
  locked: z.boolean(),
  stabiliser: z.boolean(),
  blanks: z.boolean(),
  mounts: z.array(mount).max(240),
  joints: z
    .record(
      z.string().regex(/^[a-z][a-zA-Z0-9._-]{0,100}$/),
      z.number().finite(),
    )
    .default({}),
});
export type Plan = z.infer<typeof planSchema>;
export type Placement = z.infer<typeof mount>;
export type Face = Placement["face"];
export type Side = Placement["pdu"];
export const spanMm = (p: Plan) => p.depthMm - p.frontMm - p.rearMm;
export const occupied = (m: Placement, u: number) =>
  u >= m.uStart && u < m.uStart + m.uHeight;
export const bay = (m: Placement) => m.face + "." + m.uStart;
export const family = (id: string) => {
  const d = deviceById(id);
  return d && "family" in d ? d.family : undefined;
};
export const equipment = [
  ...devices.map((d) => ({ id: d.id, name: d.name, units: d.units })),
  ...[1, 3, 5, 6, 7, 8].map((units) => ({
    id: "server" + units,
    name: units + "U server",
    units,
  })),
  { id: "patch", name: "Patch panel", units: 1 },
  { id: "kvm-drawer", name: "KVM drawer", units: 1 },
  { id: "pdu", name: "Vertical PDU", units: 0 },
  { id: "manager", name: "Cable manager", units: 0 },
];
export const spec = (id: string) => equipment.find((d) => d.id === id);
export function widthMm(id: string) {
  const d = deviceById(id);
  return d && "family" in d ? Math.round(d.width * 560) : 445;
}
export function placement(
  deviceId: string,
  uStart: number,
  face: Face = "front",
  id = crypto.randomUUID() as string,
): Placement {
  const d = spec(deviceId);
  if (!d) throw Error("Unknown equipment");
  const device = deviceById(deviceId);
  const lab = !!family(deviceId),
    zero = d.units === 0,
    ears = ["switch", "optic", "patch"].includes(deviceId);
  const depthMm =
    lab && device
      ? Math.round(device.depth * 560)
      : zero
        ? 55
        : ears
          ? deviceId === "patch"
            ? 110
            : 310
          : deviceId === "gpu"
            ? 780
            : deviceId === "kvm-drawer"
              ? 480
              : 650;
  const passive = zero || deviceId === "patch";
  return {
    id,
    deviceId,
    face: zero ? "rear" : face,
    uStart: zero ? 0 : uStart,
    uHeight: d.units,
    depthMm,
    mountType: zero ? "zeroU" : lab ? "shelf" : ears ? "ears" : "rails",
    ...(zero ? { side: "left" as const } : {}),
    xMm: Math.floor((450 - widthMm(deviceId)) / 2),
    zMm: 0,
    fixed: false,
    serial: "",
    assetTag: "",
    watts: passive
      ? 0
      : lab
        ? 65
        : ears
          ? 100
          : deviceId === "gpu"
            ? 1800
            : 160 * d.units,
    kg: zero ? 4 : lab ? 3 : ears ? 5 : 9 * d.units,
    airflow: passive || lab ? "passive" : "front-to-rear",
    pdu: "left",
  };
}
export function emptyPlan(frame = "compute"): Plan {
  return {
    version: 2,
    frame,
    widthMm: 600,
    depthMm: 1000,
    units: 42,
    frontMm: 75,
    rearMm: 85,
    loadKg: 1200,
    pduWatts: { left: 24000, right: 24000 },
    hinge: "left",
    frontDoor: "glass",
    rearDoor: "split",
    locked: false,
    stabiliser: false,
    blanks: false,
    mounts: [],
    joints: {},
  };
}
const legacy = z.object({
  frame: z.enum(rackIds),
  mounts: z.array(z.object({ id: key, unit: z.int().min(1).max(42) })).max(42),
});
export function migrate(raw: unknown): Plan {
  if (raw && typeof raw === "object" && "version" in raw)
    return planSchema.parse(raw);
  const old = legacy.parse(raw);
  return {
    ...emptyPlan(old.frame),
    mounts: old.mounts.map(({ unit, id }) => {
      if (!deviceById(id)) throw Error("Unknown legacy device");
      return placement(id, unit, "front", "legacy-" + unit);
    }),
  };
}
export function usage(p: Plan) {
  const used = new Set<number>();
  let kg = 0;
  const watts = { left: 0, right: 0 };
  for (const m of p.mounts) {
    kg += m.kg;
    watts[m.pdu] += m.watts;
    for (let i = 0; i < m.uHeight; i++) used.add(m.uStart + i);
  }
  return { units: used.size, kg, watts };
}
export function clearance(m: Placement) {
  return m.deviceId === "patch" ? 20 : 40;
}
function reach(m: Placement) {
  return m.depthMm + clearance(m) + (m.mountType === "shelf" ? m.zMm : 0);
}
function collision(a: Placement, b: Placement, span: number) {
  if (!a.uHeight || !b.uHeight)
    return !a.uHeight && !b.uHeight && a.side === b.side
      ? "Rear side channel occupied."
      : "";
  if (!occupied(a, b.uStart) && !occupied(b, a.uStart)) return "";
  if (a.face !== b.face)
    return reach(a) + reach(b) > span ? "Front and rear depths overlap." : "";
  if (
    a.mountType === "shelf" &&
    b.mountType === "shelf" &&
    a.uStart === b.uStart &&
    a.uHeight === b.uHeight &&
    a.fixed === b.fixed
  ) {
    if (
      a.xMm + widthMm(a.deviceId) <= b.xMm ||
      b.xMm + widthMm(b.deviceId) <= a.xMm ||
      reach(a) <= b.zMm ||
      reach(b) <= a.zMm
    )
      return "";
    return "Shelf items overlap. Adjust X or Z.";
  }
  return "Rack units already occupied.";
}
export function validation(p: Plan) {
  const errors: string[] = [],
    warnings: string[] = [];
  const totals = usage(p),
    span = spanMm(p);
  if (span < 450) errors.push("Allow at least 450 mm between rails.");
  const ids = new Set<string>();
  for (const [i, m] of p.mounts.entries()) {
    const model = spec(m.deviceId);
    if (!model) {
      errors.push("Unknown equipment.");
      continue;
    }
    const expected = placement(m.deviceId, 1, m.face, m.id);
    const issue = (s: string) => errors.push(model.name + ": " + s);
    if (ids.has(m.id)) issue("Duplicate placement ID.");
    ids.add(m.id);
    if (
      m.mountType !== expected.mountType ||
      m.uHeight !== model.units ||
      m.depthMm !== expected.depthMm
    )
      issue("Invalid mounting dimensions or type.");
    if (m.mountType === "zeroU") {
      if (m.face !== "rear" || !m.side || m.uStart !== 0)
        issue("Choose a rear side channel.");
    } else {
      if (!m.uStart || m.uStart + m.uHeight - 1 > p.units)
        issue("Outside rack height.");
      if (reach(m) > span)
        issue("Device plus connector clearance exceeds rail spacing.");
      if (m.mountType === "shelf" && m.xMm + widthMm(m.deviceId) > 450)
        issue("Outside shelf width.");
      if (m.kg >= 20 && m.uStart - 1 + m.uHeight / 2 > p.units / 2)
        warnings.push(
          model.name +
            " at U" +
            m.uStart +
            " is heavy. Mount lower to reduce tipping.",
        );
      if (
        m.airflow !== "passive" &&
        (m.airflow === "front-to-rear") !== (m.face === "front")
      )
        warnings.push(
          model.name + " at U" + m.uStart + " exhausts into the cold aisle.",
        );
    }
    for (const b of p.mounts.slice(0, i)) {
      const msg = collision(m, b, span);
      if (msg) {
        issue(msg);
        break;
      }
    }
  }
  if (totals.kg > p.loadKg) errors.push("Static load rating exceeded.");
  for (const s of ["left", "right"] as const)
    if (totals.watts[s] > p.pduWatts[s])
      errors.push("Overload on " + s + " PDU.");
  return { errors, warnings, totals };
}
export function readPlan(data: unknown) {
  const p = migrate(data);
  const issue = validation(p).errors[0];
  if (issue) throw Error(issue);
  return p;
}
