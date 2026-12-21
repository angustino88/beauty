import React, { useState } from 'react';
import { Form, Select, Tag } from '@/components/ui/controls';
import { ApartmentOutlined, GlobalOutlined, PlusOutlined, TeamOutlined, UserOutlined } from '@/shared/icons';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { useGetRequisitionSourcePeopleQuery, useGetRequisitionSourceUnitsQuery } from '../api';
import type { IRequisition } from '../types';
import { transferSourceValue, unitOptions } from '../transferSource';
import styles from './TransferSourceField.module.css';

type SourceKind = 'dept' | 'group' | 'user' | 'name';

interface SourceOption {
  value: string;
  /** Plain text, used by the closed field and by screen readers. */
  label: string;
  kind: SourceKind;
  /** The muted second line in the list. */
  hint: string;
  /** The typed-name row reads as an action ("Use … as an external source"). */
  isNew?: boolean;
}

const KIND_ICON: Record<SourceKind, React.ReactNode> = {
  dept: <ApartmentOutlined />,
  group: <TeamOutlined />,
  user: <UserOutlined />,
  name: <GlobalOutlined />,
};

const KIND_TAG: Record<SourceKind, string> = {
  dept: 'Department',
  group: 'Group',
  user: 'Lab Mango user',
  name: 'External',
};

const kindOf = (value: string): SourceKind => value.split(':', 1)[0] as SourceKind;

/**
 * Where an internal transfer comes from, in one field (`source` in the surrounding shared Form): pick a
 * department or group, pick a Lab Mango user, or type the name of a team or person outside Lab Mango.
 * `current` keeps the requisition's own source visible even when it is no longer offered (deactivated).
 */
export const TransferSourceField: React.FC<{
  className?: string;
  current?: Pick<IRequisition, 'source_department' | 'source_group' | 'source_user' | 'source_name'> | null;
}> = ({ className, current }) => {
  const [term, setTerm] = useState('');
  // Labels of options picked in this session, so the closed field still names them after the search moves on.
  const [picked, setPicked] = useState<Record<string, string>>({});
  const search = useDebouncedValue(term, 250);
  const { data: units = [], isLoading: loadingUnits } = useGetRequisitionSourceUnitsQuery();
  // The server searches people by name only, from two characters on.
  const { data: people = [], isFetching: loadingPeople } = useGetRequisitionSourcePeopleQuery(search.trim(), {
    skip: search.trim().length < 2,
  });

  const typed = term.trim();
  const currentValue = current ? transferSourceValue(current) : undefined;

  const departments: SourceOption[] = unitOptions(units, term).map((option) => {
    const kind = kindOf(option.value);
    return { ...option, kind, hint: kind === 'group' ? 'Group' : 'Department' };
  });
  const persons: SourceOption[] = people.map((person) => ({
    value: `user:${person.id}`,
    label: person.display_name,
    kind: 'user',
    hint: 'Lab Mango user',
  }));

  const offered = new Set([...departments, ...persons].map((o) => o.value));
  const keptLabel = current?.source_group
    ? `${current.source_department?.name ?? ''} · ${current.source_group.name}`
    : (current?.source_department?.name ?? current?.source_user?.display_name ?? current?.source_name ?? '');
  const kept: SourceOption | null =
    currentValue && !offered.has(currentValue) && (!typed || keptLabel.toLowerCase().includes(typed.toLowerCase()))
      ? {
          value: currentValue,
          kind: kindOf(currentValue),
          label: keptLabel,
          hint: `${KIND_TAG[kindOf(currentValue)]} · current source`,
        }
      : null;
  // Offer the typed text as an outside source unless it already names something on the list.
  const takenLabels = new Set([...departments, ...persons, ...(kept ? [kept] : [])].map((o) => o.label.toLowerCase()));
  const external: SourceOption | null =
    typed && !takenLabels.has(typed.toLowerCase())
      ? { value: `name:${typed}`, label: typed, kind: 'name', hint: 'Team or person outside Lab Mango', isNew: true }
      : null;

  const groups = [
    { label: 'Current', options: kept ? [kept] : [] },
    { label: 'Departments & groups', options: departments },
    { label: 'Lab Mango users', options: persons },
    { label: 'External', options: external ? [external] : [] },
  ].filter((group) => group.options.length > 0);

  const renderOption = (option: SourceOption) => (
    <div className={styles.option}>
      <span className={`${styles.icon} ${option.isNew ? styles.iconNew : ''}`} aria-hidden>
        {option.isNew ? <PlusOutlined /> : KIND_ICON[option.kind]}
      </span>
      <span className={styles.text}>
        <span className={styles.title}>{option.isNew ? <>Use “{option.label}” as an external source</> : option.label}</span>
        <span className={styles.hint}>{option.hint}</span>
      </span>
    </div>
  );

  return (
    <Form.Item
      className={className}
      name="source"
      label="Comes from"
      // Shown as needed (no "optional" mark), but not enforced here: a draft may be saved without it.
      required
      extra="A department, group or Lab Mango user, or a team or person outside Lab Mango. Needed before approval."
    >
      <Select<string, SourceOption>
        allowClear
        showSearch
        filterOption={false}
        onSearch={setTerm}
        onBlur={() => setTerm('')}
        loading={loadingUnits || loadingPeople}
        options={groups as never}
        optionRender={(option) => renderOption(option.data as SourceOption)}
        onSelect={(value, option) => setPicked((prev) => ({ ...prev, [value]: option.label }))}
        labelRender={({ value, label }) => {
          const key = String(value);
          const kind = kindOf(key);
          const text = kind === 'name' ? key.slice(5) : (picked[key] ?? (label === key ? keptLabel : label));
          return (
            <span className={styles.selected}>
              <span className={styles.selectedIcon} aria-hidden>
                {KIND_ICON[kind] ?? null}
              </span>
              <span className={styles.selectedText}>{text}</span>
              {KIND_TAG[kind] ? (
                <Tag className={styles.tag} color={kind === 'name' ? 'gold' : undefined} bordered={false}>
                  {KIND_TAG[kind]}
                </Tag>
              ) : null}
            </span>
          );
        }}
        placeholder="Search a department, group or person, or type an outside name"
        aria-label="Comes from"
        notFoundContent={
          loadingPeople ? 'Searching…' : <span className={styles.empty}>Type a name to add a team or person outside Lab Mango</span>
        }
        popupMatchSelectWidth
      />
    </Form.Item>
  );
};
