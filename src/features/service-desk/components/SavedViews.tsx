import { useState } from 'react';
import { Button, Input, Popconfirm, Select } from '@/components/ui/controls';
import {
  useServiceDeskSavedViewsCreateMutation,
  useServiceDeskSavedViewsDestroyByViewIdMutation,
  useServiceDeskSavedViewsRetrieveQuery,
} from '@/shared/api/generated/api';
import { notify } from '@/shared/notifications';
import { apiErrorMessage } from '../attachments';
import { savedViewQuery } from '../queueFilters';
import styles from './TicketWork.module.css';

/** The agent's own named queue filters. */
export function SavedViews({ params, onOpen }: { params: URLSearchParams; onOpen: (query: string) => void }) {
  const [name, setName] = useState<string | null>(null);
  const { data, refetch } = useServiceDeskSavedViewsRetrieveQuery({ pageSize: 100 });
  const [createView, { isLoading: saving }] = useServiceDeskSavedViewsCreateMutation();
  const [deleteView, { isLoading: deleting }] = useServiceDeskSavedViewsDestroyByViewIdMutation();
  const views = data?.data ?? [];
  const query = savedViewQuery(params);
  const active = views.find((view) => savedViewQuery(new URLSearchParams(view.query)) === query);

  const save = async () => {
    if (!name?.trim()) return;
    try {
      await createView({ savedViewCreateRequest: { name: name.trim(), query } }).unwrap();
      setName(null);
      notify.success('View saved');
      await refetch();
    } catch (error) {
      notify.error('Unable to save the view', { description: apiErrorMessage(error) });
    }
  };

  const remove = async (viewId: number) => {
    try {
      await deleteView({ viewId }).unwrap();
      notify.success('View deleted');
      await refetch();
    } catch (error) {
      notify.error('Unable to delete the view', { description: apiErrorMessage(error) });
    }
  };

  return (
    <div className={styles.actions} role="group" aria-label="Saved views">
      {views.length > 0 && (
        <Select<number>
          className={styles.bulkSelect}
          aria-label="Open a saved view"
          placeholder="Saved views"
          value={active?.id}
          options={views.map((view) => ({ value: view.id, label: view.name }))}
          onChange={(viewId) => {
            const view = views.find(({ id }) => id === viewId);
            if (view) onOpen(view.query);
          }}
        />
      )}
      {active && (
        <Popconfirm title={`Delete the view “${active.name}”?`} okText="Delete" okButtonProps={{ danger: true }} onConfirm={() => remove(active.id)}>
          <Button disabled={deleting}>Delete view</Button>
        </Popconfirm>
      )}
      {!active && query && name === null && <Button onClick={() => setName('')}>Save view</Button>}
      {name !== null && (
        <>
          <Input
            className={styles.bulkSelect}
            aria-label="Name of the view"
            autoFocus
            maxLength={60}
            placeholder="Name of the view"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onPressEnter={() => void save()}
          />
          <Button loading={saving} disabled={!name.trim()} onClick={() => void save()}>Save</Button>
          <Button type="text" disabled={saving} onClick={() => setName(null)}>Cancel</Button>
        </>
      )}
    </div>
  );
}
