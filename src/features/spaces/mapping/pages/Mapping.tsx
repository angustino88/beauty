import { useState, type Key } from "react";
import { Button, Card, Dropdown, Empty, Grid, Segmented, type TableProps } from "@/components/ui/controls";
import { Table } from "@/components/tables/Table";
import { ExpandTableButton } from "@/components/tables/ExpandTableButton";
import { InlineAlert } from "@/shared/notifications";
import {
  AppstoreOutlined,
  CheckCircleFilled,
  ClearOutlined,
  ExclamationCircleFilled,
  DownloadOutlined,
  LayoutOutlined,
  ReloadOutlined,
  TableOutlined,
  WarningFilled,
} from "@/shared/icons";
import { PageHeader } from "@/components/layout/PageHeader";
import { FullTextSearch } from "@/components/inputs/FullTextSearch";
import { TooltipButton } from "@/components/layout/TooltipButton";
import { WorkbookImportButton } from "@/features/data-import";
import { printDeviceLabel } from "@/features/lab-equipment/shared";
import type { MappingState, ResourceMappingRow, TableFilters } from "../types";
import { useMappingTable } from "../hooks/useMappingTable";
import { useMappingExport } from "../hooks/useMappingExport";
import { buildMappingColumns } from "../columns/mappingColumns";
import type { MappingAssetKind } from "../columns/mappingColumnRenderers";
import { MappingVisualization } from "../components/MappingVisualization";
import { BenchPlacementModal } from "../components/modals/BenchPlacementModal";
import { MappingAssetsModal } from "../components/modals/MappingAssetsModal";
import { EquipmentAssignmentModal } from "../components/modals/EquipmentAssignmentModal";
import tableStyles from "@/features/lab-equipment/shared/components/layout/EquipmentTable.module.css";
import styles from "../columns/MappingTable.module.css";
import { usePermission } from '@/features/auth/hooks/useCan';

type MappingViewMode = "table" | "visualization";

const STATE_CARDS = [
  { state: "fully_mapped", label: "Placed & equipped", icon: CheckCircleFilled, hint: "Station, room and equipment assigned" },
  { state: "needs_equipment", label: "Needs equipment", icon: ExclamationCircleFilled, hint: "Placed, but no equipment assigned" },
  { state: "needs_placement", label: "Needs placement", icon: WarningFilled, hint: "Missing a station or room" },
] as const;

const printLabels = (row: ResourceMappingRow) => {
  if (row.room) printDeviceLabel({ sku: row.room.sku, name: row.room.name });
  if (row.station) printDeviceLabel({ sku: row.station.sku, name: row.station.name });
  printDeviceLabel({ sku: row.bench.sku, name: row.bench.name });
  row.equipment.forEach((item) => printDeviceLabel({ sku: item.sku, name: item.name }));
};

export default function MappingPage() {
  const canEdit = usePermission("lab_operations.manage");
  const { lg } = Grid.useBreakpoint();

  const [viewMode, setViewMode] = useState<MappingViewMode>("table");
  const [assetTarget, setAssetTarget] = useState<{ row: ResourceMappingRow; kind: MappingAssetKind } | null>(null);
  const [placementTarget, setPlacementTarget] = useState<ResourceMappingRow | null>(null);
  const [assignmentTarget, setAssignmentTarget] = useState<ResourceMappingRow | null>(null);

  const table = useMappingTable();
  const exporter = useMappingExport(table.params);
  // Modals read the refetched row, so they show the changes made inside them; the row they were opened with is the
  // fallback when a filter drops it from the page meanwhile.
  const liveRow = (target: ResourceMappingRow | null) =>
    target ? (table.rows.find((row) => row.id === target.id) ?? target) : null;

  const activeState = (table.filters.state?.[0] as MappingState | undefined) ?? null;
  const hasFilters = Boolean(table.search) || Object.values(table.filters).some((value) => value?.length);

  const applyFilters = (next: TableFilters) => {
    table.setFilters(next);
    table.setPage(1);
  };
  const toggleState = (state: MappingState) =>
    applyFilters({ ...table.filters, state: activeState === state ? null : [state] });
  const resetFilters = () => {
    table.setSearch("");
    applyFilters({});
  };

  const columns = buildMappingColumns({
    filters: table.filters,
    filterOptions: table.filterOptions,
    canEdit,
    pinColumns: Boolean(lg),
    onViewAssets: (row, kind) => setAssetTarget({ row, kind }),
    onPlace: setPlacementTarget,
    onAssignEquipment: setAssignmentTarget,
    onPrintLabels: printLabels,
  });

  const handleTableChange: TableProps<ResourceMappingRow>["onChange"] = (
    pagination, nextFilters, _sorter, extra,
  ) => {
    table.setPageSize(pagination.pageSize ?? table.pageSize);
    if (extra.action === "paginate") {
      table.setPage(pagination.current ?? 1);
      return;
    }
    // The summary cards control state independently of the column filters.
    const safe: TableFilters = { state: table.filters.state };
    for (const [key, value] of Object.entries(nextFilters)) {
      safe[key] = value ? value.filter((item): item is Key => typeof item !== "boolean") : null;
    }

    applyFilters(safe);
  };

  const { summary } = table;
  const equippedShare = summary.benches ? Math.round((summary.fully_mapped / summary.benches) * 100) : 0;

  return (
    <div className={styles.page}>
      <PageHeader title="Lab equipment mapping" description="Find benches by placement, equipment, or mapping status." />

      <section className={styles.kpis} aria-label="Mapping summary">
        <div className={styles.kpiTotal}>
          <span className={styles.kpiLabel}>Benches</span>
          <strong>{table.isLoading ? "—" : summary.benches}</strong>
          <span className={styles.kpiHint}>
            {table.isLoading ? " " : `${equippedShare}% placed & equipped · ${summary.equipment} ${summary.equipment === 1 ? "unit" : "units"}`}
          </span>
          <span className={styles.kpiBar} aria-hidden="true">
            <span style={{ width: `${equippedShare}%` }} />
          </span>
        </div>
        {STATE_CARDS.map(({ state, label, icon: Icon, hint }) => (
          <button
            key={state}
            type="button"
            className={styles.kpiCard}
            data-state={state}
            aria-pressed={activeState === state}
            onClick={() => toggleState(state)}
            title={activeState === state ? "Show all benches" : "Show only these benches"}
          >
            <span className={styles.stateTag} data-state={state}>
              <Icon aria-hidden="true" />
              {label}
            </span>
            <strong>{table.isLoading ? "—" : summary[state]}</strong>
            <span className={styles.kpiHint}>{hint}</span>
          </button>
        ))}
      </section>

      <Card className={tableStyles.tableCard}>
        <div className={styles.toolbar}>
          <FullTextSearch
            className={styles.search}
            value={table.search}
            onSearch={(value) => {
              table.setSearch(value);
              table.setPage(1);
            }}
            placeholder="Search bench, station, room or equipment (SKU or name)"
          />
          <div className={styles.toolbarActions}>
            <Segmented<MappingViewMode>
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: "table", label: "Table", icon: <TableOutlined /> },
                { value: "visualization", label: "Diagram", icon: <LayoutOutlined /> },
              ]}
            />
            <TooltipButton responsive tooltip="Clear search and filters" icon={<ClearOutlined />}
              onClick={resetFilters} disabled={!hasFilters}>
              Clear filters
            </TooltipButton>
            <TooltipButton responsive tooltip="Reload mapping" icon={<ReloadOutlined />}
              onClick={() => void table.refetch()}>
              Refresh
            </TooltipButton>
            <ExpandTableButton<ResourceMappingRow>
              title="Mapping"
              columns={columns}
              rows={table.rows}
              rowKey={(record) => record.id}
              loading={table.loading}
              pagination={{
                page: table.page,
                pageSize: table.pageSize,
                total: table.total,
                pageSizeOptions: [10, 25, 50, 100],
                onChange: (page, pageSize) => {
                  table.setPage(page);
                  table.setPageSize(pageSize);
                },
              }}
              search={{
                value: table.search,
                onChange: (value) => {
                  table.setSearch(value);
                  table.setPage(1);
                },
                placeholder: "Search bench, station, room or equipment (SKU or name)",
              }}
              itemLabel="bench"
              itemPlural="benches"
            />
            <WorkbookImportButton variant="shared" />
            <Dropdown
              menu={{
                items: [
                  { key: "mapping", icon: <AppstoreOutlined />, label: "Mapping (filtered rows, .xlsx)" },
                  { key: "audits", icon: <DownloadOutlined />, label: "Bench audit history (.xlsx)" },
                ],
                onClick: ({ key }) => {
                  if (key === "mapping") void exporter.handleExportMapping();
                  else void exporter.handleExportAudits();
                },
              }}
            >
              <Button icon={<DownloadOutlined />} loading={exporter.exportMappingLoading || exporter.exportAuditLoading}>
                Export reports
              </Button>
            </Dropdown>
          </div>
        </div>

        {table.error && (
          <InlineAlert
            variant="error"
            className={styles.error}
            title="Unable to load resource mapping"
            description="Check your connection and try again."
            onRetry={() => void table.refetch()}
          />
        )}

        {viewMode === "table" ? (
          <Table<ResourceMappingRow>
            className={`${tableStyles.table} ${styles.mappingTable}`}
            rowKey="id"
            size="middle"
            loading={false}
            columns={columns}
            dataSource={table.rows}
            sticky={{ offsetHeader: 0 }}
            tableLayout="fixed"
            scroll={{ x: 1045 }}
            onChange={handleTableChange}
            locale={{
              emptyText: table.loading && table.rows.length === 0 ? <span style={{ display: "none" }} /> : (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={hasFilters ? "No bench matches the search and filters." : "No benches yet."}>
                  {hasFilters && <Button onClick={resetFilters}>Reset filters</Button>}
                </Empty>
              ),
            }}
            pagination={{
              total: table.total,
              current: table.page,
              pageSize: table.pageSize,
              pageSizeOptions: [10, 25, 50, 100],
              showSizeChanger: true,
              showQuickJumper: Boolean(lg),
              showTotal: (total, [from, to]) => `${from}–${to} of ${total} benches`,
            }}
          />
        ) : (
          <MappingVisualization
            rows={table.rows}
            loading={false}
            page={table.page}
            pageSize={table.pageSize}
            total={table.total}
            onPageChange={(page, pageSize) => {
              table.setPage(page);
              table.setPageSize(pageSize);
            }}
          />
        )}
      </Card>

      <MappingAssetsModal
        row={liveRow(assetTarget?.row ?? null)}
        kind={assetTarget?.kind ?? "equipment"}
        onClose={() => setAssetTarget(null)}
      />

      {canEdit && (
        <>
          {/* Saving invalidates the mapping list, which refetches on its own. */}
          <BenchPlacementModal
            open={placementTarget !== null}
            row={liveRow(placementTarget)}
            onClose={() => setPlacementTarget(null)}
            onSuccess={() => undefined}
          />
          <EquipmentAssignmentModal
            open={assignmentTarget !== null}
            row={liveRow(assignmentTarget)}
            onClose={() => setAssignmentTarget(null)}
            onSuccess={() => undefined}
          />
        </>
      )}
    </div>
  );
}
