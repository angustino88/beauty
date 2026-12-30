import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NODE_WIDTH, layoutConnections } from './connectionGraph.ts';

const wire = (id: number, source: number, target: number) => ({ id, source: { id: source }, target: { id: target } });
const [PC, DBG, ECU, PSU, SCOPE] = [1, 2, 3, 4, 5];
type Graph = ReturnType<typeof layoutConnections>;
const at = (graph: Graph, id: number) => {
  const node = graph.nodes.find((item) => item.id === id);
  assert.ok(node, `unit ${id} is drawn`);
  return node;
};
/** The corners of a path, with the curve of each turn left out. */
const cornersOf = (path: string) => [...path.matchAll(/(?:^M|Q|L(?=[^LQ]*$)) (-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => ({ x: Number(x), y: Number(y) }));

const BUSY = layoutConnections([PC, DBG, ECU, PSU, SCOPE], [wire(1, PC, DBG), wire(2, DBG, ECU), wire(3, PSU, ECU), wire(4, PSU, DBG), wire(5, ECU, SCOPE), wire(6, PC, ECU), wire(7, PC, SCOPE)]);

test('a chain reads from left to right, and a supply stands next to what it feeds', () => {
  const graph = layoutConnections([ECU, PC, PSU, DBG], [wire(1, PC, DBG), wire(2, DBG, ECU), wire(3, PSU, ECU)]);
  assert.ok(at(graph, PC).x < at(graph, DBG).x);
  assert.ok(at(graph, DBG).x < at(graph, ECU).x);
  assert.equal(at(graph, PSU).x, at(graph, DBG).x);
});

test('a simple chain is one straight line', () => {
  const graph = layoutConnections([PC, DBG, ECU], [wire(1, PC, DBG), wire(2, DBG, ECU)]);
  for (const { path } of graph.wires) assert.ok(!path.includes('Q'), path);
  assert.equal(new Set(graph.wires.map(({ start }) => start.y)).size, 1);
});

test('units never overlap and stay inside the picture', () => {
  for (const a of BUSY.nodes) {
    assert.ok(a.x >= 0 && a.y >= 0 && a.x + NODE_WIDTH <= BUSY.width && a.y + a.height <= BUSY.height);
    for (const b of BUSY.nodes) {
      if (a.id < b.id) assert.ok(a.x !== b.x || a.y + a.height <= b.y || b.y + b.height <= a.y, `${a.id} and ${b.id} overlap`);
    }
  }
});

test('lines turn at right angles, never run through a unit, and never on top of each other', () => {
  const stretches = BUSY.wires.flatMap(({ connection, path }) => {
    const corners = cornersOf(path);
    return corners.slice(1).map((end, index) => ({ wire: connection.id, a: corners[index], b: end }));
  });
  for (const { a, b } of stretches) {
    assert.ok(a.x === b.x || a.y === b.y, 'right angles');
    for (const node of BUSY.nodes) {
      const [left, right, top, bottom] = [Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.y, b.y), Math.max(a.y, b.y)];
      assert.ok(right <= node.x || left >= node.x + NODE_WIDTH || bottom <= node.y || top >= node.y + node.height, `line passes unit ${node.id}`);
    }
  }
  const upright = stretches.filter(({ a, b }) => a.x === b.x && a.y !== b.y);
  for (const one of upright) for (const two of upright) {
    if (one.wire >= two.wire || one.a.x !== two.a.x) continue;
    const apart = Math.max(one.a.y, one.b.y) <= Math.min(two.a.y, two.b.y) || Math.max(two.a.y, two.b.y) <= Math.min(one.a.y, one.b.y);
    assert.ok(apart, `lines ${one.wire} and ${two.wire} share a track`);
  }
});

test('every connection has its own line, from a pin of the source to a pin of the target', () => {
  const graph = layoutConnections([PC, DBG], [wire(1, PC, DBG), wire(2, PC, DBG), wire(3, DBG, PC)]);
  assert.equal(graph.wires.length, 3);
  for (const { connection, start, end } of graph.wires) {
    for (const [id, point, isSource] of [[connection.source.id, start, true], [connection.target.id, end, false]] as const) {
      const node = at(graph, id);
      const pin = node.pins.find((item) => item.connection.id === connection.id);
      assert.ok(pin);
      assert.equal(pin.isSource, isSource);
      assert.deepEqual(point, { x: node.x + (pin.side === 'right' ? NODE_WIDTH : 0), y: node.y + pin.y });
    }
  }
  assert.deepEqual(graph.wires.map(({ direction }) => direction), [1, 1, -1]);
});

test('a loop is drawn, and its last line runs back', () => {
  const graph = layoutConnections([PC, DBG, ECU], [wire(1, PC, DBG), wire(2, DBG, ECU), wire(3, ECU, PC)]);
  assert.equal(graph.nodes.length, 3);
  assert.equal(graph.wires.find(({ connection }) => connection.id === 3)?.direction, -1);
});

test('units without a connection are left out, or fill up the columns when asked for', () => {
  assert.deepEqual(layoutConnections([PC, DBG], [wire(1, PC, 99)]).nodes, []);
  assert.deepEqual(layoutConnections([PC, DBG, ECU], [wire(1, PC, DBG)]).nodes.map(({ id }) => id), [PC, DBG]);
  const all = layoutConnections([PC, DBG, ECU], [], true);
  assert.equal(all.nodes.length, 3);
  assert.equal(new Set(all.nodes.map(({ x }) => x)).size, 3);
});
