import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  automaticBends,
  cableChanges,
  cableDraftPath,
  cablePayload,
  draftFromLink,
  newCableDraft,
  validateCableDraft,
  withLinkType,
} from './cableForm.ts';
import type { DcimInfrastructureNode, DcimTopologyLink } from '../api/dcimTopologyApi.ts';
import type { FloorSpec, StationData } from '../types.ts';

const FLOOR: FloorSpec = { measured: true, floorWidth: 12, floorDepth: 10, rows: 2, cols: 4 };

const NODE = {
  id: 10,
  code: 'PDU-A',
  position_x_mm: 1000,
  position_y_mm: 2000,
  elevation_mm: 0,
  height_mm: 2000,
} as DcimInfrastructureNode;

const RACK = { id: 7, name: 'Rack A01', position: [2, 0, 1.5], dimensions: [0.6, 2, 1.2] } as unknown as StationData;

function makeLink(overrides: Partial<DcimTopologyLink> = {}): DcimTopologyLink {
  return {
    id: 1,
    room_id: 1,
    label: 'A-01',
    link_type: { value: 'power', label: 'Power' },
    power_feed: { value: 'feed_a', label: 'Feed A' },
    pathway: { value: 'overhead', label: 'Overhead' },
    source_node_id: 10,
    source_station_id: null,
    target_node_id: null,
    target_station_id: 7,
    rated_capacity_w: 7200,
    bandwidth_gbps: null,
    source_port: 'TAP-A01',
    target_port: 'rPDU-A',
    waypoints_mm: [],
    created_at: '2026-12-03T00:00:00Z',
    updated_at: '2026-12-03T00:00:00Z',
    ...overrides,
  };
}

describe('cable form', () => {
  it('sends only the fields that changed', () => {
    const opened = draftFromLink(makeLink());
    assert.deepEqual(cableChanges(opened, opened), {});
    assert.deepEqual(cableChanges(opened, { ...opened, ratingKw: '11', targetPort: ' IN-2 ' }), {
      rated_capacity_w: 11000,
      target_port: 'IN-2',
    });
  });

  it('sends both keys of an end that moves from a rack to a node', () => {
    const opened = draftFromLink(makeLink());
    assert.deepEqual(cableChanges(opened, { ...opened, target: 'node:11' }), {
      target_node_id: 11,
      target_station_id: null,
    });
  });

  it('does not rewrite a stored speed, or a stored value that the form hides', () => {
    const fiber = draftFromLink(
      makeLink({ link_type: { value: 'fiber', label: 'Fiber' }, bandwidth_gbps: '100.00', rated_capacity_w: 50 }),
    );
    assert.equal(fiber.speedGbps, '100');
    assert.deepEqual(cableChanges(fiber, { ...fiber, label: 'F-1' }), { label: 'F-1' });
  });

  it('clears the power fields when a power cable becomes fiber', () => {
    const opened = draftFromLink(makeLink());
    assert.deepEqual(cableChanges(opened, withLinkType(opened, 'fiber')), {
      link_type: 'fiber',
      power_feed: 'none',
      rated_capacity_w: null,
      bandwidth_gbps: '100.00',
    });
  });

  it('changes the default speed with the type, but keeps a typed one', () => {
    const fiber = withLinkType(newCableDraft(), 'fiber');
    assert.equal(withLinkType(fiber, 'copper').speedGbps, '10');
    assert.equal(withLinkType({ ...fiber, speedGbps: '40' }, 'copper').speedGbps, '40');
  });

  it('reports what is missing or out of range', () => {
    assert.deepEqual(Object.keys(validateCableDraft(newCableDraft())), ['source', 'target']);
    const valid = draftFromLink(makeLink());
    assert.deepEqual(validateCableDraft(valid), {});
    assert.deepEqual(validateCableDraft({ ...valid, ratingKw: '' }), {});
    assert.ok(validateCableDraft({ ...valid, target: valid.source }).target);
    assert.ok(validateCableDraft({ ...valid, ratingKw: '0' }).ratingKw);
    assert.ok(validateCableDraft({ ...valid, linkType: 'copper', speedGbps: '0.001' }).speedGbps);
    assert.ok(validateCableDraft({ ...valid, bends: [{ x: '1', y: '', height: '2' }] }).bends);
    assert.ok(validateCableDraft({ ...valid, bends: [{ x: '1', y: '101', height: '2' }] }).bends);
  });

  it('starts a custom route from the automatic one', () => {
    const draft = draftFromLink(makeLink());
    const bends = automaticBends(draft, [NODE], [RACK], FLOOR);
    assert.equal(bends.length, 3);
    assert.deepEqual([bends[0].x, bends[0].y], ['1', '2']);
    assert.deepEqual([bends[2].x, bends[2].y], ['8', '6']);
    assert.ok(Number(bends[0].height) >= 2.65);

    const underfloor = automaticBends({ ...draft, pathway: 'underfloor' }, [NODE], [RACK], FLOOR);
    assert.equal(underfloor[0].height, '-0.24');
    assert.equal(automaticBends({ ...draft, pathway: 'direct' }, [NODE], [RACK], FLOOR).length, 1);
    assert.deepEqual(automaticBends(newCableDraft(), [NODE], [RACK], FLOOR), []);
  });

  it('sends bends as whole millimetres', () => {
    const draft = { ...draftFromLink(makeLink()), bends: [{ x: '1.2345', y: '2', height: '-0.24' }] };
    assert.deepEqual(cablePayload(draft).waypoints_mm, [[1235, 2000, -240]]);
  });

  it('previews the route with the bends typed so far', () => {
    const draft = { ...draftFromLink(makeLink()), bends: [{ x: '3', y: '4', height: '2.5' }, { x: '5', y: '', height: '2.5' }] };
    const { points, lengthM } = cableDraftPath(draft, [NODE], [RACK], FLOOR);
    assert.equal(points.length, 3);
    assert.ok(lengthM > 0);
    assert.deepEqual(cableDraftPath(newCableDraft(), [NODE], [RACK], FLOOR).points, []);
  });
});
