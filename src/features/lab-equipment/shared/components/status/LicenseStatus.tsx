/* eslint-disable react-refresh/only-export-components */
import { useState } from 'react';
import { Button, Form, Input, Modal, Select } from '@/components/ui/controls';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { licenseStatusLabel, licenseStatusTone, licenseStatusValue } from '../../../license/licenseStatus';

// The states the API records (`POST /licenses/{id}/actions/change-status`), in the status tones
// from docs/design-system.md so they follow the theme.
const LICENSE_STATUS_META: Record<string, { label: string; bgColor: string; textColor: string }> = {
  available: { label: 'Available', bgColor: 'var(--lm-success-solid)', textColor: 'var(--lm-on-primary)' },
  assigned: { label: 'Assigned', bgColor: 'var(--lm-reserved-solid)', textColor: 'var(--lm-on-primary)' },
  expired: { label: 'Expired', bgColor: 'var(--lm-danger-solid)', textColor: 'var(--lm-on-primary)' },
  revoked: { label: 'Revoked', bgColor: 'var(--lm-danger-solid)', textColor: 'var(--lm-on-primary)' },
  suspended: { label: 'Suspended', bgColor: 'var(--lm-warning-solid)', textColor: 'var(--lm-on-primary)' },
};

export { LICENSE_STATUS_META };

export const LICENSE_STATUS_OPTIONS = Object.entries(LICENSE_STATUS_META).map(([value, { label }]) => ({
  label,
  value,
}));

/* ─── Update License Status Modal ─────────────────────────── */

interface UpdateLicenseStatusModalProps {
  open: boolean;
  record: { id: number; sku?: string; status?: string | null };
  onCancel: () => void;
  onSave: (values: { status_type: string; status_data: Record<string, unknown> }) => void;
}

export function UpdateLicenseStatusModal({ open, record, onCancel, onSave }: UpdateLicenseStatusModalProps) {
  const [form] = Form.useForm<{ status_type: string; status_data: Record<string, unknown> }>();

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      onSave(values);
    } catch {
      // validation errors shown in UI
    }
  };

  return (
    <Modal
      width={560}
      open={open}
      onCancel={onCancel}
      onOk={handleSave}
      title={`Update status for ${record.sku ?? ''}`}
      style={{ top: '10%' }}
      destroyOnHidden
    >
      <div style={{ maxHeight: 500, overflowY: 'auto' }}>
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            status_type: record.status || '',
            status_data: { notes: '' },
          }}
        >
          <Form.Item
            name="status_type"
            label="Status"
            rules={[{ required: true, message: 'Please select a status' }]}
          >
            <Select placeholder="Select status" options={LICENSE_STATUS_OPTIONS} />
          </Form.Item>
          <Form.Item name={['status_data', 'notes']} label="Notes">
            <Input.TextArea placeholder="Add a note" />
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
}

/* ─── LicenseStatus component ──────────────────────────────── */

interface Props {
  status?: string;
  isEditing?: boolean;
  record?: { id: number; sku?: string; status?: string | null };
  onStatusChange?: (values: { status_type: string; status_data: Record<string, unknown> }) => void;
}

export default function LicenseStatus({ status, isEditing, record, onStatusChange }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const normalized = licenseStatusValue(status);
  const meta = LICENSE_STATUS_META[normalized];
  const tone = licenseStatusTone(normalized);

  if (isEditing && record) {
    return (
      <>
        <Button onClick={() => setIsOpen(true)}>
          {meta?.label ?? licenseStatusLabel(status)}
        </Button>
        {isOpen && (
          <UpdateLicenseStatusModal
            open={isOpen}
            record={record}
            onCancel={() => setIsOpen(false)}
            onSave={(values) => {
              onStatusChange?.(values);
              setIsOpen(false);
            }}
          />
        )}
      </>
    );
  }

  return (
    <StatusBadge tone={tone} label={meta?.label ?? licenseStatusLabel(status)} />
  );
}
