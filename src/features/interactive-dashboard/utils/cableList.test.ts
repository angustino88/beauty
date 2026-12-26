import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cableEnds, cableStatus, isHighLoad, matchesCableFeed, searchCables } from './cableList.ts';
import { feedCablePayload, feedSources } from './feedPair.ts';
import type { DcimInfrastructureNode, DcimTopologyLink } from '../api/dcimTopologyApi.ts';
import type { StationData } from '../types.ts';
import type { SimulatedLinkState } from './dcimSimulation.ts';

const choice = <T extends string>(value: T, label: string = value) => ({ value, label });

const link = (overrides: Partial<DcimTopologyLink> = {}) =>
  ({
    id: 1,
    label: 'A-01',
    link_type: choice('power', 'Power'),
    power_feed: choice('feed_a', 'Feed A'),
    source_node_id: 10,
    source_station_id: null,
    target_node_id: null,
    target_station_id: 7,
    rated_capacity_w: 7200,
    bandwidth_gbps: null,
    source_port: 'BKR-A01',
    target_port: 'IN-A',
    ...overrides,
  }) as DcimTopologyLink;

const sim = (loadW: number, ratedW: number | null, state: SimulatedLinkState['state'] = 'active') =>
  ({ state, loadW, utilization: ratedW ? loadW / ratedW : null }) as SimulatedLinkState;

const node = (id: number, code: string, kind: string, feed: string) =>
  ({ id, code, kind: choice(kind), power_feed: choice(feed) }) as DcimInfrastructureNode;

const RACK = { id: 7, name: 'Rack A01' } as StationData;

describe('cable list', () => {
  it('names both ends, also of a rack that is not placed', () => {
    const nodes = [node(10, 'PDU-A', 'pdu', 'feed_a')];
    assert.equal(cableEnds(link(), nodes, [RACK]), 'PDU-A → Rack A01');
    assert.equal(cableEnds(link({ target_station_id: 99 }), nodes, [RACK]), 'PDU-A → Station #99');
  });

  it('finds cables by label, end, port, type or feed, in any order', () => {
    const nodes = [node(10, 'PDU-A', 'pdu', 'feed_a')];
    const racks = [RACK, { id: 8, name: 'Rack B01' } as StationData];
    const links = [link(), link({ id: 2, label: 'A-02', target_station_id: 8, source_port: 'BKR-A02' })];
    const find = (query: string) => [...searchCables(links, nodes, racks, query)];
    for (const query of ['', ' ', 'power', 'in-a', 'feed a pdu-a']) assert.deepEqual(find(query), [1, 2], query);
    for (const query of ['a-01', 'Rack A01', 'bkr-a01', '  A01  rack ']) assert.deepEqual(find(query), [1], query);
    // The "b" also occurs in the port BKR-A01 of the first cable.
    assert.deepEqual(find('rack b'), [2]);
    assert.deepEqual(find('rack c01'), []);
  });

  it('filters power cables by feed, and never counts a fiber as an unassigned feed', () => {
    assert.ok(matchesCableFeed(link(), 'feed_a'));
    assert.ok(!matchesCableFeed(link(), 'feed_b'));
    const fiber = link({ link_type: choice('fiber', 'Fiber'), power_feed: choice('none', 'None') });
    assert.ok(matchesCableFeed(fiber, 'all'));
    assert.ok(!matchesCableFeed(fiber, 'none'));
  });

  it('shows the load against the rating and warns above 80%', () => {
    assert.deepEqual(cableStatus(link(), sim(3600, 7200)), { text: '3.6 / 7.2 kW · 50%', tone: 'active' });
    assert.deepEqual(cableStatus(link(), sim(5832, 7200)), { text: '5.8 / 7.2 kW · 81%', tone: 'warning' });
    assert.equal(cableStatus(link(), sim(8000, 7200, 'overloaded')).tone, 'overloaded');
    assert.deepEqual(cableStatus(link({ rated_capacity_w: null }), sim(1600, null)), {
      text: '1.6 kW · no rating',
      tone: 'active',
    });
    assert.equal(isHighLoad(sim(5760, 7200)), false);
    assert.equal(isHighLoad(undefined), false);
  });

  it('shows the speed of a network cable', () => {
    const fiber = link({ link_type: choice('fiber', 'Fiber'), bandwidth_gbps: '100.00' });
    assert.equal(cableStatus(fiber, sim(0, null)).text, '100G');
  });
});

describe('feed pair', () => {
  const nodes = [
    node(1, 'UPS-A', 'ups', 'feed_a'),
    node(2, 'PDU-A', 'pdu', 'feed_a'),
    node(3, 'BUS-A', 'busway', 'feed_a'),
    node(4, 'BUS-B', 'busway', 'feed_b'),
    node(5, 'CRAC-1', 'crac', 'feed_a'),
    node(6, 'PDU-X', 'pdu', 'none'),
  ];
  const codes = (list: DcimInfrastructureNode[]) => list.map((item) => item.code);

  it('offers power equipment of the same bus only, a busway first', () => {
    assert.deepEqual(codes(feedSources('feed_a', nodes, [])), ['BUS-A', 'PDU-A', 'PDU-X', 'UPS-A']);
    assert.deepEqual(codes(feedSources('feed_b', nodes, [])), ['BUS-B', 'PDU-X']);
  });

  it('puts what already feeds the racks first', () => {
    assert.equal(feedSources('feed_a', nodes, [link({ source_node_id: 2 })])[0].code, 'PDU-A');
  });

  it('builds one cable per bus', () => {
    const body = feedCablePayload({
      bus: 'feed_b', sourceNodeId: 4, station: { id: 7, name: 'Rack A01' }, pathway: 'overhead', ratedW: 8000, sourcePort: ' BKR-B01 ',
    });
    assert.equal(body.label, 'B → Rack A01');
    assert.deepEqual(
      [body.power_feed, body.source_node_id, body.target_station_id, body.rated_capacity_w, body.source_port],
      ['feed_b', 4, 7, 8000, 'BKR-B01'],
    );
  });
});
