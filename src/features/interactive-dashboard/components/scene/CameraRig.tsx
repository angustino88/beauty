import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { OrthographicCamera, PerspectiveCamera, Vector3 } from "three";
import type { FloorSpec } from "../../types";
import { tourStationDistance, type TourStation } from "../../utils/roomTour";
import { isometricDirection, isometricFitDistance } from "../../utils/cameraFit";

export type CameraPreset = "isometric" | "top" | "front" | "rear";
export type CameraProjection = "ortho" | "perspective";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const ROOM_TARGET = new Vector3(0, -0.3, 0.5);
/** Share of the canvas height that the overlays leave clear in the room overview. */
const OVERVIEW_CLEAR_SHARE = 0.68;

function presetDirection(preset: CameraPreset, span: number) {
  // A small tilt towards the front keeps north up: with a near-zero offset, the glide from another view
  // leaves a sideways remainder as large as the offset and the plan stays turned.
  if (preset === "top") return new Vector3(0, span, span * 0.01);
  if (preset === "front") return new Vector3(0, span * 0.16, span);
  if (preset === "rear") return new Vector3(0, span * 0.16, -span);
  return new Vector3(span, span * 0.88, span);
}

/**
 * Orbit camera with animated transitions: switching view, projection, fitting the room and focusing a
 * station glide smoothly instead of jumping. Any user drag or zoom stops the current animation.
 */
export function CameraRig({
  floor,
  preset,
  projection = "ortho",
  resetKey,
  enabled,
  focus,
  tourStation,
}: {
  floor: FloorSpec;
  preset: CameraPreset;
  projection?: CameraProjection;
  resetKey: string;
  enabled: boolean;
  /** Station position to fly to, or null to show the whole room. */
  focus?: [number, number, number] | null;
  tourStation?: TourStation | null;
}) {
  const controls = useRef<OrbitControlsImpl>(null);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const goal = useRef<{ position: Vector3; target: Vector3; zoom: number } | null>(null);
  const firstFrame = useRef(true);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia(REDUCED_MOTION).matches);

  useEffect(() => {
    const preference = window.matchMedia(REDUCED_MOTION);
    const handleChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    preference.addEventListener("change", handleChange);
    return () => preference.removeEventListener("change", handleChange);
  }, []);

  const focusKey = focus ? focus.join(",") : "room";
  const tourKey = tourStation
    ? [tourStation.id, ...tourStation.position, ...tourStation.dimensions, tourStation.rotation].join(",")
    : null;
  useEffect(() => {
    const { floorWidth: w, floorDepth: d } = floor;
    const span = Math.max(w, d);
    const isPersp = projection === "perspective";
    if (tourStation) {
      const [x, y, z] = tourStation.position;
      const target = new Vector3(x, y - 1.4 + tourStation.dimensions[1] / 2, z);
      const distance = tourStationDistance(tourStation.dimensions, size.width / Math.max(1, size.height));
      const azimuth = tourStation.rotation + Math.PI / 6;
      const offset = new Vector3(Math.sin(azimuth), 0.42, Math.cos(azimuth)).normalize().multiplyScalar(distance);
      goal.current = { position: target.clone().add(offset), target, zoom: 30 };
      invalidate();
      return;
    }
    const distance = focus
      ? isPersp
        ? 5.2
        : span
      : isPersp
        ? Math.max(8, span * 1.15)
        : span;
    let direction = presetDirection(preset, distance);
    if (!focus && isPersp && preset === "isometric") {
      // The whole room (the Fit button and the tour's overview stop): fit the floor to the frame.
      // The toolbars and the tour banner cover the top of the canvas: fit the room into the part left clear.
      const fit = isometricFitDistance(w, d, size.width / Math.max(1, size.height), { heightShare: OVERVIEW_CLEAR_SHARE });
      direction = new Vector3(...isometricDirection()).multiplyScalar(fit);
    }
    let target = ROOM_TARGET.clone();
    let zoom: number;
    if (focus) {
      target = new Vector3(focus[0], -0.7, focus[2]);
      // Frame the station with its neighbours: roughly a 14 × 10 unit area.
      zoom = Math.min(size.width / 14, size.height / 10) * 0.85;
    } else {
      const projectedW = preset === "isometric" ? (w + d) * 0.72 : w;
      const projectedH =
        preset === "top"
          ? d
          : preset === "front" || preset === "rear"
            ? d * 0.14 + 4
            : (w + d) * 0.42 + 3;
      zoom = Math.max(
        5,
        Math.min(size.width / (projectedW + 4), size.height / (projectedH + 5)) * 0.86,
      );
    }
    goal.current = { position: target.clone().add(direction), target, zoom: Math.min(zoom, 220) };
    invalidate();
  }, [floor.floorWidth, floor.floorDepth, preset, projection, resetKey, focusKey, tourKey, size.width, size.height, invalidate]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;
    // The user takes over: stop gliding towards the last goal.
    const stop = () => {
      goal.current = null;
    };
    orbit.addEventListener("start", stop);
    return () => orbit.removeEventListener("start", stop);
  }, []);

  useFrame((state, delta) => {
    const next = goal.current;
    const orbit = controls.current;
    if (!next || !orbit) return;
    const camera = state.camera;
    // Jump on the first frame so the room never animates in from the default camera.
    const t = firstFrame.current || reducedMotion ? 1 : 1 - Math.exp(-delta * 4.5);
    firstFrame.current = false;
    camera.position.lerp(next.position, t);
    orbit.target.lerp(next.target, t);
    if (camera instanceof OrthographicCamera) {
      camera.zoom += (next.zoom - camera.zoom) * t;
      camera.updateProjectionMatrix();
    } else if (camera instanceof PerspectiveCamera) {
      camera.updateProjectionMatrix();
    }
    orbit.update();
    const settled =
      camera.position.distanceToSquared(next.position) < 1e-4 &&
      orbit.target.distanceToSquared(next.target) < 1e-4 &&
      (!(camera instanceof OrthographicCamera) || Math.abs(camera.zoom - next.zoom) < 0.05);
    if (settled) {
      goal.current = null;
    } else {
      state.invalidate();
    }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enabled={enabled}
      enableDamping={!reducedMotion}
      dampingFactor={0.12}
      minZoom={5}
      maxZoom={220}
      minDistance={2.2}
      maxDistance={90}
      maxPolarAngle={Math.PI / 2 - 0.02}
    />
  );
}
