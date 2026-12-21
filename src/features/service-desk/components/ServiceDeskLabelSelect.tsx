import { useState } from 'react';
import { Select, type SelectProps } from '@/components/ui/controls';
import { useServiceDeskLabelsOptionsRetrieveQuery } from '@/shared/api/generated/api';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';

interface LabelOption {
  value: number;
  label: string;
}

interface ServiceDeskLabelSelectProps extends SelectProps<number[], LabelOption> {
  /** Labels already on the ticket, so their names show before any search. */
  includeLabels?: { id: number; name: string }[];
}

/**
 * Picks existing labels by id. Labels are managed by service desk admins; tickets cannot create them.
 * The options endpoint needs `q` or `include_ids` (OPT-11), so it is only called with one of them.
 */
export function ServiceDeskLabelSelect({
  value,
  includeLabels = [],
  placeholder = 'Search labels',
  ...props
}: ServiceDeskLabelSelectProps) {
  const [search, setSearch] = useState('');
  const term = search.trim();
  const debouncedTerm = useDebouncedValue(term, 250);
  const q = debouncedTerm || undefined;
  const known = new Set(includeLabels.map((label) => label.id));
  const includeIds = (value ?? []).filter((id) => !known.has(id)).slice(0, 50);
  const { currentData, isFetching, isError } = useServiceDeskLabelsOptionsRetrieveQuery(
    { q, includeIds: includeIds.length ? includeIds : undefined },
    { skip: !q && !includeIds.length },
  );

  const matchingSearch = term === debouncedTerm;
  const options = new Map<number, LabelOption>();
  for (const label of includeLabels) options.set(label.id, { value: label.id, label: label.name });
  if (matchingSearch) {
    for (const label of currentData?.data ?? []) options.set(label.id, { value: label.id, label: label.name });
  }
  let emptyText = 'Type to search labels';
  if (isFetching || !matchingSearch) emptyText = 'Searching…';
  else if (isError) emptyText = 'Could not load labels. Try searching again.';
  else if (q) emptyText = 'No matching labels. An admin can add new labels.';

  return (
    <Select<number[], LabelOption>
      {...props}
      mode="multiple"
      value={value}
      placeholder={placeholder}
      options={[...options.values()]}
      loading={isFetching}
      notFoundContent={emptyText}
      showSearch={{ filterOption: false, onSearch: setSearch }}
      onOpenChange={(open) => {
        if (!open) setSearch('');
        props.onOpenChange?.(open);
      }}
    />
  );
}
