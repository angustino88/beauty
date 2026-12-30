import type {
  AshraeClass,
  DcimInfrastructureNode,
  DcimNodeKind,
  DcimTopologyLink,
  RoomDcimTopology,
} from '../api/dcimTopologyApi.ts';
import type { FloorSpec, StationData } from '../types.ts';

export const SCENE_FLOOR_Y = -1.4;

/** Node kinds that remove heat: room units (CRAC, CRAH) and close-coupled coolers (in-row, rear-door). */
export const COOLING_NODE_KINDS: readonly DcimNodeKind[] = ['crac', 'crah', 'in_row_cooler', 'rear_door_hx'];

export function isCoolingKind(kind: DcimNodeKind): boolean {
  return COOLING_NODE_KINDS.includes(kind);
}
export const SCENE_FLOOR_Z_OFFSET = 0.5;
const OVERHEAD_DEFAULT_ELEVATION_M = 2.65;
const UNDERFLOOR_PLENUM_Y = SCENE_FLOOR_Y - 0.24;

export type AshraeComplianceStatus =
  | 'recommended'
  | 'allowable'
  | 'esd_risk'
  | 'condensation_risk'
  | 'thermal_excursion'
  | 'unknown';

export interface AshraeEvaluation {
  status: AshraeComplianceStatus;
  inletTempC: number | null;
  exhaustTempC: number | null;
  dewPointC: number | null;
  humidityPercent: number | null;
  reason: string;
}

export type NodeOperationalState = 'healthy' | 'warning' | 'overloaded' | 'failed' | 'deenergized';
export type StationFailoverState = 'nominal' | 'spof' | 'failover' | 'blackout' | 'unfed';

export interface SimulatedNodeState {
  node: DcimInfrastructureNode;
  state: NodeOperationalState;
  loadW: number;
  ratedW: number | null;
  utilization: number | null;
  isFailed: boolean;
}

export interface SimulatedLinkState {
  link: DcimTopologyLink;
  state: 'active' | 'failover' | 'overloaded' | 'dead';
  loadW: number;
  utilization: number | null;
  points: [number, number, number][];
  lengthM: number;
}

/** Where a station's load comes from: a live reading, its allocated capacity, or a default guess. */
export type StationLoadSource = 'measured' | 'allocated' | 'assumed';

export interface SimulatedStationState {
  stationId: number;
  loadSource: StationLoadSource;
  activeFeeds: ('feed_a' | 'feed_b')[];
  configuredFeeds: ('feed_a' | 'feed_b')[];
  failoverState: StationFailoverState;
  baseLoadW: number;
  simulatedTempC: number | null;
  deltaTempC: number;
  ashrae: AshraeEvaluation;
}

export interface DcimSimulationResult {
  nodesById: Record<number, SimulatedNodeState>;
  linksById: Record<number, SimulatedLinkState>;
  stationsById: Record<number, SimulatedStationState>;
  blackoutStationIds: number[];
  failoverStationIds: number[];
  spofStationIds: number[];
  overloadedNodeIds: number[];
  thermalExcursionStationIds: number[];
  /** Stations whose load is not measured (allocated capacity or a default), so results there are estimates. */
  estimatedLoadStationIds: number[];
  feedALoadW: number;
  feedBLoadW: number;
  totalItLoadW: number;
  activeCoolingCapacityW: number;
  coolingDeficitW: number;
  projectedPue: number | null;
  /** The same formula with nothing failed, so a projection can be applied as a change to a measured PUE. */
  baselinePue: number | null;
  hasActiveFailures: boolean;
}

const ASHRAE_LIMITS: Record<AshraeClass, { minC: number; maxC: number; maxRh: number; maxDp: number }> = {
  recommended: { minC: 18, maxC: 27, maxRh: 60, maxDp: 15 },
  h1: { minC: 18, maxC: 22, maxRh: 60, maxDp: 15 },
  a1: { minC: 15, maxC: 32, maxRh: 80, maxDp: 17 },
  a2: { minC: 10, maxC: 35, maxRh: 80, maxDp: 21 },
  a3: { minC: 5, maxC: 40, maxRh: 85, maxDp: 24 },
  a4: { minC: 5, maxC: 45, maxRh: 90, maxDp: 24 },
};

/** Magnus-Tetens dew point formula in °C. */
export function computeDewPointC(tempC: number, rhPercent: number): number {
  const rh = Math.max(1, Math.min(100, rhPercent));
  const a = 17.625;
  const b = 243.04;
  const alpha = Math.log(rh / 100) + (a * tempC) / (b + tempC);
  return Math.round(((b * alpha) / (a - alpha)) * 100) / 100;
}

/** Evaluate ASHRAE TC 9.9 (5th Ed.) compliance for a station including optional simulated ΔT. */
export function evaluateAshraeStation(
  station: StationData,
  deltaTempC = 0,
  ashraeClass: AshraeClass = 'recommended',
): AshraeEvaluation {
  const baseTemp = station.temperature;
  const inletTempC = baseTemp != null ? Math.round((baseTemp + deltaTempC) * 10) / 10 : null;
  const rh = station.humidity;
  if (inletTempC == null) {
    return {
      status: 'unknown',
      inletTempC: null,
      exhaustTempC: null,
      dewPointC: null,
      humidityPercent: rh,
      reason: 'No inlet temperature telemetry',
    };
  }
  const loadKw =
    station.powerUsage ??
    (((station.capacity?.power_installed_w ?? 0) + (station.capacity?.power_reserved_w ?? 0)) / 1000 || 2.0);
  // Typical air-cooled IT rack ΔT across chassis scales ~8–18 °C by kW density.
  const rackDeltaT = Math.min(20, Math.max(6, 5.5 + loadKw * 1.15));
  const exhaustTempC = Math.round((inletTempC + rackDeltaT) * 10) / 10;
  const dewPointC = rh != null ? computeDewPointC(inletTempC, rh) : null;

  const target = ASHRAE_LIMITS[ashraeClass];
  const rec = ASHRAE_LIMITS.recommended;

  if (inletTempC > target.maxC) {
    return {
      status: 'thermal_excursion',
      inletTempC,
      exhaustTempC,
      dewPointC,
      humidityPercent: rh,
      reason: `Inlet ${inletTempC.toFixed(1)} °C exceeds ${ashraeClass.toUpperCase()} ceiling (${target.maxC} °C)`,
    };
  }
  if (inletTempC < target.minC) {
    return {
      status: 'thermal_excursion',
      inletTempC,
      exhaustTempC,
      dewPointC,
      humidityPercent: rh,
      reason: `Inlet ${inletTempC.toFixed(1)} °C below ${ashraeClass.toUpperCase()} floor (${target.minC} °C)`,
    };
  }
  if (dewPointC != null && rh != null) {
    if (dewPointC < -9 || rh < 8) {
      return {
        status: 'esd_risk',
        inletTempC,
        exhaustTempC,
        dewPointC,
        humidityPercent: rh,
        reason: `Low moisture (DP ${dewPointC.toFixed(1)} °C / ${Math.round(rh)}% RH) — ESD risk`,
      };
    }
    if (dewPointC > target.maxDp || rh > target.maxRh) {
      return {
        status: 'condensation_risk',
        inletTempC,
        exhaustTempC,
        dewPointC,
        humidityPercent: rh,
        reason: `High moisture (DP ${dewPointC.toFixed(1)} °C / ${Math.round(rh)}% RH) — condensation risk`,
      };
    }
  }
  if (inletTempC >= rec.minC && inletTempC <= rec.maxC && (rh == null || rh <= rec.maxRh)) {
    return {
      status: 'recommended',
      inletTempC,
      exhaustTempC,
      dewPointC,
      humidityPercent: rh,
      reason: 'Within ASHRAE TC 9.9 recommended envelope (18–27 °C)',
    };
  }
  return {
    status: 'allowable',
    inletTempC,
    exhaustTempC,
    dewPointC,
    humidityPercent: rh,
    reason: `Within ASHRAE ${ashraeClass.toUpperCase()} allowable band`,
  };
}

/** Convert room millimetre coordinates (origin = back-left corner) into 3D scene metres. */
export function roomMmToScene(
  xMm: number,
  yMm: number,
  elevationMm: number,
  floor: FloorSpec,
): [number, number, number] {
  return [
    -floor.floorWidth / 2 + xMm / 1000,
    SCENE_FLOOR_Y + elevationMm / 1000,
    SCENE_FLOOR_Z_OFFSET - floor.floorDepth / 2 + yMm / 1000,
  ];
}

/** Convert a 3D scene point back to room millimetres (origin = back-left corner). */
export function sceneToRoomMm(x: number, z: number, floor: FloorSpec): [number, number] {
  return [
    Math.round((x + floor.floorWidth / 2) * 1000),
    Math.round((z - SCENE_FLOOR_Z_OFFSET + floor.floorDepth / 2) * 1000),
  ];
}

function endpointAnchor(
  nodeId: number | null,
  stationId: number | null,
  nodesById: Map<number, DcimInfrastructureNode>,
  stationsById: Map<number, StationData>,
  floor: FloorSpec,
  pathway: string,
): [number, number, number] | null {
  if (nodeId != null) {
    const node = nodesById.get(nodeId);
    if (!node) return null;
    const base = roomMmToScene(node.position_x_mm, node.position_y_mm, node.elevation_mm, floor);
    const heightM = node.height_mm / 1000;
    const y =
      node.elevation_mm > 1500
        ? base[1] + heightM * 0.5
        : pathway === 'underfloor'
          ? base[1] + 0.12
          : base[1] + Math.min(heightM, 2.05);
    return [base[0], y, base[2]];
  }
  if (stationId != null) {
    const st = stationsById.get(stationId);
    if (!st?.position) return null;
    const [, h] = st.dimensions;
    const y = pathway === 'underfloor' ? SCENE_FLOOR_Y + 0.1 : SCENE_FLOOR_Y + Math.max(0.75, h);
    return [st.position[0], y, st.position[2]];
  }
  return null;
}

/** Build a clean 3D orthogonal + vertical-riser cable path and compute its total run length in metres. */
export function buildCablePath(
  link: Omit<DcimTopologyLink, 'id' | 'room_id' | 'label' | 'rated_capacity_w' | 'bandwidth_gbps' | 'source_port' | 'target_port' | 'created_at' | 'updated_at'>,
  nodesById: Map<number, DcimInfrastructureNode>,
  stationsById: Map<number, StationData>,
  floor: FloorSpec,
): { points: [number, number, number][]; lengthM: number } {
  const pathway = link.pathway.value;
  const start = endpointAnchor(link.source_node_id, link.source_station_id, nodesById, stationsById, floor, pathway);
  const end = endpointAnchor(link.target_node_id, link.target_station_id, nodesById, stationsById, floor, pathway);
  if (!start || !end) return { points: [], lengthM: 0 };

  const pts: [number, number, number][] = [start];

  if (link.waypoints_mm && link.waypoints_mm.length > 0) {
    for (const [wx, wy, wz] of link.waypoints_mm) {
      pts.push(roomMmToScene(wx, wy, wz, floor));
    }
  } else if (pathway === 'overhead') {
    const feedOffset = link.power_feed.value === 'feed_a' ? 0.08 : link.power_feed.value === 'feed_b' ? -0.08 : 0;
    const typeLift = link.link_type.value === 'fiber' ? 0.22 : link.link_type.value === 'copper' ? 0.16 : 0;
    const trayY = Math.max(start[1], end[1], SCENE_FLOOR_Y + OVERHEAD_DEFAULT_ELEVATION_M) + typeLift;
    pts.push([start[0], trayY, start[2]]);
    pts.push([end[0], trayY, start[2] + feedOffset]);
    pts.push([end[0], trayY, end[2]]);
  } else if (pathway === 'underfloor') {
    const plenumY = UNDERFLOOR_PLENUM_Y;
    pts.push([start[0], plenumY, start[2]]);
    pts.push([start[0], plenumY, end[2]]);
    pts.push([end[0], plenumY, end[2]]);
  }
  pts.push(end);

  // Deduplicate consecutive identical points and compute Euclidean length.
  const cleaned: [number, number, number][] = [];
  let lengthM = 0;
  for (const pt of pts) {
    const prev = cleaned[cleaned.length - 1];
    if (prev) {
      const dist = Math.hypot(pt[0] - prev[0], pt[1] - prev[1], pt[2] - prev[2]);
      if (dist < 1e-4) continue;
      lengthM += dist;
    }
    cleaned.push(pt);
  }
  return { points: cleaned, lengthM: Math.round(lengthM * 100) / 100 };
}

/** The trace of one cable: itself and what it connects. */
export function traceCable(link: DcimTopologyLink) {
  const present = (...ids: (number | null)[]) => new Set(ids.filter((id) => id != null));
  return {
    nodeIds: present(link.source_node_id, link.target_node_id),
    stationIds: present(link.source_station_id, link.target_station_id),
    linkIds: new Set([link.id]),
  };
}

/** BFS upstream + downstream traceroute from a focus entity ("node:<id>" or "station:<id>"). */
export function traceTopologyCircuit(
  focusKey: string | null,
  links: DcimTopologyLink[],
): { nodeIds: Set<number>; stationIds: Set<number>; linkIds: Set<number> } {
  const nodeIds = new Set<number>();
  const stationIds = new Set<number>();
  const linkIds = new Set<number>();
  if (!focusKey) return { nodeIds, stationIds, linkIds };

  const linkEndpoints = (link: DcimTopologyLink): [string | null, string | null] => [
    link.source_node_id != null
      ? `node:${link.source_node_id}`
      : link.source_station_id != null
        ? `station:${link.source_station_id}`
        : null,
    link.target_node_id != null
      ? `node:${link.target_node_id}`
      : link.target_station_id != null
        ? `station:${link.target_station_id}`
        : null,
  ];

  const markEntity = (key: string) => {
    if (key.startsWith('node:')) nodeIds.add(Number(key.slice(5)));
    else if (key.startsWith('station:')) stationIds.add(Number(key.slice(8)));
  };

  // Traverse upstream (reverse) and downstream (forward) separately so we trace true circuits without flooding the entire graph via shared hubs in reverse.
  const walk = (direction: 'up' | 'down') => {
    const visited = new Set<string>([focusKey]);
    const queue = [focusKey];
    markEntity(focusKey);
    while (queue.length) {
      const cur = queue.shift()!;
      for (const link of links) {
        const [src, dst] = linkEndpoints(link);
        if (!src || !dst) continue;
        if (direction === 'up' && dst === cur) {
          linkIds.add(link.id);
          if (!visited.has(src)) {
            visited.add(src);
            markEntity(src);
            queue.push(src);
          }
        } else if (direction === 'down' && src === cur) {
          linkIds.add(link.id);
          if (!visited.has(dst)) {
            visited.add(dst);
            markEntity(dst);
            queue.push(dst);
          }
        }
      }
    }
  };

  walk('up');
  walk('down');
  return { nodeIds, stationIds, linkIds };
}

/** Default loads for a station with neither a reading nor allocated capacity. */
const ASSUMED_RACK_LOAD_W = 3500;
const ASSUMED_STATION_LOAD_W = 800;

export function stationBaseLoad(station: StationData): { watts: number; source: StationLoadSource } {
  if (station.powerUsage != null && station.powerUsage > 0) return { watts: station.powerUsage * 1000, source: 'measured' };
  const allocated = (station.capacity?.power_installed_w ?? 0) + (station.capacity?.power_reserved_w ?? 0);
  if (allocated > 0) return { watts: allocated, source: 'allocated' };
  return { watts: station.modelKind === 'rack' ? ASSUMED_RACK_LOAD_W : ASSUMED_STATION_LOAD_W, source: 'assumed' };
}

/**
 * Full real-time + What-If DCIM Digital Twin physics & topology solver:
 * - Propagates electrical energization from UPS/PDU/Busway down to stations excluding `failedNodeIds`
 * - Shifts 2N dual-fed station load to the surviving bus during single-feed failure
 * - Flags blackouts (single-fed loss), overloaded breakers/PDUs (>100%), and SPOFs
 * - Predicts per-station ΔT thermal rise when one or more CRAC/CRAH cooling units fail
 */
export function simulateDcimState(
  topology: RoomDcimTopology | null | undefined,
  stations: StationData[],
  failedNodeIds: ReadonlySet<number>,
  floor: FloorSpec,
): DcimSimulationResult {
  const nodes = topology?.nodes ?? [];
  const links = topology?.links ?? [];
  const zones = topology?.containment_zones ?? [];
  const nodeMap = new Map<number, DcimInfrastructureNode>(nodes.map((n) => [n.id, n]));
  const stationMap = new Map<number, StationData>(stations.map((s) => [s.id, s]));

  // 1. Energization BFS across power nodes (roots = power nodes with no incoming power link).
  const powerLinks = links.filter((l) => l.link_type.value === 'power');
  const incomingPowerCount = new Map<number, number>();
  const outgoingPowerByNode = new Map<number, DcimTopologyLink[]>();
  for (const link of powerLinks) {
    if (link.target_node_id != null) {
      incomingPowerCount.set(link.target_node_id, (incomingPowerCount.get(link.target_node_id) ?? 0) + 1);
    }
    if (link.source_node_id != null) {
      const list = outgoingPowerByNode.get(link.source_node_id) ?? [];
      list.push(link);
      outgoingPowerByNode.set(link.source_node_id, list);
    }
  }

  const energizedNodes = new Set<number>();
  const queue: number[] = [];
  for (const node of nodes) {
    const isPowerKind = node.kind.value === 'ups' || node.kind.value === 'pdu' || node.kind.value === 'busway';
    if (!isPowerKind || failedNodeIds.has(node.id)) continue;
    if ((incomingPowerCount.get(node.id) ?? 0) === 0) {
      energizedNodes.add(node.id);
      queue.push(node.id);
    }
  }
  while (queue.length) {
    const curId = queue.shift()!;
    for (const link of outgoingPowerByNode.get(curId) ?? []) {
      if (link.target_node_id != null && !failedNodeIds.has(link.target_node_id) && !energizedNodes.has(link.target_node_id)) {
        energizedNodes.add(link.target_node_id);
        queue.push(link.target_node_id);
      }
    }
  }

  // 2. Per-station configured vs active A/B feeds & load allocation.
  const stationPowerLinks = new Map<number, DcimTopologyLink[]>();
  for (const link of powerLinks) {
    if (link.target_station_id != null) {
      const list = stationPowerLinks.get(link.target_station_id) ?? [];
      list.push(link);
      stationPowerLinks.set(link.target_station_id, list);
    }
  }

  const linkLoadW = new Map<number, number>();
  const nodeLoadW = new Map<number, number>();
  const stationDraft = new Map<
    number,
    {
      configuredFeeds: ('feed_a' | 'feed_b')[];
      activeFeeds: ('feed_a' | 'feed_b')[];
      failoverState: StationFailoverState;
      baseLoadW: number;
      loadSource: StationLoadSource;
    }
  >();

  let feedALoadW = 0;
  let feedBLoadW = 0;
  let totalItLoadW = 0;
  const blackoutStationIds: number[] = [];
  const failoverStationIds: number[] = [];
  const spofStationIds: number[] = [];

  const estimatedLoadStationIds: number[] = [];
  for (const station of stations) {
    const { watts: load, source: loadSource } = stationBaseLoad(station);
    if (loadSource !== 'measured') estimatedLoadStationIds.push(station.id);
    totalItLoadW += load;
    const incoming = stationPowerLinks.get(station.id) ?? [];
    const configuredSet = new Set<'feed_a' | 'feed_b'>();
    const activeLinks: DcimTopologyLink[] = [];
    const activeSet = new Set<'feed_a' | 'feed_b'>();

    for (const link of incoming) {
      const srcNode = link.source_node_id != null ? nodeMap.get(link.source_node_id) : null;
      const bus = link.power_feed.value !== 'none' ? link.power_feed.value : srcNode?.power_feed.value ?? 'feed_a';
      const buses: ('feed_a' | 'feed_b')[] =
        bus === 'dual' ? ['feed_a', 'feed_b'] : bus === 'feed_b' ? ['feed_b'] : ['feed_a'];
      buses.forEach((b) => configuredSet.add(b));
      const isEnergized = link.source_node_id != null && energizedNodes.has(link.source_node_id);
      if (isEnergized) {
        activeLinks.push(link);
        buses.forEach((b) => activeSet.add(b));
      }
    }

    const configuredFeeds = [...configuredSet].sort() as ('feed_a' | 'feed_b')[];
    const activeFeeds = [...activeSet].sort() as ('feed_a' | 'feed_b')[];

    let failoverState: StationFailoverState = 'nominal';
    if (configuredFeeds.length === 0) {
      failoverState = 'unfed';
    } else if (activeFeeds.length === 0) {
      failoverState = 'blackout';
      blackoutStationIds.push(station.id);
    } else if (configuredFeeds.length === 1) {
      failoverState = 'spof';
      spofStationIds.push(station.id);
    } else if (activeFeeds.length < configuredFeeds.length) {
      failoverState = 'failover';
      failoverStationIds.push(station.id);
    }

    if (activeLinks.length > 0) {
      const share = load / activeLinks.length;
      for (const link of activeLinks) {
        linkLoadW.set(link.id, (linkLoadW.get(link.id) ?? 0) + share);
        const srcNode = link.source_node_id != null ? nodeMap.get(link.source_node_id) : null;
        const bus = link.power_feed.value !== 'none' ? link.power_feed.value : srcNode?.power_feed.value ?? 'feed_a';
        if (bus === 'feed_b') feedBLoadW += share;
        else if (bus === 'dual') {
          feedALoadW += share * 0.5;
          feedBLoadW += share * 0.5;
        } else feedALoadW += share;
      }
    }

    stationDraft.set(station.id, { configuredFeeds, activeFeeds, failoverState, baseLoadW: load, loadSource });
  }

  // 3. Roll loads upstream along active power links (station → busway → PDU → UPS).
  const upstreamByNode = new Map<number, DcimTopologyLink[]>();
  for (const link of powerLinks) {
    if (link.target_node_id != null && link.source_node_id != null && energizedNodes.has(link.source_node_id)) {
      const list = upstreamByNode.get(link.target_node_id) ?? [];
      list.push(link);
      upstreamByNode.set(link.target_node_id, list);
    }
  }

  // Seed direct station-feeding nodes, then propagate upstream up to 5 hops.
  const directLoadByNode = new Map<number, number>();
  for (const link of powerLinks) {
    if (link.target_station_id != null && link.source_node_id != null) {
      directLoadByNode.set(link.source_node_id, (directLoadByNode.get(link.source_node_id) ?? 0) + (linkLoadW.get(link.id) ?? 0));
    }
  }
  const propagateUpstream = (nodeId: number, addedW: number, depth = 0) => {
    if (addedW <= 0 || depth > 6) return;
    nodeLoadW.set(nodeId, (nodeLoadW.get(nodeId) ?? 0) + addedW);
    const parents = upstreamByNode.get(nodeId) ?? [];
    if (!parents.length) return;
    const share = addedW / parents.length;
    for (const parentLink of parents) {
      linkLoadW.set(parentLink.id, (linkLoadW.get(parentLink.id) ?? 0) + share);
      if (parentLink.source_node_id != null) {
        propagateUpstream(parentLink.source_node_id, share, depth + 1);
      }
    }
  };
  for (const [nid, directW] of directLoadByNode.entries()) {
    propagateUpstream(nid, directW);
  }

  // 4. Cooling failure What-If thermal impact.
  const coolingNodes = nodes.filter((n) => isCoolingKind(n.kind.value));
  const totalCoolingCapacityW = coolingNodes.reduce((sum, n) => sum + (n.rated_cooling_w ?? 20000), 0);
  const failedCoolingNodes = coolingNodes.filter((n) => failedNodeIds.has(n.id));
  const activeCoolingCapacityW = coolingNodes
    .filter((n) => !failedNodeIds.has(n.id))
    .reduce((sum, n) => sum + (n.rated_cooling_w ?? 20000), 0);
  const lostCoolingRatio =
    totalCoolingCapacityW > 0 ? (totalCoolingCapacityW - activeCoolingCapacityW) / totalCoolingCapacityW : 0;
  const coolingDeficitW = Math.max(0, totalItLoadW - activeCoolingCapacityW);

  const stationsById: Record<number, SimulatedStationState> = {};
  const thermalExcursionStationIds: number[] = [];

  for (const station of stations) {
    const draft = stationDraft.get(station.id)!;
    let deltaTempC = 0;
    if (failedCoolingNodes.length > 0 && draft.failoverState !== 'blackout') {
      // Closer stations to failed CRAC(s) + higher kW density heat up faster.
      let proximityWeight = 0;
      for (const crac of failedCoolingNodes) {
        const cracPos = roomMmToScene(crac.position_x_mm, crac.position_y_mm, 0, floor);
        const dist = station.position
          ? Math.hypot(station.position[0] - cracPos[0], station.position[2] - cracPos[2])
          : 4;
        proximityWeight += 1 / (1 + dist * 0.25);
      }
      const densityFactor = Math.max(0.6, Math.min(2.2, draft.baseLoadW / 4000));
      const deficitBoost = coolingDeficitW > 0 ? 1.45 : 1.0;
      deltaTempC = Math.round((lostCoolingRatio * 9.5 * Math.min(1.8, 0.55 + proximityWeight) * densityFactor * deficitBoost) * 10) / 10;
    }

    // Match station against any containment zone to determine its target ASHRAE class.
    let ashraeClass: AshraeClass = 'recommended';
    if (station.position && zones.length > 0) {
      const [sxMm, syMm] = sceneToRoomMm(station.position[0], station.position[2], floor);
      for (const zone of zones) {
        if (
          Math.abs(sxMm - zone.x_mm) <= zone.width_mm / 2 + 800 &&
          Math.abs(syMm - zone.y_mm) <= zone.depth_mm / 2 + 800
        ) {
          ashraeClass = zone.ashrae_class.value;
          break;
        }
      }
    }

    const ashrae = evaluateAshraeStation(station, deltaTempC, ashraeClass);
    if (ashrae.status === 'thermal_excursion' || ashrae.status === 'condensation_risk' || ashrae.status === 'esd_risk') {
      thermalExcursionStationIds.push(station.id);
    }

    stationsById[station.id] = {
      stationId: station.id,
      loadSource: draft.loadSource,
      configuredFeeds: draft.configuredFeeds,
      activeFeeds: draft.activeFeeds,
      failoverState: draft.failoverState,
      baseLoadW: Math.round(draft.baseLoadW),
      simulatedTempC: ashrae.inletTempC,
      deltaTempC,
      ashrae,
    };
  }

  // 5. Finalize simulated node & link statuses.
  const nodesById: Record<number, SimulatedNodeState> = {};
  const overloadedNodeIds: number[] = [];

  for (const node of nodes) {
    const isFailed = failedNodeIds.has(node.id);
    const isPowerKind = node.kind.value === 'ups' || node.kind.value === 'pdu' || node.kind.value === 'busway';
    const isCooling = isCoolingKind(node.kind.value);
    const loadW = isPowerKind
      ? Math.round(nodeLoadW.get(node.id) ?? 0)
      : isCooling && !isFailed && activeCoolingCapacityW > 0
        ? Math.round((totalItLoadW * (node.rated_cooling_w ?? 20000)) / activeCoolingCapacityW)
        : 0;
    const ratedW = isPowerKind ? node.rated_power_w : isCooling ? node.rated_cooling_w : null;
    const utilization = ratedW && ratedW > 0 ? loadW / ratedW : null;

    let state: NodeOperationalState = 'healthy';
    if (isFailed) state = 'failed';
    else if (isPowerKind && !energizedNodes.has(node.id)) state = 'deenergized';
    else if (utilization != null && utilization > 1.0) {
      state = 'overloaded';
      overloadedNodeIds.push(node.id);
    } else if (utilization != null && utilization > 0.8) state = 'warning';

    nodesById[node.id] = { node, state, loadW, ratedW, utilization, isFailed };
  }

  const linksById: Record<number, SimulatedLinkState> = {};
  for (const link of links) {
    const { points, lengthM } = buildCablePath(link, nodeMap, stationMap, floor);
    const loadW = Math.round(linkLoadW.get(link.id) ?? 0);
    const utilization = link.rated_capacity_w && link.rated_capacity_w > 0 ? loadW / link.rated_capacity_w : null;

    let state: SimulatedLinkState['state'] = 'active';
    if (link.link_type.value === 'power') {
      const srcDead = link.source_node_id != null && !energizedNodes.has(link.source_node_id);
      const dstDead = link.target_node_id != null && failedNodeIds.has(link.target_node_id);
      if (srcDead || dstDead) {
        state = 'dead';
      } else if (utilization != null && utilization > 1.0) {
        state = 'overloaded';
      } else if (
        link.target_station_id != null &&
        stationsById[link.target_station_id]?.failoverState === 'failover'
      ) {
        state = 'failover';
      }
    } else if (link.link_type.value === 'cooling') {
      if (link.source_node_id != null && failedNodeIds.has(link.source_node_id)) state = 'dead';
    } else {
      if (
        (link.source_node_id != null && failedNodeIds.has(link.source_node_id)) ||
        (link.target_station_id != null && stationsById[link.target_station_id]?.failoverState === 'blackout')
      ) {
        state = 'dead';
      }
    }

    linksById[link.id] = { link, state, loadW, utilization, points, lengthM };
  }

  const liveItLoad = stations.reduce(
    (sum, st) => sum + (stationsById[st.id]?.failoverState === 'blackout' ? 0 : stationsById[st.id]?.baseLoadW ?? 0),
    0,
  );
  const pueOf = (load: number, lostCooling: number) =>
    load > 0 ? Math.round(((load + load * (0.22 + lostCooling * 0.14) + load * 0.07 + 400) / load) * 100) / 100 : null;
  const projectedPue = pueOf(liveItLoad, lostCoolingRatio);
  const baselinePue = pueOf(totalItLoadW, 0);

  return {
    nodesById,
    linksById,
    stationsById,
    blackoutStationIds,
    failoverStationIds,
    spofStationIds,
    overloadedNodeIds,
    thermalExcursionStationIds,
    estimatedLoadStationIds,
    feedALoadW: Math.round(feedALoadW),
    feedBLoadW: Math.round(feedBLoadW),
    totalItLoadW: Math.round(totalItLoadW),
    activeCoolingCapacityW,
    coolingDeficitW: Math.round(coolingDeficitW),
    projectedPue,
    baselinePue,
    hasActiveFailures: failedNodeIds.size > 0,
  };
}

export type PueBasis = 'measured' | 'estimated' | 'projected';

/**
 * The PUE the power panel shows, and what it rests on:
 * - `projected` while a What-If failure is active: the simulator's change from its own no-failure figure,
 *   applied to the measured (or else estimated) PUE, so a failure never reads better than the room today;
 * - `measured` when the server metered both the room feed and every station;
 * - `estimated` otherwise (fixed overhead ratios over the IT load).
 */
export function displayedPue(
  summary: Pick<RoomDcimTopology['power_summary'], 'estimated_pue' | 'measured_pue'> | null | undefined,
  simulation: Pick<DcimSimulationResult, 'hasActiveFailures' | 'projectedPue' | 'baselinePue'> | null | undefined,
): { value: number; basis: PueBasis } | null {
  if (simulation?.hasActiveFailures && simulation.projectedPue != null) {
    const today = summary?.measured_pue ?? summary?.estimated_pue ?? simulation.baselinePue;
    const change = simulation.baselinePue != null ? simulation.projectedPue - simulation.baselinePue : 0;
    const value = today != null ? today + change : simulation.projectedPue;
    return { value: Math.max(1, Math.round(value * 100) / 100), basis: 'projected' };
  }
  if (summary?.measured_pue != null) return { value: summary.measured_pue, basis: 'measured' };
  const estimated = summary?.estimated_pue ?? simulation?.projectedPue ?? null;
  return estimated != null ? { value: estimated, basis: 'estimated' } : null;
}
