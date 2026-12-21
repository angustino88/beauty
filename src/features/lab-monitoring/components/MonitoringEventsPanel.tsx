import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, DatePicker, Flex, Form, Tag } from "@/components/ui/controls";
import { Table } from "@/components/tables/Table";
import { ExpandTableButton } from "@/components/tables/ExpandTableButton";
import { getApiErrorMessage, notify } from "@/shared/notifications";
import { CloseOutlined, ExportOutlined, ReloadOutlined } from "@/shared/icons";
import type { TablePaginationConfig } from "@/components/ui/controls";
import type { Dayjs } from "dayjs";
import { useGetLabMonitoringListQuery, useLazyGetLabMonitoringExportQuery } from "../api";
import type { ILabMonitoring } from "../types";
import { useLabMonitoringWebSocket } from "../hooks/useLabMonitoringWebSocket";
import { exportMonitoringExcel } from "../utils/export";
import { labMonitoringColumns } from "./labMonitoringColumns";
import styles from "../pages/LabMonitoring.module.css";
import tableStyles from "@/components/tables/AppTable.module.css";
import { TableEmpty } from '@/shared/components/TableEmpty';
import { TableSkeleton } from '@/shared/components/TableSkeleton';
import { countLabel } from '@/shared/utils/countLabel';
import { toOccurredAtBounds } from '../period';

const { RangePicker } = DatePicker;

export interface MonitoringEventsPanelProps {
  benchId?: number;
  computingId?: number;
  computingLabel?: string;
  onClearComputing?: () => void;
}

const MONITORING_EVENT_TYPES = [
  "monitoring_event_created",
  "device_observation_changed",
  "computer_status_change",
] as const;

export function MonitoringEventsPanel({ benchId, computingId, computingLabel, onClearComputing }: MonitoringEventsPanelProps) {
  const [form] = Form.useForm();
  const [rowAdded, setRowAdded] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const prevLengthRef = useRef(0);
  const [period, setPeriod] = useState<{ occurred_at_gte?: string; occurred_at_lt?: string }>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const filter = { bench_id: benchId, computing_id: computingId, ...period };
  const [fetchExport] = useLazyGetLabMonitoringExportQuery();
  const { data, currentData, isFetching, refetch } = useGetLabMonitoringListQuery({ ...filter, page, page_size: pageSize });
  const isInitialFetch = isFetching && currentData === undefined;
  useLabMonitoringWebSocket({
    computingId,
    labId: benchId,
    eventTypes: MONITORING_EVENT_TYPES,
    onReload: refetch,
  });

  const rows = useMemo<ILabMonitoring[]>(() => data?.value ?? [], [data?.value]);

  // Highlight the first row when new data appears (live reload).
  useEffect(() => {
    if (rows.length > 0 && rows.length > prevLengthRef.current) {
      setRowAdded(true);
      prevLengthRef.current = rows.length;
      const timer = setTimeout(() => setRowAdded(false), 3000);
      return () => clearTimeout(timer);
    }
    prevLengthRef.current = rows.length;
  }, [rows]);

  const handleFilterChange = useCallback((_: unknown, allValues: Record<string, unknown>) => {
    const range = allValues?.period as [Dayjs, Dayjs] | undefined;
    setPeriod(toOccurredAtBounds(range));
    setPage(1);
  }, []);

  const clearAllFilters = () => {
    form.resetFields();
    setPeriod({});
    setPage(1);
    onClearComputing?.();
  };

  const handleTableChange = useCallback(
    (pagination: TablePaginationConfig) => {
      if (pagination.current !== page) setPage(pagination.current ?? 1);
      if (pagination.pageSize !== pageSize) setPageSize(pagination.pageSize ?? 10);
    },
    [page, pageSize],
  );

  const handleExport = async () => {
    setExportLoading(true);
    try {
      const result = await fetchExport(filter).unwrap();
      const rows = result.value ?? [];
      await exportMonitoringExcel(rows, "Lab_Monitoring");
      notify.success("Monitoring events exported", {
        description: `Exported ${rows.length} ${rows.length === 1 ? "event" : "events"} to Excel.`,
      });
    } catch (error) {
      notify.error("Unable to export monitoring events", {
        description: getApiErrorMessage(error, "Please try again."),
      });
    } finally {
      setExportLoading(false);
    }
  };

  return (
    <>
      <Form className={tableStyles.toolbar} form={form} onValuesChange={handleFilterChange} style={{ width: "100%" }}>
        <Flex gap={12} wrap="wrap" align="center" style={{ width: "100%" }}>
          <Form.Item name="period" style={{ marginBottom: 0, flex: "1 1 260px", minWidth: 240, maxWidth: 360 }}>
            <RangePicker format="DD MMM YYYY" style={{ width: "100%" }} aria-label="Period" />
          </Form.Item>
          {computingId !== undefined && (
            <Tag closable onClose={onClearComputing} color="purple">
              {computingLabel ?? rows[0]?.computer?.name ?? `Computing #${computingId}`}
            </Tag>
          )}
          <Flex className={tableStyles.actions} gap={8} wrap={false} style={{ marginLeft: "auto" }}>
            <Button icon={<ReloadOutlined />} onClick={() => refetch()}>Refresh</Button>
            <Button icon={<CloseOutlined />} onClick={clearAllFilters}>Clear</Button>
            <ExpandTableButton<ILabMonitoring>
              title="Monitoring events"
              columns={labMonitoringColumns}
              rows={rows}
              rowKey={(record) => record.id}
              loading={isFetching}
              pagination={{
                page,
                pageSize,
                total: data?.total_count ?? rows.length,
                pageSizeOptions: [10, 25, 50, 100],
                onChange: (nextPage, nextSize) => {
                  setPage(nextPage);
                  setPageSize(nextSize);
                },
              }}
              itemLabel="event"
              itemPlural="events"
            />
            <Button icon={<ExportOutlined />} type="primary" onClick={() => void handleExport()} loading={exportLoading}>
              Export
            </Button>
          </Flex>
        </Flex>
      </Form>

      <Table
        className={`${tableStyles.table} ${tableStyles.nowrapHeader} ${styles.monitoringTable}`}
        columns={labMonitoringColumns}
        tableLayout="auto"
        dataSource={rows}
        rowKey="id"
        rowClassName={(_, index) => `${styles.row} ${rowAdded && index === 0 ? styles.highlightRow : ""}`}
        loading={false}
        locale={{ emptyText: isInitialFetch ? <TableSkeleton columns={6} label="Loading monitoring data" /> : <TableEmpty title="No monitoring data" description="Try adjusting the filters." /> }}
        onChange={handleTableChange}
        pagination={{
          total: data?.total_count ?? rows.length,
          pageSizeOptions: [5, 10, 25, 50],
          pageSize,
          showQuickJumper: true,
          showSizeChanger: true,
          defaultPageSize: 10,
          current: page,
          showTotal: (total, range) => `${range[0]}–${range[1]} of ${countLabel(total, 'event')}`,
        }}
        scroll={{ x: 1550, y: "calc(100vh - 360px)" }}
      />
    </>
  );
}
