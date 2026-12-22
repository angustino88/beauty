import type { FiveSTargetTypeEnum, ResourceLookupMatchRead } from '@/shared/api/generated/api';

export interface ScannedPlace {
  type: FiveSTargetTypeEnum;
  id: number;
  name: string;
}

/** The kinds of resource a 5S audit covers, as the lookup's ``types`` parameter. */
export const PLACE_TYPES = 'room,station,bench';

const EXACT_MATCHES = ['uid_exact', 'sku_exact', 'name_exact'];

/**
 * The one place a label names, or a message to show. Only an exact ID, SKU or name counts: a near match could start
 * an audit of the wrong bench.
 */
export function placeFromLookup(matches: ResourceLookupMatchRead[], code: string): { place: ScannedPlace } | { message: string } {
  for (const kind of EXACT_MATCHES) {
    const hits = matches.filter((match) => match.match?.value === kind);
    if (hits.length > 1) {
      return { message: `"${code}" is the label of ${hits.length} places. Pick the right one from the list below.` };
    }
    if (hits.length === 1) {
      const [hit] = hits;
      return { place: { type: hit.type?.value as FiveSTargetTypeEnum, id: hit.resource.id, name: hit.resource.name || hit.sku } };
    }
  }
  return { message: `No room, station or bench has the label "${code}". Check the label, or pick the place from the list below.` };
}
