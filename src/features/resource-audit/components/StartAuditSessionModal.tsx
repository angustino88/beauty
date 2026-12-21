import { useMemo, useState } from 'react';
import {
  Button,
  Checkbox,
  Input,
  Modal,
  Segmented,
  Select,
  Spin,
  Switch,
} from '@/components/ui/controls';
import {
  AlertTriangle,
  Building2,
  CheckSquare,
  Filter,
  FolderTree,
  Layers,
  ListChecks,
  Play,
  RotateCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import dayjs from 'dayjs';
import type {
  AuditScopeKindEnum,
  AuditSessionRead,
  CreateAuditSessionRequest,
  ResourceTypeEnum,
} from '@/shared/api/generated/api';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { InlineAlert, getApiErrorMessage, notify } from '@/shared/notifications';
import {
  useCreateAuditSessionMutation,
  usePreviewAuditScopeQuery,
  type AuditScopePreviewQueryArgs,
} from '../api';
import {
  AUDIT_RESOURCE_TYPE_OPTIONS,
  type AuditContainerKind,
  type AuditableResourceType,
  type CatalogResource,
} from '../types';
import {
  buildLocalScopePreview,
  extractCatalogFacetOptions,
} from '../utils/auditTree';
import { AuditResourceBadge } from './AuditBadges';
import styles from '../pages/ResourceAuditPage.module.css';

export interface StartSessionPreset {
  scopeKind: AuditScopeKindEnum;
  containerKind?: AuditContainerKind;
  containerId?: number;
  resourceUids?: string[];
  sourceSessionId?: number;
  title?: string;
}

interface StartAuditSessionModalProps {
  open: boolean;
  catalog: CatalogResource[];
  sessions: AuditSessionRead[];
  isOnline: boolean;
  preset?: StartSessionPreset | null;
  onClose: () => void;
  onCreated: (session: AuditSessionRead) => void;
  onResumeSession: (sessionId: number) => void;
}

const CONTAINER_LEVELS: ReadonlyArray<{ value: AuditContainerKind; label: string }> = [
  { value: 'bench', label: 'Bench' },
  { value: 'station', label: 'Station' },
  { value: 'room', label: 'Room' },
  { value: 'building', label: 'Building' },
];

function createSessionIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function StartAuditSessionModal(props: StartAuditSessionModalProps) {
  if (!props.open) return null;
  return <StartAuditSessionModalInner {...props} />;
}

function resolveDefaultContainer(
  preset: StartSessionPreset | null | undefined,
  facets: ReturnType<typeof extractCatalogFacetOptions>,
): { kind: AuditContainerKind; id: number | undefined } {
  if (preset?.scopeKind === 'container') {
    return {
      kind: preset.containerKind ?? 'room',
      id: preset.containerId,
    };
  }
  if (facets.rooms.length > 0) return { kind: 'room', id: facets.rooms[0].id };
  if (facets.benches.length > 0) return { kind: 'bench', id: facets.benches[0].id };
  if (facets.stations.length > 0) return { kind: 'station', id: facets.stations[0].id };
  if (facets.buildings.length > 0) return { kind: 'building', id: facets.buildings[0].id };
  return { kind: 'room', id: undefined };
}

function StartAuditSessionModalInner({
  open,
  catalog,
  sessions,
  isOnline,
  preset,
  onClose,
  onCreated,
  onResumeSession,
}: StartAuditSessionModalProps) {
  const facets = useMemo(() => extractCatalogFacetOptions(catalog), [catalog]);
  const initialContainer = resolveDefaultContainer(preset, facets);

  const [scopeKind, setScopeKind] = useState<AuditScopeKindEnum>(
    () => preset?.scopeKind ?? 'container',
  );
  const [title, setTitle] = useState(() => preset?.title ?? '');
  const [notes, setNotes] = useState('');

  // Container scope
  const [containerKind, setContainerKind] = useState<AuditContainerKind>(
    () => initialContainer.kind,
  );
  const [containerId, setContainerId] = useState<number | undefined>(() => initialContainer.id);
  const [includeDescendants, setIncludeDescendants] = useState(true);
  const [includeLicenses, setIncludeLicenses] = useState(true);

  // Filter scope
  const [resourceTypes, setResourceTypes] = useState<AuditableResourceType[]>([]);
  const [equipmentCategoryId, setEquipmentCategoryId] = useState<number | undefined>(undefined);
  const [equipmentKindId, setEquipmentKindId] = useState<number | undefined>(undefined);
  const [benchGroupId, setBenchGroupId] = useState<number | undefined>(undefined);
  const [licenseCategoryId, setLicenseCategoryId] = useState<number | undefined>(undefined);
  const [departmentId, setDepartmentId] = useState<number | undefined>(undefined);
  const [groupId, setGroupId] = useState<number | undefined>(undefined);
  const [ownerId, setOwnerId] = useState<number | undefined>(undefined);
  const [includeInactive, setIncludeInactive] = useState(false);

  // Custom / follow-up scope
  const [selectedUids, setSelectedUids] = useState<string[]>(() => preset?.resourceUids ?? []);
  const [customExpandSetups, setCustomExpandSetups] = useState(false);
  const [customSearch, setCustomSearch] = useState('');
  const [sourceSessionId, setSourceSessionId] = useState<number | undefined>(
    () => preset?.sourceSessionId,
  );

  const [createSession, { isLoading: isCreating }] = useCreateAuditSessionMutation();

  const containerOptions = useMemo(() => {
    switch (containerKind) {
      case 'building':
        return facets.buildings;
      case 'room':
        return facets.rooms;
      case 'station':
        return facets.stations;
      case 'bench':
        return facets.benches;
    }
  }, [containerKind, facets.benches, facets.buildings, facets.rooms, facets.stations]);

  const handleContainerLevelChange = (nextLevel: AuditContainerKind) => {
    setContainerKind(nextLevel);
    const list =
      nextLevel === 'building'
        ? facets.buildings
        : nextLevel === 'room'
          ? facets.rooms
          : nextLevel === 'station'
            ? facets.stations
            : facets.benches;
    setContainerId(list[0]?.id);
  };

  const completedFollowUpSessions = useMemo(
    () =>
      sessions.filter(
        (s) =>
          s.status?.value === 'completed' && (s.missing_count > 0 || s.fail_count > 0),
      ),
    [sessions],
  );

  const selectedUidSet = useMemo(() => new Set(selectedUids), [selectedUids]);

  const filteredCatalogForCustom = useMemo(() => {
    const q = customSearch.trim().toLowerCase();
    const list = q
      ? catalog.filter(
          (item) =>
            item.name.toLowerCase().includes(q)
            || item.sku.toLowerCase().includes(q)
            || item.location.toLowerCase().includes(q)
            || item.serialNumber.toLowerCase().includes(q),
        )
      : catalog;
    return list.slice(0, 60);
  }, [catalog, customSearch]);

  const catalogByUid = useMemo(() => {
    const map = new Map<string, CatalogResource>();
    for (const item of catalog) map.set(item.uid, item);
    return map;
  }, [catalog]);

  const toggleCustomUid = (uid: string) => {
    setSelectedUids((prev) =>
      prev.includes(uid) ? prev.filter((item) => item !== uid) : [...prev, uid],
    );
  };

  // Validate whether the current scope configuration is complete enough to preview/create
  const hasValidScope = useMemo(() => {
    if (scopeKind === 'container') return containerId != null;
    if (scopeKind === 'custom') return selectedUids.length > 0 || sourceSessionId != null;
    if (scopeKind === 'filter') {
      return (
        resourceTypes.length > 0
        || equipmentCategoryId != null
        || equipmentKindId != null
        || benchGroupId != null
        || licenseCategoryId != null
        || departmentId != null
        || groupId != null
        || ownerId != null
      );
    }
    return true; // 'all'
  }, [
    benchGroupId,
    containerId,
    departmentId,
    equipmentCategoryId,
    equipmentKindId,
    groupId,
    licenseCategoryId,
    ownerId,
    resourceTypes.length,
    scopeKind,
    selectedUids.length,
    sourceSessionId,
  ]);

  const previewArgs = useMemo<AuditScopePreviewQueryArgs>(() => {
    if (scopeKind === 'container') {
      return {
        scopeKind: 'container',
        rootBuildingId: containerKind === 'building' ? containerId ?? null : null,
        rootRoomId: containerKind === 'room' ? containerId ?? null : null,
        rootStationId: containerKind === 'station' ? containerId ?? null : null,
        rootBenchId: containerKind === 'bench' ? containerId ?? null : null,
        includeDescendants,
        includeLicenses,
        includeInactive,
      };
    }
    if (scopeKind === 'filter') {
      return {
        scopeKind: 'filter',
        resourceTypes: resourceTypes.length > 0 ? resourceTypes : undefined,
        equipmentCategoryId: equipmentCategoryId ?? null,
        equipmentKindId: equipmentKindId ?? null,
        benchGroupId: benchGroupId ?? null,
        licenseCategoryId: licenseCategoryId ?? null,
        departmentId: departmentId ?? null,
        groupId: groupId ?? null,
        ownerId: ownerId ?? null,
        includeInactive,
      };
    }
    if (scopeKind === 'custom') {
      return {
        scopeKind: 'custom',
        resourceUids: selectedUids,
        sourceSessionId: sourceSessionId ?? null,
        includeDescendants: customExpandSetups,
        includeLicenses,
        includeInactive,
      };
    }
    return {
      scopeKind: 'all',
      resourceTypes: resourceTypes.length > 0 ? resourceTypes : undefined,
      includeInactive,
    };
  }, [
    benchGroupId,
    containerId,
    containerKind,
    customExpandSetups,
    departmentId,
    equipmentCategoryId,
    equipmentKindId,
    groupId,
    includeDescendants,
    includeInactive,
    includeLicenses,
    licenseCategoryId,
    ownerId,
    resourceTypes,
    scopeKind,
    selectedUids,
    sourceSessionId,
  ]);

  const debouncedPreviewArgs = useDebouncedValue(previewArgs, 220);

  const serverPreview = usePreviewAuditScopeQuery(debouncedPreviewArgs, {
    skip: !open || !isOnline || !hasValidScope,
  });

  const localPreview = useMemo(() => {
    if (!hasValidScope) return { totalCount: 0, byType: {}, sampleItems: [] };
    return buildLocalScopePreview(catalog, {
      scopeKind: previewArgs.scopeKind,
      rootBuildingId: previewArgs.rootBuildingId,
      rootRoomId: previewArgs.rootRoomId,
      rootStationId: previewArgs.rootStationId,
      rootBenchId: previewArgs.rootBenchId,
      includeDescendants: previewArgs.includeDescendants,
      includeLicenses: previewArgs.includeLicenses,
      resourceTypes: previewArgs.resourceTypes as AuditableResourceType[] | undefined,
      departmentId: previewArgs.departmentId,
      groupId: previewArgs.groupId,
      ownerId: previewArgs.ownerId,
      equipmentCategoryId: previewArgs.equipmentCategoryId,
      equipmentKindId: previewArgs.equipmentKindId,
      benchGroupId: previewArgs.benchGroupId,
      licenseCategoryId: previewArgs.licenseCategoryId,
      includeInactive: previewArgs.includeInactive,
      resourceUids: previewArgs.resourceUids,
    });
  }, [catalog, hasValidScope, previewArgs]);

  const effectiveTotal = serverPreview.data?.total_count ?? localPreview.totalCount;
  const effectiveByType = serverPreview.data?.by_type ?? localPreview.byType;
  const isOverLimit = serverPreview.data?.is_over_limit ?? effectiveTotal > 5000;
  const overlappingSessions = serverPreview.data?.overlapping_sessions ?? [];

  const typeEntries = useMemo(() => {
    const order: AuditableResourceType[] = ['room', 'station', 'bench', 'equipment', 'license'];
    return order
      .map((type) => ({ type, count: effectiveByType[type] ?? 0 }))
      .filter((entry) => entry.count > 0);
  }, [effectiveByType]);

  const handleCreate = async () => {
    if (!hasValidScope) return;
    if (!isOnline) {
      notify.warning('Connect to the network to start a new tracked session');
      return;
    }

    const body: CreateAuditSessionRequest = {
      scope_kind: previewArgs.scopeKind,
      title: title.trim() || undefined,
      notes: notes.trim() || undefined,
      root_building_id: previewArgs.rootBuildingId ?? null,
      root_room_id: previewArgs.rootRoomId ?? null,
      root_station_id: previewArgs.rootStationId ?? null,
      root_bench_id: previewArgs.rootBenchId ?? null,
      include_descendants: previewArgs.includeDescendants,
      include_licenses: previewArgs.includeLicenses,
      resource_types: (previewArgs.resourceTypes as ResourceTypeEnum[] | undefined) ?? undefined,
      department_id: previewArgs.departmentId ?? null,
      group_id: previewArgs.groupId ?? null,
      owner_id: previewArgs.ownerId ?? null,
      equipment_category_id: previewArgs.equipmentCategoryId ?? null,
      equipment_kind_id: previewArgs.equipmentKindId ?? null,
      bench_group_id: previewArgs.benchGroupId ?? null,
      license_category_id: previewArgs.licenseCategoryId ?? null,
      include_inactive: previewArgs.includeInactive,
      resource_uids: previewArgs.resourceUids,
      source_session_id: previewArgs.sourceSessionId ?? null,
    };

    try {
      const created = await createSession({
        body,
        idempotencyKey: createSessionIdempotencyKey(),
      }).unwrap();
      notify.success('Audit session started', {
        description: `${created.session.title} (${created.session.expected_count} expected)`,
      });
      onCreated(created.session);
    } catch (error) {
      notify.error('Could not start audit session', {
        description: getApiErrorMessage(error, 'Check the selected scope and try again.'),
      });
    }
  };

  return (
    <Modal
      title="Start audit session"
      open={open}
      onCancel={onClose}
      width={660}
      destroyOnHidden
      footer={[
        <Button key="cancel" onClick={onClose}>
          Cancel
        </Button>,
        <Button
          key="start"
          type="primary"
          icon={<Play size={14} />}
          loading={isCreating}
          disabled={!hasValidScope || effectiveTotal === 0 || isOverLimit || !isOnline}
          onClick={() => void handleCreate()}
          data-testid="start-audit-session-submit"
        >
          {effectiveTotal > 0
            ? `Start Audit (${effectiveTotal.toLocaleString()} item${effectiveTotal === 1 ? '' : 's'})`
            : 'Start Audit'}
        </Button>,
      ]}
    >
      <div className={styles.sessionModalBody}>
        <Segmented
          block
          value={scopeKind}
          onChange={(val) => setScopeKind(val as AuditScopeKindEnum)}
          aria-label="Audit scope kind"
          options={[
            {
              value: 'container',
              label: (
                <span className={styles.scopeSegLabel}>
                  <FolderTree size={14} aria-hidden="true" />
                  <span>Space / Setup</span>
                </span>
              ),
            },
            {
              value: 'filter',
              label: (
                <span className={styles.scopeSegLabel}>
                  <Filter size={14} aria-hidden="true" />
                  <span>Category / Group</span>
                </span>
              ),
            },
            {
              value: 'custom',
              label: (
                <span className={styles.scopeSegLabel}>
                  <CheckSquare size={14} aria-hidden="true" />
                  <span>Selected</span>
                </span>
              ),
            },
            {
              value: 'all',
              label: (
                <span className={styles.scopeSegLabel}>
                  <ListChecks size={14} aria-hidden="true" />
                  <span>All</span>
                </span>
              ),
            },
          ]}
        />

        {/* TAB 1: SPACE / SETUP (Building -> Room -> Station -> Bench) */}
        {scopeKind === 'container' && (
          <div className={styles.scopeBuilderSection}>
            <div className={styles.builderFieldGroup}>
              <span className={styles.builderFieldLabel}>Setup level</span>
              <div className={styles.levelPills} role="radiogroup" aria-label="Container level">
                {CONTAINER_LEVELS.map((lvl) => {
                  const count =
                    lvl.value === 'building'
                      ? facets.buildings.length
                      : lvl.value === 'room'
                        ? facets.rooms.length
                        : lvl.value === 'station'
                          ? facets.stations.length
                          : facets.benches.length;
                  const active = containerKind === lvl.value;
                  return (
                    <button
                      key={lvl.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`${styles.levelPill} ${active ? styles.levelPillActive : ''}`}
                      onClick={() => handleContainerLevelChange(lvl.value)}
                    >
                      {lvl.value === 'building' && <Building2 size={14} aria-hidden="true" />}
                      {lvl.value === 'bench' && <Layers size={14} aria-hidden="true" />}
                      <span>{lvl.label}</span>
                      <span className={styles.levelPillCount}>{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={styles.builderFieldGroup}>
              <span className={styles.builderFieldLabel}>
                Choose {containerKind}
              </span>
              <Select
                showSearch
                optionFilterProp="label"
                placeholder={`Select a ${containerKind}…`}
                value={containerId}
                onChange={(val) => setContainerId(val)}
                style={{ width: '100%' }}
                options={containerOptions.map((opt) => ({
                  value: opt.id,
                  label: opt.path !== opt.name ? `${opt.name} — ${opt.path}` : opt.name,
                }))}
                notFoundContent={`No ${containerKind}s in local catalog`}
              />
            </div>

            <div className={styles.builderToggleRow}>
              <label className={styles.builderToggleItem}>
                <Switch
                  size="small"
                  checked={includeDescendants}
                  onChange={setIncludeDescendants}
                />
                <span>Include nested setups &amp; equipment</span>
              </label>

              <label className={styles.builderToggleItem}>
                <Switch
                  size="small"
                  checked={includeLicenses}
                  onChange={setIncludeLicenses}
                  disabled={!includeDescendants}
                />
                <span>Include assigned licenses</span>
              </label>
            </div>
          </div>
        )}

        {/* TAB 2: CATEGORY / GROUP */}
        {scopeKind === 'filter' && (
          <div className={styles.scopeBuilderSection}>
            <div className={styles.builderFieldGroup}>
              <span className={styles.builderFieldLabel}>Resource types</span>
              <Select
                mode="multiple"
                allowClear
                placeholder="All resource types (or select specific types)"
                value={resourceTypes}
                onChange={(vals) => setResourceTypes(vals as AuditableResourceType[])}
                style={{ width: '100%' }}
                options={AUDIT_RESOURCE_TYPE_OPTIONS.map((opt) => ({
                  value: opt.value,
                  label: opt.label,
                }))}
              />
            </div>

            <div className={styles.builderGrid2}>
              <div className={styles.builderFieldGroup}>
                <span className={styles.builderFieldLabel}>Equipment category</span>
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder="Any category"
                  value={equipmentCategoryId}
                  onChange={setEquipmentCategoryId}
                  options={facets.equipmentCategories.map((c) => ({ value: c.id, label: c.name }))}
                />
              </div>

              <div className={styles.builderFieldGroup}>
                <span className={styles.builderFieldLabel}>Equipment kind</span>
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder="Any kind"
                  value={equipmentKindId}
                  onChange={setEquipmentKindId}
                  options={facets.equipmentKinds.map((c) => ({ value: c.id, label: c.name }))}
                />
              </div>

              <div className={styles.builderFieldGroup}>
                <span className={styles.builderFieldLabel}>Bench group</span>
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder="Any bench group"
                  value={benchGroupId}
                  onChange={setBenchGroupId}
                  options={facets.benchGroups.map((c) => ({ value: c.id, label: c.name }))}
                />
              </div>

              <div className={styles.builderFieldGroup}>
                <span className={styles.builderFieldLabel}>License category</span>
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder="Any license category"
                  value={licenseCategoryId}
                  onChange={setLicenseCategoryId}
                  options={facets.licenseCategories.map((c) => ({ value: c.id, label: c.name }))}
                />
              </div>

              <div className={styles.builderFieldGroup}>
                <span className={styles.builderFieldLabel}>Department</span>
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder="Any department"
                  value={departmentId}
                  onChange={setDepartmentId}
                  options={facets.departments.map((d) => ({ value: d.id, label: d.name }))}
                />
              </div>

              <div className={styles.builderFieldGroup}>
                <span className={styles.builderFieldLabel}>Group / team</span>
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder="Any group"
                  value={groupId}
                  onChange={setGroupId}
                  options={facets.groups.map((g) => ({ value: g.id, label: g.name }))}
                />
              </div>

              <div className={styles.builderFieldGroup}>
                <span className={styles.builderFieldLabel}>Owner / custodian</span>
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder="Any owner"
                  value={ownerId}
                  onChange={setOwnerId}
                  options={facets.owners.map((o) => ({
                    value: o.id,
                    label: o.display_name ? `${o.display_name} (@${o.username})` : o.username,
                  }))}
                />
              </div>

              <div className={styles.builderFieldGroup} style={{ justifyContent: 'flex-end' }}>
                <label className={styles.builderToggleItem} style={{ paddingTop: 18 }}>
                  <Switch
                    size="small"
                    checked={includeInactive}
                    onChange={setIncludeInactive}
                  />
                  <span>Include retired / inactive</span>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SELECTED RESOURCES & FOLLOW-UP */}
        {scopeKind === 'custom' && (
          <div className={styles.scopeBuilderSection}>
            {completedFollowUpSessions.length > 0 && (
              <div className={styles.builderFieldGroup}>
                <span className={styles.builderFieldLabel}>
                  Follow up missing &amp; failed items (optional)
                </span>
                <Select
                  allowClear
                  placeholder="Pick a completed session to re-audit its missing/failed items…"
                  value={sourceSessionId}
                  onChange={setSourceSessionId}
                  style={{ width: '100%' }}
                  options={completedFollowUpSessions.map((s) => ({
                    value: s.id,
                    label: `${s.title} — ${s.missing_count} missing, ${s.fail_count} failed`,
                  }))}
                />
              </div>
            )}

            <div className={styles.builderFieldGroup}>
              <div className={styles.customPickerHeader}>
                <span className={styles.builderFieldLabel}>
                  Pick specific resources ({selectedUids.length} selected)
                </span>
                {selectedUids.length > 0 && (
                  <Button size="small" type="text" onClick={() => setSelectedUids([])}>
                    Clear all
                  </Button>
                )}
              </div>

              {selectedUids.length > 0 && (
                <div className={styles.selectedChipWrap}>
                  {selectedUids.slice(0, 10).map((uid) => {
                    const item = catalogByUid.get(uid);
                    return (
                      <span key={uid} className={styles.selectedChip}>
                        <span>{item?.name || item?.sku || uid.slice(0, 8)}</span>
                        <button
                          type="button"
                          className={styles.selectedChipRemove}
                          aria-label={`Remove ${item?.name || uid}`}
                          onClick={() => toggleCustomUid(uid)}
                        >
                          <X size={14} aria-hidden="true" />
                        </button>
                      </span>
                    );
                  })}
                  {selectedUids.length > 10 && (
                    <span className={styles.selectedChipMore}>
                      +{selectedUids.length - 10} more
                    </span>
                  )}
                </div>
              )}

              <Input
                allowClear
                prefix={<Search size={14} aria-hidden="true" style={{ color: 'var(--lm-text-tertiary)' }} />}
                placeholder="Search by SKU, name, serial, or location…"
                value={customSearch}
                onChange={(e) => setCustomSearch(e.target.value)}
              />

              <div className={styles.customPickerList} role="listbox" aria-label="Selectable resources">
                {filteredCatalogForCustom.length === 0 ? (
                  <div className={styles.checklistEmpty}>No matching resources</div>
                ) : (
                  filteredCatalogForCustom.map((item) => {
                    const checked = selectedUidSet.has(item.uid);
                    return (
                      <label
                        key={item.uid}
                        className={`${styles.customPickerRow} ${checked ? styles.customPickerRowSelected : ''}`}
                      >
                        <Checkbox
                          checked={checked}
                          onChange={() => toggleCustomUid(item.uid)}
                        />
                        <div className={styles.customPickerInfo}>
                          <span className={styles.customPickerName}>{item.name || item.sku}</span>
                          <span className={styles.customPickerMeta}>
                            <span className={styles.mono}>{item.sku || item.uid.slice(0, 8)}</span>
                            {item.location ? ` · ${item.location}` : ''}
                          </span>
                        </div>
                        <AuditResourceBadge type={item.resourceType} compact />
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <div className={styles.builderToggleRow}>
              <label className={styles.builderToggleItem}>
                <Switch
                  size="small"
                  checked={customExpandSetups}
                  onChange={setCustomExpandSetups}
                />
                <span>Expand selected rooms / stations / benches</span>
              </label>
              {customExpandSetups && (
                <label className={styles.builderToggleItem}>
                  <Switch
                    size="small"
                    checked={includeLicenses}
                    onChange={setIncludeLicenses}
                  />
                  <span>Include assigned licenses</span>
                </label>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: ALL INVENTORY */}
        {scopeKind === 'all' && (
          <div className={styles.scopeBuilderSection}>
            <div className={styles.builderFieldGroup}>
              <span className={styles.builderFieldLabel}>Resource types (optional subset)</span>
              <Select
                mode="multiple"
                allowClear
                placeholder="All resource types"
                value={resourceTypes}
                onChange={(vals) => setResourceTypes(vals as AuditableResourceType[])}
                style={{ width: '100%' }}
                options={AUDIT_RESOURCE_TYPE_OPTIONS.map((opt) => ({
                  value: opt.value,
                  label: opt.label,
                }))}
              />
            </div>
            <label className={styles.builderToggleItem}>
              <Switch
                size="small"
                checked={includeInactive}
                onChange={setIncludeInactive}
              />
              <span>Include retired / inactive resources</span>
            </label>
          </div>
        )}

        {/* Optional Title */}
        <div className={styles.builderGrid2}>
          <div className={styles.builderFieldGroup}>
            <span className={styles.builderFieldLabel}>Session title (optional)</span>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={160}
              placeholder="Auto-named from scope if left blank"
            />
          </div>
          <div className={styles.builderFieldGroup}>
            <span className={styles.builderFieldLabel}>Notes (optional)</span>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={500}
              placeholder="e.g. Q4 compliance check"
            />
          </div>
        </div>

        {/* Live Scope Preview Bar */}
        <div className={styles.scopePreviewBox} data-testid="audit-scope-preview">
          <div className={styles.scopePreviewTop}>
            <div className={styles.scopePreviewHeadline}>
              <Sparkles size={14} aria-hidden="true" style={{ color: 'var(--lm-primary-fg)' }} />
              <span>
                {!hasValidScope
                  ? 'Select a scope to preview expected items'
                  : `${effectiveTotal.toLocaleString()} item${effectiveTotal === 1 ? '' : 's'} in scope`}
              </span>
              {serverPreview.isFetching && <Spin size="small" />}
            </div>

            {typeEntries.length > 0 && (
              <div className={styles.scopePreviewTypes}>
                {typeEntries.map((entry) => (
                  <span key={entry.type} className={styles.scopePreviewChip}>
                    <AuditResourceBadge type={entry.type} compact />
                    <span className={styles.scopePreviewChipCount}>{entry.count}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {isOverLimit && (
            <InlineAlert
              variant="error"
              title="Scope exceeds the 5,000-item session limit — narrow by room, category, or resource type."
            />
          )}

          {overlappingSessions.length > 0 && (
            <div className={styles.overlapAlert} role="status" data-testid="audit-overlap-alert">
              <div className={styles.overlapHeader}>
                <AlertTriangle size={14} aria-hidden="true" />
                <span>
                  {overlappingSessions.length === 1
                    ? 'An open audit already covers this scope'
                    : `${overlappingSessions.length} open audits overlap this scope`}
                </span>
              </div>
              <div className={styles.overlapList}>
                {overlappingSessions.map((ov) => (
                  <div key={ov.id} className={styles.overlapRow}>
                    <div className={styles.overlapRowInfo}>
                      <span className={styles.overlapRowTitle}>{ov.title}</span>
                      <span className={styles.overlapRowMeta}>
                        Started {dayjs(ov.started_at).format('DD MMM, HH:mm')} by{' '}
                        {ov.started_by?.display_name || ov.started_by?.username || 'Auditor'}
                      </span>
                    </div>
                    <Button
                      size="small"
                      icon={<RotateCw size={14} />}
                      onClick={() => onResumeSession(ov.id)}
                    >
                      Resume
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
