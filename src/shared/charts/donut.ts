export interface DonutSlice {
  key: string;
  label: string;
  value: number;
  color?: string;
}

export interface PreparedDonutSlice extends DonutSlice {
  fill: string;
  isOther?: boolean;
}

export interface PreparedDonutData {
  /** Slices rendered in the pie ring (primary slices plus an optional aggregated "Other" slice). */
  pieSlices: PreparedDonutSlice[];
  /** Non-grouped primary slices with their assigned ring colours. */
  primarySlices: PreparedDonutSlice[];
  /** Tail slices collapsed into the "Other" slice (empty when not collapsed). */
  overflowSlices: PreparedDonutSlice[];
  /** Synthetic "Other" slice when overflowSlices is non-empty. */
  otherSlice: PreparedDonutSlice | null;
  /** Sum of all valid slice values. */
  total: number;
  /** Total number of individual valid slices before grouping. */
  totalCount: number;
}

export interface DonutGeometry {
  paddingAngle: number;
  cornerRadius: number;
}

export function prepareDonutSlices(
  data: DonutSlice[],
  {
    palette,
    otherColor,
    maxSlices,
    otherLabel = (count) => `Other (${count} more)`,
  }: {
    palette: string[];
    otherColor: string;
    maxSlices?: number;
    otherLabel?: (count: number) => string;
  },
): PreparedDonutData {
  const valid = data.filter((slice) => Number.isFinite(slice.value) && slice.value > 0);
  const total = valid.reduce((sum, slice) => sum + slice.value, 0);
  const safePalette = palette.length > 0 ? palette : [otherColor];

  // Only collapse into "Other" when at least 2 slices would be grouped — collapsing a single
  // remaining item saves no slice and hides its real label.
  const shouldGroup = maxSlices != null && maxSlices > 0 && valid.length > maxSlices + 1;

  if (!shouldGroup) {
    const pieSlices: PreparedDonutSlice[] = valid.map((slice, index) => ({
      ...slice,
      fill: slice.color ?? safePalette[index % safePalette.length],
    }));
    return {
      pieSlices,
      primarySlices: pieSlices,
      overflowSlices: [],
      otherSlice: null,
      total,
      totalCount: valid.length,
    };
  }

  const primarySlices: PreparedDonutSlice[] = valid.slice(0, maxSlices).map((slice, index) => ({
    ...slice,
    fill: slice.color ?? safePalette[index % safePalette.length],
  }));

  const overflowSlices: PreparedDonutSlice[] = valid.slice(maxSlices).map((slice) => ({
    ...slice,
    fill: slice.color ?? otherColor,
  }));

  const otherValue = overflowSlices.reduce((sum, slice) => sum + slice.value, 0);
  const otherSlice: PreparedDonutSlice = {
    key: '__donut_other__',
    label: otherLabel(overflowSlices.length),
    value: otherValue,
    fill: otherColor,
    isOther: true,
  };

  return {
    pieSlices: [...primarySlices, otherSlice],
    primarySlices,
    overflowSlices,
    otherSlice,
    total,
    totalCount: valid.length,
  };
}

/**
 * Scales pie padding and corner rounding down as slice count grows so Recharts never lets
 * paddingAngle consume the full 360° circle or distort thin arcs.
 */
export function getDonutGeometry(sliceCount: number): DonutGeometry {
  if (sliceCount <= 1) return { paddingAngle: 0, cornerRadius: 0 };
  if (sliceCount <= 12) return { paddingAngle: 2, cornerRadius: 6 };
  if (sliceCount <= 24) return { paddingAngle: 1, cornerRadius: 3 };
  return { paddingAngle: 0, cornerRadius: 0 };
}

export function filterDonutSlices<T extends { label: string }>(slices: T[], query: string): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return slices;
  return slices.filter((slice) => slice.label.toLowerCase().includes(needle));
}
