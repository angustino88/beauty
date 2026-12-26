import { useEffect, useId, useMemo, useState } from "react";
import type {
  CablePathway,
  CreateDcimLinkPayload,
  DcimInfrastructureNode,
  DcimTopologyLink,
} from "../../api/dcimTopologyApi";
import type { CablePreview, FloorSpec, StationData } from "../../types";
import { cableDraftPath, newCableDraft } from "../../utils/cableForm";
import { BUS_LETTER, feedCablePayload, feedSources, POWER_BUSES, type PowerBus } from "../../utils/feedPair";

const DEFAULT_RATING_W = 12000;

/**
 * Adds the power cables a rack is missing, A and B together, then moves on to the next rack that misses one.
 * Each cable is its own request: when the second one fails, only that one is left to send.
 */
export function FeedPairForm({
  nodes,
  stations,
  links,
  floor,
  missingFeeds,
  onCreate,
  onPreview,
  onClose,
}: {
  nodes: DcimInfrastructureNode[];
  stations: StationData[];
  links: DcimTopologyLink[];
  floor: FloorSpec;
  /** Racks that miss a feed, in the order to offer them. */
  missingFeeds: ReadonlyMap<number, readonly PowerBus[]>;
  onCreate: (body: CreateDcimLinkPayload) => Promise<boolean>;
  onPreview?: (preview: CablePreview | null) => void;
  onClose: () => void;
}) {
  const id = useId();
  const [pickedId, setPickedId] = useState<number | null>(null);
  const [sources, setSources] = useState<Partial<Record<PowerBus, number>>>({});
  const [ports, setPorts] = useState<Record<PowerBus, string>>({ feed_a: "", feed_b: "" });
  const [rating, setRating] = useState<string | null>(null);
  const [pathway, setPathway] = useState<CablePathway>("overhead");
  const [busy, setBusy] = useState(false);
  // Saved here but perhaps not in `missingFeeds` yet, which follows the next refresh of the room.
  const [created, setCreated] = useState<ReadonlySet<string>>(new Set());

  const open = useMemo(
    () =>
      [...missingFeeds].flatMap(([stationId, buses]) => {
        const station = stations.find((item) => item.id === stationId);
        const left = buses.filter((bus) => !created.has(`${stationId}:${bus}`));
        return station && left.length ? [{ station, buses: left }] : [];
      }),
    [missingFeeds, stations, created],
  );
  const current = open.find((item) => item.station.id === pickedId) ?? open[0];

  const options = useMemo(
    () => ({ feed_a: feedSources("feed_a", nodes, links), feed_b: feedSources("feed_b", nodes, links) }),
    [nodes, links],
  );
  const sourceOf = (bus: PowerBus) => sources[bus] ?? options[bus][0]?.id;
  const sourceA = sourceOf("feed_a");
  const sourceB = sourceOf("feed_b");
  const ratingKw = rating ?? String((current?.station.capacity?.power_capacity_w || DEFAULT_RATING_W) / 1000);
  const ratedW = Math.round(Number(ratingKw) * 1000);
  const isRatingValid = !ratingKw.trim() || ratedW >= 1;
  const isMissingSource = Boolean(current?.buses.some((bus) => sourceOf(bus) == null));

  const paths = useMemo(() => {
    if (!current) return [];
    const byBus = { feed_a: sourceA, feed_b: sourceB };
    return current.buses.flatMap((bus) => {
      if (byBus[bus] == null) return [];
      const { points } = cableDraftPath(
        { ...newCableDraft(), feed: bus, pathway, source: `node:${byBus[bus]}`, target: `station:${current.station.id}` },
        nodes,
        stations,
        floor,
      );
      return points.length > 1 ? [points] : [];
    });
  }, [current, sourceA, sourceB, pathway, nodes, stations, floor]);
  useEffect(() => {
    onPreview?.({ linkId: null, paths });
  }, [onPreview, paths]);
  useEffect(() => () => onPreview?.(null), [onPreview]);

  if (!current) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !isRatingValid || isMissingSource) return;
    setBusy(true);
    try {
      for (const bus of current.buses) {
        const saved = await onCreate(
          feedCablePayload({
            bus,
            sourceNodeId: sourceOf(bus)!,
            station: current.station,
            pathway,
            ratedW: ratingKw.trim() ? ratedW : null,
            sourcePort: ports[bus],
          }),
        );
        if (!saved) return;
        setCreated((prev) => new Set(prev).add(`${current.station.id}:${bus}`));
      }
      setPickedId(null);
      setPorts({ feed_a: "", feed_b: "" });
      setRating(null);
      if (open.length === 1) onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="dcim-mini-form dcim-cable-form" aria-label="Add missing feeds" noValidate onSubmit={handleSubmit}>
      <div className="dcim-mini-grid">
        <div className="dcim-field is-wide">
          <label htmlFor={`${id}-rack`}>Rack ({open.length} missing a feed)</label>
          <select
            id={`${id}-rack`}
            value={current.station.id}
            disabled={busy}
            onChange={(e) => {
              setPickedId(Number(e.target.value));
              setRating(null);
            }}
          >
            {open.map(({ station, buses }) => (
              <option key={station.id} value={station.id}>
                {station.name} (needs {buses.map((bus) => BUS_LETTER[bus]).join(" + ")})
              </option>
            ))}
          </select>
        </div>
        {POWER_BUSES.filter((bus) => current.buses.includes(bus)).map((bus) => (
          <div key={bus} className="dcim-feed-pair" data-bus={bus}>
            <div className="dcim-field">
              <label htmlFor={`${id}-${bus}`}>Feed {BUS_LETTER[bus]} from</label>
              <select
                id={`${id}-${bus}`}
                value={sourceOf(bus) ?? ""}
                onChange={(e) => setSources((prev) => ({ ...prev, [bus]: Number(e.target.value) }))}
              >
                {options[bus].length === 0 && <option value="">None in this room</option>}
                {options[bus].map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.code} ({node.kind.label})
                  </option>
                ))}
              </select>
            </div>
            <div className="dcim-field">
              <label htmlFor={`${id}-${bus}-port`}>Feed {BUS_LETTER[bus]} port</label>
              <input
                id={`${id}-${bus}-port`}
                value={ports[bus]}
                maxLength={64}
                placeholder={`e.g. BKR-${BUS_LETTER[bus]}01`}
                onChange={(e) => setPorts((prev) => ({ ...prev, [bus]: e.target.value }))}
              />
            </div>
          </div>
        ))}
        <div className="dcim-field">
          <label htmlFor={`${id}-rating`}>Rating of each (kW)</label>
          <input
            id={`${id}-rating`}
            type="number"
            min={0}
            step="any"
            value={ratingKw}
            aria-invalid={!isRatingValid || undefined}
            aria-describedby={isRatingValid ? undefined : `${id}-rating-error`}
            onChange={(e) => setRating(e.target.value)}
          />
          {!isRatingValid && (
            <small id={`${id}-rating-error`} className="dcim-field-error" role="alert">
              Enter a rating above 0, or leave it empty.
            </small>
          )}
        </div>
        <div className="dcim-field">
          <label htmlFor={`${id}-pathway`}>Pathway</label>
          <select id={`${id}-pathway`} value={pathway} onChange={(e) => setPathway(e.target.value as CablePathway)}>
            <option value="overhead">Overhead tray</option>
            <option value="underfloor">Underfloor plenum</option>
            <option value="direct">Direct</option>
          </select>
        </div>
      </div>
      {isMissingSource && (
        <small className="dcim-field-error" role="alert">
          Add a busway, PDU or UPS for the missing feed first.
        </small>
      )}
      <div className="dcim-cable-actions">
        <button type="button" className="dcim-btn-quiet" onClick={onClose}>
          Close
        </button>
        <button type="submit" className="dcim-btn-primary" disabled={busy || isMissingSource}>
          {current.buses.length === 2 ? "Add A and B feeds" : `Add ${BUS_LETTER[current.buses[0]]} feed`}
        </button>
      </div>
    </form>
  );
}
