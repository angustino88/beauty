// eslint-disable-next-line no-restricted-imports -- the one place that wraps antd's Table
import { Table as AntTable } from 'antd';
import { PinnedTable } from './PinnedTable';

/** Use this in place of antd's Table: the same component and statics, with the header row pinned by default. */
export const Table = Object.assign(PinnedTable, {
  Column: AntTable.Column,
  ColumnGroup: AntTable.ColumnGroup,
  Summary: AntTable.Summary,
  SELECTION_COLUMN: AntTable.SELECTION_COLUMN,
  SELECTION_ALL: AntTable.SELECTION_ALL,
  SELECTION_INVERT: AntTable.SELECTION_INVERT,
  SELECTION_NONE: AntTable.SELECTION_NONE,
  EXPAND_COLUMN: AntTable.EXPAND_COLUMN,
});

export type { TableProps } from 'antd';
