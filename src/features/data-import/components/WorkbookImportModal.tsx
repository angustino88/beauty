import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Modal, Progress, Segmented, Space, Typography, Upload } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { StepIndicator } from '@/shared/components/StepIndicator';
import type { TableColumnsType, UploadFile } from '@/components/ui/controls';
import { CloudDownloadOutlined, DownloadOutlined, FileExcelOutlined, InboxOutlined } from '@/shared/icons';
import { PixelScene, holdScene, preloadMangoData } from '@/features/pixel-buddy';
import { InlineAlert, getApiErrorMessage, notify } from '@/shared/notifications';
import {
  useApplyWorkbookMutation,
  useCheckWorkbookMutation,
  useDownloadWorkbookExportMutation,
  useDownloadWorkbookTemplateMutation,
  useLazyGetWorkbookImportProgressQuery,
} from '../api.ts';
import { mapApplyErrorDetail, problemsToCsv, sortProblems } from '../mapper.ts';
import type { ApiErrorDetail, ImportMode, ImportProblem, ImportProgress, ImportReport, ImportSheetOutcome } from '../types.ts';
import styles from './WorkbookImportModal.module.css';

const MAX_BYTES = 10 * 1024 * 1024;
const PROGRESS_POLL_MS = 500;

function createProgressKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const rand = Math.floor(Math.random() * 16);
    const value = char === 'x' ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}

interface Props {
  open: boolean;
  onClose: () => void;
}

function apiErrorMessage(error: unknown): string {
  const status = (error as { status?: unknown })?.status;
  if (status === 'TIMEOUT_ERROR') {
    return 'The workbook check or import timed out because the file is very large. Try again or split the workbook into smaller batches.';
  }
  return getApiErrorMessage(error, 'We could not process the workbook. Please try again.');
}

function apiErrorDetails(error: unknown): ApiErrorDetail[] {
  const details = (error as { data?: { error?: { details?: ApiErrorDetail[] } } })?.data?.error?.details;
  return Array.isArray(details) ? details : [];
}

function downloadCsv(problems: ImportProblem[]) {
  const blob = new Blob([String.fromCharCode(0xfeff), problemsToCsv(problems)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'workbook-problems.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 100);
}

type BadgeTone = 'success' | 'info' | 'warning' | 'danger';

const count = (tone: BadgeTone) => (value: number) =>
  value ? (
    <span className={`${styles.badge} ${styles[tone]}`}>{value.toLocaleString()}</span>
  ) : (
    <span className={styles.zeroCount}>0</span>
  );

function sheetColumns(mode: ImportMode): TableColumnsType<ImportSheetOutcome> {
  return [
    { title: 'Sheet', dataIndex: 'name' },
    { title: 'Rows', dataIndex: 'rows', width: 80, align: 'right' },
    { title: 'New', dataIndex: 'created', width: 90, align: 'right', render: count('success') },
    ...(mode === 'upsert'
      ? [{ title: 'Updated', dataIndex: 'updated', width: 100, align: 'right' as const, render: count('info') }]
      : []),
    { title: mode === 'upsert' ? 'Unchanged' : 'Already there', dataIndex: 'existing', width: 120, align: 'right' },
    { title: 'Rows with errors', dataIndex: 'failed', width: 140, align: 'right', render: count('danger') },
  ];
}

const problemColumns: TableColumnsType<ImportProblem> = [
  {
    title: 'Severity',
    dataIndex: 'severity',
    width: 90,
    render: (value: ImportProblem['severity']) =>
      value === 'error' ? (
        <span className={`${styles.badge} ${styles.danger}`}>Error</span>
      ) : (
        <span className={`${styles.badge} ${styles.warning}`}>Warning</span>
      ),
  },
  { title: 'Sheet', dataIndex: 'sheet', width: 160 },
  { title: 'Row', dataIndex: 'row', width: 70, render: (value: number | null) => value ?? '—' },
  { title: 'Column', dataIndex: 'column', width: 170, render: (value: string | null) => value ?? '—' },
  { title: 'Problem', dataIndex: 'message' },
];

const MODE_HELP: Record<ImportMode, string> = {
  create: 'Every asset tag in the file must be new. A tag that already exists is reported as an error.',
  upsert:
    'Rows whose asset tag exists update that record; other rows are created. Blank cells keep the stored value. '
    + 'The asset tag (SKU) itself can never be changed.',
};

function changeSummary(report: ImportReport): string {
  const parts = [`${report.summary.created} new`];
  if (report.mode === 'upsert') parts.push(`${report.summary.updated} updated`);
  return parts.join(', ');
}

export default function WorkbookImportModal({ open, onClose }: Props) {
  const [mode, setMode] = useState<ImportMode>('create');
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [applied, setApplied] = useState<ImportReport | null>(null);
  const [applyProblems, setApplyProblems] = useState<ImportProblem[]>([]);
  const [filter, setFilter] = useState<'all' | 'error' | 'warning'>('all');
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [activeAction, setActiveAction] = useState<'check' | 'apply' | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const activeKeyRef = useRef<string | null>(null);

  const [checkWorkbook, { isLoading: checkLoading }] = useCheckWorkbookMutation();
  const [applyWorkbook, { isLoading: applyLoading }] = useApplyWorkbookMutation();
  const [fetchProgress] = useLazyGetWorkbookImportProgressQuery();
  const [downloadTemplate, { isLoading: downloadingTemplate }] = useDownloadWorkbookTemplateMutation();
  const [downloadExport, { isLoading: exporting }] = useDownloadWorkbookExportMutation();

  // A step stays busy until its result is shown, which can be a moment after the request ends (holdScene).
  const checking = checkLoading || activeAction === 'check';
  const applying = applyLoading || activeAction === 'apply';
  const busy = checking || applying;
  const step = applied ? 2 : report ? 1 : 0;
  // The indicator shows the step being worked on: Check while checking, the import once the check is back, and
  // every step done once it is applied.
  const indicatorStep = applied ? 3 : applying || (report && !checking) ? 2 : checking || report ? 1 : 0;
  const changes = report ? report.summary.created + report.summary.updated : 0;
  const problems = useMemo(() => {
    const source = applyProblems.length ? applyProblems : report?.problems ?? [];
    const sorted = sortProblems(source, (report?.sheets ?? []).map((sheet) => sheet.name));
    return filter === 'all' ? sorted : sorted.filter((problem) => problem.severity === filter);
  }, [applyProblems, report, filter]);
  const alreadyExists = (report?.problems ?? []).some((problem) => problem.code === 'already_exists');

  const stopPolling = useCallback(() => {
    activeKeyRef.current = null;
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const startPolling = useCallback(
    (progressKey: string, action: 'check' | 'apply') => {
      stopPolling();
      activeKeyRef.current = progressKey;
      setActiveAction(action);
      setProgress({
        progressKey,
        status: 'running',
        phase: 'reading',
        percent: 1,
        currentSheet: null,
        processedRows: 0,
        totalRows: 0,
        completedSheets: 0,
        totalSheets: 0,
        message: action === 'check' ? 'Uploading workbook for check…' : 'Uploading workbook for import…',
        updatedAt: new Date().toISOString(),
      });

      const pollOnce = async () => {
        if (activeKeyRef.current !== progressKey) return;
        try {
          const snapshot = await fetchProgress(progressKey, false).unwrap();
          if (activeKeyRef.current === progressKey) {
            setProgress(snapshot);
          }
        } catch {
          // Ignore transient 404s before the server records the first progress snapshot.
        }
      };

      pollTimerRef.current = window.setInterval(() => {
        void pollOnce();
      }, PROGRESS_POLL_MS);
      window.setTimeout(() => {
        void pollOnce();
      }, 200);
    },
    [fetchProgress, stopPolling],
  );

  useEffect(() => () => stopPolling(), [stopPolling]);

  // Load the mango art while the user picks a file, so the scene is ready when the check starts.
  useEffect(() => {
    if (open) preloadMangoData();
  }, [open]);

  const reset = () => {
    stopPolling();
    setFile(null);
    setReport(null);
    setApplied(null);
    setApplyProblems([]);
    setFilter('all');
    setProgress(null);
    setActiveAction(null);
  };

  const close = () => {
    reset();
    onClose();
  };

  const runCheck = async (selected: File, selectedMode: ImportMode) => {
    const progressKey = createProgressKey();
    setFile(selected);
    setApplyProblems([]);
    const startedAt = Date.now();
    startPolling(progressKey, 'check');
    try {
      const result = await checkWorkbook({ file: selected, mode: selectedMode, progressKey }).unwrap();
      await holdScene(startedAt);
      // The dialog was closed or another file chosen while the scene finished.
      if (activeKeyRef.current !== progressKey) return;
      setReport(result);
    } catch (error) {
      setFile(null);
      setReport(null);
      notify.error('Unable to check workbook', { description: apiErrorMessage(error) });
    } finally {
      stopPolling();
      setActiveAction(null);
      setProgress(null);
    }
  };

  // Changing the mode after a check checks the same file again, so the report always matches the mode.
  const changeMode = (next: ImportMode) => {
    setMode(next);
    if (file && !applied) void runCheck(file, next);
  };

  const handleApply = async () => {
    if (!file) return;
    const progressKey = createProgressKey();
    const startedAt = Date.now();
    startPolling(progressKey, 'apply');
    try {
      const result = await applyWorkbook({ file, mode, progressKey }).unwrap();
      await holdScene(startedAt);
      if (activeKeyRef.current !== progressKey) return;
      setApplied(result);
    } catch (error) {
      const details = apiErrorDetails(error);
      if (details.length) {
        setApplyProblems(details.map(mapApplyErrorDetail));
        notify.error('Workbook import blocked', {
          description: 'Resolve the highlighted workbook errors and run the check again.',
        });
      } else {
        notify.error('Unable to import workbook', { description: apiErrorMessage(error) });
      }
    } finally {
      stopPolling();
      setActiveAction(null);
      setProgress(null);
    }
  };

  const download = async (action: () => { unwrap: () => Promise<unknown> }) => {
    try {
      await action().unwrap();
    } catch (error) {
      notify.error('Unable to download workbook', { description: apiErrorMessage(error) });
    }
  };

  const beforeUpload = (candidate: UploadFile & File) => {
    if (!candidate.name.toLowerCase().endsWith('.xlsx')) {
      notify.warning('Unsupported file format', {
        description: 'Choose an Excel workbook (.xlsx).',
      });
    } else if (candidate.size > MAX_BYTES) {
      notify.warning('Workbook exceeds size limit', {
        description: 'The workbook must not exceed 10 MB.',
      });
    } else {
      void runCheck(candidate, mode);
    }
    return Upload.LIST_IGNORE;
  };

  const modeSwitch = (
    <div className={styles.group}>
      <span className={styles.groupLabel} id="workbook-mode-label">What the upload does</span>
      <Segmented<ImportMode>
        aria-labelledby="workbook-mode-label"
        value={mode}
        onChange={(value) => changeMode(value)}
        disabled={busy}
        options={[
          { label: 'Create new records', value: 'create' },
          { label: 'Update existing records', value: 'upsert' },
        ]}
      />
    </div>
  );

  const downloads = (
    <div className={styles.group}>
      <span className={styles.groupLabel}>Get a workbook</span>
      <div className={styles.buttons}>
        <Button icon={<DownloadOutlined />} loading={downloadingTemplate} onClick={() => download(downloadTemplate)}>
          Blank template
        </Button>
        <Button icon={<CloudDownloadOutlined />} loading={exporting} onClick={() => download(downloadExport)}>
          Current data
        </Button>
      </div>
    </div>
  );

  // One panel: before a file is chosen, the downloads and the mode switch on
  // one row of equal-height controls; the mode's rule sits under them.
  const setupPanel = (withDownloads: boolean) => (
    <section className={styles.setup} aria-label="Workbook and import mode">
      <div className={styles.setupRow}>
        {withDownloads && downloads}
        {modeSwitch}
      </div>
      <p className={styles.modeHelp}>{MODE_HELP[mode]}</p>
    </section>
  );

  // While a workbook is checked or saved, the mango feeds files into the machine beside the progress bar.
  // It stays up at least one toss (holdScene), so a quick check never flashes it past. Not while
  // waiting for another import: nothing is moving then.
  const importScene = busy && progress?.phase !== 'waiting_lock' && (
    <PixelScene scene="import" scale={2} repeat className={styles.scene} />
  );

  const progressPanel = busy && (
    <InlineAlert
      variant="info"
      title={
        progress?.phase === 'waiting_lock'
          ? 'Waiting for another import to finish…'
          : activeAction === 'apply'
            ? `Importing ${file?.name ?? 'workbook'}…`
            : `Checking ${file?.name ?? 'workbook'}…`
      }
      description={(
        <Space direction="vertical" size={4} style={{ width: '100%' }}>
          <Progress percent={progress?.percent ?? 1} status="active" />
          <Space style={{ justifyContent: 'space-between', width: '100%' }} wrap>
            <Typography.Text type="secondary">
              {progress?.message || (activeAction === 'apply' ? 'Starting import…' : 'Starting check…')}
            </Typography.Text>
            {progress && progress.totalRows > 0 && (
              <Typography.Text type="secondary">
                {progress.currentSheet ? `${progress.currentSheet} · ` : ''}
                Sheet {Math.min(progress.completedSheets + (progress.currentSheet ? 1 : 0), progress.totalSheets)} / {progress.totalSheets}
                {' · '}
                {progress.processedRows.toLocaleString()} / {progress.totalRows.toLocaleString()} rows
              </Typography.Text>
            )}
          </Space>
        </Space>
      )}
    />
  );

  const footer = [
    <Button key="close" onClick={close}>{applied ? 'Close' : 'Cancel'}</Button>,
    step === 1 && (
      <Button key="again" onClick={reset} disabled={busy}>Choose another file</Button>
    ),
    step === 1 && (
      <Button key="apply" type="primary" loading={applying}
        disabled={!report?.isValid || applyProblems.length > 0 || changes === 0 || checking}
        onClick={handleApply}>
        {mode === 'upsert' ? `Apply ${changes} changes` : `Import ${changes} rows`}
      </Button>
    ),
  ].filter(Boolean);

  return (
    <Modal open={open} onCancel={close} maskClosable={!busy} title="Excel import and export" width={980} footer={footer} destroyOnHidden>
      <StepIndicator
        label="Import progress"
        current={indicatorStep}
        busy={busy}
        style={{ marginBottom: 20 }}
        items={[{ title: 'Choose file' }, { title: 'Check' }, { title: mode === 'upsert' ? 'Update' : 'Import' }]}
      />

      {step === 0 && (
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <InlineAlert
            variant="info"
            title="One workbook for reference data, spaces and equipment"
            description={(
              <>
                To add records, fill the <b>blank template</b> from left to right. To change records, edit the
                <b> current data</b> and upload it with <b>Update existing records</b>. The check lists every problem
                and saves nothing; the import then saves every row, or nothing if any row has an error.
              </>
            )}
          />
          {setupPanel(true)}
          {importScene}
          {progressPanel}
          <Upload.Dragger accept=".xlsx" multiple={false} showUploadList={false} beforeUpload={beforeUpload}
            disabled={checking}>
            <p className="lm-ui-upload-drag-icon">{checking ? <FileExcelOutlined /> : <InboxOutlined />}</p>
            <p className="lm-ui-upload-text">{checking ? 'Checking the workbook…' : 'Click or drop the filled workbook here'}</p>
            <p className="lm-ui-upload-hint">.xlsx, at most 10 MB and 5,000 rows per sheet</p>
          </Upload.Dragger>
        </Space>
      )}

      {step === 1 && report && (
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          {setupPanel(false)}
          {importScene}
          {progressPanel}
          {applyProblems.length > 0 ? (
            <InlineAlert
              variant="error"
              title="Nothing was imported"
              description="The data changed since the check, or the import found new problems. Fix them and check again."
            />
          ) : report.isValid && changes === 0 ? (
            <InlineAlert
              variant="info"
              title="Nothing to change"
              description="Every row matches the data in the system."
            />
          ) : report.isValid ? (
            <InlineAlert
              variant="success"
              title={`Ready: ${changeSummary(report)}`}
              description={`${report.summary.existing} rows match the system and stay as they are.${
                report.summary.warningCount ? ` ${report.summary.warningCount} warnings: review them before importing.` : ''}`}
            />
          ) : (
            <InlineAlert
              variant="error"
              title={`${report.summary.errorCount} problems must be fixed before the import`}
              description={alreadyExists && mode === 'create'
                ? 'Some asset tags already exist. To change those records, choose Update existing records.'
                : 'Fix them in the workbook and upload it again. Nothing has been saved.'}
              action={alreadyExists && mode === 'create'
                ? <Button size="small" onClick={() => changeMode('upsert')}>Update existing records</Button>
                : undefined}
            />
          )}
          {report.unknownSheets.length > 0 && (
            <InlineAlert variant="warning" title={`Sheets not read: ${report.unknownSheets.join(', ')}`} />
          )}
          <Typography.Text type="secondary">File: {file?.name} · template {report.templateVersion ?? '—'}</Typography.Text>
          <Table<ImportSheetOutcome> size="small" rowKey="key" pagination={false} columns={sheetColumns(report.mode)}
            dataSource={report.sheets.filter((sheet) => sheet.rows > 0)} loading={checking} />
          {(applyProblems.length > 0 || report.problems.length > 0) && (
            <>
              <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                <Segmented value={filter} onChange={(value) => setFilter(value as typeof filter)} options={[
                  { label: 'All', value: 'all' },
                  { label: 'Errors', value: 'error' },
                  { label: 'Warnings', value: 'warning' },
                ]} />
                <Button size="small" icon={<DownloadOutlined />} onClick={() => downloadCsv(problems)}>
                  Download problems (CSV)
                </Button>
              </Space>
              <Table<ImportProblem> size="small" columns={problemColumns} dataSource={problems}
                rowKey={(p) => `${p.severity}|${p.sheet}|${p.row}|${p.column}|${p.code}|${p.message}`}
                pagination={{ pageSize: 10, showSizeChanger: false }} />
            </>
          )}
        </Space>
      )}

      {step === 2 && applied && (
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <PixelScene scene="imported" scale={2} once className={styles.scene} />
          <InlineAlert
            variant="success"
            title={`Saved: ${changeSummary(applied)}`}
            description={`${applied.summary.existing} rows matched the system and were left as they are.`}
          />
          <Table<ImportSheetOutcome> size="small" rowKey="key" pagination={false} columns={sheetColumns(applied.mode)}
            dataSource={applied.sheets.filter((sheet) => sheet.rows > 0)} />
        </Space>
      )}
    </Modal>
  );
}
