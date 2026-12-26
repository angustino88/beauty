import type { ReactNode } from 'react';
import { Button, Popconfirm, Tooltip } from '@/components/ui/controls';
import { ArrowRightOutlined, DisconnectOutlined, EditOutlined } from '@/shared/icons';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import type { EquipmentConnectionRead } from '@/shared/api/generated/api';
import { formatDate, formatDateTime } from '@/shared/utils/formatDate';
import { useDisconnectEquipmentMutation } from './api';
import { ConnectionTypeTile } from './connectionIcons';
import { portsLabel } from './connectionText';
import styles from './Connections.module.css';

interface ConnectionRowProps {
  connection: EquipmentConnectionRead;
  codeOf: (unit: { id: number; name: string }) => string;
  /** Said on the last line, before the date: a unit that stands somewhere else. */
  place?: ReactNode;
  onEdit?: (connection: EquipmentConnectionRead) => void;
}

/** One connection as text: "PSU-005 → Power → ECU-021", its ports, label and note, and what can be done with it. */
export function ConnectionRow({ connection, codeOf, place, onEdit }: ConnectionRowProps) {
  const [disconnect, { isLoading }] = useDisconnectEquipmentMutation();
  const from = codeOf(connection.source);
  const to = codeOf(connection.target);
  const isActive = connection.disconnected_at === null;
  const ports = portsLabel(connection);

  const handleDisconnect = async () => {
    try {
      await disconnect({ connectionId: connection.id }).unwrap();
      notify.success('Units disconnected', { description: `${from} and ${to}. The connection stays in the history.` });
    } catch (error) {
      notify.error('Unable to disconnect', { description: getApiErrorMessage(error, 'Please try again.') });
    }
  };

  return (
    <li className={styles.row}>
      <ConnectionTypeTile type={connection.connection_type.value} muted={!isActive} />
      <div className={styles.rowText}>
        <span className={styles.route}>
          <strong>{from}</strong>
          <ArrowRightOutlined aria-hidden="true" />
          <span className="tw:sr-only">to</span>
          <strong>{to}</strong>
        </span>
        <span className={styles.facts}>
          <span>{connection.connection_type.label}</span>
          {ports && <span>{ports}</span>}
          {connection.cable_label && <span className={styles.tag}>Cable {connection.cable_label}</span>}
        </span>
        {connection.note && <span className={styles.meta}>{connection.note}</span>}
        <span className={styles.meta}>
          {place}{place ? ' · ' : ''}
          {isActive
            ? <span title={formatDateTime(connection.connected_at)}>Connected {formatDate(connection.connected_at)}</span>
            : `${formatDateTime(connection.connected_at)} to ${formatDateTime(connection.disconnected_at)}${connection.end_reason ? ` · ${connection.end_reason.label}` : ''}`}
        </span>
      </div>
      {isActive && onEdit && (
        <div className={styles.actions}>
          <Tooltip title="Edit">
            <Button size="small" type="text" icon={<EditOutlined />} aria-label={`Edit connection ${from} to ${to}`} onClick={() => onEdit(connection)} />
          </Tooltip>
          <Popconfirm
            title={`Disconnect ${from} and ${to}?`}
            description="The connection stays in the history of both units."
            okText="Disconnect"
            cancelText="Cancel"
            onConfirm={handleDisconnect}
          >
            <Tooltip title="Disconnect">
              <Button size="small" type="text" danger icon={<DisconnectOutlined />} loading={isLoading} aria-label={`Disconnect ${from} and ${to}`} />
            </Tooltip>
          </Popconfirm>
        </div>
      )}
    </li>
  );
}
