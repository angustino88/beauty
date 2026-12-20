import { useState } from 'react';
import { DatePicker, Form, Input, Modal, Select, Upload } from '@/components/ui/controls';
import type { UploadFile } from '@/components/ui/controls';
import { InlineAlert, notify } from '@/shared/notifications';
import { InboxOutlined } from '@/shared/icons';
import dayjs from 'dayjs';
import {
  useCreateServiceDeskTicketMutation,
  useGetServiceDeskCategoriesQuery,
  useGetServiceDeskPrioritiesQuery,
  useUploadServiceDeskAttachmentMutation,
} from '../api';
import { useAuthState } from '@/features/auth/hooks/useAuthState';
import { useCan } from '@/features/auth/hooks/useCan';
import { SERVICE_DESK_ATTACHMENT_ACCEPT, SERVICE_DESK_ATTACHMENT_HINT, apiErrorMessage } from '../attachments';
import type { TicketCreatePayload } from '../types';
import { TicketPriorityBadge } from './TicketBadges';
import { ServiceDeskPeopleSelect } from './ServiceDeskPeopleSelect';
import { TICKET_TYPE_OPTIONS, getTicketDescriptionPlaceholder } from '../ticketPresentation';
import styles from './ServiceDeskTickets.module.css';

interface CreateServiceDeskTicketModalProps {
  open: boolean;
  onCancel: () => void;
  onSuccess: (key: string) => void;
}

export function CreateServiceDeskTicketModal({
  open,
  onCancel,
  onSuccess,
}: CreateServiceDeskTicketModalProps) {
  const [form] = Form.useForm<TicketCreatePayload>();
  const [submitting, setSubmitting] = useState(false);
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [uploadAttachment] = useUploadServiceDeskAttachmentMutation();
  const can = useCan();
  const canManage = can('service_desk.handle') || can('service_desk.administer');
  const { id: currentUserId } = useAuthState();
  const requestType = Form.useWatch('ticket_type', form);

  const [createTicket] = useCreateServiceDeskTicketMutation();
  const { data: categoriesData, isFetching: isCategoriesFetching, isError: categoriesError } =
    useGetServiceDeskCategoriesQuery({});
  const { data: prioritiesData, isFetching: isPrioritiesFetching, isError: prioritiesError } =
    useGetServiceDeskPrioritiesQuery({});
  const categoryOptions = (categoriesData?.data ?? []).map((cat) => ({
    value: cat.id,
    label: cat.name,
  }));

  const priorityOptions = (prioritiesData?.data ?? []).map((p) => ({
    value: p.id,
    searchLabel: p.name,
    label: <TicketPriorityBadge priority={p.name} showTooltip={false} />,
  }));

  const handleFinish = async (values: TicketCreatePayload) => {
    try {
      setSubmitting(true);
      const ticket = await createTicket({
        ...values,
        subject: values.subject.trim(),
        description: values.description.trim(),
        labels: values.labels?.map((label) => label.trim()).filter(Boolean),
        watcher_ids: values.watcher_ids?.length ? values.watcher_ids : undefined,
        due_date: values.due_date || null,
      }).unwrap();

      const ticketLabel = ticket.key || `#${ticket.id}`;
      const selected = files.flatMap((entry) => (entry.originFileObj ? [entry.originFileObj] : []));
      const failed: string[] = [];
      for (const file of selected) {
        try {
          await uploadAttachment({ key: ticket.key, file }).unwrap();
        } catch (error) {
          failed.push(`${file.name}: ${apiErrorMessage(error)}`);
        }
      }

      if (failed.length) {
        notify.warning('Ticket created, but some attachments failed', {
          code: ticketLabel,
          description: `${failed.join(' ')} You can upload them from the ticket page.`,
          duration: 10000,
        });
      } else {
        notify.success('Ticket created', {
          code: ticketLabel,
        });
      }
      form.resetFields();
      setFiles([]);
      onSuccess(ticket.key);
    } catch (error: unknown) {
      notify.error('Unable to create service desk ticket', {
        description: apiErrorMessage(error, 'Please review the ticket details and try again.'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title="Create service desk ticket"
      open={open}
      onCancel={() => {
        form.resetFields();
        setFiles([]);
        onCancel();
      }}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      closable={!submitting}
      keyboard={!submitting}
      mask={{ closable: !submitting }}
      cancelButtonProps={{ disabled: submitting }}
      okText="Submit ticket"
      cancelText="Cancel"
      destroyOnHidden
      width={680}
      style={{ top: 24 }}
      styles={{ body: { maxHeight: 'calc(100dvh - 150px)', overflowY: 'auto', paddingInline: 2 } }}
    >
      {(categoriesError || prioritiesError) && (
        <InlineAlert
          variant="error"
          title="Some ticket options could not be loaded"
          description="Refresh the page or try again shortly. Required options must be available before submitting."
        />
      )}
      <Form
        form={form}
        layout="vertical"
        onFinish={(values) => void handleFinish(values)}
        className={styles.createForm}
      >
        <Form.Item
          label="Subject"
          name="subject"
          rules={[
            { required: true, whitespace: true, message: 'Please enter a ticket subject' },
            { max: 200, message: 'Subject must not exceed 200 characters' },
          ]}
        >
          <Input placeholder="Brief summary of the issue or request" maxLength={200} showCount />
        </Form.Item>

        <div className={styles.createFormRow}>
          <Form.Item label="Request type" name="ticket_type" initialValue="incident">
            <Select options={TICKET_TYPE_OPTIONS.map(({ value, label }) => ({ value, label }))} />
          </Form.Item>
          <Form.Item
            label="Category"
            name="category_id"
            rules={[{ required: true, message: 'Select a category' }]}
          >
            <Select
              placeholder="Select category"
              loading={isCategoriesFetching}
              disabled={isCategoriesFetching || categoryOptions.length === 0}
              notFoundContent={isCategoriesFetching ? 'Loading categories…' : 'No categories available'}
              options={categoryOptions}
              showSearch={{ optionFilterProp: 'label' }}
            />
          </Form.Item>
        </div>

        <Form.Item
          label="Description"
          name="description"
          rules={[
            { required: true, whitespace: true, message: 'Please add a description' },
            { max: 10000, message: 'Description must not exceed 10,000 characters' },
          ]}
        >
          <Input.TextArea
            rows={3}
            maxLength={10000}
            placeholder={getTicketDescriptionPlaceholder(requestType)}
          />
        </Form.Item>

        <div className={styles.createFormRow}>
          <Form.Item
            label="Priority"
            name="priority_id"
            tooltip="The service desk can adjust the priority during triage."
            getValueFromEvent={(value) => value ?? null}
          >
            <Select
              placeholder="Use default priority"
              loading={isPrioritiesFetching}
              allowClear
              disabled={isPrioritiesFetching || priorityOptions.length === 0}
              options={priorityOptions}
              showSearch={{ optionFilterProp: 'searchLabel' }}
            />
          </Form.Item>
          <Form.Item
            label="Target date"
            name="due_date"
            getValueProps={(value) => ({ value: value ? dayjs(value) : null })}
            getValueFromEvent={(value) => value?.format('YYYY-MM-DD') ?? null}
          >
            <DatePicker style={{ width: '100%' }} minDate={dayjs()} placeholder="Select a date" />
          </Form.Item>
        </div>

        {canManage && (
          <>
            <div className={styles.createFormRow}>
              <Form.Item label="Assignee" name="assignee_id">
                <ServiceDeskPeopleSelect<number>
                  assigneesOnly
                  allowClear
                  placeholder="Unassigned"
                  suggestIds={currentUserId ? [currentUserId] : []}
                />
              </Form.Item>
              <Form.Item
                label="Watchers"
                name="watcher_ids"
                tooltip="Watchers can view the ticket and receive updates."
              >
                <ServiceDeskPeopleSelect<number[]>
                  mode="multiple"
                  allowClear
                  maxTagCount="responsive"
                  placeholder="Add watchers"
                />
              </Form.Item>
            </div>

            <Form.Item label="Labels" name="labels">
              <Select mode="tags" tokenSeparators={[',']} placeholder="Add labels, e.g. microscope" />
            </Form.Item>
          </>
        )}

        <Form.Item label="Attachments" extra={SERVICE_DESK_ATTACHMENT_HINT}>
          <Upload.Dragger
            multiple
            accept={SERVICE_DESK_ATTACHMENT_ACCEPT}
            fileList={files}
            beforeUpload={() => false}
            onChange={({ fileList }) => setFiles(fileList)}
          >
            <p className="lm-ui-upload-drag-icon"><InboxOutlined /></p>
            <p className="lm-ui-upload-text">Click or drag screenshots, photos or documents here</p>
          </Upload.Dragger>
        </Form.Item>
      </Form>
    </Modal>
  );
}
