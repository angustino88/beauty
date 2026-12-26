import React from 'react';
import {
  Modal,
  Form,
  Input,
  InputNumber,
  Radio,
  DatePicker,
  Button,
} from '@/components/ui/controls';
import dayjs from 'dayjs';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import type { ICreateRequisitionTransactionPayload, TransactionType } from '../types';
import { useCreateRequisitionTransactionMutation } from '../api';
import { inputPrecision } from '@/shared/currency';

interface AddRequisitionTransactionModalProps {
  open: boolean;
  requisitionId: number;
  currency: string;
  onClose: () => void;
  onSuccess?: () => void;
}

interface FormValues {
  transaction_type: TransactionType;
  amount: number;
  settled_at: dayjs.Dayjs;
  reference?: string;
  notes?: string;
}

export const AddRequisitionTransactionModal: React.FC<AddRequisitionTransactionModalProps> = ({
  open,
  requisitionId,
  currency,
  onClose,
  onSuccess,
}) => {
  const [form] = Form.useForm<FormValues>();
  const [createTransaction, { isLoading }] = useCreateRequisitionTransactionMutation();

  const handleFinish = async (values: FormValues) => {
    try {
      const payload: ICreateRequisitionTransactionPayload = {
        currency,
        transaction_type: values.transaction_type,
        amount: Number(values.amount).toFixed(2),
        settled_at: values.settled_at.toISOString(),
        reference: values.reference?.trim() || undefined,
        notes: values.notes?.trim() || undefined,
      };

      await createTransaction({ requisitionId, body: payload }).unwrap();
      notify.success(
        values.transaction_type === 'refund' ? 'Refund recorded' : 'Payment recorded',
      );
      form.resetFields();
      onClose();
      onSuccess?.();
    } catch (err) {
      notify.error('Unable to record transaction', {
        description: getApiErrorMessage(err, 'Please review the transaction details and try again.'),
      });
    }
  };

  return (
    <Modal
      title={`Record transaction for requisition #${requisitionId}`}
      open={open}
      onCancel={onClose}
      footer={null}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        initialValues={{
          transaction_type: 'payment',
          settled_at: dayjs(),
          amount: 0,
        }}
      >
        <Form.Item
          name="transaction_type"
          label="Transaction type"
          rules={[{ required: true }]}
        >
          <Radio.Group buttonStyle="solid">
            <Radio.Button value="payment">Payment</Radio.Button>
            <Radio.Button value="refund">Refund</Radio.Button>
          </Radio.Group>
        </Form.Item>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
          <Form.Item
            name="amount"
            label={`Amount (${currency})`}
            rules={[{ required: true, message: 'Please enter transaction amount' }]}
          >
            <InputNumber min={0.01} step={inputPrecision(currency) ? 0.01 : 1} precision={inputPrecision(currency)} style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            name="settled_at"
            label="Settled date / time"
            rules={[{ required: true, message: 'Please select settled date and time' }]}
          >
            <DatePicker showTime style={{ width: '100%' }} />
          </Form.Item>
        </div>

        <Form.Item name="reference" label="Reference / invoice / bank ref">
          <Input placeholder="e.g. WIRE-88491, INV-2026-004" />
        </Form.Item>

        <Form.Item name="notes" label="Notes">
          <Input.TextArea rows={2} placeholder="Optional transaction notes" />
        </Form.Item>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" htmlType="submit" loading={isLoading}>
            Record transaction
          </Button>
        </div>
      </Form>
    </Modal>
  );
};
