import { useMemo, useState } from 'react';
import { Button, Checkbox, Input, InputNumber, Select, Switch } from '@/components/ui/controls';
import { FormDialog } from '@/components/ui/form-dialog';
import { DeleteOutlined, PlusOutlined } from '@/shared/icons';
import { InlineAlert, getApiErrorMessage, notify } from '@/shared/notifications';
import { useLabsBenchTypesOptionsRetrieveQuery, type BenchSetupTemplateRead } from '@/shared/api/generated/api';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import type { NamedReference } from '@/shared/utils/resourceReferences';
import { CONNECTION_TYPE_OPTIONS } from '../connections/connectionText';
import { useCreateSetupTemplateMutation, useGetCriterionOptionsQuery, useReplaceSetupTemplateMutation, type Criterion } from './api';
import {
  CRITERIA,
  MAX_CONNECTIONS,
  MAX_LINES,
  MAX_QUANTITY,
  draftOf,
  draftProblems,
  draftSchematic,
  emptyConnection,
  emptyLine,
  lineName,
  toTemplateWrite,
  withCriterion,
  withoutLine,
  type DraftConnection,
  type DraftLine,
} from './templateDraft';
import { SetupSchematic } from './SetupSchematic';
import styles from './SetupTemplates.module.css';

const SEARCH_DELAY_MS = 300;

/** The chosen item stays listed when the search does not return it. */
const optionsWith = (rows: readonly { id: number; name: string }[], chosen: NamedReference | null | undefined) => {
  const options = rows.map(({ id, name }) => ({ value: id, label: name }));
  return chosen && !options.some(({ value }) => value === chosen.id) ? [{ value: chosen.id, label: chosen.name }, ...options] : options;
};

function CriterionSelect({ criterion, label, line, onChange }: { criterion: Criterion; label: string; line: DraftLine; onChange: (value: NamedReference | undefined) => void }) {
  const [search, setSearch] = useState('');
  const [opened, setOpened] = useState(false);
  const q = useDebouncedValue(search.trim(), SEARCH_DELAY_MS);
  const { category, kind, type, manufacturer } = line.criteria;
  const params: Record<string, string | number | undefined> = { q: q || undefined };
  if (criterion === 'kind' || criterion === 'type' || criterion === 'manufacturer') params.category_id = category?.id;
  if (criterion === 'type') params.kind_id = kind?.id;
  if (criterion === 'product_model') Object.assign(params, { type_id: type?.id, manufacturer_id: manufacturer?.id });
  const { currentData, isFetching, isError } = useGetCriterionOptionsQuery({ criterion, params }, { skip: !opened });
  const chosen = line.criteria[criterion];
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <Select<number>
        aria-label={label}
        value={chosen?.id}
        options={optionsWith(currentData ?? [], chosen)}
        showSearch
        allowClear
        filterOption={false}
        onSearch={setSearch}
        onOpenChange={(open) => { if (open) setOpened(true); }}
        loading={isFetching}
        placeholder="Any"
        notFoundContent={isFetching ? 'Loading…' : isError ? 'Could not load the choices' : 'No matches'}
        onChange={(id) => {
          const row = currentData?.find((option) => option.id === id);
          onChange(row ? { id: row.id, name: row.name } : undefined);
        }}
      />
    </label>
  );
}

interface SetupTemplateDialogProps {
  /** null creates a new template. */
  template: BenchSetupTemplateRead | null;
  onClose: () => void;
}

/** Mount it to open it. Which units a bench setup needs, and what is connected to what. */
export function SetupTemplateDialog({ template, onClose }: SetupTemplateDialogProps) {
  const [draft, setDraft] = useState(() => draftOf(template));
  const [problems, setProblems] = useState<string[]>([]);
  const [create, { isLoading: creating }] = useCreateSetupTemplateMutation();
  const [replace, { isLoading: replacing }] = useReplaceSetupTemplateMutation();
  const [typeSearch, setTypeSearch] = useState('');
  const benchTypes = useLabsBenchTypesOptionsRetrieveQuery({ q: useDebouncedValue(typeSearch.trim(), SEARCH_DELAY_MS) || undefined });

  const changeLine = (key: string, change: (line: DraftLine) => DraftLine) =>
    setDraft((current) => ({ ...current, lines: current.lines.map((line) => (line.key === key ? change(line) : line)) }));
  const changeConnection = (key: string, change: Partial<DraftConnection>) =>
    setDraft((current) => ({ ...current, connections: current.connections.map((row) => (row.key === key ? { ...row, ...change } : row)) }));

  const save = async () => {
    const found = draftProblems(draft);
    setProblems(found);
    if (found.length > 0) return;
    const benchSetupTemplateWrite = toTemplateWrite(draft);
    try {
      if (template) await replace({ templateId: template.id, benchSetupTemplateWrite }).unwrap();
      else await create({ benchSetupTemplateWrite }).unwrap();
      notify.success(template ? 'Template saved' : 'Template created', { description: benchSetupTemplateWrite.name });
      onClose();
    } catch (error) {
      setProblems([getApiErrorMessage(error, 'Please check the template and try again.')]);
    }
  };

  const { lines, links } = useMemo(() => draftSchematic(draft), [draft]);
  const lineOptions = draft.lines.map((line, index) => ({ value: line.key, label: `${index + 1}. ${lineName(line, index)}` }));
  return (
    <FormDialog
      open
      wide
      title={template ? 'Edit setup template' : 'New setup template'}
      description="The units a kind of bench needs, and what is connected to what. Benches are checked against it."
      submitLabel={template ? 'Save changes' : 'Create template'}
      busy={creating || replacing}
      onCancel={onClose}
      onSubmit={() => void save()}
    >
      <div className={styles.form}>
        {problems.length > 0 && (
          <InlineAlert
            variant="error"
            title="This template cannot be saved yet"
            description={problems.length === 1 ? problems[0] : <ul className={styles.problems}>{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>}
          />
        )}
        <div className={styles.grid}>
          <label className={styles.field}>
            <span>Name</span>
            <Input value={draft.name} maxLength={255} placeholder="e.g. ECU flashing and debugging" onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
          </label>
          <label className={styles.field}>
            <span>Bench type (optional)</span>
            <Select<number>
              aria-label="Bench type"
              value={draft.benchType?.id}
              options={optionsWith(benchTypes.data?.data ?? [], draft.benchType)}
              showSearch
              allowClear
              filterOption={false}
              onSearch={setTypeSearch}
              loading={benchTypes.isFetching}
              placeholder="Any bench type"
              onChange={(id) => {
                const row = benchTypes.data?.data.find((option) => option.id === id);
                setDraft({ ...draft, benchType: row ? { id: row.id, name: row.name } : null });
              }}
            />
          </label>
        </div>
        <label className={styles.field}>
          <span>Description (optional)</span>
          <Input.TextArea rows={2} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
        </label>
        <label className={styles.switch}>
          <Switch checked={draft.isActive} onChange={(isActive) => setDraft({ ...draft, isActive })} aria-label="Benches can choose this template" />
          <span>Benches can choose this template</span>
        </label>

        {lines.length > 0 && <div className={styles.preview}><SetupSchematic label="Diagram of this template" lines={lines} links={links} /></div>}

        <section className={styles.section} aria-label="Units">
          <h3>Units</h3>
          <p className={styles.hint}>One line per kind of unit. Choose as few or as many criteria as the bench really needs.</p>
          {draft.lines.map((line, index) => (
            <fieldset key={line.key} className={styles.line}>
              <legend className="tw:sr-only">Unit line {index + 1}</legend>
              <div className={styles.lineHead}>
                <strong>{index + 1}.</strong>
                <Input
                  aria-label={`Label of unit line ${index + 1}`}
                  value={line.label}
                  maxLength={120}
                  placeholder="Label, e.g. Debugger (optional)"
                  onChange={(event) => changeLine(line.key, (current) => ({ ...current, label: event.target.value }))}
                />
                <InputNumber<number>
                  aria-label={`Quantity of unit line ${index + 1}`}
                  min={1}
                  max={MAX_QUANTITY}
                  precision={0}
                  value={line.quantity}
                  style={{ width: 72 }}
                  onChange={(quantity) => changeLine(line.key, (current) => ({ ...current, quantity: Number(quantity) || 1 }))}
                />
                <Checkbox checked={line.isOptional} onChange={(event) => changeLine(line.key, (current) => ({ ...current, isOptional: event.target.checked }))}>Optional</Checkbox>
                <Button type="text" danger icon={<DeleteOutlined />} aria-label={`Remove unit line ${index + 1}`} onClick={() => setDraft(withoutLine(draft, line.key))} />
              </div>
              <div className={styles.criteria}>
                {CRITERIA.map(({ key, label }) => (
                  <CriterionSelect key={key} criterion={key} label={label} line={line} onChange={(value) => changeLine(line.key, (current) => withCriterion(current, key, value))} />
                ))}
              </div>
            </fieldset>
          ))}
          <Button icon={<PlusOutlined />} disabled={draft.lines.length >= MAX_LINES} onClick={() => setDraft({ ...draft, lines: [...draft.lines, emptyLine()] })}>Add unit line</Button>
        </section>

        <section className={styles.section} aria-label="Connections">
          <h3>Connections</h3>
          <p className={styles.hint}>From the supply, host or sender, to the unit that receives. The check then says which unit is not connected.</p>
          {draft.connections.map((connection, index) => (
            <div key={connection.key} className={styles.connection} role="group" aria-label={`Connection ${index + 1}`}>
              <Select<string> aria-label={`Connection ${index + 1} from`} value={connection.source} options={lineOptions} placeholder="From" onChange={(source) => changeConnection(connection.key, { source })} />
              <span aria-hidden="true">→</span>
              <Select<string> aria-label={`Connection ${index + 1} to`} value={connection.target} options={lineOptions} placeholder="To" onChange={(target) => changeConnection(connection.key, { target })} />
              <Select aria-label={`Connection ${index + 1} type`} value={connection.type} options={CONNECTION_TYPE_OPTIONS} placeholder="Type" onChange={(type) => changeConnection(connection.key, { type })} />
              <Checkbox checked={connection.isOptional} onChange={(event) => changeConnection(connection.key, { isOptional: event.target.checked })}>Optional</Checkbox>
              <Button
                type="text"
                danger
                icon={<DeleteOutlined />}
                aria-label={`Remove connection ${index + 1}`}
                onClick={() => setDraft({ ...draft, connections: draft.connections.filter(({ key }) => key !== connection.key) })}
              />
            </div>
          ))}
          <Button
            icon={<PlusOutlined />}
            disabled={draft.lines.length < 2 || draft.connections.length >= MAX_CONNECTIONS}
            onClick={() => setDraft({ ...draft, connections: [...draft.connections, emptyConnection()] })}
          >
            Add connection
          </Button>
        </section>
      </div>
    </FormDialog>
  );
}
