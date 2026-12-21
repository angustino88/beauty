import { useState } from 'react';
import { Badge, Button, Drawer, Empty, Input, Popconfirm, Switch, Tag, Tooltip } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { InlineAlert, getApiErrorMessage, notify } from '@/shared/notifications';
import type { ColumnsType } from '@/components/ui/controls';
import dayjs from 'dayjs';
import type { LicenseCheckRead } from '@/shared/api/generated/api';
import {
  useDeleteLicenseCheckMutation,
  useGetLicenseCheckRunsQuery,
  useGetLicenseChecksQuery,
  useUpdateLicenseCheckMutation,
  RUNS_PAGE_SIZE,
} from './api';
import { CheckFormModal } from './CheckFormModal';
import { probeSummary, runTone } from './presentation';
import styles from './LicenseChecks.module.css';

const TONE_COLORS = { success: 'green', warning: 'gold', error: 'red', processing: 'blue', default: 'default' } as const;

function RunsDrawer({ check, onClose }: { check: LicenseCheckRead | null; onClose: () => void }) {
  const [page, setPage] = useState(1);
  const [checkId, setCheckId] = useState(check?.id);
  if (check?.id !== checkId) {
    // Another check's runs start again from their first page.
    setCheckId(check?.id);
    setPage(1);
  }
  const { data, isFetching, isError, refetch } = useGetLicenseCheckRunsQuery(
    { checkId: check?.id ?? 0, page },
    { skip: !check },
  );
  const rows = data?.data;
  return (
    <Drawer open={Boolean(check)} onClose={onClose} title={check ? `Runs of ${check.name}` : ''} width={720}>
      {isError && (
        <InlineAlert
          variant="warning"
          style={{ marginBottom: 12 }}
          title="Unable to load check runs"
          onRetry={() => void refetch()}
        />
      )}
      <Table
        rowKey="id"
        size="small"
        loading={isFetching}
        dataSource={rows ?? []}
        pagination={{
          current: page,
          pageSize: RUNS_PAGE_SIZE,
          total: data?.meta.pagination.count ?? 0,
          hideOnSinglePage: true,
          showSizeChanger: false,
          onChange: setPage,
        }}
        locale={{ emptyText: isFetching && !rows ? <span style={{ display: 'none' }} /> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No computer has reported this check yet" /> }}
        columns={[
          { title: 'Computer', key: 'computing', render: (_, run) => run.computing.name },
          {
            title: 'Result',
            key: 'status',
            render: (_, run) => (
              <div className={styles.stack}>
                <Tag color={TONE_COLORS[runTone(run.status.value)]}>{run.status.label}</Tag>
                {run.error_message && <span className={styles.muted}>{run.error_code}: {run.error_message}</span>}
                {!run.is_applied && <span className={styles.muted}>Older revision or sequence: not applied</span>}
              </div>
            ),
          },
          { title: 'Licenses', dataIndex: 'license_count', key: 'license_count', width: 90 },
          { title: 'Revision', dataIndex: 'revision', key: 'revision', width: 90 },
          {
            title: 'Received',
            key: 'received_at',
            render: (_, run) => <Tooltip title={`${run.duration_ms} ms`}>{dayjs(run.received_at).format('DD MMM YYYY, HH:mm')}</Tooltip>,
          },
        ]}
      />
    </Drawer>
  );
}

/**
 * License checks configured for the lab's agents: what each runs, where, and what it found.
 * Creating and deleting checks needs license_check.manage; without it, checks can be enabled and retargeted.
 */
export function LicenseChecksPanel({
  canManageLicenseChecks,
  onShowFound,
}: {
  canManageLicenseChecks: boolean;
  onShowFound: (checkId: number) => void;
}) {
  const [q, setQ] = useState('');
  const { data, isFetching, isError, refetch } = useGetLicenseChecksQuery({ q });
  const [update] = useUpdateLicenseCheckMutation();
  const [remove] = useDeleteLicenseCheckMutation();
  const [editing, setEditing] = useState<LicenseCheckRead | null>(null);
  const [creating, setCreating] = useState(false);
  const [runsOf, setRunsOf] = useState<LicenseCheckRead | null>(null);

  const toggle = async (check: LicenseCheckRead, isEnabled: boolean) => {
    try {
      await update({ checkId: check.id, changes: { is_enabled: isEnabled } }).unwrap();
      notify.success(isEnabled ? 'License check enabled' : 'License check disabled');
    } catch (error) {
      notify.error('Unable to update license check', {
        description: getApiErrorMessage(error, 'Please try again.'),
      });
    }
  };

  const columns: ColumnsType<LicenseCheckRead> = [
    {
      title: 'Check',
      key: 'name',
      render: (_, check) => (
        <div className={styles.stack}>
          <strong>{check.name}</strong>
          <span className={styles.mono}>{check.key}</span>
          {check.vendor && <span className={styles.muted}>{check.vendor}</span>}
        </div>
      ),
    },
    {
      title: 'Reads',
      key: 'probe',
      render: (_, check) => <span className={styles.mono}>{probeSummary(check.probe)}</span>,
    },
    {
      title: 'Runs on',
      key: 'targets',
      render: (_, check) => check.is_lab_wide ? <Tag color="purple">Every computer</Tag> : check.targets.length === 0
        ? <span className={styles.muted}>Nowhere yet</span>
        : (
          <div className={styles.tags}>
            {check.targets.map((target) => <Tag key={`${target.kind.value}:${target.id}`}>{target.kind.label}: {target.name}</Tag>)}
          </div>
        ),
    },
    {
      title: 'Found',
      key: 'found',
      width: 140,
      render: (_, check) => (
        <Button type="link" size="small" onClick={() => onShowFound(check.id)} style={{ paddingInline: 0 }}>
          <Badge count={check.attention_count} size="small" offset={[8, 0]} title={`${check.attention_count} need attention`}>
            <span>{check.license_count} {check.license_count === 1 ? 'license' : 'licenses'}</span>
          </Badge>
        </Button>
      ),
    },
    {
      title: 'Expected',
      key: 'expected',
      render: (_, check) => check.expected_licenses.length === 0 ? <span className={styles.muted}>—</span> : (
        <div className={styles.tags}>
          {check.expected_licenses.map((item) => (
            <Tag key={item.id} color={item.is_found ? 'green' : 'red'} title={item.is_found ? 'Found by a current run' : 'Not found on any computer'}>
              {item.is_found ? '' : 'Missing: '}{item.name}
            </Tag>
          ))}
        </div>
      ),
    },
    {
      title: 'Every',
      key: 'interval',
      width: 90,
      render: (_, check) => (check.interval_minutes % 60 === 0 ? `${check.interval_minutes / 60} h` : `${check.interval_minutes} min`),
    },
    {
      title: 'Enabled',
      key: 'enabled',
      width: 90,
      render: (_, check) => <Switch size="small" checked={check.is_enabled} onChange={(value) => void toggle(check, value)} aria-label={`Enable ${check.name}`} />,
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 210,
      render: (_, check) => (
        <div className={styles.toolbarGroup}>
          <Button size="small" onClick={() => setRunsOf(check)}>Runs</Button>
          <Button size="small" onClick={() => setEditing(check)}>Edit</Button>
          {canManageLicenseChecks && (
            <Popconfirm
              title="Delete this check?"
              description="Agents stop running it, and its runs and found licenses are deleted. Licenses in the inventory stay."
              okText="Delete"
              okButtonProps={{ danger: true }}
              onConfirm={() =>
                remove(check.id)
                  .unwrap()
                  .then(() => notify.success('License check deleted'))
                  .catch((error) =>
                    notify.error('Unable to delete license check', {
                      description: getApiErrorMessage(error, 'Please try again.'),
                    }),
                  )
              }
            >
              <Button size="small" danger>Delete</Button>
            </Popconfirm>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className={styles.panel}>
      <p className={styles.intro}>
        Agents on the targeted computers run these checks read-only, find the licenses on the computer and on hardware connected
        to it (for example a CANcase), and report them. A license whose serial number matches the inventory and whose carrier is at
        that computer gets its expiry date and maximum version updated automatically.
      </p>
      <div className={styles.toolbar}>
        <Input.Search allowClear placeholder="Name, key or vendor" onSearch={setQ} style={{ maxWidth: 320 }} aria-label="Search checks" />
        {canManageLicenseChecks && <Button type="primary" onClick={() => setCreating(true)}>New check</Button>}
      </div>
      {isError && (
        <InlineAlert
          variant="warning"
          title="Unable to load license checks"
          onRetry={() => void refetch()}
        />
      )}
      <Table
        rowKey="id"
        size="middle"
        loading={false}
        columns={columns}
        dataSource={data?.data ?? []}
        pagination={false}
        scroll={{ x: 1000 }}
        locale={{
          emptyText: isFetching && !data ? <span style={{ display: 'none' }} /> : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={canManageLicenseChecks ? 'No license check yet. Start from the Vector License Client preset.' : 'No license check yet. An administrator can add one.'}
            />
          ),
        }}
      />
      <CheckFormModal open={creating || Boolean(editing)} check={editing ?? undefined} canManageLicenseChecks={canManageLicenseChecks} onClose={() => { setCreating(false); setEditing(null); }} />
      <RunsDrawer check={runsOf} onClose={() => setRunsOf(null)} />
    </div>
  );
}
