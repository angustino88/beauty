import { Tag, Tooltip } from '@/components/ui/controls';
import { ResourceBadge, type ResourceBadgeKind } from './ResourceBadge';

interface MultipleTagCellProps {
  val: Record<string, unknown>[];
  displayKey: string;
  tooltipKey?: string;
  kind?: ResourceBadgeKind;
}

export function MultipleTagCell({ val, displayKey, tooltipKey, kind }: MultipleTagCellProps) {
  if (!Array.isArray(val) || val.length === 0) return null;

  return (
    <>
      {val.map((item, index) => {
        if (!item || typeof item !== 'object') return null;
        const displayValue = String(item[displayKey] ?? '').trim();
        if (!displayValue) return null;

        return (
          <Tooltip
            key={(item.id as string | number | undefined) ?? index}
            placement="right"
            title={tooltipKey ? String(item[tooltipKey] ?? '') : null}
          >
            {kind ? <ResourceBadge kind={kind}>{displayValue}</ResourceBadge> : <Tag>{displayValue}</Tag>}
          </Tooltip>
        );
      })}
    </>
  );
}
