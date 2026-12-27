import { useMemo } from 'react';
import { Select } from '@/components/ui/controls';
import { nameSkuLabel, usePagedOptions } from '@/shared/hooks/usePagedOptions';

export interface CopySourceRef {
  id: number;
  name?: string | null;
  sku?: string | null;
}

interface CopyFromEquipmentProps {
  categoryId?: number;
  source: CopySourceRef | null;
  copying: boolean;
  onSelect: (source: CopySourceRef) => void;
}

const toOption = (row: CopySourceRef) => ({ value: row.id, label: nameSkuLabel(row), row });

/** Top of the New form: fills it from another unit of the same category. */
export function CopyFromEquipment({ categoryId, source, copying, onSelect }: CopyFromEquipmentProps) {
  const units = usePagedOptions({
    path: '/api/labs/equipment', params: { category_id: categoryId }, enabled: Boolean(categoryId), noun: 'equipment', toOption,
  });
  const options = useMemo(
    // The chosen unit may be on a page that is not loaded (Duplicate on a table row).
    () => (source && !units.options.some(({ value }) => value === source.id) ? [toOption(source), ...units.options] : units.options),
    [source, units.options],
  );
  return (
    <div className="tw:mb-4 tw:rounded-md tw:border tw:border-solid tw:border-border tw:bg-surface-subtle tw:p-3">
      <div className="tw:mb-1 tw:text-sm tw:font-medium">Copy from (optional)</div>
      <Select<number>
        {...units.selectProps}
        loading={copying || units.loading}
        style={{ width: '100%' }}
        aria-label="Copy from"
        placeholder="Search by name or SKU"
        value={source?.id}
        options={options}
        onChange={(id) => {
          const row = options.find(({ value }) => value === id)?.row;
          if (row) onSelect(row);
        }}
      />
      <p className="tw:m-0 tw:mt-1 tw:text-xs tw:text-muted-foreground" role="status">
        {copying
          ? 'Copying…'
          : 'Fills the form from an existing unit. SKU, serial number and other values unique to one unit, the image, placement, status and history are not copied.'}
      </p>
    </div>
  );
}
