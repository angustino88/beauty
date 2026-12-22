import { useMemo, useRef } from "react";
import type { Group } from "three";
import { useVisualModel } from "../../models/useVisualModel";
import { DetailLevel } from "../../models/DetailLevel";
import { useNearCamera, usePreloadDetail } from "../../models/modelDetail";
import { ImportedModel, type RackFit } from "../../models/ImportedModel";
import { rackLayout } from "../../models/rackZone";
import type { StationData } from "../../types";

import { Part } from "./Part";
import { BenchFrame } from "./BenchFrame";
import { BenchAssembly } from "./BenchAssembly";
import { categoryColor } from "../../utils/categoryColor";
import type { RackShelf } from "../../utils/rackShelves";
import type { StorageCompartment } from "../../models/api";
import { frontTiles, stationInterior, type StationDevice, type StationInterior } from "../../utils/stationInterior";
/** Procedural silhouettes; decorative rack panels do not represent installed equipment. */
function SchematicStationModel({
  station,
  color,
}: {
  station: StationData;
  color: string;
}) {
  const [w, h, d] = station.dimensions;
  const kind = station.modelKind;
  const interior = useMemo(() => stationInterior(station), [station]);

  return (
    <group position={[0, -1.4, 0]} rotation={[0, station.rotation, 0]}>
      <Part
        position={[0, 0.035, 0]}
        size={[w + 0.08, 0.07, d + 0.08]}
        color="#172638"
      />
      {kind === "table" || kind === "shelf" ? (
        <>
          {kind === "table" && (
            <StationContents station={station} surfaceHeight={h + 0.04} />
          )}
          {[-1, 1].flatMap((x) =>
            [-1, 1].map((z) => (
              <Part
                key={`${x}-${z}`}
                position={[x * (w / 2 - 0.06), h / 2, z * (d / 2 - 0.06)]}
                size={[0.07, h, 0.07]}
                color="#64748b"
              />
            )),
          )}
          {(kind === "table" ? [h] : [0.15, h * 0.36, h * 0.68, h]).map((y) => (
            <Part
              key={y}
              position={[0, y, 0]}
              size={[w, 0.07, d]}
              color={kind === "table" ? "#b6bbb8" : "#71879a"}
            />
          ))}
          <Part
            position={[0, h - 0.09, d / 2]}
            size={[w, 0.06, 0.035]}
            color={color}
            glow
          />
          {kind === "table" && (
            <BenchFrame width={w} height={h} depth={d} />
          )}
        </>
      ) : (
        <>
          <Part
            position={[0, h / 2, 0]}
            size={[w, h, d]}
            color={kind === "generic" ? "#66788a" : "#253549"}
          />
          <Part
            position={[0, h / 2, d / 2 + 0.012]}
            size={[w * 0.85, h * 0.87, 0.025]}
            color="#122031"
          />
          {kind === "rack" &&
            (station.capacity?.rack_units ? (
              <RackUnits station={station} shelves={interior.shelves} width={w} height={h} depth={d} />
            ) : (
              Array.from({ length: 12 }, (_, i) => (
                <Part
                  key={i}
                  position={[0, h * (0.12 + i * 0.065), d / 2 + 0.03]}
                  size={[w * 0.74, h * 0.038, 0.025]}
                  color="#3b5066"
                />
              ))
            ))}
          {kind === "cabinet" && (
            <Part
              position={[w * 0.28, h * 0.52, d / 2 + 0.04]}
              size={[0.035, h * 0.15, 0.04]}
              color="#9bafc2"
            />
          )}
          <Part
            position={[0, h - 0.07, d / 2 + 0.03]}
            size={[w * 0.85, 0.045, 0.04]}
            color={color}
            glow
          />
          <Part
            position={[0, h + 0.025, 0]}
            size={[w + 0.04, 0.05, d + 0.04]}
            color="#42566c"
          />
          {kind === "generic" && (
            <StationContents station={station} surfaceHeight={h + 0.05} />
          )}
        </>
      )}
      <FrontTiles devices={interior.tiles} strip={hasRails(station)} width={w} height={h} depth={d} />
    </group>
  );
}

/** Rack elevation in 3D: rails with unit marks, and each mounted unit at its real position and height. */
function RackUnits({
  station,
  shelves,
  width,
  height,
  depth,
  rack,
}: {
  station: StationData;
  /** Benches mounted in the rack, each drawn as a shelf with its devices. */
  shelves: RackShelf[];
  width: number;
  height: number;
  depth: number;
  /** The rack model's rails, when drawn on a GLB; the schematic rack has none. */
  rack?: RackFit;
}) {
  const units = station.capacity?.rack_units ?? 42;
  // Backend rack shells record their rail span in the GLB; other rack models use 7 %–93 % of the height.
  const { bottom, pitch: unitHeight } = rackLayout(units, height, rack?.zone ?? null, rack?.scale, rack?.floor);
  return (
    <>
      {[-1, 1].map((side) => (
        <Part
          key={side}
          position={[side * width * 0.41, bottom + (unitHeight * units) / 2, depth / 2 + 0.03]}
          size={[width * 0.04, unitHeight * units, 0.02]}
          color="#64748b"
        />
      ))}
      {(station.rackItems ?? []).map((item) => {
        const face = item.rack_face === "rear" ? -1 : 1;
        const itemHeight = unitHeight * item.rack_unit_height * 0.94;
        const y = bottom + unitHeight * (item.rack_unit - 1) + (unitHeight * item.rack_unit_height) / 2;
        const color = categoryColor(item.category);
        return (
          <group key={item.equipment_id} position={[0, y, face * (depth / 2 + 0.035)]}>
            <Part position={[0, 0, 0]} size={[width * 0.78, itemHeight, 0.03]} color="#1e293b" />
            <Part position={[-width * 0.26, 0, face * 0.017]} size={[width * 0.2, itemHeight * 0.5, 0.01]} color={color} glow />
            <Part position={[width * 0.3, 0, face * 0.017]} size={[0.03, Math.min(0.03, itemHeight * 0.4), 0.01]} color="#34d399" glow />
          </group>
        );
      })}
      {shelves.map((shelf) => {
        const face = shelf.face === "rear" ? -1 : 1;
        const shelfHeight = unitHeight * shelf.height * 0.94;
        const y = bottom + unitHeight * (shelf.unit - 1);
        return (
          <group key={`shelf-${shelf.bench.id}`} position={[0, y, face * (depth / 2 + 0.035)]}>
            <Part position={[0, unitHeight * 0.1, 0]} size={[width * 0.78, unitHeight * 0.2, 0.03]} color="#8a9aab" />
            <group position={[0, unitHeight * 0.22, 0]}>
              <DeviceTiles devices={shelf.bench.equipment} width={width * 0.74} height={shelfHeight - unitHeight * 0.22} face={face} />
            </group>
          </group>
        );
      })}
    </>
  );
}

const hasRails = (station: StationData) => station.modelKind === "rack" && Boolean(station.capacity?.rack_units);

/** What one of the model's compartments holds: devices on an open shelf, or tiles on a closed drawer or door. */
function CompartmentContents({ compartment, frontZ, interior }: {
  compartment: StorageCompartment;
  frontZ: number;
  interior: StationInterior;
}) {
  // Compartments are measured in millimetres and the model in metres.
  const width = compartment.width_mm / 1000, height = compartment.height_mm / 1000, depth = compartment.depth_mm / 1000;
  const front = interior.fronts.find((entry) => entry.compartment.id === compartment.id);
  return <>
    {interior.tiers.filter((tier) => tier.compartment.id === compartment.id).map((tier) => (
      <BenchAssembly key={tier.key} bench={tier.bench} planLevel={tier.level} width={width} depth={depth} />
    ))}
    {front && (
      <group position={[0, 0, frontZ + 0.02]}>
        <DeviceTiles devices={front.devices} width={width * 0.8} height={height * 0.9} />
      </group>
    )}
  </>;
}

/** Units as small device fronts with their category colour, filling an area whose bottom centre is the origin. */
function DeviceTiles({ devices, width, height, face = 1 }: {
  devices: readonly StationDevice[];
  width: number;
  height: number;
  face?: 1 | -1;
}) {
  return frontTiles(devices.length, width, height).map((tile, index) => {
    const device = devices[index];
    return (
      <group key={device.id} position={[tile.x, tile.y, 0]}>
        <Part position={[0, 0, 0]} size={[tile.width, tile.height, 0.03]} color="#1e293b" />
        <Part position={[-tile.width * 0.3, 0, face * 0.017]} size={[tile.width * 0.2, tile.height * 0.55, 0.01]}
          color={categoryColor(device.category?.name)} glow />
      </group>
    );
  });
}

/**
 * Units in the station with no known place in it, as tiles on its front. When the front already shows contents
 * (`strip`), the tiles stand in the space along the bottom instead of covering them.
 */
function FrontTiles({ devices, strip, width, height, depth }: {
  strip: boolean;
  devices: readonly StationDevice[];
  width: number;
  height: number;
  depth: number;
}) {
  if (!devices.length) return null;
  return (
    <group position={[0, height * (strip ? 0.01 : 0.12), depth / 2 + 0.045]}>
      <DeviceTiles devices={devices} width={width * 0.74} height={height * (strip ? 0.05 : 0.7)} />
    </group>
  );
}

function StationContents({
  station,
  surfaceHeight,
  footprint,
}: {
  station: StationData;
  surfaceHeight: number;
  footprint?: [number, number];
}) {
  const [w, d] = footprint ?? [station.dimensions[0], station.dimensions[2]];
  const slots = station.slots ?? [];
  // Configured position widths lay benches out side by side in proportion; otherwise an even grid.
  const widths = slots.map((slot) => slot.width_mm ?? 0);
  const proportional = slots.length > 0 && widths.every((value) => value > 0);
  const total = widths.reduce((sum, value) => sum + value, 0);
  const columns = proportional ? slots.length : Math.max(1, Math.ceil(Math.sqrt((slots.length * w) / d)));
  const rows = proportional ? 1 : Math.max(1, Math.ceil(slots.length / columns));
  const starts = widths.map((_, index) => widths.slice(0, index).reduce((sum, value) => sum + value, 0));
  return (
    <>
      {slots.map((slot, index) => {
        const width = proportional ? (w * widths[index]) / total : w / columns,
          depth = d / rows;
        const x = proportional
          ? (w * starts[index]) / total + width / 2 - w / 2
          : ((index % columns) + 0.5) * width - w / 2;
        const benchWidth = (width * 0.94) / Math.max(1, slot.benches.length);
        return (
          <group
            key={slot.id}
            position={[
              x,
              surfaceHeight,
              (Math.floor(index / columns) + 0.5) * depth - d / 2,
            ]}
          >
            {slot.benches.map((bench, i) => (
              <group
                key={bench.id}
                position={[
                  (i + 0.5 - slot.benches.length / 2) * benchWidth,
                  0,
                  0,
                ]}
              >
                <BenchAssembly
                  bench={bench}
                  width={benchWidth * 0.96}
                  depth={depth * 0.9}
                />
              </group>
            ))}
          </group>
        );
      })}
    </>
  );
}

export function StationModel({
  station,
  color,
  selected = false,
  hovered = false,
}: {
  station: StationData;
  color: string;
  /** The selected station shows its close-up file, if it has one. */
  selected?: boolean;
  /** Hovering starts loading the close-up file, so selecting or inspecting it is instant. */
  hovered?: boolean;
}) {
  const model = useVisualModel(station.visualModelId);
  const ref = useRef<Group>(null);
  const near = useNearCamera(ref, Boolean(model?.detailUrl));
  usePreloadDetail(model, hovered);
  const interior = useMemo(
    () => stationInterior(station, model?.storageSpec?.compartments),
    [station, model?.storageSpec?.compartments],
  );
  const { width_mm: width, height_mm: height, depth_mm: depth } = station.sizeMm ?? {};
  const exactAxes = useMemo(() => [Boolean(width), Boolean(height), Boolean(depth)] as const, [width, height, depth]);
  const fallback = <SchematicStationModel station={station} color={color} />;
  if (!model) return fallback;
  return (
    <DetailLevel detail={selected || near}>
      <group ref={ref} position={[0, -1.4, 0]} rotation={[0, station.rotation, 0]}>
        <ImportedModel
          model={model}
          dimensions={station.dimensions}
          exactAxes={exactAxes}
          renderCompartment={(compartment, frontZ) => (
            <CompartmentContents compartment={compartment} frontZ={frontZ} interior={interior} />
          )}
          fallback={
            <group position={[0, 1.4, 0]} rotation={[0, -station.rotation, 0]}>
              {fallback}
            </group>
          }
        >
          {(height, footprint, rack) => <>
            <FrontTiles devices={interior.tiles} width={footprint[0]}
              strip={hasRails(station) || interior.tiers.length > 0 || interior.fronts.length > 0}
              height={height / (model.surface || 1)} depth={footprint[1]} />
            {/* Like the schematic view, tables and unclassified stations carry their benches and racks show their mounted units. */}
            {station.modelKind === "table" || station.modelKind === "generic" ? (
              <StationContents
                station={station}
                surfaceHeight={height + 0.01}
                footprint={footprint}
              />
            ) : station.modelKind === "rack" && station.capacity?.rack_units ? (
              <RackUnits
                station={station}
                shelves={interior.shelves}
                width={footprint[0]}
                height={height}
                depth={footprint[1]}
                rack={rack}
              />
            ) : null}
          </>}
        </ImportedModel>
      </group>
    </DetailLevel>
  );
}
