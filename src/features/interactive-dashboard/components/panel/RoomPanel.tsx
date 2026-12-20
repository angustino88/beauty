import { FLOOR_FINISHES, type FloorFinishKey } from "../../hooks/useFloorFinish";
import { AlertTriangle, CheckCircle2, Zap } from "lucide-react";
import type { RoomDcimTopology } from "../../api/dcimTopologyApi";
import type { StationData } from "../../types";
import type { RoomRollup, StationAlert } from "../../utils/dcimMetrics";
import type { DcimSimulationResult, PueBasis } from "../../utils/dcimSimulation";
import type { IRoomDashboardLayout } from "@/features/spaces/room/types";
import { geometryCounts } from "../../utils/roomGeometry";
import { capacityLevel, floorLoadCheck, layerCounts, roomCapacityBars, type InfrastructureLayerKey } from "../../utils/roomInsight";

export interface RoomLayers {
  walls: boolean;
  tiles: boolean;
  containment: boolean;
  doorsOpen: boolean;
  cooling: boolean;
  power: boolean;
  trays: boolean;
  findings: boolean;
  /** Status lights above the stations that report monitoring data. */
  beacons: boolean;
}

export type FailedFeed = "feed_a" | "feed_b" | null;

function LayerSwitch({
  label,
  checked,
  count,
  onChange,
  disabled,
  unavailable = "not in API",
  hint,
  swatch,
}: {
  label: string;
  checked: boolean;
  count?: number;
  onChange?: (value: boolean) => void;
  disabled?: boolean;
  /** Why a disabled layer cannot be shown; says "not in API" only when the API has no such data at all. */
  unavailable?: string;
  hint?: string;
  swatch?: string;
}) {
  return (
    <label className={`dcim-layer${disabled ? " is-disabled" : ""}`} title={hint}>
      <input
        type="checkbox"
        role="switch"
        checked={checked && !disabled}
        disabled={disabled}
        onChange={(event) => onChange?.(event.target.checked)}
      />
      <span className="dcim-layer-track" aria-hidden="true" />
      {swatch ? <i className="dcim-layer-swatch" style={{ background: swatch }} aria-hidden="true" /> : null}
      <span className="dcim-layer-name">{label}</span>
      {count != null ? <small>{count}</small> : disabled ? <small>{unavailable}</small> : null}
    </label>
  );
}

function floorLoadText(check: ReturnType<typeof floorLoadCheck>): string {
  const peak = check.peakKnM2 == null ? null : `peak ${check.peakKnM2.toFixed(1)} kN/m²`;
  if (check.ratedKnM2 == null) return peak ? `${peak} · no rating` : "No rating";
  const rated = `${check.ratedKnM2.toFixed(1)} kN/m² rated`;
  if (!peak) return rated;
  return check.overIds.length > 0 ? `${peak} · ${check.overIds.length} over ${rated}` : `${peak} of ${rated}`;
}

const LEVEL_TEXT = { ok: "OK", high: "High", critical: "Near limit", unknown: "Not configured" } as const;

/**
 * Left panel of the room view (matches the data hall mockup): layer switches with counts, room capacity,
 * redundancy and PUE, the feed-failure What-If, and active alarms. Everything comes from the room roll-up,
 * the DCIM topology and its simulation; nothing is kept only in the browser.
 */
export function RoomPanel({
  roomName,
  roomPlan,
  floorMeasured,
  rollup,
  topology,
  stations,
  simulation,
  pue,
  alerts,
  layers,
  onLayersChange,
  failedFeed,
  onFailFeed,
  onSelectStation,
  onEditWalls,
  floorFinish,
  onFloorFinish,
}: {
  roomName: string | undefined;
  /** Walls, tile kinds and floor rating from the room layout. */
  roomPlan?: IRoomDashboardLayout["room"] | null;
  /** Walls need a measured room; a slot-grid room has no millimetre frame to draw them in. */
  floorMeasured?: boolean;
  rollup: RoomRollup;
  topology: RoomDcimTopology | null | undefined;
  stations: readonly StationData[];
  simulation: DcimSimulationResult;
  pue: { value: number; basis: PueBasis } | null;
  alerts: readonly StationAlert[];
  layers: RoomLayers;
  onLayersChange: (layers: RoomLayers) => void;
  failedFeed: FailedFeed;
  onFailFeed: (feed: FailedFeed) => void;
  onSelectStation: (stationId: number) => void;
  /** Opens the wall editor; absent for people who cannot edit the room. */
  onEditWalls?: () => void;
  /** The room's floor finish and its picker; the picker is hidden without a handler. */
  floorFinish?: FloorFinishKey;
  onFloorFinish?: (key: FloorFinishKey) => void;
}) {
  const counts = layerCounts(topology);
  const plan = geometryCounts(roomPlan?.geometry, roomPlan?.floor_tiles);
  const floorLoad = floorLoadCheck(stations, roomPlan?.floor_load_kn_m2);
  const sized = Number(roomPlan?.width_m) > 0 && Number(roomPlan?.length_m) > 0;
  const wallsHint = !roomPlan?.geometry
    ? "The API sends room geometry, but this room has no walls recorded yet."
    : !floorMeasured
      ? sized
        ? "Every station slot needs a position on the plan before the walls are drawn to scale."
        : "Needs the room width and length to place the walls."
      : `${plan.walls} walls · ${plan.doors} doors · ${plan.windows} windows · ${plan.columns} columns`;
  const tileSize = roomPlan?.floor_tiles?.tile_mm ?? 600;
  const bars = roomCapacityBars(rollup, topology, stations);
  const set = (key: keyof RoomLayers) => (value: boolean) => onLayersChange({ ...layers, [key]: value });
  const summary = topology?.power_summary;
  const spof = simulation.spofStationIds;
  const atRisk = [...new Set([...simulation.blackoutStationIds, ...spof])];
  const names = new Map(stations.map((station) => [station.id, station.name]));
  const redundancy = !summary
    ? null
    : summary.unfed_station_count > 0 || spof.length > 0
      ? { ok: false, text: `${spof.length} single-fed · ${summary.unfed_station_count} unfed` }
      : { ok: true, text: `2N healthy · ${summary.redundant_station_count} dual-fed` };
  const hasFeeds = (topology?.nodes ?? []).some((node) => node.power_feed.value === "feed_a" || node.power_feed.value === "feed_b");
  const layer = (key: InfrastructureLayerKey) => layers[key];

  return (
    <aside className="dcim-room-panel" aria-label="Room layers, capacity and alarms">
      <section>
        <h2>Layers</h2>
        <LayerSwitch
          label="Walls & doors"
          checked={layers.walls}
          count={plan.walls > 0 && floorMeasured ? plan.walls : undefined}
          onChange={set("walls")}
          disabled={plan.walls === 0 || !floorMeasured}
          unavailable={plan.walls === 0 ? "none recorded" : sized ? "slots not placed" : "needs room size"}
          hint={wallsHint}
        />
        {onEditWalls && (
          <button type="button" className="dcim-layer-edit" onClick={onEditWalls}>
            {plan.walls > 0 && sized && !floorMeasured ? "Place station slots" : plan.walls > 0 ? "Edit walls & doors" : "Draw walls & doors"}
          </button>
        )}
        <LayerSwitch
          label={`Raised floor · ${tileSize} mm tiles`}
          checked={layers.tiles}
          count={plan.perforated + plan.cutouts > 0 ? plan.perforated + plan.cutouts : undefined}
          onChange={set("tiles")}
          hint={plan.perforated + plan.cutouts > 0 ? `${plan.perforated} perforated or grate · ${plan.cutouts} cut-outs` : undefined}
        />
        {onFloorFinish && (
          <div className="dcim-floor-finish" role="radiogroup" aria-label="Floor finish">
            <span>Floor</span>
            {FLOOR_FINISHES.map((finish) => (
              <button
                key={finish.key}
                type="button"
                role="radio"
                aria-checked={(floorFinish ?? FLOOR_FINISHES[0].key) === finish.key}
                aria-label={finish.label}
                title={finish.label}
                style={{ background: finish.base, borderColor: finish.seam }}
                onClick={() => onFloorFinish(finish.key)}
              />
            ))}
          </div>
        )}
        <LayerSwitch label="Aisle containment" checked={layers.containment} count={counts.containment} onChange={set("containment")} />
        <LayerSwitch
          label="Containment doors open"
          checked={layers.doorsOpen}
          onChange={set("doorsOpen")}
          disabled={!layers.containment || counts.containment === 0}
          unavailable={counts.containment === 0 ? "no containment" : "containment off"}
          hint="Slide the end doors of enclosed aisles."
        />
        <LayerSwitch label="Cooling units" swatch="#2dd4bf" checked={layer("cooling")} count={counts.cooling} onChange={set("cooling")} />
        <LayerSwitch label="Busway & power A/B" swatch="#facc15" checked={layer("power")} count={counts.power} onChange={set("power")} />
        <LayerSwitch label="Cable trays & panels" swatch="#f59e0b" checked={layer("trays")} count={counts.trays} onChange={set("trays")} />
        <LayerSwitch label="Placement findings" swatch="#ef4444" checked={layers.findings} onChange={set("findings")} />
        <LayerSwitch
          label="Status beacons"
          swatch="#22c55e"
          checked={layers.beacons}
          count={stations.filter((station) => station.status !== "unknown").length}
          onChange={set("beacons")}
          hint="A light above each station that reports monitoring data: green OK, amber warning, red critical. Stations with no data have none."
        />
        <LayerSwitch label="Sensors" checked={false} count={rollup.totalSensors} disabled hint="Sensor positions are not in the API yet." />
      </section>

      <section>
        <h2>Capacity · {roomName ?? "Room"}</h2>
        {bars.map((bar) => {
          const level = capacityLevel(bar.ratio);
          return (
            <div key={bar.key} className={`dcim-capacity-row is-${level}`}>
              <div>
                <span>{bar.label}</span>
                <strong>
                  {bar.ratio == null
                    ? "—"
                    : `${Math.round(bar.used * 10) / 10} / ${Math.round(bar.total * 10) / 10} ${bar.unit} · ${Math.round(bar.ratio * 100)}%`}
                </strong>
              </div>
              <div
                className="dcim-capacity-bar"
                role="meter"
                aria-label={bar.label}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={bar.ratio == null ? undefined : Math.round(bar.ratio * 100)}
                aria-valuetext={bar.ratio == null ? bar.missing : `${Math.round(bar.ratio * 100)}%, ${LEVEL_TEXT[level]}`}
              >
                <i style={{ width: `${Math.min(100, Math.round((bar.ratio ?? 0) * 100))}%` }} />
              </div>
              {bar.ratio == null ? <small>{bar.missing}</small> : null}
            </div>
          );
        })}
        <dl className="dcim-room-facts">
          <div>
            <dt>Redundancy A+B</dt>
            <dd className={redundancy ? (redundancy.ok ? "is-ok" : "is-warning") : undefined}>
              {redundancy ? redundancy.text : "No power topology"}
            </dd>
          </div>
          <div>
            <dt>Floor load</dt>
            <dd
              data-testid="room-floor-load"
              className={floorLoad.ratedKnM2 == null ? undefined : floorLoad.overIds.length > 0 ? "is-warning" : "is-ok"}
              title="Installed load over each station's footprint, against the room's rated floor load."
            >
              {floorLoadText(floorLoad)}
            </dd>
          </div>
          {roomPlan?.usable_height_m != null ? (
            <div>
              <dt>Clear height</dt>
              <dd>{`${roomPlan.usable_height_m.toFixed(2)} m`}</dd>
            </div>
          ) : null}
          <div>
            <dt>PUE</dt>
            <dd>{pue ? `${pue.value.toFixed(2)} · ${pue.basis}` : "—"}</dd>
          </div>
        </dl>
      </section>

      <section>
        <h2>Feed failure</h2>
        {hasFeeds ? (
          <>
            <div className="dcim-feed-buttons" role="group" aria-label="Simulate a feed failure">
              {(["feed_a", "feed_b"] as const).map((feed) => (
                <button
                  key={feed}
                  type="button"
                  aria-pressed={failedFeed === feed}
                  onClick={() => onFailFeed(failedFeed === feed ? null : feed)}
                >
                  <Zap size={13} aria-hidden="true" /> Fail feed {feed === "feed_a" ? "A" : "B"}
                </button>
              ))}
            </div>
            {failedFeed ? (
              <p className="dcim-feed-result" role="status">
                {atRisk.length
                  ? `${atRisk.length} ${atRisk.length === 1 ? "station" : "stations"} at risk: ${atRisk
                      .slice(0, 6)
                      .map((id) => names.get(id) ?? `#${id}`)
                      .join(", ")}${atRisk.length > 6 ? "…" : ""}`
                  : `Every station stays powered on feed ${failedFeed === "feed_a" ? "B" : "A"}.`}
                {simulation.overloadedNodeIds.length ? ` ${simulation.overloadedNodeIds.length} node(s) overloaded.` : ""}
              </p>
            ) : (
              <p className="dcim-panel-hint">
                {spof.length ? `${spof.length} single-fed ${spof.length === 1 ? "station" : "stations"} today.` : "Pick a feed to see what fails over."}
              </p>
            )}
          </>
        ) : (
          <p className="dcim-panel-hint">No feed A/B nodes in this room's topology.</p>
        )}
      </section>

      <section>
        <h2>Active alarms · {alerts.length}</h2>
        {alerts.length ? (
          <ul className="dcim-alarm-list">
            {alerts.slice(0, 8).map((alert) => (
              <li key={alert.id}>
                <button type="button" className={`is-${alert.severity}`} onClick={() => onSelectStation(alert.stationId)}>
                  <strong>
                    <AlertTriangle size={12} aria-hidden="true" /> {alert.title}
                  </strong>
                  <small>
                    {alert.severity === "critical" ? "Critical" : "Warning"} · {alert.stationName} · {alert.detail}
                  </small>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="dcim-panel-hint">
            <CheckCircle2 size={13} aria-hidden="true" /> No active alarms.
          </p>
        )}
      </section>
    </aside>
  );
}
