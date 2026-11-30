import { useMemo, useState } from 'react';
import { Input, Table } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import type { RankedPersonaItem } from '../../types';
import { buildPersonaColumns } from './columns/personaColumns';
import styles from './LeaderboardTable.module.css';

interface PersonaTableProps {
  data: RankedPersonaItem[];
  loading: boolean;
  currentUserId?: number | null;
  onRowClick?: (record: RankedPersonaItem) => void;
}

export function PersonaTable({ data, loading, currentUserId, onRowClick }: PersonaTableProps) {
  const [query, setQuery] = useState('');
  const columns = useMemo(() => buildPersonaColumns(data), [data]);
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
        columns={columns}
        dataSource={rows}
        loading={loading}
        rowKey="id"
        pagination={false}
        onRow={(record) => ({
          onClick: () => onRowClick?.(record),
          className: currentUserId != null && record.id === currentUserId ? styles.currentRow : undefined,
          style: { cursor: onRowClick ? 'pointer' : 'default' },
        })}
        locale={{ emptyText: query ? 'No member matches the search' : 'No data for the selected period' }}
      />
    </div>
  );
}
