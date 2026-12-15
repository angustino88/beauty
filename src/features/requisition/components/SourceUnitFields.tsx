import React from 'react';
import { Form, Select } from 'antd';
import { useGetRequisitionSourceUnitsQuery } from '../api';
import type { IOrgUnitRef } from '../types';

/**
 * The department (required before approval) and group an internal transfer comes from, picked from the
 * organisation's own lists. Lives inside an antd Form with `source_department_id` / `source_group_id` fields.
 * `current` keeps a unit that was deactivated after it was chosen visible in the choices.
 */
export const SourceUnitFields: React.FC<{
  className?: string;
  current?: { department?: IOrgUnitRef | null; group?: IOrgUnitRef | null };
}> = ({ className, current }) => {
  const form = Form.useFormInstance();
  const { data: units = [], isLoading } = useGetRequisitionSourceUnitsQuery();
  const departmentId = Form.useWatch('source_department_id', form) as number | null | undefined;

  const departments = units.map((unit) => ({ value: unit.id, label: unit.name }));
  if (current?.department && !departments.some((d) => d.value === current.department?.id)) {
    departments.push({ value: current.department.id, label: `${current.department.name} (inactive)` });
  }
  const groups = (units.find((unit) => unit.id === departmentId)?.groups ?? []).map((g) => ({ value: g.id, label: g.name }));
  if (current?.group && departmentId === current.department?.id && !groups.some((g) => g.value === current.group?.id)) {
    groups.push({ value: current.group.id, label: `${current.group.name} (inactive)` });
  }

  return (
    <>
      <Form.Item
        className={className}
        name="source_department_id"
        label="Source department"
        extra="Where the goods come from; required before the transfer is approved."
      >
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          loading={isLoading}
          options={departments}
          placeholder="Choose the department"
          aria-label="Source department"
          onChange={() => form.setFieldValue('source_group_id', null)}
        />
      </Form.Item>
      <Form.Item className={className} name="source_group_id" label="Source group">
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          options={groups}
          disabled={!departmentId}
          placeholder={departmentId ? (groups.length ? 'Optional' : 'This department has no groups') : 'Choose the department first'}
          aria-label="Source group"
        />
      </Form.Item>
    </>
  );
};
