import { blocked, hinge, joint, type Pose } from "./joints";
import { useRef, useState } from "react";
import {
  ArrowLeftIcon as ArrowLeft,
  CheckIcon as Check,
  DoorOpenIcon as DoorOpen,
  DownloadIcon as Download,
  HardDriveIcon as HardDrive,
  MaximizeIcon as Maximize,
  PanelBottomOpenIcon as PanelBottomOpen,
  TrashIcon as Trash2,
} from "./icons";
import { matchesDevice } from "./embedded";
import { buildDevice, buildRack } from "./buildRack";
import { unitCount, type Cabinet } from "./catalog";
import { exportGroup } from "./exportCabinet";
import { RackStage } from "./RackStage";
import {
  atUnit,
  canMount,
  deviceById,
  deviceUnits,
  devices,
  endUnit,
  fitsDepth,
  starterLayout,
  type Device,
  type Mount,
} from "./rack";
import "./rack.css";

const images = import.meta.glob<string>("./equipment/*.webp", {
  eager: true,
  import: "default",
});

interface Props {
  rack: Cabinet;
  initial?: Mount[];
  close: () => void;
  onFile?: (file: File, layout: Mount[]) => void;
}

export default function RackEditor({ rack, initial, close, onFile }: Props) {
  const [layout, setLayout] = useState(() => initial ?? starterLayout(rack));
  const capacity = unitCount(rack);
  const [query, setQuery] = useState("");
  const matches = devices.filter((d) =>
    "family" in d
      ? matchesDevice(d, query)
      : [d.name, d.id, "rack"]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase().trim()),
  );
  const [device, setDevice] = useState(devices[0]);
  const [unit, setUnit] = useState(() => Math.ceil(capacity / 2));
  const [open, setOpen] = useState(false);
  const [extended, setExtended] = useState(false);
  const actual = useRef<Pose>({});
  const [reason, setReason] = useState("");
  function request(door: boolean) {
    const part = door
      ? hinge("front")
      : joint("rail.front.1", "prismatic", "z", 1);
    const target = {
      "door.front": open ? 2 : 0,
      "rail.front.1": extended ? 1 : 0,
    };
    const msg = blocked(
      part,
      (door ? open : extended) ? 0 : part.max,
      target,
      actual.current,
      { locked: false, stabiliser: false },
    );
    setReason(msg);
    if (!msg) {
      if (door) setOpen(!open);
      else setExtended(!extended);
    }
  }
  const [reset, setReset] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const installed = atUnit(layout, unit);
  const current = (installed ? deviceById(installed.id) : undefined) ?? device;
  const start = installed?.unit ?? unit;
  const valid = canMount(rack, layout, { unit, id: device.id });
  const used = layout.reduce((sum, m) => sum + deviceUnits(m.id), 0);
  const units = Array.from({ length: capacity }, (_, i) => capacity - i);
  const locked = extended;
  const range =
    "U" +
    start +
    (current.units === 1 ? "" : "–" + (start + current.units - 1));

  function toggleDoor() {
    request(true);
  }
  function select(next: number) {
    if (!locked && next >= 1 && next <= capacity)
      setUnit(atUnit(layout, next)?.unit ?? next);
  }
  function choose(next: Device) {
    if (
      extended &&
      (installed || !canMount(rack, layout, { unit, id: next.id }))
    )
      return;
    setDevice(next);
    if (!canMount(rack, layout, { unit, id: next.id })) {
      const free = units.find((u) =>
        canMount(rack, layout, { unit: u, id: next.id }),
      );
      if (free) setUnit(free);
    }
  }
  async function output(single: boolean, upload = false) {
    setBusy(true);
    setFailed(false);
    try {
      const file = await exportGroup(
        single ? buildDevice(device, true) : buildRack(rack, layout, true),
      );
      if (upload && onFile) onFile(file, layout);
      else {
        const link = document.createElement("a");
        link.download = file.name;
        link.href = URL.createObjectURL(file);
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="rack-editor">
      <div className="rk-header">
        <button onClick={close} disabled={busy}>
          <ArrowLeft size={16} /> Back
        </button>
        <strong>
          {rack.name}{" "}
          <span> / {capacity}U · Visual template (not inventory)</span>
        </strong>
        <button
          onClick={() => output(false)}
          disabled={busy}
          aria-label="Export rack"
        >
          <Download size={16} />
          <span>Export rack</span>
        </button>
        <button
          className="rk-main"
          disabled={busy}
          onClick={() => output(false, true)}
        >
          <Check size={16} />
          Use rack
        </button>
      </div>
      <div className="rk-body">
        <section className="rk-parts">
          <h2>
            Equipment <small>{devices.length} devices</small>
          </h2>
          <input
            className="rk-find"
            type="search"
            aria-label="Filter equipment"
            placeholder="Search equipment"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <div className="rk-list" key={query}>
            {!matches.length && <small>No matching equipment</small>}
            {matches.map((d) => (
              <button
                key={d.id}
                aria-pressed={device.id === d.id}
                disabled={
                  !fitsDepth(rack, d) ||
                  (extended && !canMount(rack, layout, { unit, id: d.id }))
                }
                onClick={() => choose(d)}
                title={fitsDepth(rack, d) ? d.name : "Too deep for this rack"}
              >
                <img
                  alt=""
                  draggable={false}
                  src={images["./equipment/" + d.id + ".webp"]}
                />
                <span>
                  {d.name}
                  {!fitsDepth(rack, d) && <small>Too deep</small>}
                </span>
                <b>{d.units}U</b>
              </button>
            ))}
          </div>
          <div className="rk-files" title={device.name}>
            <button onClick={() => output(true)} disabled={busy}>
              <Download size={15} />
              Export device
            </button>
            {onFile && (
              <button disabled={busy} onClick={() => output(true, true)}>
                Use device
              </button>
            )}
          </div>
        </section>
        <div className="rk-stage">
          <div className="rk-top">
            <b>
              <i />
              {open ? "Door open" : "Door closed"}
            </b>
            <span>
              {extended ? "Tray extended" : "Tray in"} · {range}
            </span>
            <button title="Fit rack" onClick={() => setReset((r) => r + 1)}>
              <Maximize size={15} />
            </button>
          </div>
          <div className="rk-canvas">
            <RackStage
              rack={rack}
              layout={layout}
              unit={start}
              units={valid || installed ? current.units : 1}
              open={open}
              extended={extended}
              toggleDoor={toggleDoor}
              select={select}
              reset={reset}
              report={(pose) => {
                actual.current = pose;
              }}
            />
          </div>
          <div className="rk-controls">
            <div className="rk-message" role="status">
              {failed
                ? "Export failed. Please try again."
                : busy
                  ? "Preparing GLB…"
                  : reason
                    ? reason
                    : !open
                      ? "Open the door to access the mounting rails."
                      : !installed && !valid
                        ? "Choose consecutive free units for this device."
                        : extended
                          ? "Slide the tray in before changing slots or closing the door."
                          : "Select a unit in the rack or elevation, then pull out the tray."}
            </div>
            <div className="rk-buttons">
              <button onClick={toggleDoor} className={!open ? "rk-main" : ""}>
                <DoorOpen size={16} />
                {open ? "Close door" : "Open door"}
              </button>
              <button
                disabled={!valid && !installed && !extended}
                className={open && !extended ? "rk-main" : ""}
                onClick={() => {
                  request(false);
                }}
              >
                <PanelBottomOpen size={16} />
                {extended ? "Slide in" : "Pull out tray"}
              </button>
              {installed ? (
                <button
                  disabled={!extended}
                  className="rk-remove"
                  onClick={() => {
                    setDevice(current);
                    setUnit(start);
                    setLayout(layout.filter((m) => m !== installed));
                  }}
                >
                  <Trash2 size={16} />
                  Remove
                </button>
              ) : (
                <button
                  disabled={!extended || !valid}
                  className="rk-main"
                  onClick={() =>
                    setLayout([...layout, { id: device.id, unit }])
                  }
                >
                  <HardDrive size={16} />
                  Install
                </button>
              )}
            </div>
          </div>
        </div>
        <section className="rk-rail">
          <h2>
            Rack elevation <small>{capacity - used}U free</small>
          </h2>
          <div className="rk-track">
            <div style={{ width: (used / capacity) * 100 + "%" }} />
          </div>
          <div
            className="rk-map"
            style={{
              gridTemplateRows: "repeat(" + capacity + ", minmax(16px,1fr))",
            }}
          >
            {units.map((u) => {
              const m = atUnit(layout, u);
              if (m && u !== endUnit(m)) return null;
              const n = m?.unit ?? u;
              const active = m
                ? installed === m
                : !installed &&
                  u >= start &&
                  u < start + (valid ? current.units : 1);
              const d = m && deviceById(m.id);
              return (
                <button
                  key={n}
                  onClick={() => select(n)}
                  aria-pressed={active}
                  disabled={locked}
                  aria-label={"U" + n + " " + (d?.name ?? "free")}
                  style={{ gridRow: "span " + (d?.units ?? 1) }}
                >
                  <span>{String(n).padStart(2, "0")}</span>
                  <b style={{ borderLeftColor: d?.accent }}>
                    {d?.name ?? (n === start ? "Selected" : "")}
                  </b>
                </button>
              );
            })}
          </div>
          <label className="rk-slot">
            Start unit
            <select
              aria-label="Start unit"
              disabled={locked}
              value={start}
              onChange={(e) => select(Number(e.target.value))}
            >
              {units.map((u) => (
                <option value={u} key={u}>
                  U{u} ·{" "}
                  {deviceById(atUnit(layout, u)?.id ?? "")?.name ?? "Free"}
                </option>
              ))}
            </select>
          </label>
          <div className="rk-summary">
            {range} · {current.name}{" "}
            <small>{installed ? "Installed" : "Planned"}</small>
          </div>
        </section>
      </div>
    </div>
  );
}
