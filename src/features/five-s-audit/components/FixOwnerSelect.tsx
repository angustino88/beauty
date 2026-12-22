import { useState } from 'react';
import { Select } from '@/components/ui/controls';
import { useUsersRetrieveQuery, type UserReferenceRead } from '@/shared/api/generated/api';
import { toUserOption } from '@/shared/utils/userOption';

interface FixOwnerSelectProps {
  value: number | null;
  /** The owner now, listed even when the search does not return them. */
  current?: UserReferenceRead;
  onChange: (ownerId: number | null) => void;
}

/** Who puts the fix right, found by typing a name. */
export function FixOwnerSelect({ value, current, onChange }: FixOwnerSelectProps) {
  const [search, setSearch] = useState('');
  const users = useUsersRetrieveQuery({ username: search.trim() || undefined, pageSize: 50 });
  const found = users.data?.data ?? [];
  const people = current && !search.trim() && !found.some((user) => user.id === current.id) ? [current, ...found] : found;
  return (
    <Select<number | null>
      value={value}
      onChange={(next) => onChange(next ?? null)}
      showSearch
      filterOption={false}
      onSearch={setSearch}
      loading={users.isFetching}
      placeholder="Who fixes it"
      options={people.map(toUserOption).map((option) => ({ value: option.value, label: option.selectedLabel, title: option.title }))}
    />
  );
}
