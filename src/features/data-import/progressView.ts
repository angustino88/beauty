import type { ImportProgress } from './types.ts';

export type ProgressAction = 'check' | 'apply';
export type ProgressTone = 'active' | 'waiting' | 'done' | 'failed';

/** What the import progress card shows, worked out from one progress snapshot. */
export interface ProgressView {
  tone: ProgressTone;
  /** "Checking sample.xlsx", "Importing sample.xlsx", "Waiting to import". */
  title: string;
  /** One line under the title: the sheet being read or what is happening now. */
  detail: string;
  /** 0 to 100, or null while the amount of work is not known yet (the bar then moves without a value). */
  percent: number | null;
  /** "36 of 3,169 rows", once the server knows the row count. */
  rows: string | null;
  /** "Sheet 1 of 21", once the server knows the sheet count. */
  sheets: string | null;
}

const VERB: Record<ProgressAction, string> = { check: 'Checking', apply: 'Importing' };

function count(value: number): string {
  return Math.max(0, Math.round(value)).toLocaleString('en-US');
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function describeImportProgress(
  progress: ImportProgress | null,
  action: ProgressAction,
  fileName: string | null | undefined,
): ProgressView {
  const name = fileName || 'workbook';
  const phase = progress?.phase ?? 'reading';
  const knowsRows = !!progress && progress.totalRows > 0;
  const knowsSheets = !!progress && progress.totalSheets > 0;
  const currentSheetNumber = progress
    ? Math.min(progress.completedSheets + (progress.currentSheet ? 1 : 0), progress.totalSheets)
    : 0;

  const rows = knowsRows
    ? `${count(Math.min(progress.processedRows, progress.totalRows))} of ${count(progress.totalRows)} rows`
    : null;
  const sheets = knowsSheets ? `Sheet ${count(Math.max(currentSheetNumber, 1))} of ${count(progress.totalSheets)}` : null;

  if (phase === 'waiting_lock') {
    return {
      tone: 'waiting',
      title: action === 'apply' ? 'Waiting to import' : 'Waiting to check',
      detail: `Another import is running. ${name} starts as soon as it ends.`,
      percent: null,
      rows: null,
      sheets: null,
    };
  }

  if (progress?.status === 'failed' || phase === 'failed') {
    return {
      tone: 'failed',
      title: action === 'apply' ? `Import of ${name} stopped` : `Check of ${name} stopped`,
      detail: progress?.message || 'Something went wrong on the server.',
      percent: progress ? clampPercent(progress.percent) : null,
      rows,
      sheets,
    };
  }

  if (progress?.status === 'completed' || phase === 'completed') {
    return {
      tone: 'done',
      title: action === 'apply' ? `Imported ${name}` : `Checked ${name}`,
      detail: action === 'apply' ? 'Every row is saved.' : 'Every sheet is read. The results follow below.',
      percent: 100,
      rows: knowsRows ? `${count(progress.totalRows)} of ${count(progress.totalRows)} rows` : null,
      sheets: knowsSheets ? `Sheet ${count(progress.totalSheets)} of ${count(progress.totalSheets)}` : null,
    };
  }

  const title = `${VERB[action]} ${name}`;

  if (phase === 'finalizing') {
    return {
      tone: 'active',
      title,
      detail: action === 'apply' ? 'Saving the changes' : 'Putting the results together',
      percent: progress ? clampPercent(progress.percent) : null,
      rows,
      sheets,
    };
  }

  if (phase === 'processing' && progress?.currentSheet) {
    return {
      tone: 'active',
      title,
      detail: `Reading the ${progress.currentSheet} sheet`,
      percent: clampPercent(progress.percent),
      rows,
      sheets,
    };
  }

  // Uploading or opening the workbook: the server does not know the sheet and row counts yet.
  return {
    tone: 'active',
    title,
    detail: action === 'apply' ? 'Uploading the workbook' : 'Uploading and opening the workbook',
    percent: knowsRows && progress ? clampPercent(progress.percent) : null,
    rows,
    sheets,
  };
}
