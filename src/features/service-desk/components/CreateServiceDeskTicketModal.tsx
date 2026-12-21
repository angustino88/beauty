import { useState } from 'react';
import { DatePicker, Form, Input, Select, Upload } from '@/components/ui/controls';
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
import { ServiceDeskLabelSelect } from './ServiceDeskLabelSelect';
import { TICKET_TYPE_OPTIONS, getTicketDescriptionPlaceholder } from '../ticketPresentation';
import { FormDialog } from '@/components/ui/form-dialog';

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
        label_ids: values.label_ids?.length ? values.label_ids : undefined,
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
    <FormDialog
      title="New ticket"
      description="Describe the issue or request. Fields marked with an asterisk are required."
      open={open}
      onCancel={() => {
        form.resetFields();
        setFiles([]);
        onCancel();
      }}
      onSubmit={() => form.submit()}
      busy={submitting}
      submitLabel="Submit ticket"
      className="tw:max-w-[720px]"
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
        className="tw:grid tw:min-w-0 tw:grid-cols-1 tw:gap-4 tw:[&_.lm-ui-form-item]:mb-0"
      >
        <Form.Item
          label="Subject"
          name="subject"
          rules={[
            { required: true, whitespace: true, message: 'Please enter a ticket subject' },
            { max: 200, message: 'Subject must not exceed 200 characters' },
          ]}
        >
          <Input data-autofocus="" placeholder="Brief summary of the issue or request" maxLength={200} showCount />
        </Form.Item>

        <div className="tw:grid tw:grid-cols-1 tw:gap-4 tw:sm:grid-cols-2">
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

        <div className="tw:flex tw:items-center tw:gap-3">
          <h3 className="tw:m-0 tw:text-sm tw:font-strong tw:text-primary-fg">{canManage ? 'Planning and assignment' : 'Planning'}</h3>
          <span className="tw:h-px tw:flex-1 tw:bg-border-subtle" aria-hidden="true" />
        </div>
        <div className="tw:grid tw:grid-cols-1 tw:gap-4 tw:sm:grid-cols-2">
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
            <div className="tw:grid tw:grid-cols-1 tw:gap-4 tw:sm:grid-cols-2">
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

            <Form.Item label="Labels" name="label_ids">
              <ServiceDeskLabelSelect allowClear maxTagCount="responsive" placeholder="Search labels, e.g. microscope" />
            </Form.Item>
          </>
        )}

        <Form.Item label="Attachments" extra={SERVICE_DESK_ATTACHMENT_HINT}>
          <Upload.Dragger
            className="tw:bg-surface-subtle tw:px-3 tw:py-1 tw:hover:border-primary tw:focus-within:shadow-focus"
            multiple
            accept={SERVICE_DESK_ATTACHMENT_ACCEPT}
            fileList={files}
            beforeUpload={() => false}
            onChange={({ fileList }) => setFiles(fileList)}
          >
            <span className="tw:flex tw:items-center tw:justify-center tw:gap-3 tw:py-3">
              <InboxOutlined aria-hidden className="tw:text-xl tw:text-primary-fg" />
              <span className="tw:text-sm tw:font-medium">Choose files or drop them here</span>
            </span>
          </Upload.Dragger>
        </Form.Item>
      </Form>
    </FormDialog>
  );
}
