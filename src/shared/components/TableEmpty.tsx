import type { ReactNode } from 'react';
import { Empty } from 'antd';

/**
 * The empty state for a table: antd's small illustration with one line of
 * text, so an empty table looks the same as every other empty state.
 */
export function TableEmpty({ description }: { description: ReactNode }) {
  return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={description} />;
}
