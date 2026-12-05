import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCablePath,
  computeDewPointC,
  displayedPue,
  evaluateAshraeStation,
  simulateDcimState,
  stationBaseLoad,
  traceTopologyCircuit,
} from './dcimSimulation.ts';
import type { RoomDcimTopology } from '../api/dcimTopologyApi.ts';
import type { FloorSpec, StationData } from '../types.ts';

const FLOOR: FloorSpec = {
  measured: true,
  floorWidth: 12,
  floorDepth: 10,
  rows: 2,
  cols: 4,
};

function makeStation(id: number, overrides: Partial<StationData> = {}): StationData {
  return {
    id,
    name: `Rack ${id}`,
    temperature: 23,
    humidity: 45,
    powerUsage: 6,
    status: 'ok',
    position: [-2 + id * 2, 0, 0],
    slotCode: `R0C${id}`,
    manufacturer: null,
    model: null,
    stationType: 'Server Rack',
    modelKind: 'rack',
    dimensions: [0.8, 2.0, 1.0],
    rotation: 0,
    benchCount: 0,
    benchCapacity: 0,
    capacity: {
      bench_capacity: 0,
      rack_units: 42,
      rack_units_used: 12,
      power_capacity_w: 12000,
      power_reserved_w: 0,
      power_installed_w: 6000,
      max_load_kg: 1000,
      load_installed_kg: 250,
      network_port_capacity: 48,
      installed_units: 6,
    },
    ...overrides,
  };
}

function makeTopology(): RoomDcimTopology {
  const ts = '2026-12-03T00:00:00Z';
  return {
    room_id: 1,
    can_edit: true,
    power_summary: {
      capacity_w: 20000,
      it_load_w: 12000,
      feed_a_load_w: 9000,
      feed_b_load_w: 3000,
      estimated_pue: 1.35,
      measured_pue: null,
      pue_basis: 'estimated',
      facility_power_w: null,
      metered_station_count: 0,
      redundant_station_count: 1,
      unfed_station_count: 0,
      spof_station_ids: [2],
    },
    thermal_summary: {
      cooling_capacity_w: 20000,
      heat_load_w: 12000,
      cooling_utilization_ratio: 0.6,
      ashrae_compliant_count: 2,
      ashrae_excursion_count: 0,
      avg_dew_point_c: 10.5,
      max_inlet_temp_c: 23,
    },
    nodes: [
      {
        id: 10,
        room_id: 1,
        code: 'PDU-A',
        name: 'PDU A',
        kind: { value: 'pdu', label: 'Floor PDU' },
        power_feed: { value: 'feed_a', label: 'Feed A' },
        position_x_mm: 1000,
        position_y_mm: 2000,
        elevation_mm: 0,
        width_mm: 800,
        depth_mm: 800,
        height_mm: 2000,
        orientation_degrees: 0,
        rated_power_w: 10000,
        rated_cooling_w: null,
        supply_air_temp_c: null,
        airflow_cfm: null,
        is_redundant: true,
        metadata: {},
        created_at: ts,
        updated_at: ts,
      },
      {
        id: 11,
        room_id: 1,
        code: 'PDU-B',
        name: 'PDU B',
        kind: { value: 'pdu', label: 'Floor PDU' },
        power_feed: { value: 'feed_b', label: 'Feed B' },
        position_x_mm: 11000,
        position_y_mm: 2000,
        elevation_mm: 0,
        width_mm: 800,
        depth_mm: 800,
        height_mm: 2000,
        orientation_degrees: 0,
        rated_power_w: 5000, // Deliberately undersized so failover overloads it!
        rated_cooling_w: null,
        supply_air_temp_c: null,
        airflow_cfm: null,
        is_redundant: true,
        metadata: {},
        created_at: ts,
        updated_at: ts,
      },
      {
        id: 20,
        room_id: 1,
        code: 'CRAC-1',
        name: 'CRAC 1',
        kind: { value: 'crac', label: 'CRAC cooling unit' },
        power_feed: { value: 'feed_a', label: 'Feed A' },
        position_x_mm: 1000,
        position_y_mm: 8000,
        elevation_mm: 0,
        width_mm: 1100,
        depth_mm: 900,
        height_mm: 2100,
        orientation_degrees: 90,
        rated_power_w: null,
        rated_cooling_w: 10000,
        supply_air_temp_c: '18.50',
        airflow_cfm: 6000,
        is_redundant: true,
        metadata: {},
        created_at: ts,
        updated_at: ts,
      },
      {
        id: 21,
        room_id: 1,
        code: 'CRAC-2',
        name: 'CRAC 2',
        kind: { value: 'crac', label: 'CRAC cooling unit' },
        power_feed: { value: 'feed_b', label: 'Feed B' },
        position_x_mm: 11000,
        position_y_mm: 8000,
        elevation_mm: 0,
        width_mm: 1100,
        depth_mm: 900,
        height_mm: 2100,
        orientation_degrees: 270,
        rated_power_w: null,
        rated_cooling_w: 10000,
        supply_air_temp_c: '18.50',
        airflow_cfm: 6000,
        is_redundant: true,
        metadata: {},
        created_at: ts,
        updated_at: ts,
      },
    ],
    links: [
      {
        id: 100,
        room_id: 1,
        label: 'A-1',
        link_type: { value: 'power', label: 'Power circuit' },
        power_feed: { value: 'feed_a', label: 'Feed A' },
        pathway: { value: 'overhead', label: 'Overhead ladder tray' },
        source_node_id: 10,
        source_station_id: null,
        target_node_id: null,
        target_station_id: 1,
        rated_capacity_w: 8000,
        bandwidth_gbps: null,
        source_port: 'A1',
        target_port: 'rPDU-A',
        waypoints_mm: [],
        created_at: ts,
        updated_at: ts,
      },
      {
        id: 101,
        room_id: 1,
        label: 'B-1',
        link_type: { value: 'power', label: 'Power circuit' },
        power_feed: { value: 'feed_b', label: 'Feed B' },
        pathway: { value: 'overhead', label: 'Overhead ladder tray' },
        source_node_id: 11,
        source_station_id: null,
        target_node_id: null,
        target_station_id: 1,
        rated_capacity_w: 8000,
        bandwidth_gbps: null,
        source_port: 'B1',
        target_port: 'rPDU-B',
        waypoints_mm: [],
        created_at: ts,
        updated_at: ts,
      },
      {
        id: 102,
        room_id: 1,
        label: 'A-2 (SPOF)',
        link_type: { value: 'power', label: 'Power circuit' },
        power_feed: { value: 'feed_a', label: 'Feed A' },
        pathway: { value: 'underfloor', label: 'Raised-floor plenum' },
        source_node_id: 10,
        source_station_id: null,
        target_node_id: null,
        target_station_id: 2,
        rated_capacity_w: 8000,
        bandwidth_gbps: null,
        source_port: 'A2',
        target_port: 'rPDU-A',
        waypoints_mm: [],
        created_at: ts,
        updated_at: ts,
      },
    ],
    containment_zones: [],
  };
}

describe('dcimSimulation engine', () => {
  it('computes ASHRAE TC 9.9 dew point and detects recommended, ESD, condensation, and thermal excursions', () => {
    const dp = computeDewPointC(25, 50);
    assert.ok(dp > 13.5 && dp < 14.2);

    const healthy = evaluateAshraeStation(makeStation(1, { temperature: 22, humidity: 45 }));
    assert.equal(healthy.status, 'recommended');
    assert.ok((healthy.exhaustTempC ?? 0) > 28);

    const dry = evaluateAshraeStation(makeStation(1, { temperature: 22, humidity: 5 }));
    assert.equal(dry.status, 'esd_risk');

    const humid = evaluateAshraeStation(makeStation(1, { temperature: 25, humidity: 78 }));
    assert.equal(humid.status, 'condensation_risk');

    const hot = evaluateAshraeStation(makeStation(1, { temperature: 24, humidity: 45 }), 6.5);
    assert.equal(hot.status, 'thermal_excursion');
  });

  it('simulates 2N failover load transfer, SPOF blackout, and breaker overload cascade when PDU-A trips', () => {
    const stations = [makeStation(1, { powerUsage: 6 }), makeStation(2, { powerUsage: 6 })];
    const topology = makeTopology();

    // Baseline nominal state: Rack 1 dual-fed (3 kW A + 3 kW B), Rack 2 single-fed SPOF (6 kW A).
    const baseline = simulateDcimState(topology, stations, new Set(), FLOOR);
    assert.equal(baseline.stationsById[1].failoverState, 'nominal');
    assert.equal(baseline.stationsById[2].failoverState, 'spof');
    assert.equal(baseline.feedALoadW, 9000);
    assert.equal(baseline.feedBLoadW, 3000);
    assert.deepEqual(baseline.overloadedNodeIds, []);

    // Trip PDU-A (id=10): Rack 2 loses power (blackout); Rack 1 fails over 6 kW onto PDU-B (rated 5 kW -> overload!).
    const tripped = simulateDcimState(topology, stations, new Set([10]), FLOOR);
    assert.deepEqual(tripped.blackoutStationIds, [2]);
    assert.deepEqual(tripped.failoverStationIds, [1]);
    assert.equal(tripped.feedALoadW, 0);
    assert.equal(tripped.feedBLoadW, 6000);
    assert.equal(tripped.nodesById[11].state, 'overloaded');
    assert.deepEqual(tripped.overloadedNodeIds, [11]);
    assert.equal(tripped.linksById[100].state, 'dead');
    assert.equal(tripped.linksById[101].state, 'failover');
  });

  it('predicts temperature rise and ASHRAE excursion when CRAC cooling fails', () => {
    const stations = [makeStation(1, { temperature: 24, powerUsage: 6 }), makeStation(2, { temperature: 24, powerUsage: 6 })];
    const topology = makeTopology();

    const cooled = simulateDcimState(topology, stations, new Set([20]), FLOOR);
    assert.equal(cooled.activeCoolingCapacityW, 10000);
    assert.equal(cooled.coolingDeficitW, 2000);
    assert.ok(cooled.stationsById[1].deltaTempC > 4);
    assert.ok((cooled.stationsById[1].simulatedTempC ?? 0) > 28);
    assert.ok(cooled.thermalExcursionStationIds.includes(1));
  });

  it('traces upstream and downstream circuit links and computes positive 3D cable run lengths', () => {
    const topology = makeTopology();
    const stations = [makeStation(1), makeStation(2)];
    const trace = traceTopologyCircuit('station:1', topology.links);
    assert.deepEqual([...trace.nodeIds].sort(), [10, 11]);
    assert.deepEqual([...trace.linkIds].sort(), [100, 101]);

    const nodeMap = new Map(topology.nodes.map((n) => [n.id, n]));
    const stationMap = new Map(stations.map((s) => [s.id, s]));
    const overhead = buildCablePath(topology.links[0], nodeMap, stationMap, FLOOR);
    const underfloor = buildCablePath(topology.links[2], nodeMap, stationMap, FLOOR);
    assert.ok(overhead.points.length >= 4);
    assert.ok(overhead.lengthM > 2);
    assert.ok(underfloor.lengthM > 2);
  });
});

describe('load sources and displayed PUE', () => {
  const base = {
    id: 1, name: 'R1', temperature: null, humidity: null, powerUsage: null, status: 'unknown', position: null,
    slotCode: null, manufacturer: null, model: null, stationType: null, modelKind: 'rack', dimensions: [1, 2, 1],
    rotation: 0, benchCount: null, benchCapacity: null,
  } as unknown as StationData;

  it('prefers a live reading, then allocated capacity, then a default', () => {
    assert.deepEqual(stationBaseLoad({ ...base, powerUsage: 2.5 }), { watts: 2500, source: 'measured' });
    const allocated = { ...base, capacity: { power_installed_w: 1200, power_reserved_w: 300 } } as unknown as StationData;
    assert.deepEqual(stationBaseLoad(allocated), { watts: 1500, source: 'allocated' });
    assert.deepEqual(stationBaseLoad(base), { watts: 3500, source: 'assumed' });
    assert.deepEqual(stationBaseLoad({ ...base, modelKind: 'table' }), { watts: 800, source: 'assumed' });
  });

  it('shows projected during a What-If failure, else measured, else estimated', () => {
    const summary = { estimated_pue: 1.52, measured_pue: 1.41 };
    const idle = { hasActiveFailures: false, projectedPue: 1.5, baselinePue: 1.5 };
    // The failure's change (+0.3 over the simulator's own baseline) is applied to the measured PUE.
    assert.deepEqual(displayedPue(summary, { hasActiveFailures: true, projectedPue: 1.8, baselinePue: 1.5 }), {
      value: 1.71,
      basis: 'projected',
    });
    // A blackout lowers the simulated IT load; the projection never goes below 1.
    assert.deepEqual(displayedPue({ estimated_pue: 1.05, measured_pue: null }, {
      hasActiveFailures: true, projectedPue: 1.2, baselinePue: 1.5,
    }), { value: 1, basis: 'projected' });
    assert.deepEqual(displayedPue(summary, idle), { value: 1.41, basis: 'measured' });
    assert.deepEqual(displayedPue({ estimated_pue: 1.52, measured_pue: null }, idle), { value: 1.52, basis: 'estimated' });
    assert.deepEqual(displayedPue(null, idle), { value: 1.5, basis: 'estimated' });
    assert.equal(displayedPue(null, null), null);
  });
});
