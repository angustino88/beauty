import { useMemo, useRef, useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Input, Radio } from '@/components/ui/controls';
import { PageHeader } from '@/components/layout/PageHeader';
import { newIdempotencyKey } from '@/features/keys/idempotency';
import type { SoftwareComputerRead } from '@/shared/api/generated/api';
import { StepIndicator } from '@/shared/components/StepIndicator';
import { InfoCircleOutlined } from '@/shared/icons';
import { cn } from '@/shared/lib/utils';
import { InlineAlert, confirmAction } from '@/shared/notifications';
import { countLabel } from '@/shared/utils/countLabel';
import { agentErrorMessage, useCreateSoftwareBatchMutation, useGetSoftwareCatalogQuery, useGetSoftwareComputersQuery } from './agentApi';
import { RESTART_LIMITS, isRefused, replayKey } from './commandModel';
import { listNames } from './deploymentModel';
import { BackLink } from './DeploymentPage';
import { DeploymentComputers } from './DeploymentComputers';
import { ChosenPackage, DeploymentPackages } from './DeploymentPackages';
import { OptionText, PackageName } from './SoftwareParts';
import { BATCH_LIMITS, batchRequest, catalogProblem, isReady, parseIds, softwareErrorText, type SoftwareChoice } from './softwareModel';
import styles from './Software.module.css';

type Step = 0 | 1 | 2 | 3;
const NEXT = ['Next: computers', 'Next: options', 'Next: review'];

/**
 * Installs, updates or removes software in four steps: what, where, when, and a last look. Other pages open it with
 * packages (`location.state.choices`) and computers (`?agents=55,56`) already chosen.
 */
export default function NewDeploymentPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const agentsParam = params.get('agents');
  const given = useMemo(() => parseIds(agentsParam), [agentsParam]);
  const [choices, setChoices] = useState<SoftwareChoice[]>(() => (location.state as { choices?: SoftwareChoice[] } | null)?.choices ?? []);
  const [step, setStep] = useState<Step>(choices.length ? 1 : 0);
  const [isOverride, setIsOverride] = useState(false);
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState('');
  const [createBatch, state] = useCreateSoftwareBatchMutation();
  const replay = useRef<{ body: string; key: string } | null>(null);

  // Null until somebody changes the choice: then the given computers count, once they are known.
  const [picked, setPicked] = useState<SoftwareComputerRead[] | null>(null);
  const givenQuery = useGetSoftwareComputersQuery(given.length ? { agentIds: given, pageSize: BATCH_LIMITS.computers } : skipToken, { refetchOnMountOrArgChange: true });
  const givenRows = givenQuery.currentData?.data ?? [];
  const computers = picked ?? givenRows.filter(isReady);
  const leftOut = picked === null ? givenRows.filter((row) => !isReady(row)) : [];

  const status = useGetSoftwareCatalogQuery().data?.data;
  const catalog = status ? catalogProblem(status) : null;
  const jobs = choices.length * computers.length;
  const missing = [
    choices.length === 0 ? 'Choose at least one package.' : '',
    computers.length === 0 ? 'Choose at least one computer.' : jobs > BATCH_LIMITS.jobs ? `At most ${BATCH_LIMITS.jobs} installations at once. Choose fewer computers or packages.` : '',
    isOverride && !reason.trim() ? 'Say why this cannot wait.' : '',
    '',
  ];
  const [isChecked, setIsChecked] = useState(false);
  const go = (next: Step) => { setIsChecked(false); setProblem(''); setStep(next); window.scrollTo({ top: 0 }); };
  const next = () => {
    if (missing[step]) setIsChecked(true);
    else go((step + 1) as Step);
  };

  const start = async () => {
    const body = batchRequest({ agentIds: computers.map((row) => row.agent_id), choices, override: isOverride, reason });
    replay.current = replayKey(replay.current, body, newIdempotencyKey);
    setProblem('');
    try {
      const { data } = await createBatch({ body, idempotencyKey: replay.current.key }).unwrap();
      navigate(`/software/deployments/${data.id}`, { replace: true });
    } catch (error) {
      if (isRefused(error)) replay.current = null;
      setProblem(softwareErrorText(error) ?? agentErrorMessage(error, 'Unable to start. Please try again.'));
    }
  };
  const removals = choices.filter((row) => row.action === 'remove_software');
  const submit = () => {
    if (removals.length === 0) return void start();
    return confirmAction({
      title: `Remove ${removals.length === 1 ? removals[0].title : countLabel(removals.length, 'package')} from ${countLabel(computers.length, 'computer')}?`,
      description: 'Programs that need it stop working.',
      confirmText: 'Remove and start',
      cancelText: 'Go back',
      variant: 'danger',
      onConfirm: start,
    });
  };

  const names = computers.map((row) => row.equipment.name);
  const offline = computers.filter((row) => row.availability.value === 'offline');
  const inUse = computers.filter((row) => row.booking_ends_at);
  const change = (next: SoftwareChoice[]) => { setProblem(''); setChoices(next); };

  return (
    <div className={styles.page}>
      <BackLink />
      <PageHeader title="New deployment" description="Install, update or remove software on the lab computers." />
      {catalog && <InlineAlert variant={status?.is_configured ? 'warning' : 'info'} title={catalog.title} description={catalog.description} />}
      <div className={cn(styles.card, styles.steps)}>
        <StepIndicator
          label="Steps"
          current={step}
          items={[
            { title: 'Software', detail: choices.length ? countLabel(choices.length, 'package') : 'What to install' },
            { title: 'Computers', detail: computers.length ? `${computers.length} chosen` : 'Where' },
            { title: 'Options', detail: 'When computers are in use' },
            { title: 'Review', detail: 'Check and start' },
          ]}
        />
      </div>
      <div className={styles.columns}>
        <div className={styles.main}>
          {step === 0 && <DeploymentPackages choices={choices} single={computers.length === 1 ? computers[0] : null} onChange={change} />}
          {step === 1 && (
            <>
              {leftOut.length > 0 && (
                <InlineAlert variant="warning" title={`Left out: ${listNames(leftOut.map((row) => row.equipment.name))}`} description="They cannot install software now. The list says why." />
              )}
              <DeploymentComputers choices={choices} picked={computers} onChange={setPicked} />
            </>
          )}
          {step === 2 && (
            <section className={cn(styles.card, styles.panel)} aria-label="Options">
              <h2 className={styles.cardTitle}>If someone is using a computer</h2>
              <fieldset className={styles.formSection}>
                <legend className="tw:sr-only">If someone is using a computer</legend>
                <Radio.Group className={styles.options} value={isOverride} onChange={(event) => { setIsOverride(event.target.value === true); setIsChecked(false); }}>
                  <Radio value={false} className={styles.option}><OptionText title="Wait until the booking ends" detail="Nobody is disturbed. It starts by itself afterwards." /></Radio>
                  <Radio value={true} className={styles.option}><OptionText title="Install anyway" detail="Programs can close while the person works. Give a reason." /></Radio>
                </Radio.Group>
                {isOverride && (
                  <Input.TextArea
                    rows={2}
                    aria-label="Reason"
                    aria-invalid={isChecked}
                    maxLength={RESTART_LIMITS.reason}
                    placeholder="Why it cannot wait"
                    value={reason}
                    onChange={(event) => { setReason(event.target.value); setIsChecked(false); }}
                  />
                )}
              </fieldset>
              <p className={styles.hintBar}>
                <InfoCircleOutlined aria-hidden="true" />
                <span>{inUse.length ? `In use now: ${listNames(inUse.map((row) => row.equipment.name))}.` : 'None of the chosen computers is in use now.'} Computers that are off get it when they are back, for up to 7 days.</span>
              </p>
            </section>
          )}
          {step === 3 && (
            <section className={cn(styles.card, styles.panel)} aria-label="Review">
              <Review title={countLabel(choices.length, 'package')} onEdit={() => go(0)} label="Change the software">
                <ul className={styles.plainList}>{choices.map((row) => <li key={row.name}><PackageName name={row.name} title={row.title} detail={choiceText(row)} /></li>)}</ul>
              </Review>
              <Review title={countLabel(computers.length, 'computer')} onEdit={() => go(1)} label="Change the computers">
                <p className={styles.reviewText}>{names.join(', ')}</p>
              </Review>
              <Review title="If a computer is in use" onEdit={() => go(2)} label="Change the options">
                <p className={styles.reviewText}>{isOverride ? `Install anyway. Reason: ${reason.trim()}` : 'Wait until the booking ends.'}</p>
              </Review>
            </section>
          )}
        </div>
        <aside className={styles.side}>
          <section className={cn(styles.card, styles.summary)} aria-label="Summary">
            <header className={styles.cardHead}><h2 className={styles.cardTitle}>Summary</h2></header>
            <div className={cn(styles.summaryBody, step > 0 && styles.summaryLater)}>
              {step === 3 ? (
                <p>{countLabel(jobs, 'change')}: {countLabel(choices.length, 'package')} on {countLabel(computers.length, 'computer')}.</p>
              ) : (
                <>
                  <h3>Software</h3>
                  {choices.length === 0 ? <p className={styles.muted}>Nothing chosen yet</p> : (
                    <ul className={styles.plainList} aria-label="Chosen software">
                      {choices.map((row) => (
                        <li key={row.name}>
                          {step === 0
                            ? <ChosenPackage choice={row} onChange={(value) => change(choices.flatMap((item) => (item.name !== row.name ? [item] : value ? [value] : [])))} />
                            : <PackageName name={row.name} title={row.title} detail={choiceText(row)} />}
                        </li>
                      ))}
                    </ul>
                  )}
                  <h3>Computers</h3>
                  {names.length === 0 ? <p className={styles.muted}>{givenQuery.isFetching ? 'Loading…' : 'None chosen yet'}</p> : <p>{listNames(names, 6)}</p>}
                </>
              )}
              {offline.length > 0 && (
                <p className={styles.hintBar}>
                  <InfoCircleOutlined aria-hidden="true" />
                  <span>{offline.length === 1 ? `${offline[0].equipment.name} is offline. It gets` : `${offline.length} computers are offline. They get`} the software when back, for up to 7 days.</span>
                </p>
              )}
            </div>
            <footer className={styles.summaryFoot}>
              {isChecked && missing[step] && <p role="alert" className={styles.error}>{missing[step]}</p>}
              {problem && <InlineAlert variant="error" title={problem} />}
              <Button disabled={state.isLoading} onClick={() => (step === 0 ? navigate('/software/deployments') : go((step - 1) as Step))}>{step === 0 ? 'Cancel' : 'Back'}</Button>
              {step < 3
                ? <Button type="primary" onClick={next}>{NEXT[step]}</Button>
                : <Button type="primary" loading={state.isLoading} onClick={submit}>Start deployment</Button>}
            </footer>
          </section>
        </aside>
      </div>
    </div>
  );
}

const choiceText = (choice: SoftwareChoice) => (choice.action === 'remove_software' ? 'Remove' : `Install ${choice.version}`);

function Review({ title, label, onEdit, children }: { title: string; label: string; onEdit: () => void; children: React.ReactNode }) {
  return (
    <div className={styles.review}>
      <div className={styles.reviewHead}><h2 className={styles.cardTitle}>{title}</h2><Button type="link" size="small" aria-label={label} onClick={onEdit}>Change</Button></div>
      {children}
    </div>
  );
}
