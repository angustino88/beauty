import { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import type { TourStation } from "../../utils/roomTour";
import { stationDeviceCount } from "../../utils/stationInterior";
import { STATUS_COLORS, TYPE_LABELS } from "../../utils/stationVisual";

const statusLabels = {
  ok: "Normal",
  warning: "Warning",
  critical: "Critical",
  unknown: "Partial or no telemetry",
};

export function RoomTour({
  station, index, count, onStep, onInspect, onExit,
}: {
  station: TourStation | null;
  index: number;
  count: number;
  onStep: (direction: -1 | 1) => void;
  onInspect: (stationId: number) => void;
  onExit: () => void;
}) {
  const benches = station?.slots?.flatMap(slot => slot.benches);
  const equipment = station ? stationDeviceCount(station) : 0;
  const last = index === count;
  const nextButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { nextButton.current?.focus(); }, []);

  return (
    <section id="dcim-room-tour" className="dcim-room-tour" aria-label="Room tour">
      <div className="dcim-tour-stop" role="status" aria-atomic="true">
        <small>Room tour · {index + 1} of {count + 1}</small>
        <h2>{station?.name ?? "Room overview"}</h2>
        {station ? (
          <p>
            {[station.slotCode, TYPE_LABELS[station.modelKind],
              benches?.length ? `${benches.length} ${benches.length === 1 ? "bench" : "benches"}` : null,
              equipment ? `${equipment} ${equipment === 1 ? "device" : "devices"}` : null].filter(Boolean).join(" · ")}
            <span className="dcim-tour-status"><i style={{ background: STATUS_COLORS[station.status] }} />
              {statusLabels[station.status]}</span>
          </p>
        ) : <p>{count} {count === 1 ? "station" : "stations"} to visit</p>}
        <p className="dcim-tour-keys">Drag to look around · W A S D or arrow keys to walk · Shift to walk faster</p>
      </div>
      <div className="dcim-tour-actions">
        {station && <button type="button" onClick={() => onInspect(station.id)}>Inspect station</button>}
        <button type="button" onClick={() => onStep(-1)} disabled={index === 0}><ArrowLeft size={15} /> Previous</button>
        <button ref={nextButton} type="button" className="dcim-tour-primary" onClick={last ? onExit : () => onStep(1)}>
          {last ? "Finish tour" : <>Next <ArrowRight size={15} /></>}
        </button>
      </div>
      <button type="button" className="dcim-tour-exit" onClick={onExit} aria-label="Exit room tour"><X size={18} /></button>
    </section>
  );
}
