import { useMemo, useState } from 'react';
import { Input, Table } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import type { RankedLabItem } from '../../types';
import { buildLabColumns } from './columns/labColumns';
import styles from './LeaderboardTable.module.css';

interface LabTableProps {
  data: RankedLabItem[];
  loading: boolean;
  onRowClick?: (record: RankedLabItem) => void;
}

export function LabTable({ data, loading, onRowClick }: LabTableProps) {
  const [query, setQuery] = useState('');
  const columns = useMemo(() => buildLabColumns(data), [data]);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? data.filter((r) => (r.lab_name ?? '').toLowerCase().includes(q)) : data;
  }, [data, query]);

  return (
    <div className={styles.wrap}>
      <div className={styles.toolbar}>
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Search benches"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={styles.search}
        />
        <span className={styles.count}>{rows.length} {rows.length === 1 ? 'bench' : 'benches'}</span>
      </div>
      <Table<RankedLabItem>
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
          style: { cursor: onRowClick ? 'pointer' : 'default' },
        })}
        locale={{ emptyText: query ? 'No bench matches the search' : 'No data for the selected period' }}
      />
    </div>
  );
}
