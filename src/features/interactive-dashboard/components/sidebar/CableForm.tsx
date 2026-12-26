import { useEffect, useId, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type {
  CablePathway,
  CreateDcimLinkPayload,
  DcimInfrastructureNode,
  DcimLinkType,
  DcimTopologyLink,
  PowerFeedBus,
} from "../../api/dcimTopologyApi";
import type { CablePreview, FloorSpec, StationData } from "../../types";
import {
  automaticBends,
  cableChanges,
  cableDraftPath,
  cablePayload,
  draftFromLink,
  isNetworkCable,
  MAX_BENDS,
  newCableDraft,
  validateCableDraft,
  withLinkType,
  type BendDraft,
  type CableDraft,
} from "../../utils/cableForm";

const BEND_FIELDS: Array<{ key: keyof BendDraft; label: string }> = [
  { key: "x", label: "From left wall (m)" },
  { key: "y", label: "From back wall (m)" },
  { key: "height", label: "Height (m)" },
];

/** Adds a cable, or edits `link`. Stays open when saving fails, so nothing typed is lost. */
export function CableForm({
  link,
  nodes,
  stations,
  floor,
  onSave,
  onPreview,
  onClose,
}: {
  link?: DcimTopologyLink;
  nodes: DcimInfrastructureNode[];
  stations: StationData[];
  floor: FloorSpec;
  /** Gets every field for a new cable, and only the changed ones for an existing cable. */
  onSave: (body: CreateDcimLinkPayload | Partial<CreateDcimLinkPayload>) => Promise<boolean>;
  /** Shows the route in the 3D view while it is edited; `null` when the form closes. */
  onPreview?: (preview: CablePreview | null) => void;
  onClose: () => void;
}) {
  const id = useId();
  const [opened] = useState<CableDraft>(() => (link ? draftFromLink(link) : newCableDraft()));
  const [draft, setDraft] = useState(opened);
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);

  const errors = validateCableDraft(draft);
  const path = useMemo(() => cableDraftPath(draft, nodes, stations, floor), [draft, nodes, stations, floor]);
  const linkId = link?.id ?? null;
  useEffect(() => {
    onPreview?.({ linkId, paths: path.points.length > 1 ? [path.points] : [] });
  }, [onPreview, linkId, path]);
  useEffect(() => () => onPreview?.(null), [onPreview]);
  const set = (patch: Partial<CableDraft>) => setDraft((prev) => ({ ...prev, ...patch }));
  const setBend = (index: number, patch: Partial<BendDraft>) =>
    set({ bends: draft.bends.map((bend, i) => (i === index ? { ...bend, ...patch } : bend)) });
  const canStartRoute = Boolean(draft.source && draft.target);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    if (Object.keys(errors).length) {
      setShowErrors(true);
      // The field may be scrolled out of view, above the button that was just pressed.
      const form = e.currentTarget;
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    const body = link
      ? cableChanges(opened, draft)
      : { ...cablePayload(draft), label: draft.label.trim() || `${draft.linkType.toUpperCase()} circuit` };
    if (!Object.keys(body).length) {
      onClose();
      return;
    }
    setBusy(true);
    try {
      if (await onSave(body)) onClose();
    } finally {
      setBusy(false);
    }
  };

  const error = (key: keyof typeof errors) =>
    showErrors && errors[key] ? (
      <small id={`${id}-${key}-error`} className="dcim-field-error" role="alert">
        {errors[key]}
      </small>
    ) : null;
  const invalid = (key: keyof typeof errors) =>
    showErrors && errors[key] ? { "aria-invalid": true, "aria-describedby": `${id}-${key}-error` } : {};

  const ends = (exclude: string, current: string) => {
    const options = [
      ...nodes.map((node) => ({ value: `node:${node.id}`, label: `${node.code} (${node.kind.label})` })),
      ...stations.map((station) => ({ value: `station:${station.id}`, label: `Station: ${station.name}` })),
    ];
    // An end that is no longer placed in the room keeps its option, or saving would silently move the cable.
    if (current && !options.some((option) => option.value === current)) {
      options.push({ value: current, label: current.replace("station:", "Station #").replace("node:", "Node #") });
    }
    return options
      .filter((option) => option.value === current || option.value !== exclude)
      .map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ));
  };

  return (
    <form
      className="dcim-mini-form dcim-cable-form"
      aria-label={link ? "Edit cable" : "Add cable"}
      noValidate
      onSubmit={handleSubmit}
    >
      <div className="dcim-mini-grid">
        <div className="dcim-field is-wide">
          <label htmlFor={`${id}-label`}>Label</label>
          <input
            id={`${id}-label`}
            value={draft.label}
            maxLength={64}
            onChange={(e) => set({ label: e.target.value })}
            placeholder="e.g. PDU-A1 → Rack A01"
          />
        </div>
        <div className="dcim-field">
          <label htmlFor={`${id}-type`}>Type</label>
          <select
            id={`${id}-type`}
            value={draft.linkType}
            onChange={(e) => setDraft((prev) => withLinkType(prev, e.target.value as DcimLinkType))}
          >
            <option value="power">Power</option>
            <option value="fiber">Fiber</option>
            <option value="copper">Copper</option>
            <option value="cooling">Cooling</option>
          </select>
        </div>
        {draft.linkType === "power" ? (
          <div className="dcim-field">
            <label htmlFor={`${id}-feed`}>Feed</label>
            <select id={`${id}-feed`} value={draft.feed} onChange={(e) => set({ feed: e.target.value as PowerFeedBus })}>
              <option value="feed_a">Feed A</option>
              <option value="feed_b">Feed B</option>
              <option value="dual">Dual A+B</option>
              <option value="none">Unassigned</option>
            </select>
          </div>
        ) : (
          <span />
        )}
        <div className="dcim-field">
          <label htmlFor={`${id}-source`}>From</label>
          <select
            id={`${id}-source`}
            value={draft.source}
            onChange={(e) => set({ source: e.target.value })}
            {...invalid("source")}
          >
            <option value="">Choose…</option>
            {ends(draft.target, draft.source)}
          </select>
          {error("source")}
        </div>
        <div className="dcim-field">
          <label htmlFor={`${id}-target`}>To</label>
          <select
            id={`${id}-target`}
            value={draft.target}
            onChange={(e) => set({ target: e.target.value })}
            {...invalid("target")}
          >
            <option value="">Choose…</option>
            {ends(draft.source, draft.target)}
          </select>
          {error("target")}
        </div>
        <div className="dcim-field">
          <label htmlFor={`${id}-source-port`}>From port</label>
          <input
            id={`${id}-source-port`}
            value={draft.sourcePort}
            maxLength={64}
            onChange={(e) => set({ sourcePort: e.target.value })}
            placeholder="e.g. BKR-A01"
          />
        </div>
        <div className="dcim-field">
          <label htmlFor={`${id}-target-port`}>To port</label>
          <input
            id={`${id}-target-port`}
            value={draft.targetPort}
            maxLength={64}
            onChange={(e) => set({ targetPort: e.target.value })}
            placeholder="e.g. IN-A"
          />
        </div>
        {draft.linkType === "power" && (
          <div className="dcim-field">
            <label htmlFor={`${id}-rating`}>Rating (kW)</label>
            <input
              id={`${id}-rating`}
              type="number"
              min={0}
              step="any"
              value={draft.ratingKw}
              onChange={(e) => set({ ratingKw: e.target.value })}
              {...invalid("ratingKw")}
            />
            {error("ratingKw")}
          </div>
        )}
        {isNetworkCable(draft.linkType) && (
          <div className="dcim-field">
            <label htmlFor={`${id}-speed`}>Speed (Gbps)</label>
            <input
              id={`${id}-speed`}
              type="number"
              min={0}
              step="any"
              value={draft.speedGbps}
              onChange={(e) => set({ speedGbps: e.target.value })}
              {...invalid("speedGbps")}
            />
            {error("speedGbps")}
          </div>
        )}
        <div className="dcim-field">
          <label htmlFor={`${id}-pathway`}>Pathway</label>
          <select
            id={`${id}-pathway`}
            value={draft.pathway}
            onChange={(e) => set({ pathway: e.target.value as CablePathway })}
          >
            <option value="overhead">Overhead tray</option>
            <option value="underfloor">Underfloor plenum</option>
            <option value="direct">Direct</option>
          </select>
        </div>
      </div>

      <fieldset className="dcim-cable-route">
        <legend>Route</legend>
        {draft.bends.length === 0 ? (
          <>
            <p>
              {canStartRoute
                ? `Automatic, following the pathway: ${path.lengthM.toFixed(1)} m.`
                : "Automatic. Choose both ends to set your own bends."}
            </p>
            <button
              type="button"
              className="dcim-btn-quiet"
              disabled={!canStartRoute}
              onClick={() => {
                const bends = automaticBends(draft, nodes, stations, floor);
                set({ bends: bends.length ? bends : [{ x: "", y: "", height: "" }] });
              }}
            >
              Customize route
            </button>
          </>
        ) : (
          <>
            <p>The cable passes these bends in order, from start to end: {path.lengthM.toFixed(1)} m.</p>
            <ol>
              {draft.bends.map((bend, index) => (
                <li key={index}>
                  {BEND_FIELDS.map((field) => (
                    <label key={field.key} className="dcim-field">
                      {field.label}
                      <input
                        type="number"
                        step="any"
                        value={bend[field.key]}
                        aria-label={`Bend ${index + 1}: ${field.label}`}
                        onChange={(e) => setBend(index, { [field.key]: e.target.value })}
                        {...invalid("bends")}
                      />
                    </label>
                  ))}
                  <button
                    type="button"
                    className="dcim-row-del"
                    aria-label={`Remove bend ${index + 1}`}
                    title={`Remove bend ${index + 1}`}
                    onClick={() => set({ bends: draft.bends.filter((_, i) => i !== index) })}
                  >
                    <Trash2 size={12} />
                  </button>
                </li>
              ))}
            </ol>
            {error("bends")}
            <div className="dcim-cable-actions">
              <button
                type="button"
                className="dcim-btn-quiet"
                disabled={draft.bends.length >= MAX_BENDS}
                onClick={() => set({ bends: [...draft.bends, { ...draft.bends[draft.bends.length - 1] }] })}
              >
                <Plus size={12} /> Add bend
              </button>
              <button type="button" className="dcim-btn-quiet" onClick={() => set({ bends: [] })}>
                Use automatic route
              </button>
            </div>
          </>
        )}
      </fieldset>

      <div className="dcim-cable-actions">
        <button type="button" className="dcim-btn-quiet" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" disabled={busy} className="dcim-btn-primary">
          {link ? "Save changes" : "Connect circuit"}
        </button>
      </div>
    </form>
  );
}
