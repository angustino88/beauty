import type {
  AuditContainerKind,
  AuditNamedRef,
  AuditOwnerRef,
  AuditScopeKind,
  AuditUidRef,
  AuditableResourceType,
  CatalogResource,
} from '../types.ts';

export interface SessionItemNodeInput {
  id: number;
  resource_uid: string;
  resource_object_id: number;
  resource_type: { value?: string; label?: string } | null;
  membership: { value?: string; label?: string } | null;
  status: { value?: string; label?: string } | null;
  expected_parent_uid?: string | null;
  expected_sku?: string;
  expected_name?: string;
  expected_serial_number?: string;
  expected_location_path?: string;
  expected_category?: string;
  expected_department?: string;
  expected_group?: string;
  latest_audit_id: number | null;
  scanned_at?: string | null;
  scanned_by: { id?: number; username?: string | null; display_name?: string | null } | null;
  remarks?: string;
}

export interface AuditTreeNode<T extends SessionItemNodeInput = SessionItemNodeInput> {
  item: T;
  children: AuditTreeNode<T>[];
  expectedCount: number;
  auditedCount: number;
  pendingCount: number;
  passCount: number;
  failCount: number;
  missingCount: number;
  notAssessedCount: number;
  issueCount: number;
}

const RESOURCE_TYPE_RANK: Record<string, number> = {
  room: 0,
  station: 1,
  bench: 2,
  equipment: 3,
  license: 4,
};

function typeRank(raw?: string | null): number {
  const key = (raw ?? '').toLowerCase();
  return RESOURCE_TYPE_RANK[key] ?? 99;
}

function compareItems(a: SessionItemNodeInput, b: SessionItemNodeInput): number {
  const rankDiff = typeRank(a.resource_type?.value) - typeRank(b.resource_type?.value);
  if (rankDiff !== 0) return rankDiff;
  const nameA = (a.expected_name || a.expected_sku || a.resource_uid).toLowerCase();
  const nameB = (b.expected_name || b.expected_sku || b.resource_uid).toLowerCase();
  return nameA.localeCompare(nameB);
}

/**
 * Organizes expected AuditSessionItem rows into a hierarchical tree
 * (`Room -> Station -> Bench -> Equipment -> License`) using `expected_parent_uid`,
 * with bottom-up subtree completion counts.
 */
export function buildSessionHierarchyTree<T extends SessionItemNodeInput>(
  items: readonly T[],
): AuditTreeNode<T>[] {
  const expected = items.filter((item) => (item.membership?.value ?? 'expected') === 'expected');
  const nodeByUid = new Map<string, AuditTreeNode<T>>();

  for (const item of expected) {
    const uidKey = item.resource_uid.toLowerCase();
    nodeByUid.set(uidKey, {
      item,
      children: [],
      expectedCount: 0,
      auditedCount: 0,
      pendingCount: 0,
      passCount: 0,
      failCount: 0,
      missingCount: 0,
      notAssessedCount: 0,
      issueCount: 0,
    });
  }

  const roots: AuditTreeNode<T>[] = [];
  for (const item of expected) {
    const uidKey = item.resource_uid.toLowerCase();
    const node = nodeByUid.get(uidKey)!;
    const parentKey = item.expected_parent_uid?.toLowerCase() ?? null;
    const parent = parentKey && parentKey !== uidKey ? nodeByUid.get(parentKey) : undefined;
    if (parent) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const finalize = (node: AuditTreeNode<T>, visiting: Set<string>): void => {
    const uidKey = node.item.resource_uid.toLowerCase();
    visiting.add(uidKey);
    node.children.sort((a, b) => compareItems(a.item, b.item));

    const st = (node.item.status?.value ?? 'pending').toLowerCase();
    let expectedCount = 1;
    let pendingCount = st === 'pending' ? 1 : 0;
    let passCount = st === 'pass' ? 1 : 0;
    let failCount = st === 'fail' ? 1 : 0;
    let missingCount = st === 'missing' ? 1 : 0;
    let notAssessedCount = st === 'not_assessed' ? 1 : 0;

    for (const child of node.children) {
      const childUid = child.item.resource_uid.toLowerCase();
      if (visiting.has(childUid)) continue;
      finalize(child, visiting);
      expectedCount += child.expectedCount;
      pendingCount += child.pendingCount;
      passCount += child.passCount;
      failCount += child.failCount;
      missingCount += child.missingCount;
      notAssessedCount += child.notAssessedCount;
    }

    visiting.delete(uidKey);
    node.expectedCount = expectedCount;
    node.pendingCount = pendingCount;
    node.passCount = passCount;
    node.failCount = failCount;
    node.missingCount = missingCount;
    node.notAssessedCount = notAssessedCount;
    node.auditedCount = expectedCount - pendingCount;
    node.issueCount = failCount + missingCount + notAssessedCount;
  };

  roots.sort((a, b) => compareItems(a.item, b.item));
  const visiting = new Set<string>();
  for (const root of roots) {
    finalize(root, visiting);
  }
  return roots;
}

/**
 * Filters a session hierarchy tree while preserving ancestor containers of any matching descendant.
 */
export function filterSessionTree<T extends SessionItemNodeInput>(
  nodes: readonly AuditTreeNode<T>[],
  predicate: (item: T) => boolean,
): AuditTreeNode<T>[] {
  const result: AuditTreeNode<T>[] = [];
  for (const node of nodes) {
    const filteredChildren = filterSessionTree(node.children, predicate);
    if (predicate(node.item) || filteredChildren.length > 0) {
      result.push({
        ...node,
        children: filteredChildren,
      });
    }
  }
  return result;
}

export interface ContainerOption {
  kind: AuditContainerKind;
  id: number;
  uid?: string;
  name: string;
  path: string;
  descendantCount: number;
}

export interface CatalogFacetOptions {
  buildings: ContainerOption[];
  rooms: ContainerOption[];
  stations: ContainerOption[];
  benches: ContainerOption[];
  equipmentCategories: AuditNamedRef[];
  equipmentKinds: AuditNamedRef[];
  benchGroups: AuditNamedRef[];
  licenseCategories: AuditNamedRef[];
  departments: AuditNamedRef[];
  groups: AuditNamedRef[];
  owners: AuditOwnerRef[];
}

const INACTIVE_STATUS_SET = new Set([
  'retired',
  'decommissioned',
  'disposed',
  'inactive',
  'archived',
]);

export function isCatalogItemInactive(item: CatalogResource): boolean {
  return INACTIVE_STATUS_SET.has((item.status || '').trim().toLowerCase());
}

/**
 * Extracts container options and facet filters directly from Catalog v2 items
 * so the Start Audit Session builder works instantaneously without extra roundtrips.
 */
export function extractCatalogFacetOptions(
  catalog: readonly CatalogResource[],
): CatalogFacetOptions {
  const buildingMap = new Map<number, { ref: AuditNamedRef; count: number }>();
  const roomMap = new Map<number, { ref: AuditUidRef; path: string; count: number }>();
  const stationMap = new Map<number, { ref: AuditUidRef; path: string; count: number }>();
  const benchMap = new Map<number, { ref: AuditUidRef; path: string; count: number }>();

  const equipmentCategories = new Map<number, AuditNamedRef>();
  const equipmentKinds = new Map<number, AuditNamedRef>();
  const benchGroups = new Map<number, AuditNamedRef>();
  const licenseCategories = new Map<number, AuditNamedRef>();
  const departments = new Map<number, AuditNamedRef>();
  const groups = new Map<number, AuditNamedRef>();
  const owners = new Map<number, AuditOwnerRef>();

  // Pass 1: register explicit container nodes
  for (const item of catalog) {
    const h = item.hierarchy;
    if (h?.building) {
      const existing = buildingMap.get(h.building.id);
      if (existing) existing.count += 1;
      else buildingMap.set(h.building.id, { ref: h.building, count: 1 });
    }
    if (item.resourceType === 'room' && item.id != null) {
      const existing = roomMap.get(item.id);
      roomMap.set(item.id, {
        ref: { id: item.id, uid: item.uid, name: item.name },
        path: h?.locationPath || item.location || item.name,
        count: (existing?.count ?? 0) + 1,
      });
    } else if (h?.room) {
      const existing = roomMap.get(h.room.id);
      if (existing) existing.count += 1;
      else {
        roomMap.set(h.room.id, {
          ref: h.room,
          path: h.building ? `${h.building.name} / ${h.room.name}` : h.room.name,
          count: 1,
        });
      }
    }

    if (item.resourceType === 'station' && item.id != null) {
      const existing = stationMap.get(item.id);
      stationMap.set(item.id, {
        ref: { id: item.id, uid: item.uid, name: item.name },
        path: h?.locationPath || item.location || item.name,
        count: (existing?.count ?? 0) + 1,
      });
    } else if (h?.station) {
      const existing = stationMap.get(h.station.id);
      if (existing) existing.count += 1;
      else {
        const parts = [h.building?.name, h.room?.name, h.station.name].filter(Boolean);
        stationMap.set(h.station.id, {
          ref: h.station,
          path: parts.join(' / '),
          count: 1,
        });
      }
    }

    if (item.resourceType === 'bench' && item.id != null) {
      const existing = benchMap.get(item.id);
      benchMap.set(item.id, {
        ref: { id: item.id, uid: item.uid, name: item.name },
        path: h?.locationPath || item.location || item.name,
        count: (existing?.count ?? 0) + 1,
      });
    } else if (h?.bench) {
      const existing = benchMap.get(h.bench.id);
      if (existing) existing.count += 1;
      else {
        const parts = [h.building?.name, h.room?.name, h.station?.name, h.bench.name].filter(Boolean);
        benchMap.set(h.bench.id, {
          ref: h.bench,
          path: parts.join(' / '),
          count: 1,
        });
      }
    }

    if (item.category) {
      if (item.resourceType === 'equipment') equipmentCategories.set(item.category.id, item.category);
      else if (item.resourceType === 'bench') benchGroups.set(item.category.id, item.category);
      else if (item.resourceType === 'license') licenseCategories.set(item.category.id, item.category);
    }
    if (item.kind && item.resourceType === 'equipment') {
      equipmentKinds.set(item.kind.id, item.kind);
    }
    if (item.department) departments.set(item.department.id, item.department);
    if (item.group) groups.set(item.group.id, item.group);
    if (item.owner) owners.set(item.owner.id, item.owner);
  }

  const sortByName = <T extends { name: string }>(arr: T[]): T[] =>
    arr.sort((a, b) => a.name.localeCompare(b.name));

  return {
    buildings: sortByName(
      Array.from(buildingMap.values()).map(({ ref, count }) => ({
        kind: 'building' as const,
        id: ref.id,
        name: ref.name,
        path: ref.name,
        descendantCount: count,
      })),
    ),
    rooms: sortByName(
      Array.from(roomMap.values()).map(({ ref, path, count }) => ({
        kind: 'room' as const,
        id: ref.id,
        uid: ref.uid,
        name: ref.name,
        path,
        descendantCount: count,
      })),
    ),
    stations: sortByName(
      Array.from(stationMap.values()).map(({ ref, path, count }) => ({
        kind: 'station' as const,
        id: ref.id,
        uid: ref.uid,
        name: ref.name,
        path,
        descendantCount: count,
      })),
    ),
    benches: sortByName(
      Array.from(benchMap.values()).map(({ ref, path, count }) => ({
        kind: 'bench' as const,
        id: ref.id,
        uid: ref.uid,
        name: ref.name,
        path,
        descendantCount: count,
      })),
    ),
    equipmentCategories: sortByName(Array.from(equipmentCategories.values())),
    equipmentKinds: sortByName(Array.from(equipmentKinds.values())),
    benchGroups: sortByName(Array.from(benchGroups.values())),
    licenseCategories: sortByName(Array.from(licenseCategories.values())),
    departments: sortByName(Array.from(departments.values())),
    groups: sortByName(Array.from(groups.values())),
    owners: Array.from(owners.values()).sort((a, b) =>
      (a.display_name || a.username).localeCompare(b.display_name || b.username),
    ),
  };
}

export interface LocalScopeDraft {
  scopeKind: AuditScopeKind;
  rootBuildingId?: number | null;
  rootRoomId?: number | null;
  rootStationId?: number | null;
  rootBenchId?: number | null;
  includeDescendants?: boolean;
  includeLicenses?: boolean;
  resourceTypes?: AuditableResourceType[];
  departmentId?: number | null;
  groupId?: number | null;
  ownerId?: number | null;
  equipmentCategoryId?: number | null;
  equipmentKindId?: number | null;
  benchGroupId?: number | null;
  licenseCategoryId?: number | null;
  includeInactive?: boolean;
  resourceUids?: string[];
}

export interface LocalScopePreview {
  totalCount: number;
  byType: Record<string, number>;
  sampleItems: CatalogResource[];
}

/**
 * Offline / instant local preview matching backend scope expansion semantics
 * (`container`, `filter`, `custom`, `all`) against synced Catalog v2 items.
 */
export function buildLocalScopePreview(
  catalog: readonly CatalogResource[],
  draft: LocalScopeDraft,
): LocalScopePreview {
  const includeInactive = Boolean(draft.includeInactive);
  const includeDescendants = draft.includeDescendants !== false;
  const includeLicenses = draft.includeLicenses !== false;
  const allowedTypes =
    draft.resourceTypes && draft.resourceTypes.length > 0
      ? new Set<AuditableResourceType>(draft.resourceTypes)
      : null;

  let matched: CatalogResource[];

  if (draft.scopeKind === 'container') {
    const matchContainer = (item: CatalogResource): boolean => {
      if (!includeInactive && isCatalogItemInactive(item)) return false;
      if (!includeLicenses && item.resourceType === 'license') return false;
      const h = item.hierarchy;

      if (draft.rootBenchId != null) {
        if (item.resourceType === 'bench' && item.id === draft.rootBenchId) return true;
        if (!includeDescendants) return false;
        return h?.bench?.id === draft.rootBenchId;
      }
      if (draft.rootStationId != null) {
        if (item.resourceType === 'station' && item.id === draft.rootStationId) return true;
        if (!includeDescendants) return false;
        return h?.station?.id === draft.rootStationId;
      }
      if (draft.rootRoomId != null) {
        if (item.resourceType === 'room' && item.id === draft.rootRoomId) return true;
        if (!includeDescendants) return false;
        return h?.room?.id === draft.rootRoomId;
      }
      if (draft.rootBuildingId != null) {
        return h?.building?.id === draft.rootBuildingId;
      }
      return false;
    };

    const primary = catalog.filter(matchContainer);
    if (includeLicenses && includeDescendants) {
      const includedUids = new Set(primary.map((i) => i.uid.toLowerCase()));
      const extraLicenses = catalog.filter(
        (item) =>
          item.resourceType === 'license'
          && !includedUids.has(item.uid.toLowerCase())
          && item.hierarchy?.parentUid != null
          && includedUids.has(item.hierarchy.parentUid.toLowerCase()),
      );
      matched = [...primary, ...extraLicenses];
    } else {
      matched = primary;
    }
  } else if (draft.scopeKind === 'custom') {
    const pickedUids = new Set((draft.resourceUids ?? []).map((u) => u.toLowerCase()));
    if (pickedUids.size === 0) {
      matched = [];
    } else if (!includeDescendants) {
      matched = catalog.filter((item) => pickedUids.has(item.uid.toLowerCase()));
    } else {
      const pickedItems = catalog.filter((item) => pickedUids.has(item.uid.toLowerCase()));
      const pickedRoomIds = new Set(
        pickedItems.filter((i) => i.resourceType === 'room' && i.id != null).map((i) => i.id!),
      );
      const pickedStationIds = new Set(
        pickedItems.filter((i) => i.resourceType === 'station' && i.id != null).map((i) => i.id!),
      );
      const pickedBenchIds = new Set(
        pickedItems.filter((i) => i.resourceType === 'bench' && i.id != null).map((i) => i.id!),
      );
      const primary = catalog.filter((item) => {
        if (pickedUids.has(item.uid.toLowerCase())) return true;
        if (!includeInactive && isCatalogItemInactive(item)) return false;
        if (!includeLicenses && item.resourceType === 'license') return false;
        const h = item.hierarchy;
        return (
          (h?.room?.id != null && pickedRoomIds.has(h.room.id))
          || (h?.station?.id != null && pickedStationIds.has(h.station.id))
          || (h?.bench?.id != null && pickedBenchIds.has(h.bench.id))
        );
      });
      const includedUids = new Set(primary.map((i) => i.uid.toLowerCase()));
      const extraLicenses = includeLicenses
        ? catalog.filter(
            (item) =>
              item.resourceType === 'license'
              && !includedUids.has(item.uid.toLowerCase())
              && item.hierarchy?.parentUid != null
              && includedUids.has(item.hierarchy.parentUid.toLowerCase()),
          )
        : [];
      matched = [...primary, ...extraLicenses];
    }
  } else {
    // filter or all
    matched = catalog.filter((item) => {
      if (!includeInactive && isCatalogItemInactive(item)) return false;
      if (allowedTypes && !allowedTypes.has(item.resourceType)) return false;
      if (draft.scopeKind === 'filter') {
        if (draft.departmentId != null && item.department?.id !== draft.departmentId) return false;
        if (draft.groupId != null && item.group?.id !== draft.groupId) return false;
        if (draft.ownerId != null && item.owner?.id !== draft.ownerId) return false;
        if (draft.equipmentCategoryId != null) {
          if (item.resourceType !== 'equipment' || item.category?.id !== draft.equipmentCategoryId) {
            return false;
          }
        }
        if (draft.equipmentKindId != null) {
          if (item.resourceType !== 'equipment' || item.kind?.id !== draft.equipmentKindId) {
            return false;
          }
        }
        if (draft.benchGroupId != null) {
          if (item.resourceType !== 'bench' || item.category?.id !== draft.benchGroupId) {
            return false;
          }
        }
        if (draft.licenseCategoryId != null) {
          if (item.resourceType !== 'license' || item.category?.id !== draft.licenseCategoryId) {
            return false;
          }
        }
      }
      return true;
    });
  }

  const byType: Record<string, number> = {};
  for (const item of matched) {
    byType[item.resourceType] = (byType[item.resourceType] ?? 0) + 1;
  }

  return {
    totalCount: matched.length,
    byType,
    sampleItems: matched.slice(0, 8),
  };
}

const FORMULA_TRIGGER_PATTERN = /^[\t\r ]*[=+\-@]/;

function escapeCsvCell(raw: string): string {
  const neutralized = FORMULA_TRIGGER_PATTERN.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export interface SessionCsvMeta {
  title: string;
  scopeKind?: string;
}

/** Exports all items in a server-backed AuditSession (expected + unexpected) as RFC 4180 CSV. */
export function buildSessionReportCsv(
  session: SessionCsvMeta,
  items: readonly SessionItemNodeInput[],
): string {
  const header = [
    'Session',
    'Membership',
    'Audit Status',
    'Resource Type',
    'SKU',
    'Name',
    'Serial Number',
    'Expected Location',
    'Category',
    'Department',
    'Scanned By',
    'Scanned At',
    'Remarks',
    'UID',
  ];

  const rows = items.map((item) => [
    session.title,
    item.membership?.label || item.membership?.value || '',
    item.status?.label || item.status?.value || '',
    item.resource_type?.label || item.resource_type?.value || '',
    item.expected_sku ?? '',
    item.expected_name ?? '',
    item.expected_serial_number ?? '',
    item.expected_location_path ?? '',
    item.expected_category ?? '',
    item.expected_department ?? '',
    item.scanned_by?.display_name || item.scanned_by?.username || '',
    item.scanned_at ?? '',
    item.remarks ?? '',
    item.resource_uid,
  ]);

  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

/** Exports only pending or missing items in a server-backed AuditSession as RFC 4180 CSV. */
export function buildSessionMissingCsv(
  session: SessionCsvMeta,
  items: readonly SessionItemNodeInput[],
): string {
  const missingOnly = items.filter((item) => {
    const status = (item.status?.value ?? '').toLowerCase();
    return (
      (item.membership?.value ?? 'expected') === 'expected'
      && (status === 'pending' || status === 'missing')
    );
  });
  return buildSessionReportCsv(session, missingOnly);
}
