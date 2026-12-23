import type { Coordinates } from '../projection.ts';

export interface Island extends Coordinates {
  name: string;
}

export interface IslandGroup extends Coordinates {
  /** Shown at every zoom. */
  name: string;
  /** West, south, east, north, in degrees: islets inside it belong to the group. */
  box: [number, number, number, number];
  islands: Island[];
}

/** Vietnam's two archipelagos in the East Sea. They are too small to see on a world map, so they are drawn and named here. */
export const ISLANDS: IslandGroup[] = [
  {
    name: 'Hoang Sa',
    latitude: 16.4,
    longitude: 112,
    box: [111, 15.5, 113.2, 17.3],
    islands: [
      { name: 'Dao Phu Lam', latitude: 16.834, longitude: 112.338 },
      { name: 'Dao Hoang Sa', latitude: 16.533, longitude: 111.608 },
      { name: 'Dao Linh Con', latitude: 16.667, longitude: 112.731 },
      { name: 'Dao Tri Ton', latitude: 15.784, longitude: 111.202 },
      { name: 'Dao Bach Quy', latitude: 16.054, longitude: 111.761 },
    ],
  },
  {
    name: 'Truong Sa',
    latitude: 9.6,
    longitude: 114,
    box: [111.5, 7.2, 116.2, 12.1],
    islands: [
      { name: 'Dao Truong Sa', latitude: 8.644, longitude: 111.92 },
      { name: 'Dao Song Tu Tay', latitude: 11.429, longitude: 114.331 },
      { name: 'Dao Nam Yet', latitude: 10.18, longitude: 114.366 },
      { name: 'Dao Ba Binh', latitude: 10.377, longitude: 114.366 },
      { name: 'Dao Sinh Ton', latitude: 9.886, longitude: 114.329 },
      { name: 'Dao Phan Vinh', latitude: 8.97, longitude: 113.7 },
      { name: 'Dao An Bang', latitude: 7.891, longitude: 112.921 },
    ],
  },
];
