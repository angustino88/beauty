import { useState } from 'react';
import { Select } from '@/components/ui/controls';
import {
  useLabsBenchesOptionsRetrieveQuery,
  useLabsEquipmentOptionsRetrieveQuery,
  useLabsLicensesRetrieveQuery,
  useLabsRoomsOptionsRetrieveQuery,
  useLabsStationsOptionsRetrieveQuery,
  type ResourceTypeEnum,
} from '@/shared/api/generated/api';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { resourceTypeLabel, toResourceOption } from '../ticketLinks';
import styles from './TicketLinks.module.css';

/** Search one kind of lab resource by name or SKU. */
export function ResourceSelect({
  id,
  resourceType,
  value,
  excludeIds,
  onChange,
}: {
  id?: string;
  resourceType: ResourceTypeEnum;
  value: string | null;
  excludeIds?: ReadonlySet<string>;
  onChange: (id: string | null) => void;
}) {
  const [search, setSearch] = useState('');
  const term = search.trim();
  const debouncedTerm = useDebouncedValue(term, 250);
  const q = debouncedTerm.length >= 2 ? debouncedTerm : undefined;
  const results = useResourceSearch(resourceType, q);

  const matchingSearch = term === debouncedTerm;
  const options = matchingSearch
    ? results.rows
        .map((row) => ({ ...toResourceOption(row), name: row.name, sku: row.sku?.trim() ?? '' }))
        .filter((option) => !excludeIds?.has(option.value))
    : [];
  let emptyText = 'Type at least 2 characters of a name or SKU';
  if (results.isFetching || !matchingSearch) emptyText = 'Searching…';
  else if (results.isError) emptyText = 'Could not load resources. Try searching again.';
  else if (q) emptyText = 'No matching resources';

  return (
    <Select<string | null>
      id={id}
      aria-label={`${resourceTypeLabel(resourceType)} to link`}
      placeholder="Search by name or SKU"
      value={value}
      options={options}
      allowClear
      loading={results.isFetching}
      notFoundContent={emptyText}
      showSearch={{ filterOption: false, onSearch: setSearch }}
      optionRender={(option) => (
        <span className={styles.option}>
          <span className={styles.optionText}>{option.data.name}</span>
          {option.data.sku && option.data.sku !== option.data.name && (
            <span className={styles.optionMeta}>{option.data.sku}</span>
          )}
        </span>
      )}
      onChange={(next) => onChange(next ?? null)}
    />
  );
}

/** Search the chosen resource type through its existing labs endpoint; only that type's query runs. */
function useResourceSearch(resourceType: ResourceTypeEnum, q: string | undefined) {
  const skip = (type: ResourceTypeEnum) => !q || resourceType !== type;
  const rooms = useLabsRoomsOptionsRetrieveQuery({ q }, { skip: skip('room') });
  const stations = useLabsStationsOptionsRetrieveQuery({ q }, { skip: skip('station') });
  const benches = useLabsBenchesOptionsRetrieveQuery({ q }, { skip: skip('bench') });
  const equipment = useLabsEquipmentOptionsRetrieveQuery({ q }, { skip: skip('equipment') });
  const licenses = useLabsLicensesRetrieveQuery({ q, pageSize: 20 }, { skip: skip('license') });
  const byType = { room: rooms, station: stations, bench: benches, equipment, license: licenses } as const;
  const current = byType[resourceType];
  return {
    rows: (current.currentData?.data ?? []) as { id: number | string; name: string; sku?: string | null }[],
    isFetching: current.isFetching,
    isError: current.isError,
  };
}
