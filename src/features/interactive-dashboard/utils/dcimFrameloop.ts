export interface DcimFrameloopSignals {
  showAirflow: boolean;
  showCables: boolean;
  showVolumetric: boolean;
  touring: boolean;
  hasActiveFailures: boolean;
  /** A full-screen inspector covers the room: nothing behind it needs frames. */
  covered?: boolean;
  /** The person asked their system for less movement: cables, airflow and pulses stand still. */
  reducedMotion?: boolean;
}

/**
 * Selects React Three Fiber's frameloop mode for the 3D DCIM digital twin:
 * - `'always'` when animated overlays (airflow particles, cable pulses, thermal plumes),
 *   guided room tours, or fault-simulation pulses need continuous frames.
 * - `'never'` while an inspector dialog covers the room (its own canvas renders instead).
 * - `'demand'` when inspecting a static room so idle GPU usage drops to 0fps until
 *   OrbitControls, CameraRig transitions, or React state trigger `invalidate()`.
 */
export function resolveDcimFrameloop(signals: DcimFrameloopSignals): 'always' | 'demand' | 'never' {
  if (signals.covered) return 'never';
  // The walk needs every frame: it moves because the person walks.
  if (signals.touring) return 'always';
  if (signals.reducedMotion) return 'demand';
  if (signals.showAirflow || signals.showCables || signals.showVolumetric || signals.hasActiveFailures) return 'always';
  return 'demand';
}
