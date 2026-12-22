import { useParams } from 'react-router-dom';
import { skipToken } from '@reduxjs/toolkit/query';
import { useGetFiveSAuditQuery } from '../api';

/** The audit named by the :auditId route segment. */
export function useAuditFromRoute() {
  const { auditId } = useParams();
  const id = auditId && /^\d+$/.test(auditId) ? Number(auditId) : undefined;
  const query = useGetFiveSAuditQuery(id ?? skipToken);
  return { id, ...query, audit: query.data };
}
