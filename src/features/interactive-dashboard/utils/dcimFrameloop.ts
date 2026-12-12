export interface DcimFrameloopSignals {
  showAirflow: boolean;
  showCables: boolean;
  showVolumetric: boolean;
  touring: boolean;
  hasActiveFailures: boolean;
}

/**
 * Selects React Three Fiber's frameloop mode for the 3D DCIM digital twin:
 * - `'always'` when animated overlays (airflow particles, cable pulses, thermal plumes),
 *   guided room tours, or fault-simulation pulses need continuous frames.
 * - `'demand'` when inspecting a static room so idle GPU usage drops to 0fps until
 *   OrbitControls, CameraRig transitions, or React state trigger `invalidate()`.
 */
export function resolveDcimFrameloop(signals: DcimFrameloopSignals): 'always' | 'demand' {
  if (
    signals.showAirflow
    || signals.showCables
    || signals.showVolumetric
    || signals.touring
    || signals.hasActiveFailures
  ) {
    return 'always';
  }
  return 'demand';
}
