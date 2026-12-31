import { useMemo, useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/controls';
import { PageHeader } from '@/components/layout/PageHeader';
import { HistoryOutlined, SyncOutlined } from '@/shared/icons';
import { InlineAlert } from '@/shared/notifications';
import { countLabel } from '@/shared/utils/countLabel';
import { useGetSoftwareCatalogQuery, useGetSoftwareComputersQuery } from './agentApi';
import { ComputerBar } from './ComputerBar';
import { ComputerPicker } from './ComputerPicker';
import { SoftwareBatchProgress } from './SoftwareBatchProgress';
import { SoftwareCart } from './SoftwareCart';
import { SoftwarePackages } from './SoftwarePackages';
import { BATCH_LIMITS, catalogProblem, isReady, parseAgentIds, type PackageOnComputer, type SoftwareChoice } from './softwareModel';
import styles from './Software.module.css';

/**
 * Installs, updates and removes software on one or more lab computers: choose computers, tick packages, apply.
 * `?agents=55,56` holds the computers and `?batch=<id>` the request being followed, so both survive a reload; the
 * server works through a request by itself.
 */
export default function SoftwarePage() {
  const [params, setParams] = useSearchParams();
  const agentsParam = params.get('agents');
  const batchId = params.get('batch');
  const agentIds = useMemo(() => parseAgentIds(agentsParam), [agentsParam]);
  const [picking, setPicking] = useState(false);
  const [choices, setChoices] = useState<SoftwareChoice[]>([]);
  /** What the computers have of the chosen packages, kept when the list shows another page. */
  const [found, setFound] = useState<Record<string, PackageOnComputer[]>>({});

  const catalogQuery = useGetSoftwareCatalogQuery();
  const computersQuery = useGetSoftwareComputersQuery(
    agentIds.length ? { agentIds, pageSize: BATCH_LIMITS.computers } : skipToken,
    { refetchOnMountOrArgChange: true },
  );
  const computers = agentIds.length ? computersQuery.data?.data.filter((row) => agentIds.includes(row.agent_id)) ?? [] : [];
  const ready = computers.filter(isReady);
  const readyIds = useMemo(
    () => (computersQuery.data?.data ?? []).filter((row) => agentIds.includes(row.agent_id) && isReady(row)).map((row) => row.agent_id),
    [computersQuery.data, agentIds],
  );
  const catalog = catalogQuery.data ? catalogProblem(catalogQuery.data.data) : null;

  const update = (values: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(values)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    setParams(next, { replace: true });
  };
  const chooseComputers = (ids: number[]) => update({ agents: ids.join(',') });

  const toggle = (choice: SoftwareChoice, on: boolean, computersWithIt: PackageOnComputer[]) => {
    const key = choice.name.toLowerCase();
    setFound((rows) => ({ ...rows, [key]: computersWithIt }));
    setChoices((rows) => {
      const others = rows.filter((row) => row.name.toLowerCase() !== key);
      if (!on) return others;
      return others.length === rows.length ? [...rows, choice] : rows.map((row) => (row.name.toLowerCase() === key ? choice : row));
    });
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Install software"
        description="Install, update or remove software on the lab computers."
        controls={(
          <>
            <Link to="/software-rules"><Button icon={<SyncOutlined />}>Automatic updates</Button></Link>
            <Link to="/software-jobs"><Button icon={<HistoryOutlined />}>Software jobs</Button></Link>
          </>
        )}
      />
      {catalog && (
        <InlineAlert
          variant={catalogQuery.data?.data.is_configured ? 'warning' : 'info'}
          title={catalog.title}
          description={catalog.description}
        />
      )}

      <ComputerBar
        computers={computers}
        query={computersQuery}
        isEmpty={agentIds.length === 0}
        onChoose={() => setPicking(true)}
        onRemove={(agentId) => chooseComputers(agentIds.filter((id) => id !== agentId))}
      />

      <div className={styles.columns}>
        <div className={styles.main}>
          <SoftwarePackages
            agentIds={readyIds}
            single={ready.length === 1 ? ready[0] : null}
            choices={choices}
            onToggle={toggle}
            onChooseComputers={() => setPicking(true)}
          />
          {choices.length > 0 && (
            <div className={styles.phoneBar}>
              <span>{countLabel(choices.length, 'change')} · {countLabel(ready.length, 'computer')}</span>
              <Button type="primary" onClick={() => document.getElementById('software-changes')?.scrollIntoView({ block: 'start' })}>Review</Button>
            </div>
          )}
        </div>
        <aside id="software-changes" className={styles.side}>
          {/* While a request runs, the next one can be put together; it waits its turn on the server. */}
          {(!batchId || choices.length > 0) && (
            <SoftwareCart
              choices={choices}
              found={found}
              computers={ready}
              onChange={setChoices}
              onChooseComputers={() => setPicking(true)}
              onStarted={(id) => { setChoices([]); update({ batch: id }); }}
            />
          )}
          {batchId && <SoftwareBatchProgress key={batchId} batchId={batchId} onDone={() => update({ batch: null })} />}
        </aside>
      </div>

      {picking && (
        <ComputerPicker chosen={agentIds} onClose={() => setPicking(false)} onChoose={(ids) => { chooseComputers(ids); setPicking(false); }} />
      )}
    </div>
  );
}
