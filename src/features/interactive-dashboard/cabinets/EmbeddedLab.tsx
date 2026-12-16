import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { useLayoutEffect, useRef, useState } from "react";
import { Box3, Vector3, type Group } from "three";
import {
  ArrowLeftIcon as ArrowLeft,
  ChevronLeftIcon as ChevronLeft,
  ChevronRightIcon as ChevronRight,
  DownloadIcon as Download,
  MaximizeIcon as Maximize,
  SearchIcon as Search,
} from "./icons";
import { disposeCabinet } from "./buildCabinet";
import { buildLabDevice } from "./buildLabDevice";
import {
  labDevices,
  labFamilies,
  matchesDevice,
  type LabDevice,
} from "./embedded";
import { exportGroup } from "./exportCabinet";
import "./embedded.css";

const pictures = import.meta.glob<string>("./equipment/*.webp", {
  eager: true,
  import: "default",
});
const views = ["Orbit", "Top", "Front", "Rear"] as const;
type View = (typeof views)[number];

function Specimen({
  device,
  view,
  reset,
  lidOpen,
}: {
  device: LabDevice;
  lidOpen: boolean;
  view: View;
  reset: number;
}) {
  const ref = useRef<Group>(null);
  const { get, size, invalidate } = useThree();
  const board = device.family === "Development boards";
  const laptop = device.family === "Laptops";
  const shadowHeight = useRef<Group>(null);

  useLayoutEffect(() => {
    const parent = ref.current;
    if (!parent) return;
    const group = buildLabDevice(device, true, false, lidOpen);
    const bounds = new Box3().setFromObject(group);
    const center = bounds.getCenter(new Vector3());
    group.position.sub(center);
    if (shadowHeight.current) shadowHeight.current.position.y = -center.y;
    parent.add(group);
    return () => {
      parent.remove(group);
      disposeCabinet(group);
    };
  }, [device, lidOpen]);

  useLayoutEffect(() => {
    const parent = ref.current;
    if (!parent) return;
    const camera = get().camera;
    const bounds = new Box3().setFromObject(parent);
    const position: [number, number, number] =
      view === "Top"
        ? [0, 10, 0.001]
        : view === "Front"
          ? [0, 0, 10]
          : view === "Rear"
            ? [0, 0, -10]
            : [3.9, board || (laptop && !lidOpen) ? 10 : laptop ? 4.7 : 3.2, 9];
    camera.position.set(...position);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const extent = bounds
      .applyMatrix4(camera.matrixWorldInverse)
      .getSize(new Vector3());
    camera.zoom =
      0.79 * Math.min(size.width / extent.x, size.height / extent.y);
    camera.updateProjectionMatrix();
    invalidate();
  }, [device, board, laptop, lidOpen, get, view, size, reset, invalidate]);

  return (
    <>
      <group ref={ref} dispose={null} />
      <group ref={shadowHeight}>
        <ContactShadows
          key={device.id + String(lidOpen)}
          frames={2}
          scale={1.5}
          far={0.38}
          resolution={512}
          blur={1.6}
          opacity={0.34}
        />
      </group>
      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping={false}
        maxPolarAngle={Math.PI * 0.53}
      />
    </>
  );
}

export default function EmbeddedLab({
  close,
  onFile,
}: {
  close: () => void;
  onFile?: (file: File) => void;
}) {
  const [family, setFamily] = useState("All");
  const [query, setQuery] = useState("");
  const [device, setDevice] = useState<LabDevice>();
  const [view, setView] = useState<View>("Orbit");
  const [reset, setReset] = useState(0);
  const [lidOpen, setLidOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const filtered = labDevices.filter(
    (d) => (family === "All" || family === d.family) && matchesDevice(d, query),
  );

  function inspect(next?: LabDevice) {
    setView("Orbit");
    setLidOpen(true);
    setDevice(next);
    setError("");
  }

  async function output(upload: boolean) {
    if (!device) return;
    setBusy(true);
    setError("");
    try {
      const file = await exportGroup(
        buildLabDevice(device, true, false, lidOpen),
      );
      if (upload && onFile) onFile(file);
      else {
        const link = document.createElement("a");
        link.download = file.name;
        link.href = URL.createObjectURL(file);
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      }
    } catch {
      setError("Could not export this device. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="el-lab">
      <div className="el-header">
        <button onClick={() => (device ? inspect() : close())} disabled={busy}>
          <ArrowLeft size={16} />
          {device ? "All devices" : "Back"}
        </button>
        <strong>Devices</strong>
        <span>{device ? device.family : `${filtered.length} devices`}</span>
        {device && (
          <>
            <button disabled={busy} onClick={() => output(false)}>
              <Download size={16} />
              GLB
            </button>
            {onFile && (
              <button
                disabled={busy}
                className="el-primary"
                onClick={() => output(true)}
              >
                Use device
              </button>
            )}
          </>
        )}
      </div>
      {device ? (
        <div className="el-inspect">
          <div className="el-name">
            <button
              aria-label="Previous device"
              disabled={busy}
              onClick={() => inspect(filtered.at(filtered.indexOf(device) - 1))}
            >
              <ChevronLeft size={18} />
            </button>
            <div>
              <h2>{device.name}</h2>
              <span>
                {device.units}U{device.family === "Laptops" ? " closed" : ""}{" "}
                tray space · 4,096 px texture
              </span>
            </div>
            <button
              aria-label="Next device"
              disabled={busy}
              onClick={() =>
                inspect(
                  filtered[(filtered.indexOf(device) + 1) % filtered.length],
                )
              }
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="el-viewport">
            <Canvas
              orthographic
              camera={{ near: 0.01, far: 100, position: [4, 4, 10] }}
              frameloop="demand"
              dpr={[1.5, 2]}
              fallback={
                <p>3D previews require WebGL. You can still export the GLB.</p>
              }
            >
              <hemisphereLight args={["#f4f8ff", "#b2c4e2", 2]} />
              <directionalLight
                color="#fffaff"
                position={[4, 8, 6]}
                intensity={2.3}
              />
              <directionalLight
                color="#e2ebff"
                position={[-4, 4, -5]}
                intensity={2}
              />
              <Specimen
                lidOpen={lidOpen}
                reset={reset}
                device={device}
                view={view}
              />
            </Canvas>
          </div>
          {error && <div role="alert">{error}</div>}
          <div className="el-views">
            {device.family === "Laptops" && (
              <button disabled={busy} onClick={() => setLidOpen(!lidOpen)}>
                {lidOpen ? "Close lid" : "Open lid"}
              </button>
            )}
            {views.map((v) => (
              <button
                key={v}
                aria-pressed={view === v}
                onClick={() => {
                  setView(v);
                  setReset((n) => n + 1);
                }}
              >
                {v}
              </button>
            ))}
            <button
              aria-label="Fit device"
              onClick={() => {
                setView("Orbit");
                setReset((n) => n + 1);
              }}
            >
              <Maximize size={16} />
            </button>
          </div>
        </div>
      ) : (
        <div className="el-scroll">
          <div className="el-filters">
            <div>
              {["All", ...labFamilies].map((f) => (
                <button
                  key={f}
                  aria-pressed={family === f}
                  onClick={() => setFamily(f)}
                >
                  {f}
                </button>
              ))}
            </div>
            <label>
              <Search size={16} />
              <input
                type="search"
                placeholder="Search devices"
                aria-label="Search devices"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </div>
          <div className="el-grid">
            {filtered.map((d) => (
              <button key={d.id} onClick={() => inspect(d)}>
                <img src={pictures[`./equipment/${d.id}.webp`]} alt="" />
                <b>{d.name}</b>
                <span>
                  {d.family} · {d.units}U
                </span>
              </button>
            ))}
          </div>
          {!filtered.length && (
            <p>No matching devices. Try a different search or category.</p>
          )}
        </div>
      )}
    </div>
  );
}
