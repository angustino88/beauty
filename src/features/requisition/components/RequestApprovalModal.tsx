import React from 'react';
import { Alert, Form, Input, Modal } from 'antd';

/** Ask a lab administrator who neither owns nor edits the draft to approve it as it stands now. */
export const RequestApprovalModal: React.FC<{
  open: boolean;
  isRequired: boolean;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: (note: string) => void | Promise<void>;
}> = ({ open, isRequired, loading, onCancel, onConfirm }) => {
  const [form] = Form.useForm<{ note?: string }>();
  return (
    <Modal
      title="Request approval"
      open={open}
      okText="Request approval"
      okButtonProps={{ loading }}
      onCancel={onCancel}
      onOk={() => form.submit()}
      destroyOnClose
    >
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="Approvers are notified. The approval covers the draft as it is now; any later edit needs a new approval."
        description={isRequired ? 'This lab requires an approval before a requisition is committed.' : undefined}
      />
      <Form form={form} layout="vertical" onFinish={(values) => onConfirm((values.note ?? '').trim())} preserve={false}>
        <Form.Item name="note" label="Note to the approver" rules={[{ max: 2000 }]}>
          <Input.TextArea rows={3} placeholder="e.g. Needed for the January course; quotation attached" autoFocus />
        </Form.Item>
      </Form>
    </Modal>
  );
};
