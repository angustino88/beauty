import React from 'react';
import { Modal, Form, Input, DatePicker, InputNumber, Select, Button } from '@/components/ui/controls';
import dayjs from 'dayjs';
import styles from '@/features/finance/components/FinanceWorkspace.module.css';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import modalStyles from './CreateRequisitionModal.module.css';
import type { IRequisition, IUpdateRequisitionDraftHeaderPayload } from '../types';
import { getRequisitionEtag } from '../mapper';
import { useGetRequisitionByIdQuery, useGetRequisitionSourceUnitsQuery, useUpdateRequisitionDraftHeaderMutation } from '../api';
import { SOURCING_CHANNEL_OPTIONS } from '../receivingMapper';
import { FIELD, referenceLabel } from '../labels';
import { TransferSourceField } from './TransferSourceField';
import { FormSection } from './FormSection';
import { transferSourcePayload, transferSourceValue } from '../transferSource';
import { inputPrecision, useCurrencies } from '@/shared/currency';

interface EditRequisitionDraftModalProps {
  open: boolean;
  requisition: IRequisition | null;
  onClose: () => void;
  onSuccess?: () => void;
}

interface FormValues {
  supplier: string;
  source?: string | null;
  purchase_order_number?: string;
  request_date: dayjs.Dayjs;
  needed_by_date?: dayjs.Dayjs | null;
  loan_return_date?: dayjs.Dayjs | null;
  currency: string;
  total_amount?: number | null;
  notes?: string;
}


export const EditRequisitionDraftModal: React.FC<EditRequisitionDraftModalProps> = ({
  open,
  requisition,
  onClose,
  onSuccess,
}) => {
  const [form] = Form.useForm<FormValues>();
  const [updateDraftHeader, { isLoading }] = useUpdateRequisitionDraftHeaderMutation();

  const requisitionId = requisition?.id ?? 0;
  const { data: freshRequisition } = useGetRequisitionByIdQuery(requisitionId, {
    skip: !requisitionId || !open,
  });
  const currentRequisition = freshRequisition || requisition;
  const isTransfer = currentRequisition?.channel?.value === 'internal_transfer';
  const { data: units = [] } = useGetRequisitionSourceUnitsQuery(undefined, { skip: !open || !isTransfer });
  // A draft already in a currency an administrator later switched off keeps it as an option.
  const { options: currencyOptions, defaultCurrency } = useCurrencies({ keep: currentRequisition?.currency });
  const precision = inputPrecision(Form.useWatch('currency', form) ?? currentRequisition?.currency);

  React.useEffect(() => {
    if (currentRequisition && open) {
      form.setFieldsValue({
        supplier: currentRequisition.supplier,
        source: transferSourceValue(currentRequisition) ?? null,
        purchase_order_number: currentRequisition.purchase_order_number,
        request_date: currentRequisition.request_date ? dayjs(currentRequisition.request_date) : dayjs(),
        needed_by_date: currentRequisition.needed_by_date ? dayjs(currentRequisition.needed_by_date) : null,
        loan_return_date: currentRequisition.loan_return_date ? dayjs(currentRequisition.loan_return_date) : null,
        currency: currentRequisition.currency || defaultCurrency,
        total_amount: parseFloat(currentRequisition.total_amount || '0') || null,
        notes: currentRequisition.notes,
      });
    }
  }, [currentRequisition, open, form, defaultCurrency]);

  if (!requisition) return null;

  const channelValue = currentRequisition?.channel?.value ?? 'company_procurement';
  const channel = SOURCING_CHANNEL_OPTIONS.find((o) => o.value === channelValue) ?? SOURCING_CHANNEL_OPTIONS[0];
  const isCompany = channel.value === 'company_procurement';
  const isLoan = channel.value === 'loan';

  const handleFinish = async (values: FormValues) => {
    try {
      const payload: IUpdateRequisitionDraftHeaderPayload = {
        // A transfer's counterparty is its source unit (the server keeps the name in step).
        ...(isTransfer
          ? transferSourcePayload(values.source, units)
          : { supplier: (values.supplier ?? '').trim() }),
        ...(isCompany ? {} : { purchase_order_number: values.purchase_order_number?.trim() ?? '' }),
        request_date: values.request_date.format('YYYY-MM-DD'),
        ...(isLoan
          ? { loan_return_date: values.loan_return_date ? values.loan_return_date.format('YYYY-MM-DD') : null }
          : { needed_by_date: values.needed_by_date ? values.needed_by_date.format('YYYY-MM-DD') : null }),
        currency: values.currency,
        total_amount: Number(values.total_amount ?? 0).toFixed(2),
        notes: values.notes?.trim() || undefined,
      };

      const ifMatch = getRequisitionEtag(currentRequisition);

      await updateDraftHeader({
        requisitionId: requisition.id,
        body: payload,
        ifMatch,
      }).unwrap();

      notify.success('Requisition updated');
      form.resetFields();
      onClose();
      onSuccess?.();
    } catch (err: unknown) {
      notify.error('Unable to update requisition', {
        description: getApiErrorMessage(err, 'Please review your changes and try again.'),
      });
    }
  };

  return (
    <Modal
      title={
        <div>
          Edit draft details
          <p className={modalStyles.subtitle}>
            {requisition.requisition_number || `#${requisition.id}`} · {channel.label}
          </p>
        </div>
      }
      open={open}
      onCancel={onClose}
      width={680}
      destroyOnClose
      styles={{ body: { maxHeight: 'min(70vh, 820px)', overflowY: 'auto', paddingRight: 4 } }}
      footer={
        <div className={modalStyles.footer}>
          <span className={modalStyles.footerNote}>Line items are edited in the requisition's sheet.</span>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" onClick={() => form.submit()} loading={isLoading}>Save changes</Button>
        </div>
      }
    >
      <Form form={form} layout="vertical" onFinish={handleFinish} requiredMark="optional">
        <FormSection title="Details">
          <div className={styles.formGrid}>
            {isTransfer ? (
              <TransferSourceField className={styles.formFull} current={currentRequisition} />
            ) : (
              <Form.Item
                className={styles.formFull}
                name="supplier"
                label={channel.counterparty}
                extra={isCompany ? 'The company may choose the vendor; fill this in once it is known.' : undefined}
              >
                <Input placeholder={channel.counterpartyPlaceholder} maxLength={255} />
              </Form.Item>
            )}
            {/* A company PO number only exists once the company orders; it is recorded with the references then. */}
            {!isCompany && (
              <Form.Item
                className={styles.formFull}
                name="purchase_order_number"
                label={isTransfer ? 'Transfer record no.' : referenceLabel(false)}
              >
                <Input placeholder={channel.referencePlaceholder} maxLength={100} />
              </Form.Item>
            )}
            <Form.Item name="request_date" label={FIELD.requestDate} rules={[{ required: true, message: 'Select the request date' }]}>
              <DatePicker style={{ width: '100%' }} format="DD MMM YYYY" placeholder="Select date" />
            </Form.Item>
            {isLoan ? (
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
