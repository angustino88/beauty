import React from 'react';
import {
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Button,
} from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { getApiErrorMessage, notify, InlineAlert } from '@/shared/notifications';
import type { IRequisitionItem, IUpdateRequisitionItemPayload } from '../types';
import { getItemEtag } from '../mapper';
import { FALLBACK_CURRENCY, inputPrecision } from '@/shared/currency';
import {
  useGetRequisitionPrioritiesQuery,
  useLazyGetRequisitionLineQuery,
  useUpdateRequisitionItemMutation,
} from '../api';

/** Someone else saved (412) or removed (404) the line since this form loaded it. */
type Conflict =
  | { kind: 'changed'; saved: IRequisitionItem; mine: IUpdateRequisitionItemPayload }
  | { kind: 'removed'; mine: IUpdateRequisitionItemPayload };

const errorStatus = (err: unknown) =>
  err && typeof err === 'object' && 'status' in err ? (err as { status: unknown }).status : undefined;

const CONFLICT_FIELDS: { key: keyof IUpdateRequisitionItemPayload & keyof IRequisitionItem; label: string }[] = [
  { key: 'description', label: 'Description' },
  { key: 'quantity', label: 'Quantity' },
  { key: 'unit', label: 'Unit' },
  { key: 'unit_price', label: 'Unit price' },
  { key: 'purpose', label: 'Purpose' },
  { key: 'notes', label: 'Notes' },
];

const show = (value: unknown) => (value === undefined || value === null || value === '' ? '—' : String(value));

interface EditRequisitionItemModalProps {
  open: boolean;
  requisitionId: number;
  item: IRequisitionItem | null;
  currency?: string;
  onClose: () => void;
  onSuccess?: () => void;
}

interface FormValues {
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
  purpose?: string;
  priority_id?: number;
  notes?: string;
}

const UNIT_OPTIONS = [
  { label: 'Pieces (pcs)', value: 'pcs' },
  { label: 'Units', value: 'units' },
  { label: 'Licenses', value: 'licenses' },
  { label: 'Sets', value: 'sets' },
  { label: 'Meters (m)', value: 'm' },
  { label: 'Boxes', value: 'boxes' },
];

export const EditRequisitionItemModal: React.FC<EditRequisitionItemModalProps> = ({
  open,
  requisitionId,
  item,
  currency = FALLBACK_CURRENCY,
  onClose,
  onSuccess,
}) => {
  const [form] = Form.useForm<FormValues>();
  const [updateItem, { isLoading }] = useUpdateRequisitionItemMutation();
  const [loadLine, { isFetching: loadingLatest }] = useLazyGetRequisitionLineQuery();
  const [conflict, setConflict] = React.useState<Conflict | null>(null);
  const { data: priorities = [], isFetching: loadingPriorities } =
    useGetRequisitionPrioritiesQuery(undefined, { skip: !open });

  React.useEffect(() => {
    if (item && open) {
      form.setFieldsValue({
        description: item.description,
        quantity: item.quantity,
        unit: item.unit || 'pcs',
        unit_price: parseFloat(item.unit_price || '0'),
        purpose: item.purpose,
        priority_id: item.priority_id,
        notes: item.notes,
      });
    }
  }, [item, open, form]);

  if (!item) return null;

  const save = async (payload: IUpdateRequisitionItemPayload, ifMatch: string) => {
    try {
      await updateItem({ requisitionId, itemId: item.id, body: payload, ifMatch }).unwrap();
      notify.success('Line item updated');
      setConflict(null);
      form.resetFields();
      onClose();
      onSuccess?.();
    } catch (err: unknown) {
      const status = errorStatus(err);
      if (status === 412) {
        // Never retry silently: show what was saved meanwhile next to the unsaved values.
        try {
          const saved = await loadLine({ requisitionId, itemId: item.id }).unwrap();
          setConflict({ kind: 'changed', saved, mine: payload });
        } catch (loadErr) {
          setConflict(errorStatus(loadErr) === 404 ? { kind: 'removed', mine: payload } : null);
        }
        return;
      }
      if (status === 404) {
        setConflict({ kind: 'removed', mine: payload });
        return;
      }
      notify.error('Unable to update line item', {
        description: getApiErrorMessage(err, 'Please review your changes and try again.'),
      });
    }
  };

  const handleFinish = async (values: FormValues) => {
    const payload: IUpdateRequisitionItemPayload = {
      currency,
      description: values.description.trim(),
      quantity: values.quantity,
      unit: values.unit?.trim() || undefined,
      unit_price: Number(values.unit_price).toFixed(2),
      purpose: values.purpose?.trim() || undefined,
      priority_id: values.priority_id,
      notes: values.notes?.trim() || undefined,
    };
    await save(payload, getItemEtag(item));
  };

  const discardMine = () => {
    setConflict(null);
    onClose();
    onSuccess?.();
  };

  if (conflict) {
    return (
      <Modal
        title={conflict.kind === 'changed' ? 'This line changed while you were editing' : 'This line was removed'}
        open={open}
        onCancel={discardMine}
        width={680}
        destroyOnHidden
        footer={
          conflict.kind === 'changed'
            ? [
                <Button key="discard" onClick={discardMine}>Keep saved values</Button>,
                <Button
                  key="apply"
                  type="primary"
                  loading={isLoading}
                  onClick={() => void save(conflict.mine, getItemEtag(conflict.saved))}
                >
                  Apply my values to the latest version
                </Button>,
              ]
            : [<Button key="close" type="primary" onClick={discardMine}>Close</Button>]
        }
      >
        <InlineAlert
          variant="warning"
          style={{ marginBottom: 12 }}
          title={
            conflict.kind === 'changed'
              ? 'Someone saved this line after you opened it. Nothing was overwritten. Compare the values, then choose.'
              : 'Someone removed this line after you opened it. Your values are shown so you can copy them.'
          }
        />
        <Table
          size="small"
          pagination={false}
          loading={loadingLatest}
          rowKey="key"
          dataSource={CONFLICT_FIELDS.map(({ key, label }) => ({
            key,
            label,
            saved: conflict.kind === 'changed' ? show(conflict.saved[key]) : '—',
            mine: show(conflict.mine[key]),
          }))}
          columns={[
            { title: 'Field', dataIndex: 'label', width: 120 },
            ...(conflict.kind === 'changed' ? [{ title: 'Saved now', dataIndex: 'saved' }] : []),
            {
              title: 'Your values',
              dataIndex: 'mine',
              render: (value: string, row: { saved: string; mine: string }) =>
                conflict.kind === 'changed' && row.saved !== row.mine ? <strong>{value}</strong> : value,
            },
          ]}
        />
      </Modal>
    );
  }

  return (
    <Modal
      title={`Edit Line Item #${item.id}`}
      open={open}
      onCancel={onClose}
      width={600}
      footer={null}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
      >
        <Form.Item
          name="description"
          label="Item description"
          rules={[{ required: true, message: 'Please enter item description' }]}
        >
          <Input placeholder="Item description" />
        </Form.Item>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0 12px' }}>
          <Form.Item
            name="quantity"
            label="Quantity"
            rules={[{ required: true, message: 'Quantity required' }]}
          >
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            name="unit"
            label="Unit"
          >
            <Select options={UNIT_OPTIONS} />
          </Form.Item>

          <Form.Item
            name="unit_price"
            label={`Unit Price (${currency})`}
            rules={[{ required: true, message: 'Price required' }]}
          >
            <InputNumber min={0} step={inputPrecision(currency) ? 0.01 : 1} precision={inputPrecision(currency)} style={{ width: '100%' }} />
          </Form.Item>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 12px' }}>
          <Form.Item name="priority_id" label="Priority">
            <Select
              allowClear
              loading={loadingPriorities}
              placeholder="Select priority"
              options={priorities.map((p) => ({ label: p.name, value: p.id }))}
            />
          </Form.Item>

          <Form.Item name="purpose" label="Purpose / justification">
            <Input placeholder="e.g. Lab calibration requirement" />
          </Form.Item>
        </div>

        <Form.Item name="notes" label="Notes">
          <Input.TextArea rows={2} placeholder="Optional line item notes" />
        </Form.Item>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" htmlType="submit" loading={isLoading}>
            Save Changes
          </Button>
        </div>
      </Form>
    </Modal>
  );
};
