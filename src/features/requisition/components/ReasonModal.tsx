import React from 'react';
import { Alert, Form, Input, Modal } from 'antd';

interface ReasonModalProps {
  open: boolean;
  title: string;
  /** What happens, shown above the reason field. */
  description: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void | Promise<void>;
}

/** Collects the mandatory reason for a void or cancellation; the reason is stored in the audit trail. */
export const ReasonModal: React.FC<ReasonModalProps> = ({
  open,
  title,
  description,
  confirmLabel,
  danger = true,
  loading,
  onCancel,
  onConfirm,
}) => {
  const [form] = Form.useForm<{ reason: string }>();
  return (
    <Modal
      title={title}
      open={open}
      okText={confirmLabel}
      okButtonProps={{ danger, loading }}
      onCancel={onCancel}
      onOk={() => form.submit()}
      destroyOnClose
    >
      <Alert type="info" showIcon message={description} style={{ marginBottom: 16 }} />
      <Form form={form} layout="vertical" onFinish={(values) => onConfirm(values.reason.trim())} preserve={false}>
        <Form.Item
          name="reason"
          label="Reason (recorded in the audit trail)"
          rules={[
            { required: true, message: 'A reason is required' },
            { min: 5, message: 'Use at least 5 characters' },
            { max: 2000 },
          ]}
        >
          <Input.TextArea rows={3} placeholder="e.g. Delivery note scanned for the wrong order" autoFocus />
        </Form.Item>
      </Form>
    </Modal>
  );
};
