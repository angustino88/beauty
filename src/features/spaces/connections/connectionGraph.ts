/**
 * Lays out units and the connections between them as a wiring diagram: units in columns from the supply or host (left)
 * to the consumer or device (right), one pin per connection, and lines that run straight and turn at right angles.
 * Pure geometry: no colours, no text.
 */
export const NODE_WIDTH = 180;
export const HEADER_HEIGHT = 52;
export const PIN_HEIGHT = 22;
const NODE_FOOT = 8;
const ROW_GAP = 28;
/** Room a line needs to pass between two units of a column in between. */
const LANE_HEIGHT = 14;
const PADDING = 16;
/** Between two columns: room for the pins on both sides and one track per line that turns there. */
const GAP_MIN = 64;
const GAP_SIDE = 22;
const TRACK_WIDTH = 12;
const TURN_RADIUS = 8;
const SWEEPS = 4;
/** Units that nothing connects fill up this many columns. */
const LOOSE_COLUMNS = 3;

export interface GraphConnection {
  id: number;
  source: { id: number };
  target: { id: number };
}
export interface Point { x: number; y: number }
export interface PlacedPin<C extends GraphConnection> {
  connection: C;
  side: 'left' | 'right';
  isSource: boolean;
  /** Middle of the pin, from the top of the unit. */
  y: number;
  /** Nothing on the other side of the unit at this height, so its text may use the full width. */
  isAlone: boolean;
}
export interface PlacedNode<C extends GraphConnection> { id: number; x: number; y: number; height: number; pins: PlacedPin<C>[] }
export interface PlacedWire<C extends GraphConnection> {
  connection: C;
  /** From the source to the target. */
  path: string;
  start: Point;
  end: Point;
  /** Which way the line enters the target: 1 to the right, -1 to the left. */
  direction: 1 | -1;
}
export interface Graph<C extends GraphConnection> {
  nodes: PlacedNode<C>[];
  wires: PlacedWire<C>[];
  width: number;
  height: number;
}

interface Pair<C> { a: number; b: number; connections: C[] }

/** One pair per two units, in the direction of its first connection. */
function pairsOf<C extends GraphConnection>(connections: readonly C[]): Pair<C>[] {
  const pairs = new Map<string, Pair<C>>();
  for (const connection of connections) {
    const { source, target } = connection;
    if (source.id === target.id) continue;
    const key = source.id < target.id ? `${source.id}-${target.id}` : `${target.id}-${source.id}`;
    const pair = pairs.get(key);
    if (pair) pair.connections.push(connection);
    else pairs.set(key, { a: source.id, b: target.id, connections: [connection] });
  }
  return [...pairs.values()];
}

/** Turns round the pairs that would close a loop, so that every pair can point to the right. */
function withoutLoops<C>(ids: readonly number[], pairs: Pair<C>[]): Pair<C>[] {
  const next = new Map<number, Pair<C>[]>(ids.map((id) => [id, []]));
  for (const pair of pairs) next.get(pair.a)?.push(pair);
  const state = new Map<number, 'open' | 'done'>();
  const turned = new Set<Pair<C>>();
  const visit = (id: number) => {
    state.set(id, 'open');
    for (const pair of next.get(id) ?? []) {
      if (state.get(pair.b) === 'open') turned.add(pair);
      else if (!state.has(pair.b)) visit(pair.b);
    }
    state.set(id, 'done');
  };
  for (const id of ids) if (!state.has(id)) visit(id);
  return pairs.map((pair) => (turned.has(pair) ? { ...pair, a: pair.b, b: pair.a } : pair));
}

/** Column per unit: one right of everything that feeds it; a unit that nothing feeds sits next to what it feeds. */
function columnsOf<C>(ids: readonly number[], pairs: readonly Pair<C>[]): Map<number, number> {
  const column = new Map<number, number>(ids.map((id) => [id, 0]));
  for (let round = 0; round < ids.length; round += 1) {
    let changed = false;
    for (const { a, b } of pairs) {
      const wanted = (column.get(a) ?? 0) + 1;
      if (wanted > (column.get(b) ?? 0)) { column.set(b, wanted); changed = true; }
    }
    if (!changed) break;
  }
  const fed = new Set(pairs.map(({ b }) => b));
  for (const id of ids) {
    if (fed.has(id)) continue;
    const targets = pairs.filter(({ a }) => a === id).map(({ b }) => column.get(b) ?? 0);
    if (targets.length > 0) column.set(id, Math.min(...targets) - 1);
  }
  return column;
}

/** A unit, or the point where one line passes a column. */
interface Slot { key: string; unit: number | null; column: number; left: Step[]; right: Step[]; isLoose: boolean; y: number }
/** One line between two columns next to each other. */
interface Step { wire: number; from: Slot; to: Slot; track: number }

const pinY = (index: number) => HEADER_HEIGHT + PIN_HEIGHT * (index + 0.5);
const heightOf = (slot: Slot) => {
  if (slot.unit === null) return LANE_HEIGHT;
  const pins = Math.max(slot.left.length, slot.right.length);
  return HEADER_HEIGHT + (pins > 0 ? pins * PIN_HEIGHT + NODE_FOOT : 0);
};
/** Where a step meets a slot, from the top of the slot. */
const meets = (slot: Slot, side: 'left' | 'right', step: Step) => (slot.unit === null ? LANE_HEIGHT / 2 : pinY(slot[side].indexOf(step)));

/** Puts a column's slots as close to where they want to be as possible, in order and without overlap. */
function placeColumn(slots: Slot[], wanted: number[]) {
  const offsets: number[] = [];
  slots.forEach((slot, index) => {
    const before = slots[index - 1];
    offsets.push(before ? offsets[index - 1] + heightOf(before) + (before.unit === null && slot.unit === null ? 0 : ROW_GAP) : 0);
  });
  const blocks: { sum: number; count: number }[] = [];
  wanted.forEach((y, index) => {
    blocks.push({ sum: y - offsets[index], count: 1 });
    while (blocks.length > 1) {
      const last = blocks[blocks.length - 1];
      const before = blocks[blocks.length - 2];
      if (before.sum / before.count <= last.sum / last.count) break;
      before.sum += last.sum;
      before.count += last.count;
      blocks.pop();
    }
  });
  let index = 0;
  for (const { sum, count } of blocks) {
    for (let step = 0; step < count; step += 1, index += 1) slots[index].y = sum / count + offsets[index];
  }
}

/** Gives every line that turns in one gap its own track where lines would run over each other. Returns the track count. */
function assignTracks(steps: Step[]): number {
  const ends = new Map(steps.map((step) => [step, { from: step.from.y + meets(step.from, 'right', step), to: step.to.y + meets(step.to, 'left', step) }]));
  const at = (step: Step) => ends.get(step) ?? { from: 0, to: 0 };
  const turning = steps.filter((step) => Math.abs(at(step).to - at(step).from) >= 1);
  // In this order lines that leave next to each other do not cross.
  const down = turning.filter((step) => at(step).to > at(step).from).sort((x, y) => at(y).from - at(x).from || at(y).to - at(x).to);
  const up = turning.filter((step) => at(step).to < at(step).from).sort((x, y) => at(x).from - at(y).from || at(x).to - at(y).to);
  const placed: Step[] = [];
  let count = 0;
  for (const step of [...down, ...up]) {
    const [top, bottom] = [Math.min(at(step).from, at(step).to), Math.max(at(step).from, at(step).to)];
    const crossed = placed.filter((other) => Math.min(at(other).from, at(other).to) < bottom + TURN_RADIUS && Math.max(at(other).from, at(other).to) > top - TURN_RADIUS);
    step.track = crossed.length > 0 ? Math.max(...crossed.map(({ track }) => track)) + 1 : 0;
    count = Math.max(count, step.track + 1);
    placed.push(step);
  }
  return count;
}

/** A line through these points with rounded turns. */
function roundedPath(points: Point[]): string {
  const [first, ...rest] = points;
  let path = `M ${first.x} ${first.y}`;
  rest.forEach((point, index) => {
    const next = rest[index + 1];
    if (!next) { path += ` L ${point.x} ${point.y}`; return; }
    const before = points[index];
    const lengthIn = Math.abs(point.x - before.x) + Math.abs(point.y - before.y);
    const lengthOut = Math.abs(next.x - point.x) + Math.abs(next.y - point.y);
    const radius = Math.min(TURN_RADIUS, lengthIn / 2, lengthOut / 2);
    const toward = (other: Point) => `${point.x + Math.sign(other.x - point.x) * radius} ${point.y + Math.sign(other.y - point.y) * radius}`;
    path += ` L ${toward(before)} Q ${point.x} ${point.y} ${toward(next)}`;
  });
  return path;
}

/**
 * Lays out the units that have a connection, and with `includeLoose` the others too. The same input always gives the
 * same picture.
 */
export function layoutConnections<C extends GraphConnection>(unitIds: readonly number[], connections: readonly C[], includeLoose = false): Graph<C> {
  const known = new Set(unitIds);
  const drawn = connections.filter(({ source, target }) => source.id !== target.id && known.has(source.id) && known.has(target.id));
  const connected = new Set(drawn.flatMap(({ source, target }) => [source.id, target.id]));
  const ids = unitIds.filter((id) => connected.has(id));
  const loose = includeLoose ? unitIds.filter((id) => !connected.has(id)) : [];
  if (ids.length + loose.length === 0) return { nodes: [], wires: [], width: 0, height: 0 };

  const pairs = withoutLoops(ids, pairsOf(drawn));
  const columnOf = columnsOf(ids, pairs);
  const used = ids.length > 0 ? Math.max(...columnOf.values()) + 1 : 0;
  const columns: Slot[][] = Array.from({ length: Math.max(used, loose.length > 0 ? Math.min(LOOSE_COLUMNS, ids.length + loose.length) : 0) }, () => []);
  const add = (key: string, unit: number | null, column: number, isLoose = false) => {
    const slot: Slot = { key, unit, column, left: [], right: [], isLoose, y: 0 };
    columns[column].push(slot);
    return slot;
  };
  const units = new Map(ids.map((id) => [id, add(String(id), id, columnOf.get(id) ?? 0)]));

  // Every connection gets its own line, from the left unit to the right one.
  const routes: { connection: C; steps: Step[] }[] = [];
  for (const { a, b, connections: between } of pairs) {
    const [left, right] = [units.get(a), units.get(b)];
    if (!left || !right) continue;
    for (const connection of between) {
      const stops = [left];
      for (let column = left.column + 1; column < right.column; column += 1) stops.push(add(`lane-${connection.id}-${column}`, null, column));
      stops.push(right);
      const steps = stops.slice(1).map((to, index): Step => ({ wire: connection.id, from: stops[index], to, track: 0 }));
      for (const step of steps) { step.from.right.push(step); step.to.left.push(step); }
      routes.push({ connection, steps });
    }
  }
  for (const id of loose) {
    const column = columns.reduce((best, list, index) => (list.length < columns[best].length ? index : best), 0);
    units.set(id, add(String(id), id, column, true));
  }

  // Fewer crossings: sort each column by the average place of its neighbours, left to right and back.
  const order = (slot: Slot) => columns[slot.column].indexOf(slot) / Math.max(1, columns[slot.column].length - 1);
  const sortBy = (list: Slot[], side: 'left' | 'right') => {
    const weight = new Map(list.map((slot) => {
      const near = slot[side].map((step) => (side === 'left' ? step.from : step.to));
      return [slot, slot.isLoose ? Infinity : near.length > 0 ? near.reduce((sum, item) => sum + order(item), 0) / near.length : order(slot)];
    }));
    list.sort((x, y) => { const [p, q] = [weight.get(x) ?? 0, weight.get(y) ?? 0]; return p === q ? 0 : p - q; });
  };
  for (let sweep = 0; sweep < SWEEPS; sweep += 1) {
    for (let at = 1; at < columns.length; at += 1) sortBy(columns[at], 'left');
    for (let at = columns.length - 2; at >= 0; at -= 1) sortBy(columns[at], 'right');
  }
  const place = (slot: Slot) => columns[slot.column].indexOf(slot);
  for (const slot of columns.flat()) {
    slot.left.sort((x, y) => place(x.from) - place(y.from) || x.from.right.indexOf(x) - y.from.right.indexOf(y));
    slot.right.sort((x, y) => place(x.to) - place(y.to) || x.wire - y.wire);
  }
  // The right pins are in their final order only now, and the left ones follow them.
  for (const slot of columns.flat()) slot.left.sort((x, y) => place(x.from) - place(y.from) || x.from.right.indexOf(x) - y.from.right.indexOf(y));

  // Straight lines where possible: move each unit so that its pins face those they are connected to.
  for (const list of columns) placeColumn(list, list.map(() => 0));
  const align = (list: Slot[], side: 'left' | 'right') => placeColumn(list, list.map((slot) => {
    const wanted = slot[side].map((step) => {
      const near = side === 'left' ? step.from : step.to;
      return near.y + meets(near, side === 'left' ? 'right' : 'left', step) - meets(slot, side, step);
    }).sort((x, y) => x - y);
    return wanted.length > 0 ? wanted[Math.floor((wanted.length - 1) / 2)] : slot.y;
  }));
  for (let sweep = 0; sweep < SWEEPS; sweep += 1) {
    for (let at = columns.length - 2; at >= 0; at -= 1) align(columns[at], 'right');
    for (let at = 1; at < columns.length; at += 1) align(columns[at], 'left');
  }
  const top = Math.min(...columns.flat().map(({ y }) => y));
  for (const slot of columns.flat()) slot.y = Math.round(slot.y - top) + PADDING;

  const steps = routes.flatMap((route) => route.steps);
  const tracks = columns.slice(1).map((_, gap) => assignTracks(steps.filter(({ from }) => from.column === gap)));
  const gaps = tracks.map((count) => Math.max(GAP_MIN, 2 * GAP_SIDE + Math.max(0, count - 1) * TRACK_WIDTH));
  const xs = columns.map((_, at) => PADDING + at * NODE_WIDTH + gaps.slice(0, at).reduce((sum, gap) => sum + gap, 0));
  const trackX = ({ from, track }: Step) =>
    xs[from.column] + NODE_WIDTH + (gaps[from.column] - Math.max(0, tracks[from.column] - 1) * TRACK_WIDTH) / 2 + track * TRACK_WIDTH;

  const wires = routes.map(({ connection, steps: route }): PlacedWire<C> => {
    const points = route.flatMap((step): Point[] => {
      const start = { x: xs[step.from.column] + NODE_WIDTH, y: step.from.y + meets(step.from, 'right', step) };
      const end = { x: xs[step.to.column], y: step.to.y + meets(step.to, 'left', step) };
      if (Math.abs(end.y - start.y) < 1) return [start, { ...end, y: start.y }];
      const x = trackX(step);
      return [start, { x, y: start.y }, { x, y: end.y }, end];
    });
    const isForward = route[0].from.unit === connection.source.id;
    // Points on a straight stretch say nothing.
    const turns = points.filter((point, index) => index === 0 || index === points.length - 1 || !(points[index - 1].y === point.y && points[index + 1].y === point.y));
    const line = isForward ? turns : turns.reverse();
    return { connection, path: roundedPath(line), start: line[0], end: line[line.length - 1], direction: isForward ? 1 : -1 };
  });
  const byWire = new Map(routes.map(({ connection }) => [connection.id, connection]));
  const nodes = [...units].map(([id, slot]): PlacedNode<C> => ({
    id,
    x: xs[slot.column],
    y: slot.y,
    height: heightOf(slot),
    pins: (['left', 'right'] as const).flatMap((side) => slot[side].flatMap((step, index) => {
      const connection = byWire.get(step.wire);
      return connection ? [{ connection, side, isSource: connection.source.id === id, y: pinY(index), isAlone: index >= slot[side === 'left' ? 'right' : 'left'].length }] : [];
    })),
  }));
  return {
    nodes,
    wires,
    width: xs[xs.length - 1] + NODE_WIDTH + PADDING,
    height: Math.max(...columns.flat().map((slot) => slot.y + heightOf(slot))) + PADDING,
  };
}
