/**
 * Generic create/edit modal for all Lab Equipment pages.
 * Driven by a FieldConfig[] array — each page provides its own field definitions.
 */
/* eslint-disable react-hooks/set-state-in-effect */
import React, { useEffect, useRef, useState } from 'react';
import {
    Form, type FormInstance, Input, InputNumber, Select,
    DatePicker, Upload, Spin,
} from '@/components/ui/controls';
import { ChevronRight } from 'lucide-react';
import { confirmAction, getApiErrorDetails, getApiErrorMessage, notify } from '@/shared/notifications';
import { InboxOutlined } from '@/shared/icons';
import { FormDialog } from '@/components/ui/form-dialog';
import type { RcFile } from '@/components/ui/controls';
import dayjs from 'dayjs';
import { filterResourceOption } from '@/components/inputs/ResourceOption';
import { isEquipmentErrorNotified } from '../../utils/equipmentNotifications';
import { parseFormApiError } from '../../utils/formApiError';
import { buildEditFormValues, computeAsyncInitialPatch, isRecord } from '../../utils/formInitialSync';
import { prefillFormValues } from '../../utils/equipmentCopy';
import {
    formatAdditionalSummary,
    partitionFormSections,
    resolveFieldWidth,
} from '../../utils/formLayout';
import { buildRequiredFieldRules } from '../../utils/formValidation';
import { RESOURCE_IMAGE_ACCEPT, validateResourceImage } from '@/shared/lib/api/resourceImage';
import { cn } from '@/shared/lib/utils';
import { midSentence } from '@/shared/utils/midSentence';

/* ─── Types ──────────────────────────────────────────────────── */

export type FieldType =
    | 'text' | 'number' | 'select' | 'multi-select'
    | 'date' | 'datetime' | 'quarter' | 'textarea' | 'json' | 'json-object' | 'image';

export interface SelectOptionLeaf {
    label: React.ReactNode;
    value: string | number;
    title?: string;
    disabled?: boolean;
    /** Resource options (toResourceOption): short text for the closed select, and the text search matches. */
    selectedLabel?: string;
    searchText?: string;
}
export interface SelectOptionGroup {
    label: React.ReactNode;
    title?: string;
    options: SelectOptionLeaf[];
}
export type SelectFieldOption = SelectOptionLeaf | SelectOptionGroup;

export interface FieldConfig {
    name:            string;
    /** Optional backend API field key when the form field name differs (e.g. max_power -> power_capacity_w). */
    apiField?:       string;
    label:           string;
    type:            FieldType;
    required?:       boolean;
    /** Show prominently without making an optional backend field mandatory. */
    essential?:      boolean;
    maxLength?:      number;
    options?:        SelectFieldOption[];
    /** Shown in an empty server-searched select, e.g. "Type to search". */
    searchHint?:     React.ReactNode;
    onSearch?:       (query: string) => void;
    /** Server-searched selects: called when the dropdown opens (e.g. to load the first page). */
    onOpenChange?:   (open: boolean) => void;
    /** Server-searched selects: a request is in flight. */
    loading?:        boolean;
    /** Server-searched selects: load the next page when the list is scrolled to its end. */
    onPopupScroll?:  React.UIEventHandler<HTMLDivElement>;
    /** Shown under the options, e.g. "50 of 340 shown · scroll down for more". */
    popupHint?:      React.ReactNode;
    placeholder?:    string;
    disabled?:       boolean;
    disabledInEdit?: boolean;
    creatable?:      boolean;
    help?:           React.ReactNode;
    span?:           number;
    /** Dynamic options computed from current form values — used for dependent selects (e.g. Unit depends on Room) */
    optionsFn?:      (formValues: Record<string, unknown>) => SelectFieldOption[];
    /** Explicit parent field names that must be selected before this field can be used */
    dependsOn?:      string[];
    section?:        string;
}

export interface EquipmentFormModalProps {
    open:            boolean;
    mode:            'create' | 'edit';
    title:           string;
    fields:          FieldConfig[];
    initialValues?:  Record<string, unknown> | object;
    onSubmit:        (values: Record<string, unknown>, imageFile?: File | null) => Promise<void>;
    onCancel:        () => void;
    onValuesChange?: (values: Record<string, unknown>) => void;
    loading?:        boolean;
    professionalForm?: boolean;
    /** Shown above the fields. */
    intro?:          React.ReactNode;
    /** Create mode: values to put in the open form. Applied once per object; fields it does not name keep their value. */
    prefill?:        Record<string, unknown> | null;
    /** A prefill is on its way: the form cannot be submitted yet. */
    prefillLoading?: boolean;
}

/** Resource options carry a one-line `selectedLabel` for the closed select (their list label has two lines). */
const resourceSelectProps = (options?: SelectFieldOption[]) =>
    options?.some((option) => 'selectedLabel' in option && option.selectedLabel)
        ? { optionLabelProp: 'selectedLabel' as const }
        : {};

interface FormFieldsProps {
    fields: FieldConfig[];
    form: FormInstance;
    mode: 'create' | 'edit';
    professionalForm: boolean;
}

function FormFields({ fields, form, mode, professionalForm }: FormFieldsProps) {
    const renderField = (field: FieldConfig) => {
        const disabled = Boolean(field.disabled) || (Boolean(field.disabledInEdit) && mode === 'edit')
            || Boolean(field.dependsOn?.some((parent) => form.getFieldValue(parent) == null));

        switch (field.type) {
            case 'text':
                return (
                    <Input
                        data-autofocus={mode === 'create' && field.name === 'sku' && !disabled ? '' : undefined}
                        placeholder={field.placeholder ?? `Enter ${midSentence(field.label)}`}
                        disabled={disabled}
                        maxLength={field.maxLength}
                    />
                );
            case 'number':
                return (
                    <InputNumber
                        style={{ width: '100%' }}
                        placeholder={field.placeholder ?? (field.disabled ? 'Auto-calculated' : 'Enter value')}
                        disabled={disabled}
                    />
                );
            case 'select':
                return (
                    <Select
                        style={{ width: '100%' }}
                        showSearch
                        allowClear
                        placeholder={field.placeholder ?? `Select ${midSentence(field.label)}`}
                        disabled={disabled}
                        onSearch={field.onSearch}
                        filterOption={field.onSearch ? false : filterResourceOption}
                        loading={field.loading}
                        notFoundContent={field.loading ? <Spin size="small" /> : field.searchHint}
                        options={field.options}
                        {...resourceSelectProps(field.options)}
                        {...(field.creatable ? { mode: 'tags', tokenSeparators: [','] } : {})}
                    />
                );
            case 'multi-select':
                return (
                    <Select
                        style={{ width: '100%' }}
                        mode="multiple"
                        showSearch
                        allowClear
                        placeholder={field.placeholder ?? `Select ${midSentence(field.label)}`}
                        disabled={disabled}
                        options={field.options}
                        onSearch={field.onSearch}
                        onOpenChange={field.onOpenChange}
                        onPopupScroll={field.onPopupScroll}
                        loading={field.loading}
                        notFoundContent={field.loading ? <Spin size="small" /> : field.searchHint}
                        popupRender={field.popupHint ? (menu) => (
                            <>
                                {menu}
                                <div className="tw:mt-1 tw:border-0 tw:border-t tw:border-solid tw:border-border-subtle tw:px-3 tw:py-1.5 tw:text-xs tw:text-muted-foreground">{field.popupHint}</div>
                            </>
                        ) : undefined}
                        {...resourceSelectProps(field.options)}
                        // With a search callback the options come from the server, so do not filter them again here.
                        filterOption={field.onSearch ? false : filterResourceOption}
                    />
                );
            case 'date':
                return <DatePicker style={{ width: '100%' }} placeholder={field.placeholder} disabled={disabled} />;
            case 'datetime':
                return <DatePicker showTime style={{ width: '100%' }} placeholder={field.placeholder} disabled={disabled} />;
            case 'quarter':
                return <DatePicker picker="quarter" style={{ width: '100%' }} placeholder={field.placeholder} disabled={disabled} />;
            case 'json':
            case 'json-object':
                return (
                    <Input.TextArea
                        className="tw:font-mono tw:text-xs tw:leading-relaxed"
                        autoSize={{ minRows: professionalForm ? 2 : 4, maxRows: 6 }}
                        placeholder={field.placeholder ?? (field.type === 'json-object' ? '{"key": "value"}' : 'Enter valid JSON')}
                        disabled={disabled}
                    />
                );
            case 'textarea':
                return (
                    <Input.TextArea
                        autoSize={{ minRows: professionalForm ? 2 : 4, maxRows: 6 }}
                        placeholder={field.placeholder ?? `Enter ${midSentence(field.label)}`}
                        disabled={disabled}
                    />
                );
            default:
                return <Input />;
        }
    };

    return (
        <div className="tw:grid tw:grid-cols-1 tw:items-start tw:gap-x-4 tw:gap-y-3 tw:md:grid-cols-2">
            {fields.map((field) => {
                const isFull = resolveFieldWidth(field) === 'full';
                const itemClassName = cn('tw:min-w-0', isFull && 'tw:col-span-full');
                return (
                    <div key={field.name} className={itemClassName}>
                        {field.optionsFn ? (
                            <Form.Item noStyle shouldUpdate={(prev, next) =>
                                field.dependsOn?.some((parent) => prev[parent] !== next[parent]) ?? true
                            }>
                                {() => {
                                    const values = form.getFieldsValue(true) as Record<string, unknown>;
                                    const options = field.optionsFn!(values);
                                    const disabled = Boolean(field.disabled) || (Boolean(field.disabledInEdit) && mode === 'edit')
                                        || options.length === 0 || Boolean(field.dependsOn?.some((parent) => values[parent] == null));
                                    return (
                                        <Form.Item name={field.name} label={field.label} required={field.required} extra={field.help}
                                            rules={field.required ? [{ required: true, message: `Please select ${field.label}` }] : []}>
                                            <Select
                                                style={{ width: '100%' }}
                                                showSearch
                                                allowClear
                                                placeholder={options.length ? `Select ${midSentence(field.label)}` : (field.placeholder ?? 'Select a parent field first')}
                                                disabled={disabled}
                                                options={options}
                                                {...resourceSelectProps(options)}
                                                filterOption={filterResourceOption}
                                            />
                                        </Form.Item>
                                    );
                                }}
                            </Form.Item>
                        ) : (
                            <Form.Item name={field.name} label={field.label} required={field.required} extra={field.help}
                                rules={[
                                    ...buildRequiredFieldRules(field),
                                    ...(field.type === 'json-object' || field.type === 'json' ? [{
                                        validator: async (_: unknown, value?: string) => {
                                            if (!value?.trim()) return;
                                            let parsed: unknown;
                                            try {
                                                parsed = JSON.parse(value);
                                            } catch {
                                                throw new Error('Enter valid JSON.');
                                            }
                                            if (field.type === 'json-object' && !isRecord(parsed)) throw new Error('Enter a JSON object using curly braces.');
                                        },
                                    }] : []),
                                    ...(field.maxLength ? [{ max: field.maxLength, message: `${field.label} must be at most ${field.maxLength} characters` }] : []),
                                ]}>
                                {renderField(field)}
                            </Form.Item>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

function FormSection({ section, fields, form, mode, professionalForm }: FormFieldsProps & { section: string }) {
    return (
        <section className="tw:not-first:mt-4">
            <div className="tw:mb-2 tw:flex tw:items-center tw:gap-3">
                <h3 className="tw:m-0 tw:text-sm tw:font-strong tw:text-primary-fg">{section}</h3>
                <span className="tw:h-px tw:flex-1 tw:bg-border-subtle" aria-hidden="true" />
            </div>
            <FormFields
                fields={fields.filter((field) => (field.section ?? 'Identification') === section)}
                form={form}
                mode={mode}
                professionalForm={professionalForm}
            />
        </section>
    );
}

/* ─── Component ──────────────────────────────────────────────── */

export default function EquipmentFormModal({
    open, mode, title, fields, initialValues,
    onSubmit, onCancel, loading = false,
    onValuesChange,
    professionalForm = false,
    intro, prefill, prefillLoading = false,
}: EquipmentFormModalProps) {
    const [form]         = Form.useForm();
    const [imageFile,     setImageFile]     = useState<File | null>(null);
    const [imagePreview,  setImagePreview]  = useState<string | null>(null);
    const [imageRemoved,  setImageRemoved]  = useState(false);
    const dirty = useRef(false);
    const touchedFields = useRef<Set<string>>(new Set());
    const syncedRawInitials = useRef<Record<string, unknown>>({});
    const hadImageRef = useRef(false);
    const [submitting,    setSubmitting]    = useState(false);
    const [detailsOpen,   setDetailsOpen]   = useState(false);
    const initialized = useRef<{ mode: string; recordId: unknown } | null>(null);
    const fieldsRef = useRef(fields);
    const valuesChangeRef = useRef(onValuesChange);
    useEffect(() => {
        fieldsRef.current = fields;
        valuesChangeRef.current = onValuesChange;
    }, [fields, onValuesChange]);
    const previewUrl = useRef<string | null>(null);
    useEffect(() => () => {
        if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    }, []);

    useEffect(() => {
        if (!open) {
            initialized.current = null;
            touchedFields.current.clear();
            syncedRawInitials.current = {};
            return;
        }
        const recordId = mode === 'edit' ? (initialValues as { id?: unknown } | undefined)?.id : undefined;
        if (initialized.current?.mode === mode && initialized.current.recordId === recordId) {
            if (mode === 'edit' && initialValues) {
                const { patch, nextRaw } = computeAsyncInitialPatch({
                    fields: fieldsRef.current,
                    record: initialValues as Record<string, unknown>,
                    previousRaw: syncedRawInitials.current,
                    touchedFields: touchedFields.current,
                });
                syncedRawInitials.current = nextRaw;
                if (Object.keys(patch).length > 0) {
                    form.setFieldsValue(patch);
                    const hasDependentChild = fieldsRef.current.some((field) =>
                        field.dependsOn?.some((parent) => parent in patch),
                    );
                    if (hasDependentChild) {
                        valuesChangeRef.current?.(form.getFieldsValue(true) as Record<string, unknown>);
                    }
                }
            }
            return;
        }
        initialized.current = { mode, recordId };
        touchedFields.current.clear();
        syncedRawInitials.current = {};
        form.resetFields();
        dirty.current = false;
        setImageFile(null);
        setImageRemoved(false);
        hadImageRef.current = mode === 'edit' && Boolean((initialValues as { image?: unknown } | undefined)?.image);
        setDetailsOpen(mode === 'edit');
        if (mode === 'edit' && initialValues) {
            const record = initialValues as Record<string, unknown>;
            const { formValues, rawSnapshot } = buildEditFormValues(fieldsRef.current, record);
            syncedRawInitials.current = rawSnapshot;
            form.setFieldsValue(formValues);
            valuesChangeRef.current?.(formValues);
            setImagePreview((record.image as string) || null);
        } else {
            setImagePreview(null);
            valuesChangeRef.current?.({ ...initialValues });
        }
    }, [open, mode, initialValues, fields, form, professionalForm]);

    // After the effect above, which resets the form when it opens.
    useEffect(() => {
        if (!open || mode !== 'create' || !prefill) return;
        form.setFieldsValue(prefillFormValues(fieldsRef.current, prefill));
        valuesChangeRef.current?.(form.getFieldsValue(true) as Record<string, unknown>);
        setDetailsOpen(true);
    }, [open, mode, prefill, form]);

    const handleOk = async () => {
        let submittedValues: Record<string, unknown> | undefined;
        try {
            const values = await form.validateFields();
            submittedValues = { ...values };
            setSubmitting(true);
            for (const field of fields) {
                if (field.type === 'datetime' && values[field.name]) {
                    values[field.name] = dayjs(values[field.name]).toISOString();
                } else if (field.type === 'json-object' || field.type === 'json') {
                    const value = values[field.name] as string | undefined;
                    values[field.name] = value?.trim() ? JSON.parse(value) : undefined;
                } else if ((field.type === 'date' || field.type === 'quarter') && values[field.name]) {
                    values[field.name] = dayjs(values[field.name]).format(
                        field.type === 'quarter' ? 'YYYY-[Q]Q' : 'YYYY-MM-DD',
                    );
                }
            }
            // File = upload, null = remove the existing image, undefined = unchanged.
            await onSubmit(values, imageFile ?? (imageRemoved ? null : undefined));
            form.resetFields();
            setImageFile(null);
            setImageRemoved(false);
            setImagePreview(null);
        } catch (err) {
            if (submittedValues) {
                form.setFieldsValue(submittedValues);
            }
            if (err && typeof err === 'object' && 'errorFields' in err) {
                const validationError = err as { errorFields: Array<{ name: Array<string | number> }> };
                if (validationError.errorFields.some(({ name }) => name[0] && !fields.find((field) => field.name === name[0])?.required)) {
                    setDetailsOpen(true);
                }
                const firstField = validationError.errorFields[0]?.name;
                if (firstField) requestAnimationFrame(() => form.scrollToField(firstField, { block: 'center', focus: true }));
                notify.warning('Please review the highlighted fields', {
                    description: 'Complete all required fields before saving.',
                });
            } else {
                const parsed = parseFormApiError(err);
                const apiToFormName = new Map<string, string>();
                const fieldLabels: Record<string, string> = {};
                for (const field of fields) {
                    apiToFormName.set(field.name, field.name);
                    fieldLabels[field.name] = field.label;
                    if (field.apiField) {
                        apiToFormName.set(field.apiField, field.name);
                        fieldLabels[field.apiField] = field.label;
                    }
                }
                if (parsed) {
                    const matched = Object.entries(parsed.fieldErrors)
                        .map(([name, errors]): [string, string[]] | null => {
                            const formName = apiToFormName.get(name);
                            return formName ? [formName, errors] : null;
                        })
                        .filter((entry): entry is [string, string[]] => entry !== null);
                    if (matched.length > 0) {
                        setDetailsOpen(true);
                        form.setFields(matched.map(([name, errors]) => ({ name, errors })));
                        const first = matched[0][0];
                        form.scrollToField(first, { block: 'center' });
                        (form as unknown as { getFieldInstance?: (n: string) => { focus?: () => void } })
                            .getFieldInstance?.(first)?.focus?.();
                    }
                }
                if (!isEquipmentErrorNotified(err)) {
                    const details = getApiErrorDetails(err, { fieldLabels });
                    notify.error('Unable to save changes', {
                        description: getApiErrorMessage(err, 'Please review your entries and try again.', { fieldLabels }),
                        details: details.length > 0 ? details : undefined,
                    });
                }
            }
        } finally {
            setSubmitting(false);
        }
    };

    const handleFormValuesChange = (changedValues: Record<string, unknown>, allValues: Record<string, unknown>) => {
        dirty.current = true;
        const changed = new Set(Object.keys(changedValues));
        let shouldNotifyParent = changed.has('kind_id')
            || changed.has('type_id')
            || changed.has('manufacturer_id')
            || changed.has('product_model_id')
            || changed.has('department_id')
            // Any parent of a dependent field (e.g. room_id → slot_id, setup_location_id → station_slot_id):
            // the page loads the child's options from it, so it must hear about the change.
            || fields.some((field) => field.dependsOn?.some((parent) => changed.has(parent)));
        let expanded = true;
        while (expanded) {
            expanded = false;
            for (const field of fields) {
                if (changed.has(field.name) || !field.dependsOn?.some((parent) => changed.has(parent))) continue;
                changed.add(field.name);
                form.setFieldValue(field.name, undefined);
                if (field.name === 'kind_id' || field.name === 'type_id'
                    || field.name === 'manufacturer_id' || field.name === 'product_model_id') {
                    shouldNotifyParent = true;
                }
                expanded = true;
            }
        }
        if (changed.has('room')) {
            changed.add('slot_code');
            form.setFieldValue('slot_code', undefined);
        }

        // Auto-calculate setup_capacity from rows × cols (Room)
        if (changed.has('rows') || changed.has('cols')) {
            const hasRows = fields.some((field) => field.name === 'rows');
            const hasCols = fields.some((field) => field.name === 'cols');
            const hasCapacity = fields.some((field) => field.name === 'setup_capacity');
            if (hasRows && hasCols && hasCapacity) {
                changed.add('setup_capacity');
                const rows = Number(allValues.rows);
                const cols = Number(allValues.cols);
                form.setFieldValue('setup_capacity', Number.isFinite(rows) && Number.isFinite(cols) && rows > 0 && cols > 0
                    ? rows * cols : undefined);
            }
        }
        for (const key of changed) {
            touchedFields.current.add(key);
        }
        if (shouldNotifyParent) {
            onValuesChange?.(form.getFieldsValue(true) as Record<string, unknown>);
        }
    };

    const handleImageChange = (file: RcFile) => {
        const problem = validateResourceImage(file);
        if (problem) {
            notify.warning('Invalid image file', { description: problem });
            return Upload.LIST_IGNORE;
        }
        if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
        previewUrl.current = URL.createObjectURL(file);
        setImageFile(file);
        setImageRemoved(false);
        setImagePreview(previewUrl.current);
        return false;
    };

    const regularFields = fields.filter((f) => f.type !== 'image');
    const essentialFields = regularFields.filter((field) => field.required || field.essential);
    const detailFields = regularFields.filter((field) => !field.required && !field.essential);
    const hasImage = fields.some((f) => f.type === 'image');
    const {
        primarySections,
        additionalSections,
        additionalFieldCount,
    } = partitionFormSections(fields);
    const hasAdditionalDetails = professionalForm
        ? additionalSections.length > 0
        : detailFields.length > 0;
    const additionalSummary = professionalForm
        ? formatAdditionalSummary(additionalSections, additionalFieldCount)
        : formatAdditionalSummary([], detailFields.length);

    return (
        <FormDialog
            title={title}
            description={mode === 'create' ? 'Add a new resource. Required fields are marked with an asterisk.' : 'Update resource information. Changes are saved only when you confirm.'}
            open={open}
            onSubmit={handleOk}
            onCancel={() => {
                if (dirty.current || imageFile || imageRemoved) {
                    confirmAction({
                        title: 'Discard unsaved changes?',
                        description: 'Closing this form will discard all unsaved entries.',
                        confirmText: 'Discard',
                        cancelText: 'Continue editing',
                        variant: 'danger',
                        onConfirm: onCancel,
                    });
                } else {
                    onCancel();
                }
            }}
            busy={loading || submitting}
            submitDisabled={prefillLoading}
            wide
            submitLabel={mode === 'create' ? 'Create' : 'Save changes'}
        >
            {intro}
            <Form
                form={form}
                initialValues={mode === 'create' ? initialValues : undefined}
                layout="vertical"
                className={cn(
                    'tw:w-full tw:[&_.lm-ui-form-item]:mb-0 tw:[&_.lm-ui-form-item-label]:text-sm',
                    'tw:[&_.rc-picker]:w-full tw:[&_input]:tabular-nums',
                )}
                onValuesChange={handleFormValuesChange}
            >
                {professionalForm ? primarySections.map((section) => (
                    <FormSection key={section} section={section} fields={regularFields}
                        form={form} mode={mode} professionalForm={professionalForm} />
                )) : essentialFields.length > 0 && (
                    <FormFields fields={essentialFields} form={form} mode={mode} professionalForm={professionalForm} />
                )}

                {hasAdditionalDetails && (
                    <div className="tw:mt-4">
                        <button
                            type="button"
                            className={cn(
                                'tw:flex tw:w-full tw:items-center tw:justify-between tw:gap-3 tw:rounded-md tw:border tw:border-solid tw:border-border tw:bg-surface-subtle tw:px-3 tw:py-2 tw:text-left tw:text-foreground',
                                'tw:hover:bg-muted tw:focus-visible:shadow-focus tw:focus-visible:outline-none tw:max-md:flex-col tw:max-md:items-start tw:max-md:gap-1',
                            )}
                            aria-expanded={detailsOpen}
                            onClick={() => setDetailsOpen((current) => !current)}
                        >
                            <span className="tw:inline-flex tw:shrink-0 tw:items-center tw:gap-2">
                                <ChevronRight
                                    className={cn('tw:size-4 tw:transition-transform', detailsOpen ? 'tw:rotate-90 tw:text-primary-fg' : 'tw:text-muted-foreground')}
                                    aria-hidden="true"
                                />
                                <span className="tw:text-sm tw:font-strong">Additional details</span>
                            </span>
                            <span className="tw:text-xs tw:text-muted-foreground tw:max-md:pl-6 tw:md:truncate">{additionalSummary}</span>
                        </button>
                        <div className="tw:pt-4" hidden={!detailsOpen}>
                            {professionalForm ? additionalSections.map((section) => (
                                <FormSection key={section} section={section} fields={regularFields}
                                    form={form} mode={mode} professionalForm={professionalForm} />
                            )) : <FormFields fields={detailFields} form={form} mode={mode} professionalForm={professionalForm} />}
                        </div>
                    </div>
                )}

                {hasImage && (
                    <div className="tw:mt-4">
                        <Form.Item label="Image (optional)">
                            <Upload.Dragger
                                className="tw:bg-surface-subtle tw:p-0 tw:hover:border-primary tw:focus-within:shadow-focus"
                                beforeUpload={(file) => handleImageChange(file as RcFile)}
                                multiple={false}
                                maxCount={1}
                                fileList={imagePreview
                                    ? [{ uid: '-1', name: 'image', status: 'done' as const, url: imagePreview }]
                                    : undefined
                                }
                                onRemove={() => { setImageFile(null); setImagePreview(null); setImageRemoved(hadImageRef.current); }}
                                accept={RESOURCE_IMAGE_ACCEPT}
                            >
                                <span className="tw:flex tw:items-center tw:justify-center tw:gap-3 tw:px-3 tw:py-3">
                                    <InboxOutlined className="tw:text-2xl tw:text-primary-fg" />
                                    <span className="tw:flex tw:flex-col tw:text-left">
                                        <span className="tw:text-sm tw:font-medium">Choose or drop an image</span>
                                        <span className="tw:text-xs tw:text-muted-foreground">JPG, PNG, GIF or WEBP · Up to 5 MB</span>
                                    </span>
                                </span>
                            </Upload.Dragger>
                        </Form.Item>
                    </div>
                )}
            </Form>
        </FormDialog>
    );
}