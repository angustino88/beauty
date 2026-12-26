import { useState } from 'react';
import { Button, Checkbox, Form, Input, Select, Tooltip } from '@/components/ui/controls';
import { FormDialog } from '@/components/ui/form-dialog';
import { InlineAlert, getApiErrorMessage, notify } from '@/shared/notifications';
import { ArrowRightOutlined, SwapOutlined } from '@/shared/icons';
import { usePagedOptions } from '@/shared/hooks/usePagedOptions';
import type { ConnectionTypeEnum, EquipmentConnectionRead, EquipmentConnectionWrite } from '@/shared/api/generated/api';
import { cn } from '@/shared/lib/utils';
import { useConnectEquipmentMutation, useUpdateConnectionMutation } from './api';
import { ConnectionTypeTile } from './connectionIcons';
import { ConnectionTypePicker } from './ConnectionTypePicker';
import { CONNECTION_TYPE_OPTIONS, unitCode, unitLabel } from './connectionText';
import styles from './Connections.module.css';

export interface ConnectionUnit { id: number; sku: string; name: string }
export interface ConnectionDraft { source_id?: number; target_id?: number; connection_type?: ConnectionTypeEnum }

interface ConnectionFormDialogProps {
  /** Units offered first: those on the bench and those already connected to it. */
  units: ConnectionUnit[];
  /** The bench or unit the dialog was opened from. */
  place: string;
  draft?: ConnectionDraft;
  /** Set to change this connection's ports, label and note; its units and type cannot change. */
  connection?: EquipmentConnectionRead;
  onClose: () => void;
}

const LABEL_MAX = 64;
const NOTE_MAX = 255;

type UnitOption = { value: number; label: string };

/** Mount it to open it: each opening starts with fresh fields. */
export function ConnectionFormDialog({ units, place, draft, connection, onClose }: ConnectionFormDialogProps) {
  const [form] = Form.useForm<EquipmentConnectionWrite>();
  const [elsewhere, setElsewhere] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<Record<number, string>>({});
  const [connect, { isLoading: connecting }] = useConnectEquipmentMutation();
  const [update, { isLoading: updating }] = useUpdateConnectionMutation();
  const sourceId = Form.useWatch('source_id', form);
  const targetId = Form.useWatch('target_id', form);
  const type = Form.useWatch('connection_type', form);

  const here: UnitOption[] = units.map((unit) => ({ value: unit.id, label: unitLabel(unit) }));
  const search = {
    path: '/api/labs/equipment',
    noun: 'equipment',
    enabled: elsewhere,
    toOption: (unit: ConnectionUnit): UnitOption => ({ value: unit.id, label: unitLabel(unit) }),
  };
  const sources = usePagedOptions<ConnectionUnit, UnitOption>(search);
  const targets = usePagedOptions<ConnectionUnit, UnitOption>(search);
  // A chosen unit keeps its name when a new search no longer lists it.
  const withChosen = (options: UnitOption[], id: number | undefined) =>
    id === undefined || options.some(({ value }) => value === id) || !picked[id]
      ? options
      : [{ value: id, label: picked[id] }, ...options];
  const labelOf = (id: number | undefined) =>
    id === undefined ? undefined : unitCode(units.find((unit) => unit.id === id) ?? { name: picked[id]?.split(' · ')[0] });
  const selectProps = (paged: typeof sources, id: number | undefined) => ({
    ...(elsewhere
      ? { ...paged.selectProps, options: withChosen(paged.options, id) }
      : { showSearch: true, optionFilterProp: 'label', options: withChosen(here, id), notFoundContent: 'No unit on this bench matches' }),
    placeholder: elsewhere ? 'Search by name or SKU' : 'Choose a unit',
  });
  const remember = (_: unknown, option: unknown) => {
    const chosen = option as UnitOption | undefined;
    if (chosen?.value) setPicked((current) => ({ ...current, [chosen.value]: chosen.label }));
  };

  const swap = () => form.setFieldsValue({ source_id: targetId, target_id: sourceId });

  const submit = async (values: EquipmentConnectionWrite) => {
    setError(null);
    const labels = {
      source_port: values.source_port?.trim() ?? '',
      target_port: values.target_port?.trim() ?? '',
      cable_label: values.cable_label?.trim() ?? '',
      note: values.note?.trim() ?? '',
    };
    try {
      if (connection) {
        await update({ connectionId: connection.id, patchedEquipmentConnectionLabels: labels }).unwrap();
        notify.success('Connection updated');
      } else {
        await connect({
          equipmentConnectionWrite: { source_id: values.source_id, target_id: values.target_id, connection_type: values.connection_type, ...labels },
        }).unwrap();
        notify.success('Units connected', { description: `${labelOf(values.source_id)} to ${labelOf(values.target_id)}` });
      }
      onClose();
    } catch (failure) {
      setError(getApiErrorMessage(failure, 'Please check the units and try again.'));
    }
  };

  const typeLabel = CONNECTION_TYPE_OPTIONS.find(({ value }) => value === type)?.label;
  return (
    <FormDialog
      open
      narrow
      title={connection ? 'Edit connection' : 'Add connection'}
      description={place}
      submitLabel={connection ? 'Save changes' : 'Add connection'}
      busy={connecting || updating}
      onCancel={onClose}
      onSubmit={() => form.submit()}
    >
      <Form<EquipmentConnectionWrite> form={form} layout="vertical" initialValues={connection ?? draft} onFinish={(values) => void submit(values)}>
        {error && <InlineAlert variant="error" title={connection ? 'Unable to save the changes' : 'Unable to connect these units'} description={error} style={{ marginBottom: 16 }} />}
        {!connection && (
          <>
            <div className={styles.endpoints}>
              <div className={styles.endpointFields}>
                <Form.Item name="source_id" label="From (supply, host or sender)" rules={[{ required: true, message: 'Choose the unit that feeds, drives or sends' }]}>
                  <Select<number, UnitOption> {...selectProps(sources, sourceId)} onChange={remember} />
                </Form.Item>
                <Form.Item
                  name="target_id"
                  label="To (consumer, device or receiver)"
                  dependencies={['source_id']}
                  rules={[
                    { required: true, message: 'Choose the unit that receives' },
                    { validator: async (_, value) => { if (value !== undefined && value === form.getFieldValue('source_id')) throw new Error('Choose two different units'); } },
                  ]}
                >
                  <Select<number, UnitOption> {...selectProps(targets, targetId)} onChange={remember} />
                </Form.Item>
              </div>
              <Tooltip title="Swap from and to">
                <Button icon={<SwapOutlined rotate={90} />} aria-label="Swap from and to" disabled={sourceId === undefined && targetId === undefined} onClick={swap} />
              </Tooltip>
            </div>
            <Checkbox checked={elsewhere} onChange={(event) => setElsewhere(event.target.checked)} style={{ marginBottom: 16 }}>
              Include units from other places
            </Checkbox>
            <Form.Item name="connection_type" label="Connection type" rules={[{ required: true, message: 'Choose a connection type' }]}>
              <ConnectionTypePicker />
            </Form.Item>
          </>
        )}
        <div className={styles.pair}>
          <Form.Item name="source_port" label="Port on the first unit (optional)">
            <Input maxLength={LABEL_MAX} placeholder="e.g. Output 2" />
          </Form.Item>
          <Form.Item name="target_port" label="Port on the second unit (optional)">
            <Input maxLength={LABEL_MAX} placeholder="e.g. VBAT" />
          </Form.Item>
        </div>
        <Form.Item name="cable_label" label="Cable label (optional)">
          <Input maxLength={LABEL_MAX} placeholder="e.g. C-0117" />
        </Form.Item>
        <Form.Item name="note" label="Note (optional)">
          <Input maxLength={NOTE_MAX} placeholder="e.g. 12 V, 2 A limit" />
        </Form.Item>
        {!connection && sourceId !== undefined && targetId !== undefined && typeLabel && (
          <p className={cn(styles.preview, styles.route)} aria-live="polite">
            <ConnectionTypeTile type={type} />
            <strong>{labelOf(sourceId)}</strong>
            <ArrowRightOutlined aria-hidden="true" />
            <span className="tw:sr-only">to</span>
            <strong>{labelOf(targetId)}</strong>
            <span className={styles.meta}>{typeLabel}</span>
          </p>
        )}
      </Form>
    </FormDialog>
  );
}
