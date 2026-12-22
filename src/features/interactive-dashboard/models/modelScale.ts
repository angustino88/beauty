type Vec3 = readonly [number, number, number];

/**
 * Width, height and depth: true where the box is a real, recorded size. The model is stretched to exactly that size
 * there; the other axes keep the model's own proportions, inside the box.
 */
export type ExactAxes = readonly [boolean, boolean, boolean];

/** Scale per axis that draws a model of `size` in `box`. `tuning` is the library's own scale; exact axes ignore it. */
export function modelScale(size: Vec3, box: Vec3, tuning = 1, exact: ExactAxes = [false, false, false]): [number, number, number] {
  const fits = box.map((value, axis) => value / size[axis]);
  const free = Math.min(...fits.filter((_, axis) => !exact[axis])) * tuning;
  return [0, 1, 2].map((axis) => (exact[axis] ? fits[axis] : free)) as [number, number, number];
}
