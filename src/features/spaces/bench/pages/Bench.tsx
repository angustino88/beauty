import { useVisualModelField } from "@/features/interactive-dashboard/models/useVisualModelField";
import { useLabsBenchTypesOptionsRetrieveQuery, useLabsStationsOptionsRetrieveQuery, useLabsStationsSlotsRetrieveByStationIdQuery } from "@/shared/api/generated/api";
import { WorkbookImportButton } from "@/features/data-import";
import { useGetUsersQuery } from "@/features/lab-equipment/shared";
import { toResourceOption } from "@/components/inputs/ResourceOption";
import { useCallback, useMemo, useState } from "react";
import { skipToken } from "@reduxjs/toolkit/query";
import {
  EquipmentPageLayout,
  EquipmentFormModal,
  GuardedDeleteModal,
  createActionsRenderer,
  printDeviceLabel,
  type GuardedDeleteInitialMode,
} from "@/features/lab-equipment/shared";
import type { FieldConfig } from "@/features/lab-equipment/shared";
import { BENCH_DETAILS, detailPayload, editableDetails, singleFilterId } from "../../shared/resourceForm";
import { changedReference, ownershipFormValues, ownershipPayload } from '../../../../shared/utils/resourceReferences.ts';
import { referenceOptions, useOwnershipFields } from "@/features/lab-equipment/shared/hooks/useOwnershipFields";
import type { IBench, IBenchPayload } from "../types";
import SpaceOverview from "../../shared/SpaceOverview";
import { useGetBenchGroupsQuery, useGetBenchFiltersQuery } from "../api";
import { useBenchTable } from "../hooks/useBenchTable";
import { useBenchForm } from "../hooks/useBenchForm";
import { buildBenchColumns } from "../columns/benchColumns";
import { facetToAntdFilters, getFacetOptions } from "@/features/lab-equipment/shared/facets/filterFacets";
import { useCanIn, usePermission } from '@/features/auth/hooks/useCan';
import { useGetBenchMappingQuery } from "@/features/spaces/mapping/api";
import { EquipmentAssignmentModal } from "@/features/spaces/mapping/components/modals/EquipmentAssignmentModal";
import { buildStationSlotOptions, getStationSlotsHint } from "../../shared/slotOptions";
import { NO_AUTO_REFRESH_QUERY_OPTIONS, toggleStatusOverviewFilter } from "@/features/lab-equipment/shared/utils/telemetryFormatting";
import { normalizeStatusKey } from "@/shared/status/statusTone";

export default function BenchPage() {
  const canManageLabOperations = usePermission("lab_operations.manage");
  const canIn = useCanIn();

  const table = useBenchTable();
  const form = useBenchForm();
  const filteredParentId = singleFilterId(table.filters.location);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editingBench, setEditingBench] = useState<IBench | null>(null);
  const visualModel = useVisualModelField("benches", editingBench?.id ?? null);
  const [deleteModal, setDeleteModal] = useState<{ item: IBench; mode: GuardedDeleteInitialMode } | null>(null);
  const [managingBench, setManagingBench] = useState<IBench | null>(null);

  const ownership = useOwnershipFields(createModalOpen || editingBench !== null, editingBench);

  const { data: managingMappingRow, refetch: refetchManagingMapping } = useGetBenchMappingQuery(
    managingBench ? managingBench.id : skipToken,
  );

  const { data: benchGroups } = useGetBenchGroupsQuery(undefined, NO_AUTO_REFRESH_QUERY_OPTIONS);
  const { data: facets } = useGetBenchFiltersQuery(undefined, NO_AUTO_REFRESH_QUERY_OPTIONS);

  const { data: stationOptionsData } = useLabsStationsOptionsRetrieveQuery({
    includeIds: filteredParentId ? [filteredParentId] : undefined,
  }, NO_AUTO_REFRESH_QUERY_OPTIONS);
  const stationOptions = useMemo(
    () => (stationOptionsData?.data ?? []).map((station) => toResourceOption(station)),
    [stationOptionsData],
  );

  // The slot list follows the station chosen in whichever form is open.
  const [formStationId, setFormStationId] = useState<number | null>(null);
  const { currentData: slotsData, isFetching: slotsLoading, isSuccess: slotsLoaded } = useLabsStationsSlotsRetrieveByStationIdQuery(
    formStationId == null ? skipToken : { stationId: formStationId, pageSize: 100 },
  );
  const editingStationId = editingBench ? (editingBench.setup_location_id ?? editingBench.station?.id ?? null) : null;
  const currentSlotId = editingBench && formStationId === editingStationId ? (editingBench.station_slot_id ?? null) : null;
  const currentSlotLabel = editingBench && formStationId === editingStationId ? (editingBench.station_slot_name ?? null) : null;
  const { classified: classifiedSlots, options: slotOptions } = useMemo(
    () => buildStationSlotOptions(slotsData?.data ?? [], { currentSlotId, currentSlotLabel }),
    [slotsData, currentSlotId, currentSlotLabel],
  );
  const slotsHint = getStationSlotsHint(formStationId != null, slotsLoaded, slotsData?.data ?? [], classifiedSlots);
  const handleFormValues = (values: Record<string, unknown>) => {
    ownership.setDepartmentId(values.department_id);
    setFormStationId(values.setup_location_id == null || values.setup_location_id === '' ? null : Number(values.setup_location_id));
  };

  const groupOptions = referenceOptions(benchGroups, editingBench?.bench_group);

  const facetFilters = useCallback((keys: string[], fallback?: Array<{ text: string; value: string }>) =>
    facetToAntdFilters(getFacetOptions(facets, ...keys))?.map(({ text, value }) => ({
      text: String(text),
      value: String(value),
    })) ?? fallback ?? [], [facets]);
  const groupFallback = useMemo(() => (benchGroups ?? []).map((group) => ({ text: group.name, value: String(group.id) })), [benchGroups]);
  const groupFilters = useMemo(() => facetFilters(['bench_group', 'bench_group_id', 'group'], groupFallback), [facetFilters, groupFallback]);
  // ID-valued filters ship no choices in `/filters` (only an options_key), so list them from the selectors.
  const { data: benchTypeOptions } = useLabsBenchTypesOptionsRetrieveQuery({}, NO_AUTO_REFRESH_QUERY_OPTIONS);
  const { data: users } = useGetUsersQuery(NO_AUTO_REFRESH_QUERY_OPTIONS);
  const typeFallback = useMemo(() => (benchTypeOptions?.data ?? []).map((t) => ({ text: String(t.name || t.sku || t.id), value: String(t.id) })), [benchTypeOptions]);
  const stationFallback = useMemo(() => stationOptions.map((s) => ({ text: s.selectedLabel, value: String(s.value) })), [stationOptions]);
  const ownerFallback = useMemo(() => (users ?? []).map((u) => ({ text: u.display_name || u.username || String(u.id), value: String(u.id) })), [users]);
  const typeFilters = useMemo(() => facetFilters(['type', 'type_id', 'bench_type'], typeFallback), [facetFilters, typeFallback]);
  const locationFilters = useMemo(() => facetFilters(['setup_location', 'setup_location_id', 'location', 'room'], stationFallback), [facetFilters, stationFallback]);
  const ownerFilters = useMemo(() => facetFilters(['owner', 'owner_id', 'primary_owner'], ownerFallback), [facetFilters, ownerFallback]);

  const [benchTypeSearch, setBenchTypeSearch] = useState('');
  const formBenchTypes = useLabsBenchTypesOptionsRetrieveQuery({
    q: benchTypeSearch.trim() || undefined,
    includeIds: editingBench?.bench_type ? [editingBench.bench_type.id] : undefined,
  }, { skip: !createModalOpen && !editingBench });
  const formFields: FieldConfig[] = [
      // The SKU identifies the bench and cannot change after creation (the API refuses a changed SKU).
      { name: "sku", label: "SKU", type: "text", required: true, disabledInEdit: true },
      { name: "name", label: "Name", type: "text", required: true },
      { name: "type_id", section: "Classification", apiField: "type", label: "Bench Type", type: "select", essential: true,
        options: referenceOptions(formBenchTypes.currentData?.data, editingBench?.bench_type),
        onSearch: setBenchTypeSearch, loading: formBenchTypes.isFetching },
      { name: "bench_group_id", section: "Classification", apiField: "bench_group", label: "Bench Group", type: "select", options: groupOptions },
      ...ownership.fields,
      { name: "setup_location_id", section: "Location", essential: true, label: "Station", type: "select", options: stationOptions },
      {
        name: "station_slot_id", section: "Location",
        apiField: "station_slot",
        label: "Station Slot",
        type: "select",
        dependsOn: ["setup_location_id"],
        options: slotOptions,
        loading: slotsLoading,
        placeholder: formStationId == null ? "Select a station first" : "Select a slot (optional)",
        searchHint: slotsHint,
        help: slotsHint && !slotsLoading ? slotsHint : undefined,
      },
      ...editableDetails(BENCH_DETAILS),
      { name: "remark", section: "Notes", label: "Remark", type: "textarea" },
      { name: "image", label: "Image", type: "image" },
  ];

  const actionsRenderer = createActionsRenderer<IBench>({
    canManageLabOperations,
    canChange: (record) => canIn('lab_operations.manage', record.department?.id ?? null),
    onEdit: (id) => setEditingBench(table.rows.find((bench) => bench.id === id) ?? null),
    deleting: form.deleting || form.forceDeleting,
    onDelete: (_id, record) => setDeleteModal({ item: record, mode: 'standard' }),
    onPrint: (item) => printDeviceLabel({ sku: item.sku, name: item.name }),
  });

  const columns = buildBenchColumns({
    canManageLabOperations,
    activeFilters: table.filters,
    groupFilters,
    typeFilters,
    locationFilters,
    ownerFilters,
    actionsRenderer,
    onManageEquipment: (bench) => setManagingBench(bench),
  });

  const fallbackMappingRow = useMemo(() => {
    if (!managingBench) return null;
    return {
      id: managingBench.id,
      bench: {
        id: managingBench.id,
        sku: managingBench.sku,
        name: managingBench.name,
        setup_location_id: managingBench.setup_location_id ?? null,
        station_slot_id: managingBench.station_slot_id ?? null,
      },
      station: managingBench.station ?? null,
      station_slot: null,
      room: managingBench.room ?? null,
      room_slot: null,
      equipment: [],
      licenses: [],
      status: {
        state: "needs_equipment" as const,
        is_fully_mapped: false,
        has_room: Boolean(managingBench.room),
        has_station: Boolean(managingBench.station),
        equipment_count: managingBench.equipment_count ?? 0,
        license_count: 0,
      },
    };
  }, [managingBench]);

  return (
    <>
      <EquipmentPageLayout<IBench>
        extraControls={<WorkbookImportButton />}
        professionalTable
        spaceKind="bench"
        title="Benches"
        description="Find benches by location, group, and assigned equipment."
        equipmentType="bench"
        customSummary={(
          <SpaceOverview
            kind="bench"
            activeStatuses={table.filters.status}
            onStatusSelect={(statusKey) => {
              table.setFilters({
                ...table.filters,
                status: toggleStatusOverviewFilter(table.filters.status, statusKey, normalizeStatusKey),
              });
            }}
          />
        )}
        columns={columns}
        rows={table.rows}
        totalRecords={table.totalRecords}
        loading={table.isFetching}
        onRefetch={table.refetch}
        page={table.page}
        pageSize={table.pageSize}
        onPageChange={(p, ps) => {
          table.setPage(p);
          table.setPageSize(ps);
        }}
        search={table.search}
        onSearchChange={table.setSearch}
        filters={table.filters}
        onFiltersChange={table.setFilters as (filters: Record<string, import("react").Key[] | null>) => void}
        showCreate={canManageLabOperations}
        createLabel="New Bench"
        onCreate={() => setCreateModalOpen(true)}
        scrollX={1600}
        searchPlaceholder="Search by SKU, Name..."
      />

      <EquipmentFormModal
        professionalForm
        open={createModalOpen}
        mode="create"
        title="New Bench"
        initialValues={{ setup_location_id: filteredParentId }}
        fields={formFields}
        onValuesChange={handleFormValues}
        onSubmit={async (values, imageFile) => {
          await form.createFromValues(values, imageFile);
          setCreateModalOpen(false);
          setFormStationId(null);
          void table.refetch();
        }}
        onCancel={() => {
          setCreateModalOpen(false);
          setFormStationId(null);
        }}
        loading={form.creating}
      />
      <EquipmentFormModal
        professionalForm
        open={editingBench !== null}
        mode="edit"
        title="Edit Bench"
        fields={visualModel.field ? [...formFields, visualModel.field] : formFields}
        onValuesChange={handleFormValues}
        initialValues={editingBench ? {
          ...editingBench,
          ...ownershipFormValues(editingBench),
          bench_group_id: editingBench.bench_group?.id,
          type_id: editingBench.bench_type?.id,
          setup_location_id: editingBench.setup_location_id ?? editingBench.station?.id,
          station_slot_id: editingBench.station_slot_id,
          visual_model_id: visualModel.value,
        } : undefined}
        onSubmit={async (values, imageFile) => {
          if (!editingBench) return;
          const payload: IBenchPayload = {
            ...ownershipPayload(values, editingBench),
            ...detailPayload(BENCH_DETAILS, values, { ...editingBench }),
            name: String(values.name ?? ''),
            bench_group_id: changedReference(values.bench_group_id, editingBench.bench_group?.id),
            type_id: changedReference(values.type_id, editingBench.bench_type?.id),
            remark: values.remark == null ? (editingBench.remark ?? "") : String(values.remark),
          };
          const nextStation = values.setup_location_id == null ? null : Number(values.setup_location_id);
          const currentStation = editingBench.setup_location_id ?? editingBench.station?.id ?? null;
          const nextSlot = nextStation == null || values.station_slot_id == null ? null : Number(values.station_slot_id);
          if (nextStation !== currentStation || nextSlot !== (editingBench.station_slot_id ?? null)) {
            // Station and slot are written together: a slot always belongs to the station sent with it.
            payload.setup_location_id = nextStation;
            payload.station_slot_id = nextSlot;
          }
          await form.updateInline(editingBench.id, payload);
          await visualModel.save(editingBench.id, values.visual_model_id);
          if (imageFile) await form.updateImage(editingBench.id, imageFile);
          else if (imageFile === null) await form.removeImage(editingBench.id);
          setEditingBench(null);
          setFormStationId(null);
          void table.refetch();
        }}
        onCancel={() => {
          setEditingBench(null);
          setFormStationId(null);
        }}
        loading={form.updating}
      />

      <GuardedDeleteModal
        key={deleteModal ? `${deleteModal.item.id}-${deleteModal.mode}` : 'closed'}
        open={deleteModal !== null}
        resourceKind="bench"
        item={deleteModal?.item ?? null}
        initialMode={deleteModal?.mode ?? 'standard'}
        deleting={form.deleting}
        forceDeleting={form.forceDeleting}
        onCancel={() => setDeleteModal(null)}
        onConfirm={(id) => form.tryDeleteById(id, deleteModal?.item)}
        onForceDelete={(id, reason) => form.forceDeleteById(id, reason, deleteModal?.item)}
        onManageEquipment={
          canManageLabOperations && deleteModal
            ? () => setManagingBench(deleteModal.item)
            : undefined
        }
      />

      <EquipmentAssignmentModal
        open={managingBench !== null}
        row={managingMappingRow ?? fallbackMappingRow}
        onClose={() => setManagingBench(null)}
        onSuccess={() => {
          void refetchManagingMapping();
          void table.refetch();
        }}
      />
    </>
  );
}
