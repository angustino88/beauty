import { skipToken } from '@reduxjs/toolkit/query';
import { useGetBenchByIdQuery } from '../bench/api';
import { useSetupCheckQuery } from './api';

/** The setup a bench follows and the check against it. The diagram and the check panel share the same requests. */
export function useBenchSetupCheck(benchId: number) {
  const bench = useGetBenchByIdQuery(benchId);
  const chosen = bench.currentData?.setup_template ?? null;
  const check = useSetupCheckQuery(chosen ? { templateId: chosen.id, benchId } : skipToken);
  return { bench, chosen, check, result: chosen ? check.currentData?.data : undefined };
}
