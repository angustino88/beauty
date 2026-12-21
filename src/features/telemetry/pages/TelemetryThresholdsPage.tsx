import { Button, Checkbox, Form, InputNumber, Modal, Popconfirm, Select, Space, Tag, Typography } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { DeleteOutlined, PlusOutlined } from '@/shared/icons';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { InlineAlert, notify } from '@/shared/notifications';
import {
  useCreateThresholdMutation,
  useDeleteThresholdMutation,
  useGetTelemetryMetricsQuery,
  useGetThresholdsQuery,
  useUpdateThresholdMutation,
} from '../api';
import { TargetPicker, type TargetValue } from '../components/TargetPicker';
import { readApiProblem } from '../errors';
import { TARGET_TYPE_LABEL } from '../format';
import { BOUND_KEYS, BOUND_LABEL, boundsProblem, describeBand, fromThreshold, toBoundsBody, type BoundValues } from '../thresholds';
import type { Threshold } from '../types';
import styles from './telemetry.module.css';

interface EditorValues extends BoundValues {
  metric_id?: string;
  target?: TargetValue | null;
  relative?: boolean;
}

function ThresholdEditor({ threshold, open, onClose }: { threshold: Threshold | null; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<EditorValues>();
  const { data: metrics } = useGetTelemetryMetricsQuery(undefined, { skip: !open });
  const [create, creating] = useCreateThresholdMutation();
  const [update, updating] = useUpdateThresholdMutation();
  const [problem, setProblem] = useState<string | null>(null);
  const metricId = Form.useWatch('metric_id', form) ?? threshold?.metric.id;
  const relative = Form.useWatch('relative', form);
  const unit = relative ? '%' : metrics?.find((metric) => metric.key === metricId)?.unit;

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue(
      threshold
        ? { ...fromThreshold(threshold), relative: threshold.relative_to?.value === 'power_capacity' }
        : { metric_id: undefined, target: null, relative: false },
    );
  }, [form, open, threshold]);

  const close = () => {
    setProblem(null);
    onClose();
  };

  const save = async () => {
    const values = await form.validateFields();
    const invalid = boundsProblem(values);
    if (invalid) {
      setProblem(invalid);
      return;
    }
    const body = toBoundsBody(values, Boolean(values.relative));
    try {
      if (threshold) {
        await update({ id: threshold.id, body }).unwrap();
      } else {
        await create({
          ...body,
          metric_id: values.metric_id as string,
          ...(values.target ? { target_type: values.target.type, target_id: values.target.id } : {}),
        }).unwrap();
      }
      notify.success('Threshold saved');
      close();
    } catch (error) {
      const apiProblem = readApiProblem(error);
      setProblem(apiProblem.code === 'telemetry_threshold_exists'
        ? 'This measurement already has a threshold here: edit that one instead.'
        : apiProblem.message);
    }
  };

  return (
    <Modal
      open={open}
      title={threshold ? `${threshold.metric.name} · ${threshold.target?.name ?? 'Default'}` : 'New threshold'}
      okText="Save"
      onOk={() => void save()}
      confirmLoading={creating.isLoading || updating.isLoading}
      onCancel={close}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        {!threshold && (
          <>
            <Form.Item name="metric_id" label="Measurement" rules={[{ required: true, message: 'Choose a measurement.' }]}>
              <Select
                showSearch
                optionFilterProp="label"
                options={(metrics ?? []).map((metric) => ({ value: metric.key, label: `${metric.name} (${metric.unit})` }))}
              />
            </Form.Item>
            <Form.Item
              name="target"
              label="Applies to"
              extra="Leave empty for the default. A room's or station's threshold also covers what is inside it."
            >
              <TargetPicker placeholder="Default (everywhere)" />
            </Form.Item>
          </>
        )}
        {metricId === 'power_w' && (
          <Form.Item name="relative" valuePropName="checked" extra="Bounds are a percentage of the room's or station's rated power.">
            <Checkbox>Relative to power capacity</Checkbox>
          </Form.Item>
        )}
        <Space wrap>
          {BOUND_KEYS.map((key) => (
            <Form.Item key={key} name={key} label={BOUND_LABEL[key]}>
              <InputNumber style={{ width: 120 }} addonAfter={unit} />
            </Form.Item>
          ))}
        </Space>
        {problem && <InlineAlert variant="error" title={problem} />}
      </Form>
    </Modal>
  );
}

/** Warning and critical bands that colour the 3D dashboard and raise alerts: defaults, then overrides. */
export default function TelemetryThresholdsPage() {
  const { data, isFetching, isError, refetch } = useGetThresholdsQuery({});
  const [remove] = useDeleteThresholdMutation();
  const [editing, setEditing] = useState<Threshold | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);

  const open = (threshold: Threshold | null) => {
    setEditing(threshold);
    setEditorOpen(true);
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Thresholds"
        description="When a measurement turns warning or critical. The most specific threshold wins: the item's own, its station's, its room's, then the default."
        controls={<Button type="primary" icon={<PlusOutlined />} onClick={() => open(null)}>New threshold</Button>}
      />
      {isError && <InlineAlert variant="warning" title="Unable to load thresholds" onRetry={() => void refetch()} />}
      <Table<Threshold>
        rowKey="id"
        loading={isFetching}
        dataSource={data?.data ?? []}
        pagination={false}
        onRow={(threshold) => ({ onClick: () => open(threshold), style: { cursor: 'pointer' } })}
        columns={[
          { title: 'Measurement', render: (_, row) => row.metric.name },
          {
            title: 'Applies to',
            render: (_, row) => row.target
              ? <span>{row.target.name} <Typography.Text type="secondary">({TARGET_TYPE_LABEL[row.target.type]})</Typography.Text></span>
              : <Tag>Default</Tag>,
          },
          {
            title: 'Warning',
            render: (_, row) => describeBand(row.warning_low, row.warning_high, row.relative_to?.value === 'power_capacity'),
          },
          {
            title: 'Critical',
            render: (_, row) => describeBand(row.critical_low, row.critical_high, row.relative_to?.value === 'power_capacity'),
          },
          {
            title: 'Actions',
            width: 84,
            render: (_, row) => (
              <span onClick={(event) => event.stopPropagation()}>
                <Popconfirm
                  title={row.target ? 'Remove this override?' : 'Remove the default? This measurement will no longer warn anywhere without an override.'}
                  okText="Remove"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => remove(row.id).unwrap().then(
                    () => notify.success('Threshold removed'),
                    (error: unknown) => notify.error('Unable to remove threshold', { description: readApiProblem(error).message }),
                  )}
                >
                  <Button type="text" danger icon={<DeleteOutlined />} aria-label="Remove threshold" />
                </Popconfirm>
              </span>
            ),
          },
        ]}
      />
      <ThresholdEditor threshold={editing} open={editorOpen} onClose={() => setEditorOpen(false)} />
    </div>
  );
}
