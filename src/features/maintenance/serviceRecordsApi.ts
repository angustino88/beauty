import { baseApi } from '@/shared/lib/api';
import {
  mapCalibrationNeededList,
  mapServiceRecord,
  mapServiceRecordList,
  attachmentName,
  unwrapData,
  type CalibrationNeededList,
  type DueState,
  type RecordServiceRequest,
  type ServiceKind,
  type ServiceRecord,
  type ServiceRecordList,
  type ServiceResourceType,
} from './serviceRecords';

export interface ServiceRecordListParams {
  resource_type?: ServiceResourceType;
  resource_id?: number;
  kind?: ServiceKind;
  page?: number;
  page_size?: number;
}

export interface DueServiceRecordParams {
  due_state?: DueState;
  within_days?: number;
  kind?: ServiceKind;
  page?: number;
  page_size?: number;
}

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const LIST = { type: 'ServiceRecord' as const, id: 'LIST' };

export const serviceRecordsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getServiceRecords: build.query<ServiceRecordList, ServiceRecordListParams>({
      query: (params) => ({ url: '/api/labs/service-records', params }),
      transformResponse: mapServiceRecordList,
      providesTags: (result) => [LIST, ...(result?.data ?? []).map(({ id }) => ({ type: 'ServiceRecord' as const, id }))],
    }),

    getDueServiceRecords: build.query<ServiceRecordList, DueServiceRecordParams>({
      query: (params) => ({ url: '/api/labs/service-records/due', params }),
      transformResponse: mapServiceRecordList,
      providesTags: [LIST],
    }),

    recordService: build.mutation<ServiceRecord, RecordServiceRequest>({
      query: (body) => ({ url: '/api/labs/service-records', method: 'POST', body }),
      transformResponse: (res: unknown) => mapServiceRecord(unwrapData(res)),
      // Equipment carries the calibration status these records drive.
      invalidatesTags: [LIST, { type: 'Equipment', id: 'LIST' }, 'Equipment'],
    }),

    attachServiceCertificate: build.mutation<ServiceRecord, { id: number; file: File }>({
      query: ({ id, file }) => {
        const body = new FormData();
        body.append('file', file);
        return { url: `/api/labs/service-records/${id}/actions/attach-certificate`, method: 'POST', body };
      },
      transformResponse: (res: unknown) => mapServiceRecord(unwrapData(res)),
      invalidatesTags: (_res, _err, { id }) => [LIST, { type: 'ServiceRecord', id }],
    }),

    getCalibrationNeededEquipment: build.query<CalibrationNeededList, { page?: number; page_size?: number }>({
      query: (params) => ({ url: '/api/labs/equipment', params: { ...params, calibration_status: 'needed' } }),
      transformResponse: mapCalibrationNeededList,
      providesTags: [LIST, { type: 'Equipment', id: 'LIST' }],
    }),

    downloadServiceCertificate: build.mutation<null, { url: string; filename: string }>({
      query: ({ url, filename }) => ({
        url,
        method: 'GET',
        responseHandler: async (response: Response) => {
          if (!response.ok) return response.json().catch(() => null);
          saveBlob(await response.blob(), attachmentName(response.headers.get('Content-Disposition')) ?? filename);
          return null;
        },
      }),
    }),
  }),
});

export const {
  useGetServiceRecordsQuery,
  useGetDueServiceRecordsQuery,
  useGetCalibrationNeededEquipmentQuery,
  useRecordServiceMutation,
  useAttachServiceCertificateMutation,
  useDownloadServiceCertificateMutation,
} = serviceRecordsApi;
