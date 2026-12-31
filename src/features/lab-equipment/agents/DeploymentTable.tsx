import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ColumnsType } from '@/components/ui/controls';
import tableStyles from '@/components/tables/AppTable.module.css';
import { stackOnPhone } from '@/components/tables/stackOnPhone';
import { Table } from '@/components/tables/Table';
import type { SoftwareBatchRead } from '@/shared/api/generated/api';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { cn } from '@/shared/lib/utils';
import { formatDateTime } from '@/shared/utils/formatDate';
import { userLabel } from '@/shared/utils/userRef';
import { Ago } from './AgentCommands';
import { DEPLOYMENT_STATES, deploymentName, deploymentProgress, deploymentStatus, deploymentTarget, isOver } from './deploymentModel';
import { RowMenu, Share } from './SoftwareParts';
import { scrollWidth } from './tableWidth';
import { useDeploymentActions } from './useDeployments';
import styles from './Software.module.css';

/** Deployments as rows: what, where, how far and how it goes. `isShort` leaves out who started it and the actions. */
export function DeploymentTable({ rows, empty, isLoading, isShort = false, pagination = false }: {
  rows: SoftwareBatchRead[];
  /** Shown instead of rows: loading, a failure, or nothing yet. */
  empty: ReactNode;
  isLoading?: boolean;
  isShort?: boolean;
  pagination?: false | { page: number; pageSize: number; total: number; onChange: (page: number) => void };
}) {
  const navigate = useNavigate();
  const { retry, cancel, isBusy } = useDeploymentActions();
  const open = (row: SoftwareBatchRead) => navigate(`/software/deployments/${row.id}`);

  const columns = stackOnPhone([
    {
      title: 'Deployment',
      mobileLabel: '',
      key: 'deployment',
      render: (_: unknown, row: SoftwareBatchRead) => {
        const { title, more } = deploymentName(row);
        return (
          <span className={styles.twoLines}>
            <button type="button" className={cn(styles.name, styles.nameButton)} onClick={(event) => { event.stopPropagation(); open(row); }}>{title}</button>
            {(more || row.rule_id) && <span className={styles.meta}>{[more, row.rule_id && 'Automatic update'].filter(Boolean).join(' · ')}</span>}
          </span>
        );
      },
    },
    { title: 'Target', key: 'target', width: isShort ? 130 : 170, render: (_: unknown, row: SoftwareBatchRead) => deploymentTarget(row) },
    {
      title: 'Progress',
      key: 'progress',
      width: isShort ? 140 : 200,
      render: (_: unknown, row: SoftwareBatchRead) => {
        const { done, total } = deploymentProgress(row);
        const states = DEPLOYMENT_STATES.map((state) => ({ ...state, count: row.computer_counts[state.value] }));
        return <Share text={`${done} of ${total}`} states={states} label="Computers" />;
      },
    },
    {
      title: 'Status',
      key: 'status',
      width: 140,
      render: (_: unknown, row: SoftwareBatchRead) => {
        const shown = deploymentStatus(row);
        return <StatusBadge tone={shown.tone} label={shown.label} title={shown.hint || shown.label} fit />;
      },
    },
    {
      title: 'Started',
      key: 'started',
      width: isShort ? 140 : 190,
      render: (_: unknown, row: SoftwareBatchRead) => (isShort ? <span className={styles.muted}><Ago value={row.created_at} /></span> : (
        <span className={styles.twoLines}>
          <span>{row.rule_id ? 'Automatic updates' : userLabel(row.created_by)}</span>
          <span className={styles.meta}>{formatDateTime(row.created_at)}</span>
        </span>
      )),
    },
    ...(isShort ? [] : [{
      title: <span className="tw:sr-only">Actions</span>,
      mobileLabel: '',
      key: 'actions',
      width: 64,
      align: 'right' as const,
      render: (_: unknown, row: SoftwareBatchRead) => (
        <RowMenu
          label={`Actions for ${deploymentName(row).title}`}
          disabled={isBusy}
          items={[
            { key: 'open', label: 'Open', onClick: () => open(row) },
            { key: 'retry', label: 'Retry failed', disabled: !row.can_retry, onClick: () => void retry(row.id) },
            { key: 'cancel', label: 'Cancel the rest', danger: true, disabled: isOver(row), onClick: () => cancel(row.id) },
          ]}
        />
      ),
    }]),
  ] as ColumnsType<SoftwareBatchRead>);

  return (
    <Table<SoftwareBatchRead>
      rowKey="id"
      aria-label="Deployments"
      className={cn(styles.table, tableStyles.stackOnPhone, rows.length > 0 && styles.clickable)}
      loading={isLoading}
      dataSource={rows}
      columns={columns}
      scroll={scrollWidth(columns, 0)}
      onRow={(row) => ({ onClick: () => open(row) })}
      pagination={pagination && {
        current: pagination.page, pageSize: pagination.pageSize, total: pagination.total, onChange: pagination.onChange, showSizeChanger: false,
        hideOnSinglePage: true,
      }}
      locale={{ emptyText: empty }}
    />
  );
}
