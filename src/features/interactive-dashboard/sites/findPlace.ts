import { placeKey } from './countries.ts';
import type { CityLabel, CountryLabel } from './mapTiles.ts';
import type { Point } from './projection.ts';

/** "TP. Hồ Chí Minh" on the map is "Ho Chi Minh City" to most people here. */
const cityKey = (name: string) => placeKey(name.replace(/^(tp\.?|thành phố)\s+/i, '').replace(/\s+city$/i, ''));

/**
 * Where the map names this city; else where it names the country. The map gives no country with a city, so of two
 * cities with one name the nearer to the country's name is taken.
 */
export function findPlace(
  names: { cities: CityLabel[]; countries: CountryLabel[] },
  city: string,
  country: string,
): { point: Point; isCity: boolean } | null {
  const at = (label: CityLabel | CountryLabel | undefined): Point | null => (label ? { x: label[1], y: label[2] } : null);
  const land = at(names.countries.find(([name]) => placeKey(name) === placeKey(country)));
  const away = (label: CityLabel) => (land ? Math.hypot(label[1] - land.x, label[2] - land.y) : 0);
  const town = at(
    placeKey(city)
      ? names.cities.filter(([name]) => cityKey(name) === cityKey(city)).sort((a, b) => away(a) - away(b))[0]
      : undefined,
  );
  if (town) return { point: town, isCity: true };
  return land && { point: land, isCity: false };
}
