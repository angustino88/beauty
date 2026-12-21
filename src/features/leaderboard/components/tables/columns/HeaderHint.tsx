import { Tooltip } from '@/components/ui/controls';

/** Column title with its KPI definition on hover, so short labels stay unambiguous. */
export function HeaderHint({ label, hint }: { label: string; hint: string }) {
  return (
    <Tooltip title={hint}>
      <span style={{ cursor: 'help' }}>{label}</span>
    </Tooltip>
  );
}
