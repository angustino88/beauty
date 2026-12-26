import type { BenchSetupCheckRead, BenchSetupConnectionCheckRead, BenchSetupLineCheckRead, ConnectionTypeEnum } from '@/shared/api/generated/api';
import { countLabel } from '../../../shared/utils/countLabel.ts';
import { unitCode } from './connectionText.ts';

/** The backend decides `is_ready` and `is_connected`; this only counts what is open, for the badge. */
export function setupSummary(check: BenchSetupCheckRead): { isComplete: boolean; label: string } {
  const units = check.lines.filter((line) => !line.item.is_optional && line.status !== 'on_bench').length;
  const connections = check.connections.filter(({ connection, status }) => !connection.is_optional && status.value === 'missing').length;
  if (units === 0 && check.is_connected !== false) return { isComplete: true, label: 'Setup complete' };
  const parts = [
    units > 0 && `${countLabel(units, 'unit line')} open`,
    connections > 0 && `${countLabel(connections, 'connection')} missing`,
  ].filter(Boolean);
  return { isComplete: false, label: parts.join(', ') || 'Not complete' };
}

/** What the bench has for one line, and where the rest can come from. */
export function lineText(line: BenchSetupLineCheckRead): { state: 'good' | 'open' | 'idle'; detail: string } {
  const present = [
    ...line.on_bench.map(unitCode),
    ...line.connected.map((unit) => `${unitCode(unit)} (connected from another place)`),
  ].join(', ');
  if (line.status === 'on_bench') return { state: 'good', detail: present };
  const open = line.item.quantity - line.on_bench.length - line.connected.length;
  const next = line.status === 'available'
    ? `${line.ready_count} available to add`
    : `${countLabel(line.missing, 'unit')} not available`;
  return {
    state: line.item.is_optional ? 'idle' : 'open',
    detail: [present, `${open} missing`, next].filter(Boolean).join(' · '),
  };
}

/** Fills in the "Add connection" form for a missing connection; a side with several candidates is left open. */
export function connectionFix(
  check: BenchSetupCheckRead,
  { connection, units_without: without }: Pick<BenchSetupConnectionCheckRead, 'connection' | 'units_without'>,
): { source_id?: number; target_id?: number; connection_type: ConnectionTypeEnum } {
  const line = check.lines.find(({ item }) => item.position === connection.source_position);
  const sources = line ? [...line.on_bench, ...line.connected] : [];
  return {
    source_id: sources.length === 1 ? sources[0].id : undefined,
    target_id: without.length > 0 ? without[0].id : undefined,
    connection_type: connection.connection_type.value as ConnectionTypeEnum,
  };
}
