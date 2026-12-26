import { type CameraPreset, type CameraProjection } from "../components/scene/CameraRig";
import { type RenderQuality } from "../components/scene/SceneEffects";
import { type Overlay, type ThermalPalette } from "../utils/overlays";
import { type RoomLayers } from "../components/panel/RoomPanel";
import { useState } from "react";

/** How the 3D room is drawn: camera, overlay, layers and tools. The scene, the toolbar and the shortcuts share it. */
export function useRoomView() {
  const [preset, setPreset] = useState<CameraPreset>("isometric");
  const [projection, setProjection] = useState<CameraProjection>("ortho");
  const [cameraReset, setCameraReset] = useState(0);
  const [showLabels, setShowLabels] = useState(true);
  const [colorMode, setColorMode] = useState<"status" | "type">("status");
  const [overlay, setOverlay] = useState<Overlay>("none");
  const [thermalPalette, setThermalPalette] = useState<ThermalPalette>("classic");
  const [xrayMode, setXrayMode] = useState(false);
  const [plenumXray, setPlenumXray] = useState(false);
  const [showClearanceZones, setShowClearanceZones] = useState(false);
  const [showAirflow, setShowAirflow] = useState(false);
  const [showPowerCables, setShowPowerCables] = useState(true);
  const [cableFilter, setCableFilter] = useState<"all" | "power" | "network" | "cooling">("all");
  const [layers, setLayers] = useState<RoomLayers>({
    walls: true,
    tiles: true,
    containment: true,
    doorsOpen: false,
    cooling: true,
    power: true,
    trays: true,
    findings: true,
    beacons: true,
  });
  const [showVolumetricThermal, setShowVolumetricThermal] = useState(false);
  const [measureMode, setMeasureMode] = useState(false);
  const [moreTools, setMoreTools] = useState(false);
  const [showMiniMap, setShowMiniMap] = useState(true);
  const [showShortcuts, setShowShortcuts] = useState(false);
  // Camera follows the selected station until Fit or a view change shows the whole room again.
  const [focusSelected, setFocusSelected] = useState(false);

  // An explicit Effects choice is kept; without one, effects start on and switch off if frames drop.
  const [qualityChoice, setQualityChoice] = useState<RenderQuality | null>(() => {
    try {
      const stored = localStorage.getItem("dcim:quality");
      return stored === "high" || stored === "standard" ? stored : null;
    } catch {
      return null;
    }
  });
  const [slowDevice, setSlowDevice] = useState(false);
  const quality: RenderQuality = qualityChoice ?? (slowDevice ? "standard" : "high");
  const changeQuality = (next: RenderQuality) => {
    setQualityChoice(next);
    try {
      localStorage.setItem("dcim:quality", next);
    } catch {
      // Preference only; ignore storage failures.
    }
  };

  return {
    preset,
    setPreset,
    projection,
    setProjection,
    cameraReset,
    setCameraReset,
    showLabels,
    setShowLabels,
    colorMode,
    setColorMode,
    overlay,
    setOverlay,
    thermalPalette,
    setThermalPalette,
    xrayMode,
    setXrayMode,
    plenumXray,
    setPlenumXray,
    showClearanceZones,
    setShowClearanceZones,
    showAirflow,
    setShowAirflow,
    showPowerCables,
    setShowPowerCables,
    cableFilter,
    setCableFilter,
    layers,
    setLayers,
    showVolumetricThermal,
    setShowVolumetricThermal,
    measureMode,
    setMeasureMode,
    moreTools,
    setMoreTools,
    showMiniMap,
    setShowMiniMap,
    showShortcuts,
    setShowShortcuts,
    focusSelected,
    setFocusSelected,
    qualityChoice,
    setSlowDevice,
    quality,
    changeQuality,
  };
}

export type RoomView = ReturnType<typeof useRoomView>;
