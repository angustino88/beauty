/** Shown whatever it covers: a label the user asked for. */
export const LABEL_ALWAYS = Infinity;

/** Which label wins where two would cover each other; the higher one stays. */
export const LABEL_PRIORITY = {
  plain: 0,
  warning: 1,
  /** A match of the find-space search. */
  match: 2,
  finding: 3,
  critical: 4,
} as const;

export interface LabelBox {
  id: string;
  /** Centre on the screen, in pixels. */
  x: number;
  y: number;
  width: number;
  height: number;
  priority: number;
  /** Distance to the camera: of two equal labels the nearer one stays. */
  distance: number;
}

/** Free pixels between two labels. */
const GAP = 1;

function overlap(a: LabelBox, b: LabelBox) {
  return Math.abs(a.x - b.x) * 2 < a.width + b.width + GAP * 2 && Math.abs(a.y - b.y) * 2 < a.height + b.height + GAP * 2;
}

/**
 * Picks the labels that fit on the screen without covering each other. Between equals, one that is already shown
 * keeps its place, so labels do not swap back and forth while the camera moves.
 */
export function placeLabels(boxes: readonly LabelBox[], shown: ReadonlySet<string>): Set<string> {
  const order = [...boxes].sort(
    (a, b) =>
      (a.priority === b.priority ? 0 : b.priority - a.priority)
      || Number(shown.has(b.id)) - Number(shown.has(a.id))
      || a.distance - b.distance
      || a.id.localeCompare(b.id),
  );
  const placed: LabelBox[] = [];
  for (const box of order) {
    if (box.priority === LABEL_ALWAYS || !placed.some((other) => overlap(box, other))) placed.push(box);
  }
  return new Set(placed.map((box) => box.id));
}

/** The room a label needs, from its lines of text (11 px type). */
export function labelSize(lines: readonly string[], { maxWidth = Infinity, padX = 19 } = {}) {
  const longest = Math.max(0, ...lines.map((line) => line.length));
  return { width: Math.min(maxWidth, padX + longest * 6.5), height: 10 + lines.length * 18 };
}
