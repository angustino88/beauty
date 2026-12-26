import type {
  CablePathway,
  CreateDcimLinkPayload,
  DcimInfrastructureNode,
  DcimLinkType,
  DcimTopologyLink,
  PowerFeedBus,
} from '../api/dcimTopologyApi.ts';
import type { FloorSpec, StationData } from '../types.ts';
import { buildCablePath, SCENE_FLOOR_Y, sceneToRoomMm } from './dcimSimulation.ts';

/** One bend of a custom route, in metres as typed: from the left wall, from the back wall, above the floor. */
export interface BendDraft {
  x: string;
  y: string;
  height: string;
}

/** The cable form as typed. Ends are "node:<id>" or "station:<id>". */
export interface CableDraft {
  label: string;
  linkType: DcimLinkType;
  feed: PowerFeedBus;
  pathway: CablePathway;
  source: string;
  target: string;
  sourcePort: string;
  targetPort: string;
  ratingKw: string;
  speedGbps: string;
  /** Empty: the route is worked out from the pathway. */
  bends: BendDraft[];
}

export type CableDraftErrors = Partial<Record<'source' | 'target' | 'ratingKw' | 'speedGbps' | 'bends', string>>;

/** Limits of the API's link serializer: 32 waypoints, each coordinate within 100 m. */
export const MAX_BENDS = 32;
const MAX_COORDINATE_M = 100;
const MAX_SPEED_GBPS = 999_999.99;

const DEFAULT_RATING_KW = '12';
const DEFAULT_SPEED: Partial<Record<DcimLinkType, string>> = { fiber: '100', copper: '10' };

export const isNetworkCable = (type: DcimLinkType) => type === 'fiber' || type === 'copper';

export function newCableDraft(): CableDraft {
  return {
    label: '',
    linkType: 'power',
    feed: 'feed_a',
    pathway: 'overhead',
    source: '',
    target: '',
    sourcePort: '',
    targetPort: '',
    ratingKw: DEFAULT_RATING_KW,
    speedGbps: '',
    bends: [],
  };
}

const endKey = (nodeId: number | null, stationId: number | null) =>
  nodeId != null ? `node:${nodeId}` : stationId != null ? `station:${stationId}` : '';

const metres = (mm: number) => String(mm / 1000);

const bendsFromMm = (points: readonly (readonly [number, number, number])[]): BendDraft[] =>
  points.map(([x, y, height]) => ({ x: metres(x), y: metres(y), height: metres(height) }));

export function draftFromLink(link: DcimTopologyLink): CableDraft {
  return {
    label: link.label,
    linkType: link.link_type.value,
    feed: link.power_feed.value,
    pathway: link.pathway.value,
    source: endKey(link.source_node_id, link.source_station_id),
    target: endKey(link.target_node_id, link.target_station_id),
    sourcePort: link.source_port,
    targetPort: link.target_port,
    ratingKw: link.rated_capacity_w == null ? '' : metres(link.rated_capacity_w),
    speedGbps: link.bandwidth_gbps == null ? '' : String(Number(link.bandwidth_gbps)),
    bends: bendsFromMm(link.waypoints_mm),
  };
}

/** Changes the cable type; a rating, speed or feed the user has not set follows the new type. */
export function withLinkType(draft: CableDraft, linkType: DcimLinkType): CableDraft {
  const isSpeedUntouched = !draft.speedGbps || draft.speedGbps === DEFAULT_SPEED[draft.linkType];
  return {
    ...draft,
    linkType,
    feed: linkType === 'power' && draft.feed === 'none' ? 'feed_a' : draft.feed,
    ratingKw: linkType === 'power' ? draft.ratingKw || DEFAULT_RATING_KW : draft.ratingKw,
    speedGbps: isSpeedUntouched ? (DEFAULT_SPEED[linkType] ?? '') : draft.speedGbps,
  };
}

const toNumber = (text: string) => (text.trim() === '' ? Number.NaN : Number(text));

const isBendValid = (bend: BendDraft) =>
  [bend.x, bend.y, bend.height].every((value) => Math.abs(toNumber(value)) <= MAX_COORDINATE_M);

export function validateCableDraft(draft: CableDraft): CableDraftErrors {
  const errors: CableDraftErrors = {};
  if (!draft.source) errors.source = 'Choose where the cable starts.';
  if (!draft.target) errors.target = 'Choose where the cable ends.';
  else if (draft.target === draft.source) errors.target = 'A cable cannot end where it starts.';
  if (draft.linkType === 'power' && draft.ratingKw.trim() && !(Math.round(toNumber(draft.ratingKw) * 1000) >= 1)) {
    errors.ratingKw = 'Enter a rating above 0, or leave it empty.';
  }
  if (isNetworkCable(draft.linkType) && draft.speedGbps.trim()) {
    const speed = toNumber(draft.speedGbps);
    if (!(speed >= 0.01 && speed <= MAX_SPEED_GBPS)) errors.speedGbps = 'Enter a speed of at least 0.01, or leave it empty.';
  }
  if (!draft.bends.every(isBendValid)) {
    errors.bends = `Fill in all three numbers of every bend, each between -${MAX_COORDINATE_M} and ${MAX_COORDINATE_M} m.`;
  }
  return errors;
}

const endIds = (key: string): [nodeId: number | null, stationId: number | null] => {
  const [kind, id] = key.split(':');
  return kind === 'station' ? [null, Number(id)] : [Number(id), null];
};

const toMm = (value: string) => Math.round(Number(value) * 1000);

const bendsToMm = (bends: readonly BendDraft[]) =>
  bends.map((bend): [number, number, number] => [toMm(bend.x), toMm(bend.y), toMm(bend.height)]);

/** The full request body for a valid draft. */
export function cablePayload(draft: CableDraft): CreateDcimLinkPayload {
  const [sourceNodeId, sourceStationId] = endIds(draft.source);
  const [targetNodeId, targetStationId] = endIds(draft.target);
  const isPower = draft.linkType === 'power';
  return {
    label: draft.label.trim(),
    link_type: draft.linkType,
    power_feed: isPower ? draft.feed : 'none',
    pathway: draft.pathway,
    source_node_id: sourceNodeId,
    source_station_id: sourceStationId,
    target_node_id: targetNodeId,
    target_station_id: targetStationId,
    rated_capacity_w: isPower && draft.ratingKw.trim() ? toMm(draft.ratingKw) : null,
    bandwidth_gbps:
      isNetworkCable(draft.linkType) && draft.speedGbps.trim() ? Number(draft.speedGbps).toFixed(2) : null,
    source_port: draft.sourcePort.trim(),
    target_port: draft.targetPort.trim(),
    waypoints_mm: bendsToMm(draft.bends),
  };
}

/**
 * Only the fields the user changed, so that saving does not undo someone else's edit of another field. Compares
 * with the draft the form opened with, which also leaves alone a stored value that the form does not show.
 */
export function cableChanges(opened: CableDraft, draft: CableDraft): Partial<CreateDcimLinkPayload> {
  const before = cablePayload(opened);
  const after = cablePayload(draft);
  const changed = Object.entries(after).filter(
    ([key, value]) => JSON.stringify(value) !== JSON.stringify(before[key as keyof CreateDcimLinkPayload]),
  );
  return Object.fromEntries(changed) as Partial<CreateDcimLinkPayload>;
}

type Point = [number, number, number];

function draftPath(
  draft: CableDraft,
  bends: readonly BendDraft[],
  nodes: readonly DcimInfrastructureNode[],
  stations: readonly StationData[],
  floor: FloorSpec,
): { points: Point[]; lengthM: number } {
  if (!draft.source || !draft.target) return { points: [], lengthM: 0 };
  const [source_node_id, source_station_id] = endIds(draft.source);
  const [target_node_id, target_station_id] = endIds(draft.target);
  return buildCablePath(
    {
      link_type: { value: draft.linkType, label: '' },
      power_feed: { value: draft.linkType === 'power' ? draft.feed : 'none', label: '' },
      pathway: { value: draft.pathway, label: '' },
      source_node_id,
      source_station_id,
      target_node_id,
      target_station_id,
      waypoints_mm: bendsToMm(bends),
    },
    new Map(nodes.map((node) => [node.id, node])),
    new Map(stations.map((station) => [station.id, station])),
    floor,
  );
}

/** Where the cable will run as typed so far, for the 3D preview. A bend that is not filled in yet is skipped. */
export const cableDraftPath = (
  draft: CableDraft,
  nodes: readonly DcimInfrastructureNode[],
  stations: readonly StationData[],
  floor: FloorSpec,
) => draftPath(draft, draft.bends.filter(isBendValid), nodes, stations, floor);

/**
 * The bends of the route the 3D view draws by itself for these two ends, as a starting point for a custom route.
 * A direct cable has none, so it starts with one bend halfway.
 */
export function automaticBends(
  draft: CableDraft,
  nodes: readonly DcimInfrastructureNode[],
  stations: readonly StationData[],
  floor: FloorSpec,
): BendDraft[] {
  const { points } = draftPath(draft, [], nodes, stations, floor);
  if (points.length < 2) return [];
  const [first, last] = [points[0], points[points.length - 1]];
  const inner =
    points.length > 2
      ? points.slice(1, -1)
      : [[(first[0] + last[0]) / 2, (first[1] + last[1]) / 2, (first[2] + last[2]) / 2] as const];
  return bendsFromMm(
    inner.map(([x, y, z]) => [...sceneToRoomMm(x, z, floor), Math.round((y - SCENE_FLOOR_Y) * 1000)] as const),
  );
}
