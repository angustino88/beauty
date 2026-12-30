import type { AuditSessionItemRead, ResourceLookupMatchRead } from '@/shared/api/generated/api';
import { type CatalogResource, type ResolvedAuditTarget } from '../types';
import { normalizeAuditResourceType } from '../utils/auditPresentation';

export function catalogItemToTarget(item: CatalogResource, matchKind?: string): ResolvedAuditTarget {
  return {
    uid: item.uid,
    id: item.id,
    sku: item.sku,
    name: item.name,
    resourceType: item.resourceType,
    serialNumber: item.serialNumber,
    status: item.status,
    condition: item.condition,
    location: item.location,
    expiresAt: item.expiresAt,
    source: 'catalog',
    matchKind,
  };
}

export function sessionItemToTarget(
  item: AuditSessionItemRead,
  catalogItem?: CatalogResource,
): ResolvedAuditTarget {
  if (catalogItem) {
    return {
      ...catalogItemToTarget(catalogItem, 'session'),
      source: 'session',
    };
  }
  return {
    uid: item.resource_uid,
    id: item.resource_object_id,
    sku: item.expected_sku ?? '',
    name: item.expected_name ?? item.expected_sku ?? item.resource_uid.slice(0, 8),
    resourceType: normalizeAuditResourceType(item.resource_type?.value),
    serialNumber: item.expected_serial_number ?? '',
    status: '',
    condition: '',
    location: item.expected_location_path ?? '',
    expiresAt: null,
    source: 'session',
  };
}

export function lookupMatchToTarget(match: ResourceLookupMatchRead): ResolvedAuditTarget {
  const resourceType = normalizeAuditResourceType(match.type?.value);
  return {
    uid: match.resource?.uid ?? null,
    id: match.resource?.id,
    sku: match.sku ?? '',
    name: match.resource?.name ?? match.sku ?? '',
    resourceType,
    serialNumber: '',
    status: '',
    condition: '',
    location: match.context ?? '',
    expiresAt: null,
    source: 'lookup',
    matchKind: match.match?.value,
  };
}

export function targetKey(target: ResolvedAuditTarget): string {
  return (target.uid || target.sku || target.name).toLowerCase();
}
