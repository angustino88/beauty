import React from 'react';
import {
  Modal,
  Form,
  Input,
  DatePicker,
  InputNumber,
  Select,
  Button,
} from 'antd';
import dayjs from 'dayjs';
import styles from '@/features/finance/components/FinanceWorkspace.module.css';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import detailStyles from './RequisitionDetail.module.css';
import type { IRequisition, IUpdateRequisitionDraftHeaderPayload } from '../types';
import { getRequisitionEtag } from '../mapper';
import { useGetRequisitionByIdQuery, useUpdateRequisitionDraftHeaderMutation } from '../api';
import { SourceUnitFields } from './SourceUnitFields';

interface EditRequisitionDraftModalProps {
  open: boolean;
  requisition: IRequisition | null;
  onClose: () => void;
  onSuccess?: () => void;
}

interface FormValues {
  supplier: string;
  source_department_id?: number | null;
  source_group_id?: number | null;
  purchase_order_number?: string;
  request_date: dayjs.Dayjs;
  currency: string;
  total_amount: number;
  status: string;
  notes?: string;
}

const CURRENCY_OPTIONS = [
  { label: 'EUR (€)', value: 'EUR' },
  { label: 'USD ($)', value: 'USD' },
  { label: 'GBP (£)', value: 'GBP' },
  { label: 'JPY (¥)', value: 'JPY' },
  { label: 'CHF (Fr)', value: 'CHF' },
];

const STATUS_OPTIONS = [
  { label: 'Draft (In Preparation)', value: 'draft' },
  { label: 'Ordered (PO Issued)', value: 'ordered' },
  { label: 'Received (Goods Arrived)', value: 'received' },
  { label: 'Cancelled', value: 'cancelled' },
];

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

  React.useEffect(() => {
    if (currentRequisition && open) {
      form.setFieldsValue({
        supplier: currentRequisition.supplier,
        source_department_id: currentRequisition.source_department?.id ?? null,
        source_group_id: currentRequisition.source_group?.id ?? null,
        purchase_order_number: currentRequisition.purchase_order_number,
        request_date: currentRequisition.request_date ? dayjs(currentRequisition.request_date) : dayjs(),
        currency: currentRequisition.currency || 'EUR',
        total_amount: parseFloat(currentRequisition.total_amount || '0'),
        status: (currentRequisition.status || 'draft').toLowerCase(),
        notes: currentRequisition.notes,
      });
    }
  }, [currentRequisition, open, form]);

  if (!requisition) return null;

  const handleFinish = async (values: FormValues) => {
    try {
      const payload: IUpdateRequisitionDraftHeaderPayload = {
        // A transfer's counterparty is its source unit (the server keeps the name in step).
        ...(isTransfer
          ? { source_department_id: values.source_department_id ?? null, source_group_id: values.source_group_id ?? null }
          : { supplier: (values.supplier ?? '').trim() }),
        purchase_order_number: values.purchase_order_number?.trim() || undefined,
        request_date: values.request_date.format('YYYY-MM-DD'),
        currency: values.currency,
        total_amount: Number(values.total_amount).toFixed(2),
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
          Edit order details
          <p className={detailStyles.editSubtitle}>
            {requisition.purchase_order_number || `Order #${requisition.id}`} · {requisition.supplier}
          </p>
        </div>
      }
      open={open}
      onCancel={onClose}
      width={640}
      footer={null}
      destroyOnClose
      styles={{ body: { maxHeight: 'min(76vh, 850px)', overflowY: 'auto' } }}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
      >
        <h3 className={detailStyles.editSection}>{isTransfer ? 'Source unit & reference' : 'Supplier & reference'}</h3>
        <div className={styles.formGrid}>
          {isTransfer ? (
            <SourceUnitFields
              current={{ department: currentRequisition?.source_department, group: currentRequisition?.source_group }}
            />
          ) : (
            <Form.Item
              className={styles.formFull}
              name="supplier"
              label="Supplier"
              extra="Optional: the company chooses the vendor."
            >
              <Input placeholder="Supplier name" />
            </Form.Item>
          )}

          <Form.Item name="purchase_order_number" label="PO number">
            <Input placeholder="e.g. PO-2026-001" />
          </Form.Item>

          <Form.Item
            name="request_date"
            label="Order date"
            rules={[{ required: true, message: 'Please select requisition date' }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
        </div>
        <div className={detailStyles.editDivider} />
        <h3 className={detailStyles.editSection}>Commercial details</h3>
        <div className={styles.formGrid}>
          <Form.Item
            name="currency"
            label="Currency"
            rules={[{ required: true, message: 'Please select currency' }]}
          >
            <Select options={CURRENCY_OPTIONS} />
          </Form.Item>

          <Form.Item
            name="total_amount"
            label="Agreed order value"
            rules={[{ required: true, message: 'Please enter total amount' }]}
          >
            <InputNumber
              style={{ width: '100%' }}
              min={0}
              step={0.01}
              precision={2}
            />
          </Form.Item>
        </div>
        <div className={detailStyles.editDivider} />
        <h3 className={detailStyles.editSection}>Status & notes</h3>
        <Form.Item
          name="status"
          label="Order status"
          extra="Status cannot be changed during draft editing"
        >
          <Select options={STATUS_OPTIONS} disabled />
        </Form.Item>
        <Form.Item name="notes" label="Procurement notes (optional)">
          <Input.TextArea rows={3} placeholder="Add context, supplier terms or procurement notes" />
        </Form.Item>

        <div className={styles.formActions}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" htmlType="submit" loading={isLoading}>
            Save Changes
          </Button>
        </div>
      </Form>
    </Modal>
  );
};
