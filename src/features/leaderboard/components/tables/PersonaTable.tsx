import { useMemo, useState } from 'react';
import { Input } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { SearchOutlined } from '@/shared/icons';
import type { RankedPersonaItem } from '../../types';
import { personaColumns } from './columns/personaColumns';
import styles from './LeaderboardTable.module.css';
import { TableEmpty } from '@/shared/components/TableEmpty';

interface PersonaTableProps {
  data: RankedPersonaItem[];
  loading: boolean;
  currentUserId?: number | null;
  onRowClick?: (record: RankedPersonaItem) => void;
}

export function PersonaTable({ data, loading, currentUserId, onRowClick }: PersonaTableProps) {
  const [query, setQuery] = useState('');
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? data.filter((r) => `${r.display_name ?? ''} ${r.username}`.toLowerCase().includes(q)) : data;
  }, [data, query]);

  return (
    <div className={styles.wrap}>
      <div className={styles.toolbar}>
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Search members"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={styles.search}
        />
        <span className={styles.count}>{rows.length} {rows.length === 1 ? 'member' : 'members'}</span>
      </div>
      <Table<RankedPersonaItem>
        className={styles.table}
        sticky={{ offsetHeader: 0 }}
        scroll={{ x: 'max-content', y: 'calc(100vh - 300px)' }}
        columns={personaColumns}
        dataSource={rows}
        loading={loading}
        rowKey="id"
        pagination={false}
        onRow={(record) => ({
          onClick: () => onRowClick?.(record),
          className: currentUserId != null && record.id === currentUserId ? styles.currentRow : undefined,
          style: { cursor: onRowClick ? 'pointer' : 'default' },
        })}
        locale={{ emptyText: <TableEmpty description={query ? 'No member matches the search' : 'No data for the selected period'} /> }}
      />
    </div>
  );
}
