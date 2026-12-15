import React, { useState } from 'react';
import { Form, Select } from 'antd';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { useGetRequisitionSourcePeopleQuery, useGetRequisitionSourceUnitsQuery } from '../api';
import type { IRequisition } from '../types';
import { transferSourceValue, unitOptions } from '../transferSource';

/**
 * Where an internal transfer comes from, in one field (`source` in the surrounding antd Form): pick a
 * department or group, pick a Lab Mango user, or type the name of a team or person outside Lab Mango.
 * `current` keeps the requisition's own source visible even when it is no longer offered (deactivated).
 */
export const TransferSourceField: React.FC<{
  className?: string;
  current?: Pick<IRequisition, 'source_department' | 'source_group' | 'source_user' | 'source_name'> | null;
}> = ({ className, current }) => {
  const [term, setTerm] = useState('');
  const search = useDebouncedValue(term, 250);
  const { data: units = [], isLoading: loadingUnits } = useGetRequisitionSourceUnitsQuery();
  const { data: people = [], isFetching: loadingPeople } = useGetRequisitionSourcePeopleQuery(search);

  const typed = term.trim();
  const currentValue = current ? transferSourceValue(current) : undefined;
  const departments = unitOptions(units, term);
  const persons = people.map((person) => ({ value: `user:${person.id}`, label: person.name }));
  const offered = new Set([...departments, ...persons].map((o) => o.value));
  const kept =
    currentValue && !offered.has(currentValue) && !currentValue.startsWith('name:')
      ? [
          {
            value: currentValue,
            label: current?.source_group
              ? `${current.source_department?.name ?? ''} · ${current.source_group.name}`
              : (current?.source_department?.name ?? current?.source_user?.name ?? ''),
          },
        ]
      : [];
  const options = [
    ...(typed
      ? [{ label: 'Outside Lab Mango', options: [{ value: `name:${typed}`, label: `“${typed}” (team or person outside Lab Mango)` }] }]
      : []),
    ...(currentValue?.startsWith('name:') && currentValue !== `name:${typed}`
      ? [{ label: 'Current', options: [{ value: currentValue, label: currentValue.slice(5) }] }]
      : []),
    ...(departments.length || kept.length ? [{ label: 'Departments and groups', options: [...kept, ...departments] }] : []),
    ...(persons.length ? [{ label: 'Lab Mango users', options: persons }] : []),
  ];

  return (
    <Form.Item
      className={className}
      name="source"
      label="Comes from"
      extra="Pick a department, group or user, or type a team or person outside Lab Mango. Required before the transfer is approved."
    >
      <Select
        allowClear
        showSearch
        filterOption={false}
        onSearch={setTerm}
        onBlur={() => setTerm('')}
        loading={loadingUnits || loadingPeople}
        options={options}
        placeholder="Search or type a name"
        aria-label="Comes from"
        notFoundContent={loadingPeople ? 'Searching…' : 'Type a name to use someone outside Lab Mango'}
      />
    </Form.Item>
  );
};
