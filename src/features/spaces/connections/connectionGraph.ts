/**
 * Places units in columns so that connections read from left (supply or host) to right (consumer or device), and
 * routes the lines. Pure geometry: no colours, no text.
 */
export const NODE_WIDTH = 156;
export const NODE_HEIGHT = 56;
const COLUMN_GAP = 100;
const ROW_GAP = 32;
/** Room a long line needs to pass between two units. */
const LANE_HEIGHT = 20;
/** Also keeps the place badge on top of a unit inside the picture. */
const PADDING = 16;
const LABEL_HEIGHT = 28;
const SWEEPS = 4;

export interface GraphConnection {
  id: number;
  source: { id: number };
  target: { id: number };
}
export interface PlacedNode { id: number; x: number; y: number }
export interface Link<C extends GraphConnection> {
  key: string;
  /** The left and the right unit. */
  from: number;
  to: number;
  /** Every connection between the two units, in either direction. */
  connections: C[];
  /** Which ends get an arrow head. */
  arrowAtFrom: boolean;
  arrowAtTo: boolean;
  path: string;
  label: { x: number; y: number };
}
export interface Graph<C extends GraphConnection> {
  nodes: PlacedNode[];
  links: Link<C>[];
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

/** A unit, or a point where a long line passes a column. */
interface Slot { key: string; unit: number | null; column: number; left: string[]; right: string[]; y: number }

/** Lays out the units that have a connection. The same input always gives the same picture. */
export function layoutConnections<C extends GraphConnection>(unitIds: readonly number[], connections: readonly C[]): Graph<C> {
  const known = new Set(unitIds);
  const pairs = pairsOf(connections.filter(({ source, target }) => known.has(source.id) && known.has(target.id)));
  const used = new Set(pairs.flatMap(({ a, b }) => [a, b]));
  const ids = unitIds.filter((id) => used.has(id));
  if (ids.length === 0) return { nodes: [], links: [], width: 0, height: 0 };

  const straight = withoutLoops(ids, pairs);
  const column = columnsOf(ids, straight);
  const slots = new Map<string, Slot>();
  const columns: Slot[][] = Array.from({ length: Math.max(...column.values()) + 1 }, () => []);
  const add = (key: string, unit: number | null, at: number) => {
    const slot: Slot = { key, unit, column: at, left: [], right: [], y: 0 };
    slots.set(key, slot);
    columns[at].push(slot);
  };
  for (const id of ids) add(String(id), id, column.get(id) ?? 0);
  const routes = straight.map((pair, index) => {
    const route = [String(pair.a)];
    for (let at = (column.get(pair.a) ?? 0) + 1; at < (column.get(pair.b) ?? 0); at += 1) {
      add(`lane-${index}-${at}`, null, at);
      route.push(`lane-${index}-${at}`);
    }
    route.push(String(pair.b));
    for (let step = 1; step < route.length; step += 1) {
      slots.get(route[step - 1])?.right.push(route[step]);
      slots.get(route[step])?.left.push(route[step - 1]);
    }
    return route;
  });

  // Fewer crossings: sort each column by the average place of its neighbours, left to right and back.
  const order = (slot: Slot) => columns[slot.column].indexOf(slot) / Math.max(1, columns[slot.column].length - 1);
  const sortBy = (list: Slot[], side: 'left' | 'right') => {
    const weight = new Map(list.map((slot) => {
      const near = slot[side].map((key) => slots.get(key)).filter((item): item is Slot => item !== undefined);
      return [slot, near.length > 0 ? near.reduce((sum, item) => sum + order(item), 0) / near.length : order(slot)];
    }));
    list.sort((x, y) => (weight.get(x) ?? 0) - (weight.get(y) ?? 0));
  };
  for (let sweep = 0; sweep < SWEEPS; sweep += 1) {
    for (let at = 1; at < columns.length; at += 1) sortBy(columns[at], 'left');
    for (let at = columns.length - 2; at >= 0; at -= 1) sortBy(columns[at], 'right');
  }

  const heightOf = (slot: Slot) => (slot.unit === null ? LANE_HEIGHT : NODE_HEIGHT);
  const heights = columns.map((list) => list.reduce((sum, slot) => sum + heightOf(slot), 0) + ROW_GAP * (list.length - 1));
  const inner = Math.max(...heights);
  columns.forEach((list, at) => {
    let y = PADDING + (inner - heights[at]) / 2;
    for (const slot of list) {
      slot.y = y;
      y += heightOf(slot) + ROW_GAP;
    }
  });

  const xOf = (at: number) => PADDING + at * (NODE_WIDTH + COLUMN_GAP);
  /** Lines of one unit leave and arrive at separate points, in the order of the units they go to. */
  const portOf = (slot: Slot, side: 'left' | 'right', neighbour: string) => {
    if (slot.unit === null) return slot.y + LANE_HEIGHT / 2;
    const near = [...slot[side]].sort((x, y) => (slots.get(x)?.y ?? 0) - (slots.get(y)?.y ?? 0));
    return slot.y + (NODE_HEIGHT * (near.indexOf(neighbour) + 1)) / (near.length + 1);
  };
  const links = straight.map((pair, index): Link<C> => {
    const route = routes[index].map((key) => slots.get(key)).filter((slot): slot is Slot => slot !== undefined);
    let path = '';
    let label = { x: 0, y: 0 };
    for (let step = 1; step < route.length; step += 1) {
      const [left, right] = [route[step - 1], route[step]];
      const start = { x: xOf(left.column) + NODE_WIDTH, y: portOf(left, 'right', right.key) };
      const end = { x: xOf(right.column), y: portOf(right, 'left', left.key) };
      const middle = (start.x + end.x) / 2;
      path += step === 1 ? `M ${start.x} ${start.y}` : ` L ${start.x} ${start.y}`;
      path += ` C ${middle} ${start.y}, ${middle} ${end.y}, ${end.x} ${end.y}`;
      if (step === 1) label = { x: middle, y: (start.y + end.y) / 2 };
    }
    return {
      key: `${pair.a}-${pair.b}`,
      from: pair.a,
      to: pair.b,
      connections: pair.connections,
      arrowAtFrom: pair.connections.some(({ target }) => target.id === pair.a),
      arrowAtTo: pair.connections.some(({ target }) => target.id === pair.b),
      path,
      label,
    };
  });
  // Two labels at the same height in one gap would cover each other.
  const placed: { x: number; y: number }[] = [];
  for (const { label } of [...links].sort((x, y) => x.label.y - y.label.y)) {
    const above = placed.filter((other) => other.x === label.x).map((other) => other.y);
    const lowest = above.length > 0 ? Math.max(...above) : -Infinity;
    if (label.y < lowest + LABEL_HEIGHT) label.y = lowest + LABEL_HEIGHT;
    placed.push(label);
  }
  return {
    nodes: ids.map((id) => {
      const slot = slots.get(String(id));
      return { id, x: xOf(slot?.column ?? 0), y: slot?.y ?? 0 };
    }),
    links,
    width: xOf(columns.length - 1) + NODE_WIDTH + PADDING,
    height: Math.max(inner + 2 * PADDING, ...placed.map(({ y }) => y + LABEL_HEIGHT)),
  };
}
