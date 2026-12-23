/** Web Mercator, the projection people know from other maps, on a plane 1000 units wide. */

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface Point {
  x: number;
  y: number;
}

export const MAP_WIDTH = 1000;
/** Top and bottom of the drawn world. Mercator has no poles, and nothing is drawn on Antarctica. */
const NORTH = 83.5;
const SOUTH = -60;

const mercator = (latitude: number) => Math.log(Math.tan(Math.PI / 4 + (latitude * Math.PI) / 360));
const UNITS_PER_RADIAN = MAP_WIDTH / (2 * Math.PI);
const TOP = mercator(NORTH);

export const MAP_HEIGHT = Math.round((TOP - mercator(SOUTH)) * UNITS_PER_RADIAN);

/** Kilometres per map unit at a height of the map: Mercator stretches the world towards the poles. */
export function kilometresPerUnit(y: number): number {
  const latitude = 2 * Math.atan(Math.exp(TOP - y / UNITS_PER_RADIAN)) - Math.PI / 2;
  return (40_075 / MAP_WIDTH) * Math.cos(latitude);
}

/** Map position of a WGS 84 coordinate; latitudes past the drawn world are held at its edge. */
export function project({ latitude, longitude }: Coordinates): Point {
  const clamped = Math.min(NORTH, Math.max(SOUTH, latitude));
  return {
    x: ((longitude + 180) / 360) * MAP_WIDTH,
    y: (TOP - mercator(clamped)) * UNITS_PER_RADIAN,
  };
}

/** The coordinate at a map position, held to the drawn world and rounded to `digits` decimals. */
export function unproject({ x, y }: Point, digits: number): Coordinates {
  const held = Math.min(MAP_HEIGHT, Math.max(0, y));
  const latitude = ((2 * Math.atan(Math.exp(TOP - held / UNITS_PER_RADIAN)) - Math.PI / 2) * 180) / Math.PI;
  const longitude = (Math.min(MAP_WIDTH, Math.max(0, x)) / MAP_WIDTH) * 360 - 180;
  return { latitude: Number(latitude.toFixed(digits)), longitude: Number(longitude.toFixed(digits)) };
}
