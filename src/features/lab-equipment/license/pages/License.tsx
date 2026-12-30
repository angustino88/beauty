import { useOwnershipFields } from '../../shared/hooks/useOwnershipFields';
import { changedReference } from '@/shared/utils/resourceReferences';
import { useEquipmentSearchOptions } from '../hooks/useEquipmentSearchOptions';
import { useCallback, useMemo, useState } from 'react';
import { Badge, Tabs } from '@/components/ui/controls';
import { InlineAlert } from '@/shared/notifications';
import { useSearchParams } from 'react-router-dom';
import { FoundLicensesPanel, LicenseChecksPanel, licenseChecksApi, useGetLicenseObservationsQuery } from '@/features/lab-equipment/license-checks';
import { useAppDispatch } from '@/app/store';
import { useMonitoringReload } from '@/shared/ws/useMonitoringReload';
import { skipToken } from '@reduxjs/toolkit/query';
import { useGetLicenseHistoryQuery } from '../api';
import {
  EquipmentPageLayout,
  EquipmentFormModal,
  GuardedDeleteModal,
  createActionsRenderer,
  InlineEditActions,
  printDeviceLabel,
  useInlineEquipmentEdit,
} from '../../shared';
import type { FieldConfig } from '../../shared';
import type { ILicense } from '../types';
import { WorkbookImportButton } from '@/features/data-import';
import { useLicenseTable } from '../hooks/useLicenseTable';
import { useLicenseForm, type LicenseUpsertPayload } from '../hooks/useLicenseForm';
import EquipmentInventoryOverview from '../../shared/components/cards/EquipmentInventoryOverview';
import { licenseStatusLabel, licenseStatusTone, licenseStatusValue } from '../licenseStatus';
import { toggleStatusOverviewFilter } from '../../shared/utils/telemetryFormatting';
import {
  buildLicenseColumns,
  toLicenseInlineDraft,
  type LicenseInlineDraft,
} from '../columns/licenseColumns';
import { usePermission } from '@/features/auth/hooks/useCan';

/** Shown until the user changes View options; every one of these can be hidden there. */
const LICENSE_DEFAULT_COLUMNS = [
  'id', 'sku', 'name', 'license_product', 'license_vendor', 'license_category', 'license_type', 'license_restriction',
  'assigned_equipment', 'license_seats', 'expiry_date', 'primary_owner', 'department', 'group_id', 'status', 'last_audit', 'actions',
];

function LicenseInventory() {
  const canManageLabOperations = usePermission('lab_operations.manage');

  const table = useLicenseTable();
  const form = useLicenseForm();

  const [modalOpen, setModalOpen] = useState(false);
  const [deletingLicense, setDeletingLicense] = useState<ILicense | null>(null);
  const [historyId, setHistoryId] = useState<number | null>(null);
  const [inlineImageFile, setInlineImageFile] = useState<File | null>(null);

  const {
    editingId,
    draft: editingDraft,
    setDraft: setEditingDraft,
    isEditing,
    startEdit,
    clearEdit,
    cancelEdit,
  } = useInlineEquipmentEdit<ILicense, LicenseInlineDraft>();

  const { data: historyData, isFetching: historyLoading } = useGetLicenseHistoryQuery(
    historyId ?? skipToken,
  );

  const editingLicense = table.rows.find((row) => row.id === editingId) ?? null;
  const equipmentSearch = useEquipmentSearchOptions(editingLicense?.assigned_equipment);
  const ownership = useOwnershipFields(modalOpen || editingId !== null, modalOpen ? null : editingLicense, false);

  const formFields = useMemo<FieldConfig[]>(
    () => [
      { name: 'sku', label: 'SKU', type: 'text', required: true, disabledInEdit: true },
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'license_vendor', section: 'Classification', label: 'Vendor', type: 'select', required: true, options: table.vendorOptions },
      { name: 'license_product', section: 'Classification', label: 'Product', type: 'select', required: true, options: table.productOptions },
      { name: 'license_category', section: 'Classification', label: 'License category', type: 'select', required: true, options: table.categoryOptions },
      { name: 'license_type', section: 'Classification', label: 'License type', type: 'select', required: true, options: table.typeOptions },
      { name: 'license_seats', section: 'License terms', essential: true, label: 'Seats', type: 'number' },
      { name: 'expiry_date', section: 'License terms', label: 'Expiry date', type: 'date' },
      { name: 'maximum_version', section: 'License terms', label: 'Maximum version', type: 'text' },
      {
        name: 'license_restriction', section: 'License terms',
        label: 'License restriction',
        type: 'select',
        options: table.restrictionOptions,
      },
      { name: 'serial_number', section: 'License terms', label: 'Serial number', type: 'text', help: "The vendor's license serial or ID, for example the Vector license ID. Lab computers match the licenses they find by it." },
      { name: 'license_ID', section: 'License terms', label: 'License key (write-only)', type: 'text', help: 'Write-only: stored securely and never shown again. Leave empty to keep the current key; type a new one to replace it.' },
      {
        name: 'assigned_equipment_ids', section: 'License terms',
        label: 'License carrier',
        type: 'multi-select',
        options: equipmentSearch.options,
        onSearch: equipmentSearch.onSearch,
        onOpenChange: equipmentSearch.onOpenChange,
        onPopupScroll: equipmentSearch.onPopupScroll,
        loading: equipmentSearch.loading,
        popupHint: equipmentSearch.moreHint,
        placeholder: 'Pick equipment, or type a SKU or name',
        searchHint: equipmentSearch.emptyText,
        help: 'Optional. A license can be assigned to as many equipment items as it has seats.',
      },
      { name: 'primary_owner', section: 'Ownership', essential: true, label: 'Owner', type: 'select', options: table.ownerOptions },
      { name: 'remark', section: 'Notes', label: 'Remark', type: 'textarea' },
      { name: 'image', label: 'Image', type: 'image' },
    ],
    [
      table.productOptions,
      table.vendorOptions,
      table.categoryOptions,
      table.typeOptions,
      table.restrictionOptions,
      table.ownerOptions,
      equipmentSearch.options,
      equipmentSearch.onSearch,
      equipmentSearch.onOpenChange,
      equipmentSearch.onPopupScroll,
      equipmentSearch.loading,
      equipmentSearch.moreHint,
      equipmentSearch.emptyText,
    ],
  );

  const handleEdit = (id: number) => {
    const record = table.rows.find((row) => row.id === id);
    if (!record) return;
    ownership.setDepartmentId(record.department?.id);
    startEdit(record, toLicenseInlineDraft);
  };

  const updateDraftField = <K extends keyof LicenseInlineDraft>(
    key: K,
    value: LicenseInlineDraft[K],
  ) => {
    setEditingDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleCreateSubmit = async (values: Record<string, unknown>, imageFile?: File | null) => {
    await form.createFromValues(values, imageFile);
    setModalOpen(false);
  };

  const handleInlineSave = async () => {
    if (editingId === null || !editingDraft) return;
    const { pending_status_type, pending_status_data } = editingDraft;
    // Only the fields a license accepts; status changes through its own action below.
    const payload: LicenseUpsertPayload = {
      name: editingDraft.name,
      license_product: editingDraft.license_product,
      license_vendor: editingDraft.license_vendor,
      maximum_version: editingDraft.maximum_version ?? '',
      serial_number: editingDraft.serial_number ?? '',
      license_ID: editingDraft.license_ID || null,
      license_category: editingDraft.license_category,
      license_type: editingDraft.license_type,
      license_restriction: editingDraft.license_restriction,
      license_seats: editingDraft.license_seats,
      department_id: changedReference(editingDraft.department_id, editingLicense?.department?.id),
      group_id: changedReference(editingDraft.group_id, editingLicense?.group?.id),
      expiry_date: editingDraft.expiry_date ? editingDraft.expiry_date.format('YYYY-MM-DD') : null,
      primary_owner: editingDraft.primary_owner,
      remark: editingDraft.remark,
    };

    await form.updateInline(editingId, payload);
    if (pending_status_type) await form.changeStatus(editingId, pending_status_type, pending_status_data ?? {});
    const current = (table.rows.find((row) => row.id === editingId)?.assigned_equipment ?? []).map((item) => item.id);
    await form.syncAssignments(editingId, current, editingDraft.assigned_equipment_ids ?? []);
    if (inlineImageFile) {
      await form.updateImage?.(editingId, inlineImageFile);
      setInlineImageFile(null);
    }
    cancelEdit();
  };

  // The image uploads as soon as a file is picked; it has its own endpoint.
  const handleImageChange = (file: File, record: ILicense) => {
    void form.updateImage?.(record.id, file);
  };

  const handleStatusChange = (_record: ILicense, values: { status_type: string; status_data: Record<string, unknown> }) => {
    updateDraftField('pending_status_type', values.status_type);
    updateDraftField('pending_status_data', values.status_data);
  };

  const defaultActionsRenderer = createActionsRenderer<ILicense>({
    canManageLabOperations,
    deleting: form.deleting,
    onEdit: handleEdit,
    onDelete: (_id, record) => setDeletingLicense(record),
    onHistory: setHistoryId,
    onPrint: printDeviceLabel,
  });

  const actionsRenderer = (_: unknown, record: ILicense) => (
    isEditing(record)
      ? (
        <InlineEditActions
          onSave={handleInlineSave}
          onClear={clearEdit}
          onCancel={cancelEdit}
          saving={form.updating}
        />
      )
      : defaultActionsRenderer(_, record)
  );

  const columns = buildLicenseColumns({
    filters: table.filters,
    productFilters: table.productFilters,
    vendorFilters: table.vendorFilters,
    categoryFilters: table.categoryFilters,
    typeFilters: table.typeFilters,
    restrictionFilters: table.restrictionFilters,
    ownerFilters: table.ownerFilters,
    statusFilters: table.statusFilters,
    productOptions: table.productOptions,
    vendorOptions: table.vendorOptions,
    categoryOptions: table.categoryOptions,
    typeOptions: table.typeOptions,
    restrictionOptions: table.restrictionOptions,
    ownerOptions: table.ownerOptions,
    departmentOptions: ownership.departmentOptions,
    groupOptions: ownership.groupOptions,
    onDepartmentSearch: ownership.setDepartmentSearch,
    onGroupSearch: ownership.setGroupSearch,
    onDepartmentChange: (departmentId) => {
      ownership.setDepartmentId(departmentId);
      setEditingDraft((draft) => draft ? { ...draft, department_id: departmentId, group_id: null } : draft);
    },
    carrierOptions: equipmentSearch.options,
    onCarrierSearch: equipmentSearch.onSearch,
    onCarrierOpenChange: equipmentSearch.onOpenChange,
    onCarrierPopupScroll: equipmentSearch.onPopupScroll,
    carrierMoreHint: equipmentSearch.moreHint,
    carrierLoading: equipmentSearch.loading,
    carrierEmptyText: equipmentSearch.emptyText,
    isEditing,
    editingDraft,
    updateDraftField,
    actionsRenderer,
    onImageChange: canManageLabOperations ? handleImageChange : undefined,
    onStatusChange: handleStatusChange,
  });

  return (
    <>
      <EquipmentPageLayout<ILicense>
        professionalTable
        title="Licenses"
        description="Software licenses, who holds them and when they run out."
        equipmentType="license"
        itemNoun="license"
        defaultVisibleColumnKeys={LICENSE_DEFAULT_COLUMNS}
        columns={columns}
        rows={table.rows}
        totalRecords={table.totalRecords}
        loading={table.isFetching}
        loadError={table.loadError}
        onRefetch={table.refetch}
        page={table.page}
        pageSize={table.pageSize}
        onPageChange={(page, size) => {
          table.setPage(page);
          table.setPageSize(size);
        }}
        search={table.search}
        onSearchChange={table.setSearch}
        filters={table.filters}
        onFiltersChange={table.setFilters}
        customSummary={<>
          {table.statusSummaryError && (
            <InlineAlert
              className="tw:mb-2"
              variant="warning"
              title="License status totals are temporarily unavailable"
              onRetry={() => void table.refetchStatusSummary()}
            />
          )}
          <EquipmentInventoryOverview
            total={table.statusSummary?.total_count}
            statuses={table.statusSummary?.statuses.map(({ status, resource_count }) => ({ status, count: resource_count }))}
            unknownCount={table.statusSummary?.unknown_status_count}
            loading={table.statusSummaryLoading}
            resourceLabel="licenses"
            scopeLabel="Across all licenses, not just this page"
            statusTone={licenseStatusTone}
            normalizeStatus={licenseStatusValue}
            statusLabel={licenseStatusLabel}
            showAllOtherStatuses
            activeStatuses={table.filters.status as (string | number)[] | null | undefined}
            onStatusSelect={(statusKey) => {
              table.setFilters({
                ...table.filters,
                status: toggleStatusOverviewFilter(table.filters.status as (string | number)[] | null | undefined, statusKey, licenseStatusValue),
              });
              table.setPage(1);
            }}
            featuredStatuses={[
              { key: 'available', label: 'Available', description: 'Free to assign', tone: 'success' },
              { key: 'assigned', label: 'Assigned', description: 'In use on equipment', tone: 'info' },
              { key: 'expired', label: 'Expired', description: 'Past expiry date', tone: 'danger' },
              { key: 'suspended', label: 'Suspended', description: 'Temporarily withdrawn', tone: 'warning' },
            ]}
          />
        </>}
        extraControls={<WorkbookImportButton />}
        showCreate={canManageLabOperations}
        createLabel="New license"
        onCreate={() => setModalOpen(true)}
        scrollX={3200}
        historyId={historyId}
        historyOpen={historyId !== null}
        historyData={historyData}
        historyLoading={historyLoading}
        onHistoryClose={() => setHistoryId(null)}
      />

      <EquipmentFormModal
        open={modalOpen}
        mode="create"
        title="New license"
        professionalForm
        initialValues={{ license_seats: 1 }}
        fields={[...ownership.fields, ...formFields]}
        onValuesChange={(values) => ownership.setDepartmentId(values.department_id)}
        onSubmit={handleCreateSubmit}
        onCancel={() => setModalOpen(false)}
        loading={form.creating}
      />

      <GuardedDeleteModal
        key={deletingLicense ? deletingLicense.id : 'closed'}
        open={deletingLicense !== null}
        resourceKind="license"
        item={deletingLicense}
        deleting={form.deleting}
        onCancel={() => setDeletingLicense(null)}
        onConfirm={(id) => form.tryDeleteById(id, deletingLicense ?? undefined)}
      />
    </>
  );
}

type LicenseTab = 'inventory' | 'checks' | 'found';
const LICENSE_TABS: readonly LicenseTab[] = ['inventory', 'checks', 'found'];

/** Licenses: the inventory, the license checks agents run, and what they found on lab hardware. */
export default function LicensePage() {
  const canManageLicenseChecks = usePermission('license_check.manage');
  const isLabOperator = usePermission('lab_operations.manage');
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab') as LicenseTab | null;
  const tab: LicenseTab = requested && LICENSE_TABS.includes(requested) && (requested === 'inventory' || isLabOperator) ? requested : 'inventory';
  const checkParam = Number(searchParams.get('check'));
  const checkId = Number.isInteger(checkParam) && checkParam > 0 ? checkParam : undefined;

  const update = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    setSearchParams(next, { replace: true });
  };

  const dispatch = useAppDispatch();
  const attention = useGetLicenseObservationsQuery({ isAttentionRequired: true, pageSize: 1 }, { skip: !isLabOperator });
  const handleLicenseCheckWs = useCallback(() => {
    dispatch(licenseChecksApi.util.invalidateTags(['LicenseCheck']));
  }, [dispatch]);
  useMonitoringReload({
    enabled: isLabOperator,
    eventTypes: ['license_check_updated'],
    onReload: handleLicenseCheckWs,
  });
  const attentionCount = attention.data?.meta.pagination.count ?? 0;

  if (!isLabOperator) return <LicenseInventory />;
  return (
    <Tabs
      activeKey={tab}
      onChange={(key) => update({ tab: key === 'inventory' ? undefined : key, check: undefined })}
      destroyOnHidden
      tabBarStyle={{ marginBottom: 0, paddingInline: 16 }}
      items={[
        { key: 'inventory', label: 'Inventory', children: <LicenseInventory /> },
        {
          key: 'checks',
          label: 'License checks',
          children: (
            <div style={{ padding: 16 }}>
              <LicenseChecksPanel canManageLicenseChecks={canManageLicenseChecks} onShowFound={(id) => update({ tab: 'found', check: String(id) })} />
            </div>
          ),
        },
        {
          key: 'found',
          label: (
            <span>
              Found on lab hardware{' '}
              <Badge count={attentionCount} size="small" title={`${attentionCount} need attention`} />
            </span>
          ),
          children: (
            <div style={{ padding: 16 }}>
              <FoundLicensesPanel checkId={checkId} onClearCheck={() => update({ check: undefined })} />
            </div>
          ),
        },
      ]}
    />
  );
}
