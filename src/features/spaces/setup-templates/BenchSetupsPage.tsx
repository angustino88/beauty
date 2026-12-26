import { useState } from 'react';
import { Button, Input, Pagination } from '@/components/ui/controls';
import { PageHeader } from '@/components/layout/PageHeader';
import { ContentLoader } from '@/shared/components/ContentLoader';
import { LoadError, StaleDataAlert } from '@/shared/components/LoadError';
import { TableEmpty } from '@/shared/components/TableEmpty';
import { PlusOutlined, SearchOutlined } from '@/shared/icons';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import type { BenchSetupTemplateRead } from '@/shared/api/generated/api';
import { useDeleteSetupTemplateMutation, useSetupTemplatesQuery } from './api';
import { SetupCard } from './SetupCard';
import { SetupTemplateDialog } from './SetupTemplateDialog';
import styles from './SetupTemplates.module.css';

const PAGE_SIZE = 24;

/** The set-ups benches are checked against: which units, and what is connected to what. */
export default function BenchSetupsPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<{ template: BenchSetupTemplateRead | null } | null>(null);
  const q = useDebouncedValue(search.trim(), 300);
  const { data, isFetching, isError, error, refetch } = useSetupTemplatesQuery({ q: q || undefined, page, pageSize: PAGE_SIZE });
  const [remove] = useDeleteSetupTemplateMutation();
  const rows = data?.data ?? [];
  const total = data?.meta.pagination.count ?? 0;

  const handleDelete = async (template: BenchSetupTemplateRead) => {
    try {
      await remove({ templateId: template.id }).unwrap();
      notify.success('Template deleted', { description: template.name });
    } catch (failure) {
      notify.error('Unable to delete the template', { description: getApiErrorMessage(failure, 'Please try again.') });
    }
  };

  const newButton = (
    <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing({ template: null })}>New template</Button>
  );
  const empty = isError ? (
    <LoadError what="the setup templates" error={error} onRetry={() => void refetch()} />
  ) : isFetching ? (
    <ContentLoader label="Loading setup templates" />
  ) : q ? (
    <TableEmpty title="No matching templates" description="Nothing matches the search." action={<Button onClick={() => setSearch('')}>Clear search</Button>} />
  ) : (
    <TableEmpty title="No setup templates yet" description="Describe what a kind of bench needs, then check your benches against it." action={newButton} />
  );

  return (
    <div>
      <PageHeader
        title="Setup templates"
        description="The units a kind of bench needs and what is connected to what. Choose a template on a bench to see what is missing."
        controls={newButton}
      />
      <div className={styles.toolbar}>
        <Input
          allowClear
          className={styles.search}
          prefix={<SearchOutlined />}
          placeholder="Search templates by name"
          aria-label="Search templates by name"
          value={search}
          onChange={(event) => { setSearch(event.target.value); setPage(1); }}
        />
      </div>
      {isError && rows.length > 0 && <StaleDataAlert what="the setup templates" onRetry={() => void refetch()} />}
      {rows.length === 0 ? empty : (
        <ul className={styles.cards} aria-label="Setup templates" aria-busy={isFetching}>
          {rows.map((row) => <SetupCard key={row.id} template={row} onEdit={() => setEditing({ template: row })} onDelete={() => handleDelete(row)} />)}
        </ul>
      )}
      {total > PAGE_SIZE && <Pagination current={page} pageSize={PAGE_SIZE} total={total} showSizeChanger={false} onChange={setPage} />}
      {editing && <SetupTemplateDialog template={editing.template} onClose={() => setEditing(null)} />}
    </div>
  );
}
