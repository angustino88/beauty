import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Select } from '@/components/ui/controls';
import { ContentLoader } from '@/shared/components/ContentLoader';
import { LoadError } from '@/shared/components/LoadError';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { CheckCircleOutlined, ExclamationCircleOutlined, MinusCircleOutlined } from '@/shared/icons';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import type { BenchSetupCheckRead } from '@/shared/api/generated/api';
import { useUpdateBenchMutation } from '../bench/api';
import { useSetupTemplatesQuery } from '../setup-templates/api';
import { connectionFix, lineText, setupProgress, setupSummary } from './setupCheck';
import { useBenchSetupCheck } from './useBenchSetupCheck';
import type { ConnectionDraft } from './ConnectionFormDialog';
import { unitCode } from './connectionText';
import styles from './Connections.module.css';

interface SetupCheckPanelProps {
  benchId: number;
  onConnect: (draft: ConnectionDraft) => void;
}

/** Compares the bench with the set-up it is meant to follow: what is not there, and what is not connected. */
export function SetupCheckPanel({ benchId, onConnect }: SetupCheckPanelProps) {
  const [search, setSearch] = useState('');
  const q = useDebouncedValue(search.trim(), 300);
  const { bench, chosen, check, result } = useBenchSetupCheck(benchId);
  const templates = useSetupTemplatesQuery({ q: q || undefined, isActive: true, pageSize: 50 });
  const [updateBench, { isLoading: saving }] = useUpdateBenchMutation();

  const choose = async (templateId: number | undefined) => {
    try {
      await updateBench({ id: benchId, body: { setup_template_id: templateId ?? null } }).unwrap();
      notify.success(templateId ? 'Setup chosen for this bench' : 'Setup removed from this bench');
    } catch (error) {
      notify.error('Unable to change the setup', { description: getApiErrorMessage(error, 'Please try again.') });
    }
  };

  const options = (templates.data?.data ?? []).map(({ id, name }) => ({ value: id, label: name }));
  if (chosen && !options.some(({ value }) => value === chosen.id)) options.unshift({ value: chosen.id, label: chosen.name });
  const summary = result ? setupSummary(result) : null;

  return (
    <section className={styles.panel} aria-label="Setup check">
      <div className={styles.header}>
        <h4>Setup check</h4>
        {summary && <StatusBadge fit tone={summary.isComplete ? 'success' : 'warning'} label={summary.label} />}
      </div>
      <div className={styles.controls} style={{ marginTop: 12 }}>
        <Select<number>
          aria-label="Setup this bench follows"
          style={{ flex: '1 1 220px', minWidth: 0 }}
          showSearch
          allowClear
          filterOption={false}
          onSearch={setSearch}
          loading={bench.isLoading || templates.isFetching || saving}
          disabled={bench.isLoading || saving}
          value={chosen?.id}
          options={options}
          placeholder="Choose the setup template this bench should follow"
          notFoundContent={templates.isError ? 'Could not load the templates' : 'No active template matches'}
          onChange={(value) => void choose(value)}
        />
        <Link to="/spaces/bench-setups">Manage setup templates</Link>
      </div>
      {bench.isError ? (
        <LoadError what="the setup of this bench" error={bench.error} onRetry={() => void bench.refetch()} />
      ) : !chosen ? (
        !bench.isLoading && <p className={styles.hint} style={{ marginTop: 12 }}>Choose a setup template to see which units and connections this bench still needs.</p>
      ) : check.isError ? (
        <LoadError what="the setup check" error={check.error} onRetry={() => void check.refetch()} />
      ) : result ? (
        <CheckResult result={result} onConnect={onConnect} />
      ) : (
        <ContentLoader />
      )}
    </section>
  );
}

const ICONS = {
  good: <CheckCircleOutlined className={styles.good} aria-hidden="true" />,
  open: <ExclamationCircleOutlined className={styles.open} aria-hidden="true" />,
  idle: <MinusCircleOutlined className={styles.idle} aria-hidden="true" />,
};

type Item = { key: string; state: keyof typeof ICONS; isOptional: boolean; name: string; detail: string; fix?: () => void };

function CheckResult({ result, onConnect }: { result: BenchSetupCheckRead; onConnect: SetupCheckPanelProps['onConnect'] }) {
  const lineAt = (position: number) => result.lines.find(({ item }) => item.position === position);
  const nameAt = (position: number) => { const line = lineAt(position); return line ? line.item.label || line.item.criteria : 'Unknown line'; };
  const units = result.lines.map((line): Item => {
    const { state, detail } = lineText(line);
    const { id, position, quantity, is_optional: isOptional } = line.item;
    return { key: `unit-${id}`, state, isOptional, detail, name: `${nameAt(position)}${quantity > 1 ? ` × ${quantity}` : ''}` };
  });
  const connections = result.connections.map(({ connection, status, units_without: without }): Item => {
    const isMissing = status.value === 'missing';
    const isPresent = status.value === 'present';
    const said = isMissing ? `Not connected: ${without.map(unitCode).join(', ')}` : isPresent ? '' : `Waiting for ${nameAt(connection.target_position)}`;
    return {
      key: `connection-${connection.id}`,
      state: isPresent ? 'good' : isMissing && !connection.is_optional ? 'open' : 'idle',
      isOptional: connection.is_optional,
      name: `${nameAt(connection.source_position)} → ${nameAt(connection.target_position)}`,
      detail: [connection.connection_type.label, said].filter(Boolean).join(' · '),
      fix: isMissing ? () => onConnect(connectionFix(result, { connection, units_without: without })) : undefined,
    };
  });
  const all = [...units, ...connections];
  const { done, total } = setupProgress(result);
  const groups = [
    { title: 'Still to do', items: all.filter(({ state, isOptional }) => state !== 'good' && !isOptional), className: styles.todo },
    { title: 'Ready', items: all.filter(({ state }) => state === 'good'), className: styles.readyGrid },
    { title: 'Optional, not there', items: all.filter(({ state, isOptional }) => state !== 'good' && isOptional), className: styles.readyGrid },
  ];
  return (
    <>
      {total > 0 && (
        <div className={styles.progress}>
          <div className={styles.progressBar} role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
            <span className={done === total ? styles.progressDone : undefined} style={{ width: `${(done / total) * 100}%` }} />
          </div>
          <span className={styles.progressText}>{done} of {total} ready</span>
        </div>
      )}
      {groups.filter(({ items }) => items.length > 0).map(({ title, items, className }) => (
        <div key={title}>
          <p className={styles.checkTitle}>{title}</p>
          <ul className={className} aria-label={title}>
            {items.map(({ key, state, name, detail, fix }) => (
              <li key={key} className={styles.checkRow}>
                {ICONS[state]}
                <span className={styles.checkText}>
                  {name}
                  <span className={styles.meta}>{detail}</span>
                </span>
                {fix && <Button size="small" aria-label={`Connect ${name}`} onClick={fix}>Connect</Button>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}
