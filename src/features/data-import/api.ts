import { baseApi } from '@/shared/lib/api';
import { mapImportProgress, mapImportReport } from './mapper.ts';
import type { ImportMode, ImportProgress, ImportProgressApi, ImportReport, ImportReportApi } from './types.ts';

export interface WorkbookUpload {
  file: File;
  mode: ImportMode;
  progressKey?: string;
}

const BASE = '/api/labs/workbook-imports';
// Refresh the resources and assignments shown in the workbook after a successful apply.
const CHANGED_TAGS = [
  { type: 'Room' as const, id: 'LIST' },
  { type: 'Station' as const, id: 'LIST' },
  { type: 'Bench' as const, id: 'LIST' },
  { type: 'Equipment' as const, id: 'LIST' },
  'Room' as const,
  'Station' as const,
  'Bench' as const,
  'Equipment' as const,
  'License' as const,
  'ResourceMapping' as const,
  { type: 'EquipmentConnection' as const, id: 'LIST' },
  'Downtime' as const,
];

function workbookBody({ file, mode, progressKey }: WorkbookUpload): FormData {
  const body = new FormData();
  body.append('file', file);
  body.append('mode', mode);
  if (progressKey) {
    body.append('progress_key', progressKey);
  }
  return body;
}

/** A GET that streams an .xlsx: the browser saves it under the server's file name; the cache keeps `null`. */
function downloadQuery(path: string, fallbackName: string) {
  return {
    url: `${BASE}/${path}`,
    method: 'GET',
    responseHandler: async (response: Response) => {
      if (!response.ok) return response.json().catch(() => null);
      const disposition = response.headers.get('Content-Disposition') ?? '';
      const name = /filename="([^"]+)"/.exec(disposition)?.[1] ?? fallbackName;
      saveBlob(await response.blob(), name);
      return null;
    },
  };
}

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    link.remove();
    URL.revokeObjectURL(url);
  }, 100);
}

// Multi-sheet workbook check/apply/export can process thousands of rows in a single transaction;
// give them 10 minutes instead of the default 30-second API timeout.
const WORKBOOK_TIMEOUT_MS = 600_000;

export const workbookImportApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    checkWorkbook: build.mutation<ImportReport, WorkbookUpload>({
      query: (upload) => ({
        url: `${BASE}/actions/check`,
        method: 'POST',
        body: workbookBody(upload),
        timeout: WORKBOOK_TIMEOUT_MS,
      }),
      transformResponse: (response: { data: ImportReportApi }) => mapImportReport(response.data),
    }),
    applyWorkbook: build.mutation<ImportReport, WorkbookUpload>({
      query: (upload) => ({
        url: `${BASE}/actions/apply`,
        method: 'POST',
        body: workbookBody(upload),
        timeout: WORKBOOK_TIMEOUT_MS,
      }),
      transformResponse: (response: { data: ImportReportApi }) => mapImportReport(response.data),
      invalidatesTags: CHANGED_TAGS,
    }),
    getWorkbookImportProgress: build.query<ImportProgress, string>({
      query: (progressKey) => ({
        url: `${BASE}/progress/${progressKey}`,
        method: 'GET',
      }),
      transformResponse: (response: { data: ImportProgressApi }) => mapImportProgress(response.data),
    }),
    /** Downloads the empty template (reference sheets filled in). */
    downloadWorkbookTemplate: build.mutation<null, void>({
      query: () => downloadQuery('template', 'labmango-data-template.xlsx'),
    }),
    /** Downloads the current rooms, stations, slots, benches, equipment, placements and connections in the template layout. */
    downloadWorkbookExport: build.mutation<null, void>({
      query: () => ({ ...downloadQuery('export', 'labmango-data-export.xlsx'), timeout: WORKBOOK_TIMEOUT_MS }),
    }),
  }),
});

export const {
  useCheckWorkbookMutation,
  useApplyWorkbookMutation,
  useLazyGetWorkbookImportProgressQuery,
  useDownloadWorkbookTemplateMutation,
  useDownloadWorkbookExportMutation,
} = workbookImportApi;
