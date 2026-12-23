// Builds src/features/interactive-dashboard/sites/map/*.json, the drawing of the site map.
//
//   npm install --prefix <tools> mapshaper@0.6.102
//   node scripts/build-world-map.mjs <folder with the unpacked Natural Earth layers> <tools>/node_modules/.bin/mapshaper
//
// Source: Natural Earth 5 (public domain), https://naturalearth.s3.amazonaws.com/{10m_cultural,10m_physical}/<layer>.zip,
// each unpacked to <folder>/<layer>/. Borders come from its edition with Vietnam's viewpoint (`countries_vnm`), so Hoang
// Sa and Truong Sa belong to Vietnam. The result is checked in: neither the app nor its build needs Natural Earth,
// mapshaper or the network.
//
// `world.json` holds the whole world for the far view, and all names. `tile-{column}-{row}.json` hold 100 x 100 map
// units each in full detail; the page loads those in view once it is zoomed in.
import { execFile, execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { ISLANDS } from '../src/features/interactive-dashboard/sites/map/islands.ts';
import { DETAIL_ZOOM, TILE_SIZE } from '../src/features/interactive-dashboard/sites/mapTiles.ts';
import { MAP_HEIGHT, MAP_WIDTH, project } from '../src/features/interactive-dashboard/sites/projection.ts';

const [source, mapshaper] = process.argv.slice(2);
const out = new URL('../src/features/interactive-dashboard/sites/map/', import.meta.url).pathname;
const work = mkdtempSync(join(tmpdir(), 'world-map-'));
const layer = (name) => (name.endsWith('.json') ? join(work, name) : join(source, name, `${name}.shp`));
const run = (...args) => execFileSync(mapshaper, args.flat(), { stdio: ['ignore', 'ignore', 'inherit'], maxBuffer: 1 << 30 });
const read = (name) => {
  const { features, geometries } = JSON.parse(readFileSync(join(work, name), 'utf8'));
  return features ?? (geometries ?? []).map((geometry) => ({ geometry, properties: {} }));
};

const METRES_PER_UNIT = 40_075_016.686 / MAP_WIDTH; // Web Mercator metres
const EQUATOR = project({ latitude: 0, longitude: 0 }).y;
const toUnits = ([x, y]) => [x / METRES_PER_UNIT + MAP_WIDTH / 2, EQUATOR - y / METRES_PER_UNIT];

/** Every layer, cut to the drawn world and projected; `far` is the simplification of the world view, `near` of the tiles. */
const WORLD = ['-clip', 'bbox=-180,-60,180,83.5', '-proj', 'webmercator'];
const LAYERS = {
  land: { from: 'land-with-islands.json', far: 5000, near: 350, keep: 'id = ADM0_A3', minFar: 150e6 },
  lakes: { from: 'ne_10m_lakes', far: 5000, near: 500, filter: 'scalerank <= 7', farFilter: 'scalerank <= 1', minFar: 2000e6 },
  rivers: { from: 'ne_10m_rivers_lake_centerlines', far: 6000, near: 600, filter: 'scalerank <= 7', farFilter: 'scalerank <= 3' },
  roads: { from: 'ne_10m_roads', near: 600, filter: 'type.indexOf("Ferry") < 0 && scalerank <= 6' },
  urban: { from: 'ne_10m_urban_areas', near: 500, minNear: 8e6 },
  reefs: { from: 'ne_10m_reefs', near: 500 },
  ...Object.fromEntries(
    [['K', 200], ['I', 2000], ['G', 4000]].map(([letter, depth]) => [
      `depth${depth}`, { from: `ne_10m_bathymetry_${letter}_${depth}`, far: 16000, near: 1000, minFar: 30000e6, minNear: 200e6 },
    ]),
  ),
};

/** An SVG path in whole hundredths (far) or thousandths (near) of a map unit, as steps from point to point. */
function encode(features, precision) {
  let path = '';
  const line = (points, closed) => {
    let [px, py] = [NaN, NaN];
    let text = '';
    let count = 0;
    for (const point of closed ? points.slice(0, -1) : points) {
      const [x, y] = toUnits(point).map((value) => Math.round(value * precision));
      if (x === px && y === py) continue;
      text += count === 0 ? `M${x} ${y}` : `${count === 1 ? 'l' : ' '}${x - px} ${y - py}`;
      [px, py] = [x, y];
      count += 1;
    }
    if (count > (closed ? 2 : 1)) path += text.replaceAll(' -', '-') + (closed ? 'z' : '');
  };
  for (const { geometry } of features) {
    if (!geometry) continue;
    const { type, coordinates } = geometry;
    if (type === 'Polygon') coordinates.forEach((ring) => line(ring, true));
    if (type === 'MultiPolygon') coordinates.flat().forEach((ring) => line(ring, true));
    if (type === 'LineString') line(coordinates, false);
    if (type === 'MultiLineString') coordinates.forEach((part) => line(part, false));
  }
  return path;
}
const byCountry = (features, precision) => Object.fromEntries(
  features.map((feature) => [feature.properties.id, encode([feature], precision)]).filter(([, path]) => path),
);

function simplified(name, spec, metres, minArea, filter) {
  const target = join(work, `${name}-${metres}.json`);
  run(
    '-i', layer(spec.from), 'encoding=utf8', spec.filter ? ['-filter', spec.filter] : [], filter ? ['-filter', filter] : [],
    spec.keep ? ['-each', spec.keep] : [], '-filter-fields', spec.keep ? 'id' : [], WORLD,
    '-simplify', 'dp', `interval=${metres}`, minArea ? ['-filter-islands', `min-area=${minArea}`, 'remove-empty'] : [],
    '-clean', 'allow-empty', '-o', target, 'format=geojson', 'precision=1',
  );
  return target;
}

/** Coast and land borders apart, so each border is drawn once and tile edges are not drawn as coast. */
function lines(land, name) {
  const target = join(work, `${name}.json`);
  run('-i', land, '-lines', '-o', target, 'format=geojson', 'precision=1');
  return target;
}

rmSync(out + 'world.json', { force: true });
readdirSync(out).filter((name) => name.startsWith('tile-')).forEach((name) => rmSync(out + name));
mkdirSync(out, { recursive: true });

// Natural Earth keeps these islands of Vietnam apart, among the small islands of the world, without saying whose they are.
const VIETNAM_ISLANDS = [
  [109.12, 15.38], // Lý Sơn
  [107.73, 20.13], // Bạch Long Vĩ
  [108.5, 15.95], // Cù Lao Chàm
  [104.35, 9.68], // Nam Du
  [103.48, 9.3], // Thổ Chu
  [104.83, 8.43], // Hòn Khoai
];
// Cồn Cỏ is in no layer: its place is exact, its outline a circle of its area, 2.3 square kilometres.
const [CON_CO, CON_CO_RADIUS] = [[107.34, 17.16], 0.0078];
const conCo = Array.from({ length: 13 }, (_, i) => (i % 12) * (Math.PI / 6))
  .map((angle) => [CON_CO[0] + CON_CO_RADIUS * Math.sin(angle), CON_CO[1] + CON_CO_RADIUS * Math.cos(angle)]);
writeFileSync(join(work, 'con-co.json'), JSON.stringify({ type: 'Feature', properties: { ADM0_A3: 'VNM' }, geometry: { type: 'Polygon', coordinates: [conCo] } }));
const isVietnams = VIETNAM_ISLANDS.map(([x, y]) => `Math.hypot(this.centroidX - ${x}, this.centroidY - ${y}) < 0.12`).join(' || ');
run(
  '-i', layer('ne_10m_minor_islands'), 'name=islands', '-explode', '-filter', isVietnams, '-each', 'ADM0_A3 = "VNM"', '-filter-fields', 'ADM0_A3',
  '-i', layer('ne_10m_admin_0_countries_vnm'), 'encoding=utf8', 'name=land', '-filter-fields', 'ADM0_A3',
  '-i', layer('con-co.json'), 'name=conco',
  '-merge-layers', 'target=islands,conco,land', 'force', 'name=all', '-dissolve', 'ADM0_A3', '-o', join(work, 'land-with-islands.json'), 'format=geojson',
);

// The far view.
const far = {};
for (const [name, spec] of Object.entries(LAYERS)) {
  if (!spec.far) continue;
  const target = simplified(name, spec, spec.far, spec.minFar, spec.farFilter);
  far[name] = name === 'land' ? byCountry(read(target.split('/').pop()), 100) : encode(read(target.split('/').pop()), 100);
  if (name === 'land') {
    lines(target, 'far-lines');
    // The coast is the edge of the land; only tiles need it apart, to leave out their own edges.
    far.borders = encode(read('far-lines.json').filter((line) => line.properties.TYPE !== 'outer'), 100);
  }
}

// Names. Countries and seas in English like the rest of the app, Vietnamese places as they are written in Vietnam.
run('-i', layer('ne_10m_admin_0_countries_vnm'), 'encoding=utf8', '-drop', 'geometry', '-o', join(work, 'countries.json'), 'format=json');
run('-i', layer('ne_10m_populated_places'), 'encoding=utf8', '-drop', 'geometry', '-o', join(work, 'cities.json'), 'format=json');
run('-i', layer('ne_10m_geography_marine_polys'), 'encoding=utf8', '-points', 'inner', '-o', join(work, 'seas.json'), 'format=geojson');
const table = (name) => JSON.parse(readFileSync(join(work, name), 'utf8'));
const round = ({ x, y }) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000];
const zoom = (value) => Math.round(value * 10) / 10;
const COUNTRY_NAMES = { "People's Republic of China": 'China', 'United States of America': 'United States' };
/**
 * Where a name stands when the source's place misleads. Borneo has three countries: seen from afar, "Malaysia" in its
 * north reads as the name of the whole island. So from afar Malaysia is named on the peninsula with its capital and
 * Indonesia on its part of Borneo; the second place follows once the borders on the island are clear.
 */
const COUNTRY_POINTS = {
  VNM: [{ longitude: 108.1, latitude: 14.2 }], // its narrow middle rather than Hanoi
  MYS: [{ longitude: 102.3, latitude: 4.4 }, { longitude: 113.84, latitude: 2.53 }],
  IDN: [{ longitude: 113.6, latitude: -0.9 }, { longitude: 101.9, latitude: -0.95 }],
  GNQ: [{ longitude: 10.4, latitude: 1.6 }], // the mainland rather than the open sea
};
const SECOND_PLACE_ZOOM = 5.3;
const SEA_NAMES = { 'South China Sea': 'East Sea (Biển Đông)' };
const CITY_NAMES = { 'Thành phố Hồ Chí Minh': 'TP. Hồ Chí Minh', 'Thành phố Tây Ninh': 'Tây Ninh' };

const countries = table('countries.json')
  .filter((row) => row.MIN_LABEL <= 7 && row.LABEL_Y > -60 && row.POP_EST > 0 // reefs, ice fields and the like are no countries
    && !['HKG', 'MAC'].includes(row.ADM0_A3)) // named as cities
  .flatMap((row) => (COUNTRY_POINTS[row.ADM0_A3] ?? [{ longitude: row.LABEL_X, latitude: row.LABEL_Y }]).map((point, i) => [
    COUNTRY_NAMES[row.NAME_EN] ?? row.NAME_EN,
    ...round(project(point)),
    i ? SECOND_PLACE_ZOOM : zoom(row.MIN_LABEL), zoom(row.MAX_LABEL),
  ]));
const seas = read('seas.json')
  .filter(({ properties: { scalerank, featurecla }, geometry }) => scalerank <= 3 && geometry && ['ocean', 'sea', 'gulf', 'bay'].includes(featurecla))
  .flatMap(({ properties, geometry }) => {
    const [longitude, latitude] = geometry.type === 'MultiPoint' ? geometry.coordinates[0] : geometry.coordinates;
    if (latitude < -58) return [];
    const name = properties.name_en ?? properties.name;
    return [[SEA_NAMES[name] ?? name, ...round(project({ longitude, latitude })), properties.scalerank]];
  });
const cities = table('cities.json')
  .filter((row) => row.MIN_ZOOM <= 8 && row.LATITUDE > -60)
  .map((row) => [
    row.ADM0_A3 === 'VNM' ? CITY_NAMES[row.NAME_VI] ?? row.NAME_VI ?? row.NAME : row.NAME_EN || row.NAME,
    ...round(project({ longitude: row.LONGITUDE, latitude: row.LATITUDE })),
    zoom(row.MIN_ZOOM), row.FEATURECLA === 'Admin-0 capital' ? 1 : 0, row.POP_MAX,
  ])
  .sort((a, b) => a[3] - b[3] || b[4] - a[4] || b[5] - a[5])
  .map((row) => row.slice(0, 5));

// The islets of Hoang Sa and Truong Sa are smaller than a pixel in any view, so the page draws each as a dot.
run('-i', layer('ne_10m_admin_0_countries_vnm'), 'encoding=utf8', '-filter', 'ADM0_A3 == "VNM"', '-explode', '-o', join(work, 'vietnam.json'), 'format=geojson');
run('-i', layer('ne_10m_minor_islands'), 'encoding=utf8', '-explode', '-o', join(work, 'islets.json'), 'format=geojson');
const centre = ({ geometry }) => {
  const ring = geometry.coordinates[0];
  const middle = (axis) => (Math.min(...ring.map((p) => p[axis])) + Math.max(...ring.map((p) => p[axis]))) / 2;
  return [middle(0), middle(1)];
};
const islets = [...read('vietnam.json'), ...read('islets.json')].map(centre).filter(([longitude, latitude]) =>
  ISLANDS.some(({ box: [west, south, east, north] }) => longitude > west && longitude < east && latitude > south && latitude < north));
const named = ISLANDS.flatMap((group) => group.islands.map(({ longitude, latitude }) => [longitude, latitude]));
const dots = [...named, ...islets.filter(([x, y]) => named.every(([nx, ny]) => Math.hypot(x - nx, y - ny) > 0.05))]
  .filter(([x, y], i, all) => all.findIndex(([ox, oy]) => Math.hypot(x - ox, y - oy) < 0.02) === i)
  .map(([longitude, latitude]) => round(project({ longitude, latitude })));

writeFileSync(`${out}world.json`, JSON.stringify({ ...far, countries, seas, cities: cities.filter((city) => city[3] <= DETAIL_ZOOM), islets: dots }));

// The near view.
const near = {};
for (const [name, spec] of Object.entries(LAYERS)) near[name] = simplified(name, spec, spec.near, spec.minNear);
near.lines = lines(near.land, 'near-lines');
const jobs = [];
for (let column = 0; column * TILE_SIZE < MAP_WIDTH; column += 1) {
  for (let row = 0; row * TILE_SIZE < MAP_HEIGHT; row += 1) jobs.push([column, row]);
}
let total = 0;
async function buildTile([column, row]) {
  const [left, top] = [column * TILE_SIZE, row * TILE_SIZE];
  const metres = (x, y) => [(x - MAP_WIDTH / 2) * METRES_PER_UNIT, (EQUATOR - y) * METRES_PER_UNIT];
  // A little overlap hides the seams between tiles.
  const [west, north] = metres(left - 0.02, top - 0.02);
  const [east, south] = metres(left + TILE_SIZE + 0.02, top + TILE_SIZE + 0.02);
  const cut = (name) => `cut-${column}-${row}-${name}.json`;
  await promisify(execFile)(mapshaper, Object.entries(near).flatMap(([name, path]) => [
    '-i', path, `name=${name}`, '-clip', `bbox=${west},${south},${east},${north}`,
    '-o', join(work, cut(name)), 'format=geojson', 'force', 'precision=1',
  ]));
  const tile = {};
  for (const name of Object.keys(near)) {
    const features = read(cut(name));
    if (name === 'land') tile.land = byCountry(features, 1000);
    else if (name === 'lines') {
      tile.coast = encode(features.filter((line) => line.properties.TYPE === 'outer'), 1000);
      tile.borders = encode(features.filter((line) => line.properties.TYPE !== 'outer'), 1000);
    } else tile[name] = encode(features, 1000);
  }
  if (!Object.keys(tile.land).length && !tile.depth200) return; // open sea: the far view shows all there is
  tile.cities = cities.filter(([, x, y, minZoom]) =>
    minZoom > DETAIL_ZOOM && x >= left && x < left + TILE_SIZE && y >= top && y < top + TILE_SIZE);
  const text = JSON.stringify(Object.fromEntries(Object.entries(tile).filter(([, value]) => Object.keys(value).length)));
  total += text.length;
  writeFileSync(`${out}tile-${column}-${row}.json`, text);
}
await Promise.all(Array.from({ length: 4 }, async () => {
  while (jobs.length) await buildTile(jobs.pop());
}));
rmSync(work, { recursive: true });
console.log(`${countries.length} countries, ${seas.length} seas, ${cities.length} cities, ${dots.length} islets, tiles ${(total / 1048576).toFixed(1)} MB`);
