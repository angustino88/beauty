import { sizeFromDimensions } from './dimensions';
import type { EquipmentCategoryConfig } from '../../categories/registry';
import type { EquipmentItem } from '../../types/equipment';
import type { FieldConfig } from '../components/modals/EquipmentFormModal';
import { toUserOption } from '@/shared/utils/userOption';
import { calibrationPlanOptions, planValueOf } from '@/features/maintenance/calibrationPlan';

export function buildEquipmentFormFields({
  config, formMode, refData, calibratable, monitored, calibrationIntervalMonths, departmentOptions, groupOptions, kindFormOptions, typeFormOptions,
  manufacturerFormOptions, modelFormOptions, onDepartmentSearch, onGroupSearch,
}: {
  config: EquipmentCategoryConfig;
  formMode: 'create' | 'edit';
  calibratable: boolean;
  monitored: boolean;
  /** The unit's stored interval, so an interval outside the standard list stays selectable. */
  calibrationIntervalMonths?: number | null;
  refData?: {
    owners?: Array<{ id: number; username: string; display_name: string }>;
    technical_users?: Array<{ id: number; username: string }>;
  } & Record<string, unknown>;
  departmentOptions?: Array<{ id: number; name: string }>;
  groupOptions?: Array<{ id: number; name: string }>;
  kindFormOptions: FieldConfig['options'];
  typeFormOptions: FieldConfig['options'];
  manufacturerFormOptions: FieldConfig['options'];
  modelFormOptions: FieldConfig['options'];
  onDepartmentSearch: (search: string) => void;
  onGroupSearch: (search: string) => void;
}): FieldConfig[] {
  const fields: FieldConfig[] = [
    { name: 'sku', label: 'SKU', type: 'text', required: true, maxLength: 255, placeholder: 'Enter equipment SKU', disabledInEdit: true },
    { name: 'name', label: 'Name', type: 'text', essential: true, placeholder: `Enter ${config.singular.toLowerCase()} name` },
    { name: 'kind_id', label: 'Kind', type: 'select', required: true, options: kindFormOptions },
    { name: 'type_id', label: 'Type', type: 'select', dependsOn: ['kind_id'], options: typeFormOptions },
    { name: 'manufacturer_id', label: 'Manufacturer', type: 'select', options: manufacturerFormOptions },
    { name: 'product_model_id', label: 'Product model', type: 'select', dependsOn: ['type_id', 'manufacturer_id'], options: modelFormOptions },
    { name: 'serial_number', label: 'Serial number', type: 'text', placeholder: 'Manufacturer serial number' },
    { name: 'log_label', label: 'LOG label', type: 'text', placeholder: 'Label already on the unit' },
    { name: 'department_id', label: 'Department', type: 'select', options: departmentOptions?.map((d) => ({ label: d.name, value: d.id })) ?? [], onSearch: onDepartmentSearch },
    { name: 'group_id', label: 'Group', type: 'select', dependsOn: ['department_id'], options: groupOptions?.map((group) => ({ label: group.name, value: group.id })) ?? [], onSearch: onGroupSearch },
    { name: 'owner_id', label: 'Owner', type: 'select', placeholder: 'Search by name or username', options: refData?.owners?.map(toUserOption) ?? [] },
    { name: 'power_draw_w', label: 'Power draw (W)', type: 'number' },
    { name: 'weight_kg', label: 'Weight (kg)', type: 'number' },
    { name: 'size_width_mm', apiField: 'dimensions.width_mm', label: 'Width (mm)', type: 'number', placeholder: 'Side to side' },
    { name: 'size_depth_mm', apiField: 'dimensions.length_mm', label: 'Depth (mm)', type: 'number', placeholder: 'Front to back' },
    { name: 'size_height_mm', apiField: 'dimensions.height_mm', label: 'Height (mm)', type: 'number', help: 'Real size of the unit. The lab map and bench layouts draw it at this size; leave empty to use the product model or a typical size.' },
    { name: 'warranty_end_date', label: 'Warranty until', type: 'date', placeholder: 'Select warranty expiration date' },
    { name: 'replacement_date', label: 'Replacement date', type: 'date', placeholder: 'Select replacement date' },
    { name: 'image', label: 'Image', type: 'image' },
  ];

  if (calibratable) {
    fields.push({
      name: 'calibration_plan', label: 'Calibration', type: 'select', essential: true,
      options: calibrationPlanOptions(calibrationIntervalMonths),
      help: 'How often the unit is calibrated. The interval proposes the next due date each time a calibration is recorded; you record the last calibration right after saving.',
    });
  }
  if (formMode === 'create') {
    fields.push({
      name: 'lifecycle_state', label: 'Initial lifecycle', type: 'select',
      options: [
        { label: 'Planned', value: 'planned' },
        { label: 'In service', value: 'in_service' },
      ],
    });
  }
  const extraHalfFields: FieldConfig[] = [];
  const extraFullFields: FieldConfig[] = [];
  for (const extra of config.extraFields ?? []) {
    if (formMode === 'edit' && extra.createOnly) continue;
    const refOptions = extra.referenceKey && extra.referenceKey !== 'departments' && extra.referenceKey !== 'storage_rooms'
      ? refData?.[extra.referenceKey] : undefined;
    const mappedOptions = Array.isArray(refOptions)
      ? refOptions.map((option: { id: number; name?: string; size?: number; resolution?: string }) => ({
          label: 'name' in option ? option.name : 'size' in option ? String(option.size) : 'resolution' in option ? option.resolution : String(option.id),
          value: option.id,
        }))
      : undefined;
    const field: FieldConfig = {
      name: extra.name, label: extra.label, type: extra.type, placeholder: extra.placeholder,
      options: extra.options ?? mappedOptions, disabledInEdit: extra.createOnly,
    };
    if (extra.type === 'textarea' || extra.type === 'multi-select') {
      extraFullFields.push(field);
    } else {
      extraHalfFields.push(field);
    }
  }
  fields.push(...extraHalfFields);
  fields.push({ name: 'firmware_version', label: 'Firmware version', type: 'text', maxLength: 255 });

  if (monitored && formMode === 'edit') {
    fields.push({
      name: 'technical_user_id', apiField: 'computing.technical_user', label: 'Technical user', type: 'select',
      options: refData?.technical_users?.map(({ id, username }) => ({ value: id, label: username })),
    });
  }
  fields.push(...extraFullFields);
  fields.push({ name: 'details', label: 'Details', type: 'textarea' });
  const sectionByField: Record<string, string> = {
    sku: 'Identification', name: 'Identification', serial_number: 'Identification', log_label: 'Identification',
    kind_id: 'Classification', type_id: 'Classification', manufacturer_id: 'Classification', product_model_id: 'Classification',
    owner_id: 'Ownership', department_id: 'Ownership', group_id: 'Ownership',
    image: 'Identification',
    warranty_end_date: 'Lifecycle', replacement_date: 'Lifecycle', lifecycle_state: 'Lifecycle',
    calibration_plan: 'Calibration', details: 'Notes',
  };
  return fields.map((field) => ({ ...field,
    section: sectionByField[field.name] ?? 'Specifications',
    essential: field.essential || field.name === 'owner_id',
  }));
}

export function equipmentFormInitialValues(editingItem: EquipmentItem | null, config: EquipmentCategoryConfig) {
  if (!editingItem) return undefined;
  const size = sizeFromDimensions(editingItem.dimensions);
  const extraValues: Record<string, unknown> = {};
  for (const field of config.extraFields ?? []) {
    const relationKey = field.name.endsWith('_id') ? field.name.slice(0, -3) : field.name.endsWith('_ids') ? field.name.slice(0, -4) : undefined;
    const relationValue = relationKey ? editingItem[relationKey] : undefined;
    const relationIds = (value: unknown): Array<string | number> => {
      const values = Array.isArray(value) ? value : value == null ? [] : [value];
      return values
        .map((item) => typeof item === 'object' && item !== null ? (item as { id?: unknown }).id : item)
        .filter((id): id is string | number => typeof id === 'string' || typeof id === 'number');
    };
    const displayValue = field.name.endsWith('_ids')
      ? relationIds(relationValue ?? editingItem[field.name])
      : relationKey && relationValue && typeof relationValue === 'object'
        ? (relationValue as { id?: unknown }).id
        : editingItem[field.name];
    extraValues[field.name] = field.type === 'textarea' && displayValue && typeof displayValue !== 'string'
      ? JSON.stringify(displayValue, null, 2)
      : displayValue;
  }

  return {
    id: editingItem.id, image: editingItem.image,
    sku: editingItem.sku, name: editingItem.name,
    kind_id: editingItem.kind?.id, type_id: editingItem.type?.id,
    manufacturer_id: editingItem.manufacturer?.id, product_model_id: editingItem.product_model?.id,
    serial_number: editingItem.serial_number, log_label: editingItem.log_label,
    owner_id: editingItem.owner?.id, department_id: editingItem.department?.id,
    group_id: editingItem.group?.id,
    warranty_end_date: editingItem.warranty_end_date, replacement_date: editingItem.replacement_date,
    firmware_version: editingItem.firmware_version, power_draw_w: editingItem.power_draw_w,
    weight_kg: editingItem.weight_kg == null ? null : Number(editingItem.weight_kg),
    size_width_mm: size.width, size_depth_mm: size.depth, size_height_mm: size.height,
    calibration_plan: planValueOf(editingItem.is_calibration_required, editingItem.calibration_interval_months),
    technical_user_id: editingItem.technical_user?.id,
    details: editingItem.details, ...extraValues,
  };
}