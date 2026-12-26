import { useState } from "react";
import { AlertTriangle, CheckCircle2, Flame, Plus, PowerOff, RotateCcw, Snowflake, Trash2, Wind } from "lucide-react";
import type {
  AshraeClass,
  ContainmentZoneType,
  CreateDcimContainmentZonePayload,
  RoomDcimTopology,
} from "../../api/dcimTopologyApi";
import type { FloorSpec, StationData } from "../../types";
import { confirmAction } from "@/shared/notifications";
import { isCoolingKind, type DcimSimulationResult } from "../../utils/dcimSimulation";

export function ThermalSimPanel({
  topology,
  simulation,
  stations,
  floor,
  failedNodeIds,
  canEdit,
  onToggleNodeFailure,
  onResetFailures,
  onSelectStation,
  onCreateZone,
  onDeleteZone,
}: {
  topology?: RoomDcimTopology | null;
  simulation?: DcimSimulationResult;
  stations: StationData[];
  floor: FloorSpec;
  failedNodeIds: ReadonlySet<number>;
  canEdit: boolean;
  onToggleNodeFailure: (nodeId: number) => void;
  onResetFailures: () => void;
  onSelectStation: (stationId: number) => void;
  onCreateZone?: (body: CreateDcimContainmentZonePayload) => Promise<void>;
  onDeleteZone?: (zoneId: number) => Promise<void>;
}) {
  const [showAddZone, setShowAddZone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [zCode, setZCode] = useState("CAC-02");
  const [zName, setZName] = useState("Cold Aisle Pod");
  const [zType, setZType] = useState<ContainmentZoneType>("cold_aisle");
  const [zClass, setZClass] = useState<AshraeClass>("recommended");
  const [zEnclosed, setZEnclosed] = useState(true);

  const nodes = topology?.nodes ?? [];
  const zones = topology?.containment_zones ?? [];
  const failCandidates = nodes.filter((n) =>
    (["ups", "pdu", "busway"].includes(n.kind.value) || isCoolingKind(n.kind.value)),
  );

  const ashraeStats = stations.reduce(
    (acc, st) => {
      const ev = simulation?.stationsById[st.id]?.ashrae;
      if (!ev || ev.status === "unknown") return acc;
      acc.reporting += 1;
      if (ev.status === "recommended" || ev.status === "allowable") acc.compliant += 1;
      else acc.excursions += 1;
      if (ev.dewPointC != null) acc.dewPoints.push(ev.dewPointC);
      if (ev.inletTempC != null) acc.maxInlet = Math.max(acc.maxInlet, ev.inletTempC);
      return acc;
    },
    { reporting: 0, compliant: 0, excursions: 0, dewPoints: [] as number[], maxInlet: -Infinity },
  );
  const avgDew = ashraeStats.dewPoints.length
    ? ashraeStats.dewPoints.reduce((a, b) => a + b, 0) / ashraeStats.dewPoints.length
    : topology?.thermal_summary.avg_dew_point_c ?? null;
  const maxInlet = Number.isFinite(ashraeStats.maxInlet)
    ? ashraeStats.maxInlet
    : topology?.thermal_summary.max_inlet_temp_c ?? null;

  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateZone || !zCode.trim() || !zName.trim()) return;
    setBusy(true);
    try {
      await onCreateZone({
        code: zCode.trim(),
        name: zName.trim(),
        zone_type: zType,
        ashrae_class: zClass,
        x_mm: Math.round(floor.floorWidth * 500),
        y_mm: Math.round(floor.floorDepth * 500),
        width_mm: Math.max(2000, Math.round(floor.floorWidth * 550)),
        depth_mm: 1400,
        height_mm: 2350,
        target_temp_min_c: zClass === "h1" ? "18.00" : zType === "hot_aisle" ? "26.00" : "18.00",
        target_temp_max_c: zClass === "h1" ? "22.00" : zType === "hot_aisle" ? "38.00" : "27.00",
        is_enclosed: zEnclosed,
      });
      setShowAddZone(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="dcim-planner">
      {/* ASHRAE TC 9.9 Psychrometric Rollup */}
      <div className="dcim-rollup-card">
        <div className="dcim-rollup-grid">
          <div>
            <span>ASHRAE TC 9.9</span>
            <strong style={{ color: ashraeStats.excursions > 0 ? "#fb7185" : "#34d399" }}>
              {ashraeStats.reporting > 0
                ? `${ashraeStats.compliant}/${ashraeStats.reporting} OK`
                : "No sensors"}
            </strong>
          </div>
          <div>
            <span>Dew point (avg)</span>
            <strong>{avgDew != null ? `${avgDew.toFixed(1)} °C` : "—"}</strong>
          </div>
          <div>
            <span>Max inlet</span>
            <strong>{maxInlet != null ? `${maxInlet.toFixed(1)} °C` : "—"}</strong>
          </div>
          <div>
            <span>Cooling cap</span>
            <strong>
              {simulation?.activeCoolingCapacityW
                ? `${(simulation.activeCoolingCapacityW / 1000).toFixed(0)} kW`
                : "—"}
            </strong>
          </div>
        </div>
        <small className="dcim-ashrae-note">
          ASHRAE recommended: 18–27 °C inlet · dew point −9 to 15 °C · ≤60% RH
        </small>
      </div>

      {/* What-If Failure & Redundancy Simulator */}
      <div className={`dcim-sim-card${failedNodeIds.size > 0 ? " is-active" : ""}`}>
        <div className="dcim-planner-head">
          <span>What-if failover simulator</span>
          {failedNodeIds.size > 0 && (
            <button type="button" onClick={onResetFailures}>
              <RotateCcw size={12} /> Restore all
            </button>
          )}
        </div>
        <p className="dcim-sim-desc">
          Trip any UPS, PDU, Busway, or CRAC unit to preview 2N power failover, breaker overload cascades, and cooling-loss thermal plumes without affecting live hardware.
        </p>

        {failCandidates.length === 0 ? (
          <small className="dcim-muted">
            Bootstrap or add UPS / PDU / CRAC nodes in the Power tab to run failure simulations.
          </small>
        ) : (
          <div className="dcim-sim-switches">
            {failCandidates.map((node) => {
              const failed = failedNodeIds.has(node.id);
              const isCooling = isCoolingKind(node.kind.value);
              return (
                <button
                  key={node.id}
                  type="button"
                  className={`dcim-sim-toggle${failed ? " is-tripped" : ""}`}
                  aria-pressed={failed}
                  onClick={() => onToggleNodeFailure(node.id)}
                >
                  {isCooling ? <Wind size={12} /> : <PowerOff size={12} />}
                  <span>{node.code}</span>
                  <em>{failed ? "TRIPPED" : "LIVE"}</em>
                </button>
              );
            })}
          </div>
        )}

        {simulation && failedNodeIds.size > 0 && (
          <div className="dcim-sim-impact">
            <div>
              <span className="is-crit">Blackouts</span>
              <strong>{simulation.blackoutStationIds.length}</strong>
            </div>
            <div>
              <span className="is-crit">Overloads</span>
              <strong>{simulation.overloadedNodeIds.length}</strong>
            </div>
            <div>
              <span className="is-warn">2N Failover</span>
              <strong>{simulation.failoverStationIds.length}</strong>
            </div>
            <div>
              <span className="is-warn">ASHRAE excurs.</span>
              <strong>{simulation.thermalExcursionStationIds.length}</strong>
            </div>
          </div>
        )}

        {simulation && (simulation.blackoutStationIds.length > 0 || simulation.thermalExcursionStationIds.length > 0) && (
          <div className="dcim-spof-chips" style={{ marginTop: 8 }}>
            {simulation.blackoutStationIds.map((sid) => {
              const st = stations.find((s) => s.id === sid);
              return (
                <button key={`blk-${sid}`} type="button" className="is-crit" onClick={() => onSelectStation(sid)}>
                  <AlertTriangle size={11} /> {st?.name ?? `#${sid}`} BLACKOUT
                </button>
              );
            })}
            {simulation.thermalExcursionStationIds.map((sid) => {
              const st = stations.find((s) => s.id === sid);
              const sim = simulation.stationsById[sid];
              return (
                <button key={`th-${sid}`} type="button" onClick={() => onSelectStation(sid)}>
                  <Flame size={11} /> {st?.name ?? `#${sid}`}{" "}
                  {sim?.simulatedTempC != null ? `${sim.simulatedTempC.toFixed(1)} °C` : ""}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Thermal Containment Zones */}
      <div className="dcim-subhead">
        <span>Aisle containment zones ({zones.length})</span>
        {canEdit && (
          <button type="button" onClick={() => setShowAddZone((v) => !v)}>
            <Plus size={12} /> Zone
          </button>
        )}
      </div>

      {showAddZone && (
        <form className="dcim-mini-form" onSubmit={handleCreateZone}>
          <div className="dcim-mini-grid">
            <input value={zCode} onChange={(e) => setZCode(e.target.value)} placeholder="Code (CAC-02)" required />
            <input value={zName} onChange={(e) => setZName(e.target.value)} placeholder="Zone name" required />
            <select value={zType} onChange={(e) => setZType(e.target.value as ContainmentZoneType)}>
              <option value="cold_aisle">Cold aisle</option>
              <option value="hot_aisle">Hot aisle</option>
              <option value="ambient">Ambient</option>
            </select>
            <select value={zClass} onChange={(e) => setZClass(e.target.value as AshraeClass)}>
              <option value="recommended">ASHRAE recommended</option>
              <option value="h1">Class H1 (18–22 °C)</option>
              <option value="a1">Class A1 (15–32 °C)</option>
              <option value="a2">Class A2 (10–35 °C)</option>
            </select>
            <label className="dcim-mini-check">
              <input type="checkbox" checked={zEnclosed} onChange={(e) => setZEnclosed(e.target.checked)} />
              Enclosed glass roof & doors
            </label>
            <button type="submit" disabled={busy} className="dcim-btn-primary">Add</button>
          </div>
        </form>
      )}

      {zones.length === 0 ? (
        <div className="dcim-alerts-empty" style={{ padding: "14px 10px" }}>
          <CheckCircle2 size={18} />
          <p>No containment zones configured yet.</p>
        </div>
      ) : (
        <div className="dcim-topo-list">
          {zones.map((zone) => (
            <div key={zone.id} className="dcim-topo-row">
              <div className="dcim-topo-row-main">
                <div>
                  <strong>
                    {zone.zone_type.value === "cold_aisle" ? (
                      <Snowflake size={12} style={{ color: "#38bdf8", marginRight: 4, verticalAlign: -2 }} />
                    ) : (
                      <Flame size={12} style={{ color: "#fb923c", marginRight: 4, verticalAlign: -2 }} />
                    )}
                    {zone.code} · {zone.name}
                  </strong>
                  <small>
                    {zone.ashrae_class.value.toUpperCase()} · {Number(zone.target_temp_min_c)}–{Number(zone.target_temp_max_c)} °C ·{" "}
                    {zone.is_enclosed ? "Enclosed pod" : "Open aisle"}
                  </small>
                </div>
              </div>
              {canEdit && onDeleteZone && (
                <button
                  type="button"
                  className="dcim-row-del"
                  title={`Delete ${zone.code}`}
                  onClick={() =>
                    confirmAction({
                      title: `Delete ${zone.code}?`,
                      description: `The containment zone ${zone.name} will be removed from this room.`,
                      confirmText: "Delete",
                      variant: "danger",
                      onConfirm: () => onDeleteZone(zone.id),
                    })
                  }
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
