import React from 'react';
import { Modal, Form, Input, DatePicker, InputNumber, Select, Button } from '@/components/ui/controls';
import {
  BankOutlined,
  CheckCircleOutlined,
  GiftOutlined,
  PaperClipOutlined,
  ShoppingCartOutlined,
  SwapOutlined,
  ClockCircleOutlined,
} from '@/shared/icons';
import dayjs from 'dayjs';
import styles from '@/features/finance/components/FinanceWorkspace.module.css';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import type { IRequisition, SourcingChannel, ICreateRequisitionPayload } from '../types';
import { useCreateRequisitionMutation } from '../api';
import { SOURCING_CHANNEL_OPTIONS } from '../receivingMapper';
import { FIELD } from '../labels';
import modalStyles from './CreateRequisitionModal.module.css';
import { TransferSourceField } from './TransferSourceField';
import { useGetRequisitionSourceUnitsQuery } from '../api';
import { transferSourcePayload } from '../transferSource';
import { FormSection } from './FormSection';
import { inputPrecision, useCurrencies } from '@/shared/currency';

interface CreateRequisitionModalProps {
  open: boolean;
  onClose: () => void;
  /** The saved draft; the caller opens it, so the lines can be added right away. */
  onSuccess?: (created: IRequisition) => void;
  /** Someone who receives but may not request raises internal transfers only (the server enforces it). */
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
}

const CHANNEL_ICONS: Record<SourcingChannel, React.ReactNode> = {
  company_procurement: <BankOutlined />,
  direct_purchase: <ShoppingCartOutlined />,
  donation: <GiftOutlined />,
  internal_transfer: <SwapOutlined />,
  loan: <ClockCircleOutlined />,
};

/** Card picker for the sourcing channel; works as a controlled shared form field. */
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
  const { options: currencyOptions, defaultCurrency } = useCurrencies();
  const currency = Form.useWatch('currency', form) ?? defaultCurrency;
  const precision = inputPrecision(currency);

  // The list may load after the form opens: start on the admin-chosen default unless the user picked one.
  React.useEffect(() => {
    if (open && !form.isFieldTouched('currency')) form.setFieldValue('currency', defaultCurrency);
  }, [open, defaultCurrency, form]);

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
      };
      const created = await createRequisition(payload).unwrap();
      notify.success(`${created.requisition_number || 'Requisition'} saved as draft`, { description: 'Next: add the line items.' });
      form.resetFields();
      onClose();
      onSuccess?.(created);
    } catch (err) {
      notify.error('Unable to create requisition', {
        description: getApiErrorMessage(err, 'Please review the request details and try again.'),
      });
    }
  };

  return (
    <Modal
      title={
        <div>
          {transferOnly ? 'New internal transfer' : 'New requisition'}
          <p className={modalStyles.subtitle}>Saved as a draft. Next you add the items: type them, paste them or import an Excel file.</p>
        </div>
      }
      open={open}
      onCancel={onClose}
      width={760}
      destroyOnClose
      styles={{ body: { maxHeight: 'min(70vh, 820px)', overflowY: 'auto' } }}
      footer={
        <div className={modalStyles.footer}>
          <span className={modalStyles.footerNote}>
            {channel.needs ? `Before it leaves draft: ${channel.needs.toLowerCase()}.` : 'The company quotes prices after you send it.'}
          </span>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" onClick={() => form.submit()} loading={isLoading}>Create and add items</Button>
        </div>
      }
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        requiredMark="optional"
        initialValues={{ request_date: dayjs(), currency: defaultCurrency, sourcing_channel: initialChannel }}
      >
        <FormSection
          title="Sourcing"
          hint={transferOnly ? 'You receive goods but do not request them, so you raise internal transfers; an approver confirms each one.' : 'How the goods reach the lab.'}
        >
          <Form.Item name="sourcing_channel" rules={[{ required: true }]} style={{ marginBottom: 0 }}>
            <ChannelPicker only={transferOnly ? 'internal_transfer' : undefined} />
          </Form.Item>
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
        </FormSection>

        <FormSection title="Details">
          <div className={styles.formGrid}>
            {isTransfer ? (
              <TransferSourceField className={styles.formFull} />
            ) : (
              <Form.Item className={styles.formFull} name="supplier" label={channel.counterparty}>
                <Input placeholder={channel.counterpartyPlaceholder} maxLength={255} />
              </Form.Item>
            )}
            <Form.Item name="request_date" label={FIELD.requestDate} rules={[{ required: true, message: 'Select the request date' }]}>
              <DatePicker style={{ width: '100%' }} format="DD MMM YYYY" placeholder="Select date" />
            </Form.Item>
            {channel.value === 'loan' ? (
              <Form.Item name="loan_return_date" label={FIELD.returnDueDate} rules={[{ required: true, message: 'A loan needs a return date' }]}>
                <DatePicker style={{ width: '100%' }} format="DD MMM YYYY" placeholder="When it goes back" />
              </Form.Item>
            ) : (
              <Form.Item name="needed_by_date" label={FIELD.requiredDate}>
                <DatePicker style={{ width: '100%' }} format="DD MMM YYYY" placeholder="When the lab needs it" />
              </Form.Item>
            )}
            <Form.Item className={styles.formFull} name="notes" label="Justification">
              <Input.TextArea rows={3} maxLength={2000} placeholder="Why the lab needs these items and what they will be used for" />
            </Form.Item>
          </div>
        </FormSection>

        <FormSection title="Budget" hint="An estimate is enough; leave the total empty if it is not known yet.">
          <div className={styles.formGrid}>
            <Form.Item name="currency" label="Currency" rules={[{ required: true, message: 'Select a currency' }]}>
              <Select options={currencyOptions} placeholder="Select currency" showSearch />
            </Form.Item>
            <Form.Item name="total_amount" label="Estimated total">
              <InputNumber style={{ width: '100%' }} min={0} step={precision ? 0.01 : 1} precision={precision} placeholder={(0).toFixed(precision)} />
            </Form.Item>
          </div>
        </FormSection>

      </Form>
    </Modal>
  );
};
