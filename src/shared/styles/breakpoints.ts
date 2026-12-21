/**
 * The app's screen-width breakpoints, matching the kit’s grid (xs < 576 · sm ·
 * md 768 · lg 992 · xl 1200). CSS media queries can't read custom
 * properties, so modules write these numbers as `max-width: <n>px`; JS uses
 * this table. Nothing else is a breakpoint.
 */
export const BREAKPOINTS = {
  /** Small phones. */
  phoneSm: 480,
  /** Phones: tables stack into cards, page controls wrap. */
  phone: 575,
  /** Small tablets and phones in landscape: sidebar becomes the mobile dock. */
  tablet: 767,
  /** Tablets and small laptops: sidebar collapses. */
  laptop: 991,
  desktop: 1199,
} as const;

/** `(max-width: <n>px)` for one of the breakpoints. */
export function upTo(name: keyof typeof BREAKPOINTS): string {
  return `(max-width: ${BREAKPOINTS[name]}px)`;
}
