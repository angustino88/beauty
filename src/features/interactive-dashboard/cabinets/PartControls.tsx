import { doorStops, rad, type Joint, type Pose } from "./joints";
import { mechanisms } from "./mechanism";
import { bay, type Face, type Placement, type Plan } from "./rackPlan";

export function PartControls({
  plan,
  pose,
  face,
  item,
  request,
}: {
  plan: Plan;
  pose: Pose;
  face: Face;
  item?: Placement;
  request: (j: Joint, to: number) => void;
}) {
  const all = mechanisms(plan);
  function toggle(id: string, label: string, off: string) {
    const j = all.find((k) => k.id === id);
    return (
      j && (
        <button type="button" onClick={() => request(j, pose[id] ? 0 : j.max)}>
          {pose[id] ? off : label}
        </button>
      )
    );
  }
  const door = all.find((j) => j.id === "door." + face)!;
  return (
    <div className="parts">
      <div>
        <strong>{face === "front" ? "Front" : "Rear"} door</strong>
        {doorStops.map((n) => (
          <button
            key={n}
            aria-pressed={(pose[door.id] ?? 0) === n}
            onClick={() => request(door, n)}
          >
            {Math.round(n / rad)}°
          </button>
        ))}
      </div>
      <div>
        {toggle("panel.left", "Remove left", "Fit left")}
        {toggle("panel.right", "Remove right", "Fit right")}
        {toggle("roof", "Lift roof", "Lower roof")}
        {toggle("brush", "Open brushes", "Close brushes")}
      </div>
      {item && (
        <div>
          {toggle("rail." + bay(item), "Extend", "Retract")}
          {toggle("fold." + bay(item) + "." + item.id, "Fold up", "Fold down")}
        </div>
      )}
    </div>
  );
}
