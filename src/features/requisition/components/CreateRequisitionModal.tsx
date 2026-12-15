import React from 'react';
import { Modal, Form, Input, DatePicker, InputNumber, Select, Button } from 'antd';
import {
  BankOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  GiftOutlined,
  PaperClipOutlined,
  PlusOutlined,
  ShoppingCartOutlined,
  SwapOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import styles from '@/features/finance/components/FinanceWorkspace.module.css';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import type { SourcingChannel, ICreateRequisitionPayload } from '../types';
import { useCreateRequisitionMutation } from '../api';
import { SOURCING_CHANNEL_OPTIONS } from '../receivingMapper';
import { FIELD } from '../labels';
import modalStyles from './CreateRequisitionModal.module.css';
import { TransferSourceField } from './TransferSourceField';
import { useGetRequisitionSourceUnitsQuery } from '../api';
import { transferSourcePayload } from '../transferSource';

interface CreateRequisitionModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  /** A storekeeper raises internal transfers only (the server enforces it). */
  transferOnly?: boolean;
}

interface FormValues {
  sourcing_channel: SourcingChannel;
  /** Where a transfer comes from (see TransferSourceField). */
  source?: string | null;
  loan_return_date?: dayjs.Dayjs | null;
  supplier?: string;
  needed_by_date?: dayjs.Dayjs | null;
  request_date: dayjs.Dayjs;
  currency: string;
  total_amount?: number | null;
  notes?: string;
  items?: { description: string; purpose: string; quantity: number; unit_price?: number | null; notes?: string }[];
}

const CURRENCY_OPTIONS = [
  { label: 'EUR (€)', value: 'EUR' },
  { label: 'USD ($)', value: 'USD' },
  { label: 'GBP (£)', value: 'GBP' },
  { label: 'JPY (¥)', value: 'JPY' },
  { label: 'CHF (Fr)', value: 'CHF' },
];

const CHANNEL_ICONS: Record<SourcingChannel, React.ReactNode> = {
  company_procurement: <BankOutlined />,
  direct_purchase: <ShoppingCartOutlined />,
  donation: <GiftOutlined />,
  internal_transfer: <SwapOutlined />,
  loan: <ClockCircleOutlined />,
};

/** Card picker for the sourcing channel; works as a controlled antd form field. */
const ChannelPicker: React.FC<{
  value?: SourcingChannel;
  onChange?: (value: SourcingChannel) => void;
  only?: SourcingChannel;
}> = ({ value, onChange, only }) => (
  <fieldset className={modalStyles.channels}>
    <legend className="tw:sr-only">Sourcing channel</legend>
    {SOURCING_CHANNEL_OPTIONS.filter((option) => !only || option.value === only).map((option) => {
      const selected = option.value === value;
      return (
        <label key={option.value} className={`${modalStyles.channel} ${selected ? modalStyles.channelSelected : ''}`} title={option.label}>
          <input
            type="radio"
            name="sourcing_channel"
            value={option.value}
            checked={selected}
            onChange={() => onChange?.(option.value)}
          />
          <span className={modalStyles.channelIcon} aria-hidden="true">{CHANNEL_ICONS[option.value]}</span>
          <span>{option.short}</span>
        </label>
      );
    })}
  </fieldset>
);

export const CreateRequisitionModal: React.FC<CreateRequisitionModalProps> = ({ open, onClose, onSuccess, transferOnly = false }) => {
  const [form] = Form.useForm<FormValues>();
  const [createRequisition, { isLoading }] = useCreateRequisitionMutation();
  const initialChannel: SourcingChannel = transferOnly ? 'internal_transfer' : 'company_procurement';
  const channelValue = Form.useWatch('sourcing_channel', form) ?? initialChannel;
  const isTransfer = channelValue === 'internal_transfer';
  const { data: units = [] } = useGetRequisitionSourceUnitsQuery(undefined, { skip: !open });
  const channel = SOURCING_CHANNEL_OPTIONS.find((o) => o.value === channelValue) ?? SOURCING_CHANNEL_OPTIONS[0];

  const handleFinish = async (values: FormValues) => {
    try {
      const payload: ICreateRequisitionPayload = {
        sourcing_channel: values.sourcing_channel,
        ...(values.sourcing_channel === 'internal_transfer' ? transferSourcePayload(values.source, units) : {}),
        loan_return_date: values.loan_return_date ? values.loan_return_date.format('YYYY-MM-DD') : undefined,
        supplier: values.sourcing_channel === 'internal_transfer' ? undefined : values.supplier?.trim() || undefined,
        needed_by_date: values.needed_by_date ? values.needed_by_date.format('YYYY-MM-DD') : undefined,
        request_date: values.request_date.format('YYYY-MM-DD'),
        currency: values.currency,
        // Price may be unknown at intake: 0.00 means "not yet known"; revise it once the invoice arrives.
        total_amount: Number(values.total_amount ?? 0).toFixed(2),
        notes: values.notes?.trim() || undefined,
        items: values.items?.map((item) => ({
          description: item.description.trim(),
          purpose: item.purpose.trim(),
          quantity: item.quantity,
          unit_price: Number(item.unit_price ?? 0).toFixed(2),
          notes: item.notes?.trim() || undefined,
        })),
      };
      const created = await createRequisition(payload).unwrap();
      const orderReference = payload.purchase_order_number || (created && typeof created === 'object' && 'id' in created ? `#${String(created.id)}` : undefined);
      notify.success('Requisition saved as draft', {
        code: orderReference,
        description: channel.needs ? `Next: attach the ${channel.needs.toLowerCase()}.` : 'Next: print the request form and send it to the company.',
      });
      form.resetFields();
      onClose();
      onSuccess?.();
    } catch (err) {
      notify.error('Unable to create requisition', {
        description: getApiErrorMessage(err, 'Please review the request details and try again.'),
      });
    }
  };

  return (
    <Modal
      title={transferOnly ? 'New internal transfer' : 'New requisition'}
      open={open}
      onCancel={onClose}
      width={760}
      footer={null}
      destroyOnClose
      styles={{ body: { maxHeight: 'min(76vh, 850px)', overflowY: 'auto' } }}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        requiredMark="optional"
        initialValues={{ request_date: dayjs(), currency: 'EUR', total_amount: 0, sourcing_channel: initialChannel }}
      >
        <Form.Item name="sourcing_channel" label="How do the goods reach the lab?" rules={[{ required: true }]} style={{ marginBottom: 0 }}>
          <ChannelPicker only={transferOnly ? 'internal_transfer' : undefined} />
        </Form.Item>
        {transferOnly && (
          <p className={modalStyles.needs}>
            As a storekeeper you raise internal transfers; an approver confirms each one before it is committed.
          </p>
        )}
        <div className={modalStyles.flow} aria-live="polite">
          <span className={modalStyles.flowTitle}>{channel.label}</span>
          <ol className={modalStyles.steps} aria-label="Steps">
            {channel.steps.map((step) => <li key={step}>{step}</li>)}
          </ol>
          {channel.needs ? (
            <span className={modalStyles.needs}><PaperClipOutlined />Before leaving draft, attach: {channel.needs}</span>
          ) : (
            <span className={`${modalStyles.needs} ${modalStyles.needsNone}`}><CheckCircleOutlined />No document needed; the company quotes prices.</span>
          )}
        </div>

        <div className={styles.formGrid}>
          {isTransfer ? (
            <TransferSourceField className={styles.formFull} />
          ) : (
            <Form.Item className={styles.formFull} name="supplier" label={channel.counterparty}>
              <Input placeholder={channel.value === 'company_procurement' ? 'Leave empty if the company chooses' : `Name of the ${channel.counterparty.toLowerCase()}`} />
            </Form.Item>
          )}
          {channel.value === 'loan' && (
            <Form.Item name="loan_return_date" label={FIELD.returnDueDate} rules={[{ required: true, message: 'A loan needs a return date' }]}>
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          )}
          <Form.Item name="request_date" label={FIELD.requestDate} rules={[{ required: true, message: 'Please select the request date' }]}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="needed_by_date" label={FIELD.requiredDate}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="currency" label="Currency" rules={[{ required: true, message: 'Please select currency' }]}>
            <Select options={CURRENCY_OPTIONS} />
          </Form.Item>
          <Form.Item name="total_amount" label="Estimated total" tooltip="Leave 0 if unknown.">
            <InputNumber style={{ width: '100%' }} min={0} step={0.01} precision={2} placeholder="0.00" />
          </Form.Item>
          <Form.Item className={styles.formFull} name="notes" label="Justification">
            <Input.TextArea rows={2} placeholder="Why the lab needs this" />
          </Form.Item>
        </div>

        <div className={styles.formSection}>Line items<small>Optional now; each line needs a purpose before the request leaves draft.</small></div>
        <Form.List name="items">
          {(fields, { add, remove }) => (
            <>
              {fields.map(({ key, name, ...restField }) => (
                <div key={key} className={styles.lineItem}>
                  <div className={styles.lineItemHeading}>
                    <span>Item {name + 1}</span>
                    <Button type="text" danger size="small" icon={<DeleteOutlined />} onClick={() => remove(name)} aria-label={`Remove item ${name + 1}`}>Remove</Button>
                  </div>
                  <div className={styles.formGrid}>
                    <Form.Item {...restField} className={styles.formFull} name={[name, 'description']} label="Item" rules={[{ required: true, whitespace: true, message: 'Description required' }]}>
                      <Input placeholder="e.g. Lab workstation" />
                    </Form.Item>
                    <Form.Item {...restField} className={styles.formFull} name={[name, 'purpose']} label="Purpose" rules={[{ required: true, whitespace: true, message: 'Purpose required' }]}>
                      <Input placeholder="Why the lab needs it" maxLength={2000} />
                    </Form.Item>
                    <Form.Item {...restField} name={[name, 'quantity']} label="Quantity" rules={[{ required: true, message: 'Quantity required' }]}>
                      <InputNumber min={1} precision={0} style={{ width: '100%' }} />
                    </Form.Item>
                    <Form.Item {...restField} name={[name, 'unit_price']} label="Estimated unit price" tooltip="0.00 = price not known yet">
                      <InputNumber min={0} step={0.01} precision={2} style={{ width: '100%' }} />
                    </Form.Item>
                  </div>
                </div>
              ))}
              <Form.Item>
                <Button type="dashed" onClick={() => add({ quantity: 1, unit_price: 0 })} block icon={<PlusOutlined />}>Add line item</Button>
              </Form.Item>
            </>
          )}
        </Form.List>
        <div className={styles.formActions}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" htmlType="submit" loading={isLoading}>Save as draft</Button>
        </div>
      </Form>
    </Modal>
  );
};
