import { useState } from 'react';
import { Alert, Button, Form, Input, InputNumber, Modal, Select, Table } from 'antd';
import type { IPurchaseItem } from '../types';
import type { Workspace } from '../workspaceApi';

export type Draft = { item?: IPurchaseItem; version?: number; currency: string };
type Values = Pick<
  IPurchaseItem,
  'description' | 'quantity' | 'unit' | 'purpose' | 'notes' | 'priority_id'
> & { unit_price: number };
export function WorkspaceLine({
  draft,
  workspace,
  busy,
  close,
  save,
}: {
  draft: Draft;
  workspace: Workspace;
  busy: boolean;
  close: () => void;
  save: (values: object, version?: number) => void;
}) {
  const [form] = Form.useForm<Values>();
  const [reviewed, setReviewed] = useState(draft.version);
  const { item, currency } = draft;
  const latest = workspace.lines?.find((row) => row.id === item?.id);
  const version = item ? latest?.version : workspace.order.version;
  const blocked =
    version == null ||
    workspace.role === 'viewer' ||
    workspace.order.status !== 'draft' ||
    currency !== workspace.order.currency ||
    (item && !latest);
  const conflict = version !== reviewed;
  const choices = workspace.priorities.map((p) => ({ label: p.name, value: p.id }));
  if (item?.priority_id && !choices.some(({ value }) => value === item.priority_id)) {
    choices.push({ label: item.priority_name || 'Current priority', value: item.priority_id });
  }
  const fields = [
    'description',
    'quantity',
    'unit',
    'unit_price',
    'purpose',
    'priority_id',
    'notes',
  ] as const;
  const display = (field: (typeof fields)[number], value: unknown) =>
    field === 'priority_id'
      ? (choices.find((option) => option.value === value)?.label ?? '—')
      : String(value ?? '—');
  return (
    <Modal
      open
      width={680}
      title={item ? 'Edit line' : 'Add line'}
      onCancel={close}
      okText="Save line"
      confirmLoading={busy}
      okButtonProps={{ disabled: Boolean(blocked || conflict) }}
      onOk={() => form.submit()}
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={item ? { ...item, unit_price: Number(item.unit_price) } : { quantity: 1, unit: 'pcs' }}
        onFinish={(values: Values) => {
          if (!busy && !blocked && !conflict)
            save(
              {
                ...values,
                unit_price: { amount: values.unit_price.toFixed(2), currency },
                notes: values.notes?.trim() || '',
                purpose: values.purpose?.trim() || null,
                unit: values.unit?.trim() || null,
                priority_id: values.priority_id ?? null,
              },
              reviewed,
            );
        }}
      >
        {blocked ? (
          <Alert
            type="warning"
            message="This line can no longer be saved. Copy your changes before closing."
          />
        ) : (
          conflict && (
            <>
              <Alert
                type="warning"
                message={
                  latest
                    ? 'This line changed. Compare the saved values with yours before reapplying.'
                    : 'The order changed. Review the latest order before adding.'
                }
                action={<Button onClick={() => setReviewed(version)}>Keep my values</Button>}
              />
              {latest && (
                <Form.Item noStyle shouldUpdate>
                  {() => (
                    <Table
                      size="small"
                      pagination={false}
                      rowKey="field"
                      dataSource={fields.map((field) => ({
                        field,
                        saved: display(field, latest[field]),
                        mine: display(field, form.getFieldValue(field)),
                      }))}
                      columns={[
                        { title: 'Field', dataIndex: 'field' },
                        { title: 'Saved', dataIndex: 'saved' },
                        { title: 'Yours', dataIndex: 'mine' },
                      ]}
                    />
                  )}
                </Form.Item>
              )}
            </>
          )
        )}
        <Form.Item name="description" label="Description" rules={[{ required: true, whitespace: true }]}>
          <Input maxLength={255} />
        </Form.Item>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
          <Form.Item name="quantity" label="Quantity" rules={[{ required: true }]}>
            <InputNumber min={1} max={1000000} precision={0} />
          </Form.Item>
          <Form.Item name="unit" label="Unit">
            <Input style={{ width: 90 }} maxLength={32} />
          </Form.Item>
          <Form.Item name="unit_price" label={'Unit price (' + currency + ')'} rules={[{ required: true }]}>
            <InputNumber min={0} precision={2} style={{ width: 150 }} />
          </Form.Item>
          <Form.Item name="priority_id" label="Priority">
            <Select allowClear style={{ width: 150 }} options={choices} />
          </Form.Item>
        </div>
        <Form.Item name="purpose" label="Purpose">
          <Input maxLength={2000} />
        </Form.Item>
        <Form.Item name="notes" label="Notes">
          <Input.TextArea maxLength={2000} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
