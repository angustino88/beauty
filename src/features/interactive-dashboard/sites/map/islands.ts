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
    name: 'Hoàng Sa (Việt Nam)',
    latitude: 16.4,
    longitude: 112,
    box: [111, 15.5, 113.2, 17.3],
    islands: [
      { name: 'Đảo Phú Lâm', latitude: 16.834, longitude: 112.338 },
      { name: 'Đảo Hoàng Sa', latitude: 16.533, longitude: 111.608 },
      { name: 'Đảo Linh Côn', latitude: 16.667, longitude: 112.731 },
      { name: 'Đảo Tri Tôn', latitude: 15.784, longitude: 111.202 },
      { name: 'Đảo Bạch Quy', latitude: 16.054, longitude: 111.761 },
    ],
  },
  {
    name: 'Trường Sa (Việt Nam)',
    latitude: 9.6,
    longitude: 114,
    box: [111.5, 7.2, 116.2, 12.1],
    islands: [
      { name: 'Đảo Trường Sa', latitude: 8.644, longitude: 111.92 },
      { name: 'Đảo Song Tử Tây', latitude: 11.429, longitude: 114.331 },
      { name: 'Đảo Nam Yết', latitude: 10.18, longitude: 114.366 },
      { name: 'Đảo Ba Bình', latitude: 10.377, longitude: 114.366 },
      { name: 'Đảo Sinh Tồn', latitude: 9.886, longitude: 114.329 },
      { name: 'Đảo Phan Vinh', latitude: 8.97, longitude: 113.7 },
      { name: 'Đảo An Bang', latitude: 7.891, longitude: 112.921 },
    ],
  },
];
