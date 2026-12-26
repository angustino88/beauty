import { useMemo } from 'react';
import { Button, Popconfirm, Tooltip } from '@/components/ui/controls';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { DeleteOutlined, EditOutlined } from '@/shared/icons';
import type { BenchSetupTemplateRead } from '@/shared/api/generated/api';
import { countLabel } from '@/shared/utils/countLabel';
import { formatDate } from '@/shared/utils/formatDate';
import { SetupSchematic, type SchematicLine, type SchematicLink } from './SetupSchematic';
import styles from './SetupTemplates.module.css';

interface SetupCardProps {
  template: BenchSetupTemplateRead;
  onEdit: () => void;
  onDelete: () => Promise<void>;
}

/** One setup: what it is for, its wiring diagram, and what can be done with it. */
export function SetupCard({ template, onEdit, onDelete }: SetupCardProps) {
  const { name, description, items, connections } = template;
  const lines = useMemo(() => items.map((item): SchematicLine => ({
    id: item.position,
    name: item.label || item.criteria,
    detail: item.label && item.label !== item.criteria ? item.criteria : undefined,
    quantity: item.quantity,
    isOptional: item.is_optional,
    kind: item.kind,
    category: item.category,
  })), [items]);
  const links = useMemo(() => connections.map((row): SchematicLink => ({
    id: row.id, sourceId: row.source_position, targetId: row.target_position, type: row.connection_type, isOptional: row.is_optional,
  })), [connections]);
  return (
    <li className={styles.card}>
      <div className={styles.cardHead}>
        <div>
          <h3>{name}</h3>
          {description && <p className={styles.hint}>{description}</p>}
        </div>
        <StatusBadge fit tone={template.is_active ? 'success' : 'neutral'} label={template.is_active ? 'Active' : 'Inactive'} />
      </div>
      <div className={styles.cardPicture}><SetupSchematic label={`Diagram of ${name}`} lines={lines} links={links} /></div>
      <div className={styles.cardFoot}>
        <dl>
          <div><dt>Bench type</dt><dd>{template.bench_type?.name ?? 'Any'}</dd></div>
          <div><dt>Needs</dt><dd>{countLabel(items.length, 'unit line')}, {countLabel(connections.length, 'connection')}</dd></div>
          <div><dt>Changed</dt><dd>{formatDate(template.updated_at)}</dd></div>
        </dl>
        <Button size="small" icon={<EditOutlined />} aria-label={`Edit ${name}`} onClick={onEdit}>Edit</Button>
        <Popconfirm
          title={`Delete ${name}?`}
          description="Benches that follow it are no longer checked. Their units and connections stay."
          okText="Delete"
          cancelText="Cancel"
          okButtonProps={{ danger: true }}
          onConfirm={onDelete}
        >
          <Tooltip title="Delete">
            <Button type="text" size="small" danger icon={<DeleteOutlined />} aria-label={`Delete ${name}`} />
          </Tooltip>
        </Popconfirm>
      </div>
    </li>
  );
}
