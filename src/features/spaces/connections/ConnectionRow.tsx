import type { ReactNode } from 'react';
import { Button, Popconfirm } from '@/components/ui/controls';
import { DisconnectOutlined, EditOutlined } from '@/shared/icons';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import type { EquipmentConnectionRead } from '@/shared/api/generated/api';
import { formatDateTime } from '@/shared/utils/formatDate';
import { cn } from '@/shared/lib/utils';
import { useDisconnectEquipmentMutation } from './api';
import { connectionTone, portsLabel } from './connectionText';
import styles from './Connections.module.css';

interface ConnectionRowProps {
  connection: EquipmentConnectionRead;
  codeOf: (unit: { id: number; name: string }) => string;
  /** Said on the last line, before the date: where the other unit stands. */
  place?: ReactNode;
  onEdit?: (connection: EquipmentConnectionRead) => void;
}

/** One connection as text: "PSU-005 → Power → ECU-021", its ports, label and note, and what can be done with it. */
export function ConnectionRow({ connection, codeOf, place, onEdit }: ConnectionRowProps) {
  const [disconnect, { isLoading }] = useDisconnectEquipmentMutation();
  const from = codeOf(connection.source);
  const to = codeOf(connection.target);
  const isActive = connection.disconnected_at === null;
  const details = [
    portsLabel(connection),
    connection.cable_label && `Cable ${connection.cable_label}`,
    connection.note,
  ].filter(Boolean);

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
      <div className={styles.rowText}>
        <span className={styles.route}>
          <strong>{from}</strong>
          <span className={cn(styles.type, styles[connectionTone(connection.connection_type.value)])}>
            <span className={styles.dot} aria-hidden="true" />
            {connection.connection_type.label}
          </span>
          <span aria-hidden="true">→</span>
          <span className="tw:sr-only">to</span>
          <strong>{to}</strong>
        </span>
        {details.length > 0 && <span className={styles.meta}>{details.join(' · ')}</span>}
        <span className={styles.meta}>
          {place}{place ? ' · ' : ''}
          {isActive
            ? `Connected ${formatDateTime(connection.connected_at)}`
            : `${formatDateTime(connection.connected_at)} to ${formatDateTime(connection.disconnected_at)}${connection.end_reason ? ` · ${connection.end_reason.label}` : ''}`}
        </span>
      </div>
      {isActive && onEdit && (
        <div className={styles.actions}>
          <Button size="small" type="text" icon={<EditOutlined />} aria-label={`Edit connection ${from} to ${to}`} onClick={() => onEdit(connection)}>
            Edit
          </Button>
          <Popconfirm
            title={`Disconnect ${from} and ${to}?`}
            description="The connection stays in the history of both units."
            okText="Disconnect"
            cancelText="Cancel"
            onConfirm={handleDisconnect}
          >
            <Button size="small" type="text" danger icon={<DisconnectOutlined />} loading={isLoading} aria-label={`Disconnect ${from} and ${to}`}>
              Disconnect
            </Button>
          </Popconfirm>
        </div>
      )}
    </li>
  );
}
