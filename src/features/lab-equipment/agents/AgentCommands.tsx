import { useMemo, useState, type ReactNode } from 'react';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { Button, Dropdown, Input, Modal, Tooltip } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { confirmAction, notify } from '@/shared/notifications';
import {
  ApiOutlined,
  DownOutlined,
  FileTextOutlined,
  LockOutlined,
  LogoutOutlined,
  PoweroffOutlined,
  ReloadOutlined,
  UnorderedListOutlined,
} from '@/shared/icons';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { userLabel } from '@/shared/utils/userRef';
import { agentApi, agentErrorMessage, useCancelAgentCommandMutation, useGetAgentCommandsQuery } from './agentApi';
import {
  COMMAND_ACTIONS,
  actionInfo,
  commandStatus,
  formatDelay,
  hasViewableResult,
  isCancellable,
  logResult,
  openCommand,
  processResult,
  restartErrorText,
  type AgentCommand,
  type CommandAction,
  type ProcessRow,
} from './commandModel';
import { CommandDialog } from './CommandDialog';
import styles from './ComputingAgent.module.css';

dayjs.extend(relativeTime);

/** Commands have no WebSocket event yet, so the list polls while one is running. */
const COMMAND_POLL_MS = 3000;

const ICONS: Record<CommandAction, ReactNode> = {
  restart: <ReloadOutlined />,
  shutdown: <PoweroffOutlined />,
  logoff: <LogoutOutlined />,
  lock: <LockOutlined />,
  restart_agent: <ApiOutlined />,
  collect_logs: <FileTextOutlined />,
  list_processes: <UnorderedListOutlined />,
};

/**
 * The commands of one active agent. Reads the cached list first (no subscription) to decide whether
 * the subscription polls, so polling stops on its own once the last command finishes.
 */
function useAgentCommands(agentId: number) {
  const args = { agentId };
  const cached = agentApi.endpoints.getAgentCommands.useQueryState(args);
  const running = openCommand(cached.data?.data ?? []);
  const query = useGetAgentCommandsQuery(args, { pollingInterval: running ? COMMAND_POLL_MS : 0 });
  return { commands: query.data?.data ?? [], running, refetch: query.refetch };
}

const Ago = ({ value }: { value: string }) => (
  <Tooltip title={dayjs(value).format('DD MMM YYYY, HH:mm')}><span>{dayjs(value).fromNow()}</span></Tooltip>
);

const MenuChoice = ({ title, hint }: { title: string; hint: string }) => (
  <span className={styles.menuChoice}><span className={styles.commandMenuTitle}>{title}</span><span className={styles.menuHint}>{hint}</span></span>
);

/** "Commands" in the agent dialog footer: the typed actions, then the dialog of the chosen one. */
export function CommandMenuButton({ agentId, computerLabel }: { agentId: number; computerLabel: string }) {
  const { running } = useAgentCommands(agentId);
  const [action, setAction] = useState<CommandAction | null>(null);
  const item = (value: CommandAction) => {
    const info = actionInfo(value)!;
    return { key: value, icon: ICONS[value], label: <MenuChoice title={info.label} hint={info.hint} />, onClick: () => setAction(value) };
  };
  const userFacing = COMMAND_ACTIONS.filter((row) => row.affectsUser).map((row) => item(row.value));
  const quiet = COMMAND_ACTIONS.filter((row) => !row.affectsUser).map((row) => item(row.value));
  return (
    <>
      <Tooltip title={running ? 'A command is still running on this computer.' : undefined}>
        <Dropdown
          trigger={['click']}
          placement="topLeft"
          disabled={Boolean(running)}
          rootClassName={styles.commandMenu}
          menu={{ items: [...userFacing, { type: 'divider' as const }, ...quiet] }}
        >
          <Button disabled={Boolean(running)}>Commands <DownOutlined className={styles.caret} /></Button>
        </Dropdown>
      </Tooltip>
      <CommandDialog agentId={agentId} computerLabel={computerLabel} action={action} onClose={() => setAction(null)} />
    </>
  );
}

/** Recent commands of the agent, newest first, with Cancel before the agent accepts one and View for results. */
export function AgentCommandHistory({ agentId, computerLabel }: { agentId: number; computerLabel: string }) {
  const { commands, refetch } = useAgentCommands(agentId);
  const [cancelCommand] = useCancelAgentCommandMutation();
  const [viewing, setViewing] = useState<AgentCommand | null>(null);

  const cancel = (command: AgentCommand) => {
    confirmAction({
      title: `Cancel this ${command.action.label.toLowerCase()}?`,
      description: 'The agent has not accepted it yet, so nothing happens on the computer.',
      confirmText: 'Cancel command',
      cancelText: 'Keep it',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await cancelCommand({ agentId, commandId: command.id }).unwrap();
          notify.success('Command cancelled');
        } catch (error) {
          notify.error('Unable to cancel the command', {
            description: restartErrorText(error) ?? agentErrorMessage(error, 'Please try again.'),
          });
          refetch();
        }
      },
    });
  };

  if (commands.length === 0) return null;
  return (
    <section aria-label="Commands">
      <h4 className={styles.sectionTitle}>Commands</h4>
      <ul className={styles.activity}>
        {commands.slice(0, 5).map((command) => {
          const shown = commandStatus(command);
          const by = userLabel(command.created_by);
          const cancelledBy = userLabel(command.cancelled_by);
          const delay = formatDelay(command.params.delay_seconds);
          return (
            <li key={command.id}>
              <StatusBadge tone={shown.tone} label={shown.label} title={shown.hint || shown.label} fit className={styles.commandBadge} />
              <span className={styles.activityText}>
                {command.action.label}
                {delay && <span className={styles.activityMeta}> · {delay} warning</span>}
                {by && <span className={styles.activityMeta}> · by {by}</span>}
                {cancelledBy && <span className={styles.activityMeta}> · cancelled by {cancelledBy}</span>}
                {command.is_booking_override && (
                  <Tooltip title={command.reason}><span className={styles.activityMeta}> · during a booking</span></Tooltip>
                )}
                {!command.is_booking_override && command.reason && (
                  <Tooltip title={command.reason}><span className={styles.activityMeta}> · reason given</span></Tooltip>
                )}
                {(command.result_detail || command.result_code) && command.status.value !== 'succeeded' && (
                  <span className={styles.activityMeta}> · {command.result_detail || command.result_code}</span>
                )}
              </span>
              {isCancellable(command) && (
                <Button type="link" size="small" danger className={styles.inlineAction} onClick={() => cancel(command)}>Cancel</Button>
              )}
              {hasViewableResult(command) && (
                <Button type="link" size="small" className={styles.inlineAction} onClick={() => setViewing(command)}>View</Button>
              )}
              <span className={styles.activityTime}><Ago value={command.completed_at ?? command.created_at} /></span>
            </li>
          );
        })}
      </ul>
      <CommandResultDialog command={viewing} computerLabel={computerLabel} onClose={() => setViewing(null)} />
    </section>
  );
}

/** The log tail or the process list a read action returned. Agent data: shown as text only. */
function CommandResultDialog({ command, computerLabel, onClose }: {
  command: AgentCommand | null;
  computerLabel: string;
  onClose: () => void;
}) {
  const [filter, setFilter] = useState('');
  const log = command?.action.value === 'collect_logs' ? logResult(command.result) : null;
  const processes = command?.action.value === 'list_processes' ? processResult(command.result) : null;
  const query = filter.trim().toLowerCase();
  const rows = useMemo(
    () => (processes?.processes ?? []).filter((row) => !query || row.name.toLowerCase().includes(query) || row.user.toLowerCase().includes(query)),
    [processes, query],
  );
  const lines = useMemo(
    () => (log?.lines ?? []).filter((line) => !query || line.toLowerCase().includes(query)),
    [log, query],
  );
  const collected = command?.completed_at ? dayjs(command.completed_at).format('DD MMM YYYY, HH:mm') : '';

  return (
    <Modal
      open={Boolean(command)}
      title={command ? `${command.action.label}: ${computerLabel}` : ''}
      width={processes ? 820 : 900}
      footer={null}
      onCancel={() => { setFilter(''); onClose(); }}
      destroyOnHidden
    >
      <div className={styles.resultBar}>
        <Input.Search
          allowClear
          placeholder={processes ? 'Filter by name or user' : 'Filter lines'}
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          className={styles.resultFilter}
        />
        <span className={styles.muted}>
          {processes ? `${rows.length} of ${processes.processes.length} processes` : `${lines.length} of ${log?.lines.length ?? 0} lines`}
          {collected && ` · collected ${collected}`}
          {(processes?.isTruncated || log?.isTruncated) && ' · shortened by the agent'}
        </span>
      </div>
      {log && (
        <pre className={styles.logView} aria-label="Agent log">{lines.join('\n') || 'No lines.'}</pre>
      )}
      {processes && (
        <Table<ProcessRow>
          size="small"
          rowKey="pid"
          dataSource={rows}
          pagination={{ pageSize: 15, size: 'small', showSizeChanger: false }}
          columns={[
            { title: 'Name', dataIndex: 'name', sorter: (a, b) => a.name.localeCompare(b.name) },
            { title: 'PID', dataIndex: 'pid', align: 'right', sorter: (a, b) => a.pid - b.pid },
            { title: 'User', dataIndex: 'user', render: (value: string) => value || '—' },
            { title: 'CPU %', dataIndex: 'cpuPercent', align: 'right', sorter: (a, b) => a.cpuPercent - b.cpuPercent, render: (value: number) => value.toFixed(1) },
            { title: 'Memory (MB)', dataIndex: 'memoryMb', align: 'right', sorter: (a, b) => a.memoryMb - b.memoryMb, render: (value: number) => value.toFixed(1) },
            { title: 'Started', dataIndex: 'startedAt', render: (value: string | null) => (value ? dayjs(value).format('DD MMM, HH:mm') : '—') },
          ]}
        />
      )}
    </Modal>
  );
}
