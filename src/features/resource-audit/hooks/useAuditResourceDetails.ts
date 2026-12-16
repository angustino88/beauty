import { useMemo } from 'react';
import {
  useLabsBenchesRetrieveByBenchIdQuery,
  useLabsEquipmentRetrieveByIdQuery,
  useLabsLicensesRetrieveByLicenseIdQuery,
  useLabsRoomsRetrieveByRoomIdQuery,
  useLabsStationsRetrieveByStationIdQuery,
} from '@/shared/api/generated/api';
import { useLookupAuditResourcesQuery } from '../api';
import type { ResolvedAuditTarget } from '../types';
import {
  buildAuditedResourceDetails,
  type AuditedResourceDetails,
  type RawResourceDetail,
} from '../utils/resourceInfo';

/**
 * Fetches rich live resource details (photo, owner, department, manufacturer/model,
 * active loan, calibration due, seats, specifications, remarks) when online while
 * returning instant offline-catalog fields immediately.
 */
export function useAuditResourceDetails(
  target: ResolvedAuditTarget,
  isOnline: boolean,
): { details: AuditedResourceDetails; isLoadingDetails: boolean } {
  const needsIdLookup =
    isOnline && target.id == null && Boolean(target.uid || target.sku);

  const lookupQuery = useLookupAuditResourcesQuery(
    { q: target.uid || target.sku, limit: 5 },
    { skip: !needsIdLookup },
  );

  const resolvedId = useMemo(() => {
    if (target.id != null) return target.id;
    const matches = lookupQuery.data ?? [];
    if (matches.length === 0) return null;
    const uidLower = (target.uid ?? '').toLowerCase();
    const skuLower = (target.sku ?? '').toLowerCase();
    const exact =
      matches.find((m) => uidLower && m.resource?.uid?.toLowerCase() === uidLower)
      ?? matches.find((m) => skuLower && m.sku?.toLowerCase() === skuLower)
      ?? (matches.length === 1 ? matches[0] : null);
    return exact?.resource?.id ?? null;
  }, [lookupQuery.data, target.id, target.sku, target.uid]);

  const canFetchDetail = isOnline && resolvedId != null;

  const equipmentQuery = useLabsEquipmentRetrieveByIdQuery(
    { id: resolvedId ?? 0 },
    { skip: !canFetchDetail || target.resourceType !== 'equipment' },
  );
  const benchQuery = useLabsBenchesRetrieveByBenchIdQuery(
    { benchId: resolvedId ?? 0 },
    { skip: !canFetchDetail || target.resourceType !== 'bench' },
  );
  const stationQuery = useLabsStationsRetrieveByStationIdQuery(
    { stationId: resolvedId ?? 0 },
    { skip: !canFetchDetail || target.resourceType !== 'station' },
  );
  const roomQuery = useLabsRoomsRetrieveByRoomIdQuery(
    { roomId: resolvedId ?? 0 },
    { skip: !canFetchDetail || target.resourceType !== 'room' },
  );
  const licenseQuery = useLabsLicensesRetrieveByLicenseIdQuery(
    { licenseId: resolvedId ?? 0 },
    { skip: !canFetchDetail || target.resourceType !== 'license' },
  );

  const rawDetail = useMemo<RawResourceDetail | null>(() => {
    if (target.resourceType === 'equipment' && equipmentQuery.data?.data) {
      return { type: 'equipment', data: equipmentQuery.data.data };
    }
    if (target.resourceType === 'bench' && benchQuery.data?.data) {
      return { type: 'bench', data: benchQuery.data.data };
    }
    if (target.resourceType === 'station' && stationQuery.data?.data) {
      return { type: 'station', data: stationQuery.data.data };
    }
    if (target.resourceType === 'room' && roomQuery.data?.data) {
      return { type: 'room', data: roomQuery.data.data };
    }
    if (target.resourceType === 'license' && licenseQuery.data?.data) {
      return { type: 'license', data: licenseQuery.data.data };
    }
    return null;
  }, [
    benchQuery.data,
    equipmentQuery.data,
    licenseQuery.data,
    roomQuery.data,
    stationQuery.data,
    target.resourceType,
  ]);

  const isLoadingDetails =
    lookupQuery.isFetching
    || equipmentQuery.isFetching
    || benchQuery.isFetching
    || stationQuery.isFetching
    || roomQuery.isFetching
    || licenseQuery.isFetching;

  const details = useMemo(
    () => buildAuditedResourceDetails(target, rawDetail),
    [rawDetail, target],
  );

  return { details, isLoadingDetails };
}
