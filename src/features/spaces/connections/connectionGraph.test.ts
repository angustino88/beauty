import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NODE_HEIGHT, NODE_WIDTH, layoutConnections } from './connectionGraph.ts';

const wire = (id: number, source: number, target: number) => ({ id, source: { id: source }, target: { id: target } });
const [PC, DBG, ECU, PSU, SCOPE] = [1, 2, 3, 4, 5];
const at = (graph: ReturnType<typeof layoutConnections>, id: number) => {
  const node = graph.nodes.find((item) => item.id === id);
  assert.ok(node, `unit ${id} is drawn`);
  return node;
};

test('a chain reads from left to right, and a supply stands next to what it feeds', () => {
  const graph = layoutConnections([ECU, PC, PSU, DBG], [wire(1, PC, DBG), wire(2, DBG, ECU), wire(3, PSU, ECU)]);
  assert.ok(at(graph, PC).x < at(graph, DBG).x);
  assert.ok(at(graph, DBG).x < at(graph, ECU).x);
  assert.equal(at(graph, PSU).x, at(graph, DBG).x);
});

test('units never overlap and stay inside the picture', () => {
  const graph = layoutConnections([PC, DBG, ECU, PSU, SCOPE], [wire(1, PC, DBG), wire(2, DBG, ECU), wire(3, PSU, ECU), wire(4, PSU, DBG), wire(5, ECU, SCOPE), wire(6, PC, ECU)]);
  for (const a of graph.nodes) {
    assert.ok(a.x >= 0 && a.y >= 0 && a.x + NODE_WIDTH <= graph.width && a.y + NODE_HEIGHT <= graph.height);
    for (const b of graph.nodes) {
      if (a.id < b.id) assert.ok(a.x !== b.x || Math.abs(a.y - b.y) >= NODE_HEIGHT, `${a.id} and ${b.id} overlap`);
    }
  }
});

test('several connections between two units are one line, with an arrow at each end that receives', () => {
  const graph = layoutConnections([PC, DBG], [wire(1, PC, DBG), wire(2, PC, DBG), wire(3, DBG, PC)]);
  assert.equal(graph.links.length, 1);
  assert.equal(graph.links[0].connections.length, 3);
  assert.ok(graph.links[0].arrowAtFrom && graph.links[0].arrowAtTo);
});

test('a loop is drawn, with the arrow still at the unit that receives', () => {
  const graph = layoutConnections([PC, DBG, ECU], [wire(1, PC, DBG), wire(2, DBG, ECU), wire(3, ECU, PC)]);
  assert.equal(graph.nodes.length, 3);
  const back = graph.links.find((link) => link.connections[0].id === 3);
  assert.ok(back);
  assert.deepEqual([back.from, back.to, back.arrowAtFrom, back.arrowAtTo], [PC, ECU, true, false]);
});

test('labels in one gap do not cover each other', () => {
  const graph = layoutConnections([PC, DBG, ECU, PSU], [wire(1, PC, ECU), wire(2, DBG, ECU), wire(3, PSU, ECU)]);
  const heights = graph.links.map(({ label }) => label.y).sort((x, y) => x - y);
  heights.slice(1).forEach((y, index) => assert.ok(y - heights[index] >= 24));
});

test('units without a connection, and connections to unknown units, are left out', () => {
  assert.deepEqual(layoutConnections([PC, DBG], [wire(1, PC, 99)]).nodes, []);
  assert.deepEqual(layoutConnections([PC, DBG, ECU], [wire(1, PC, DBG)]).nodes.map(({ id }) => id), [PC, DBG]);
});
