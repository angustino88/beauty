import type { BenchSetupTemplateRead, BenchSetupTemplateWrite, ConnectionTypeEnum } from '@/shared/api/generated/api';
import type { NamedReference } from '@/shared/utils/resourceReferences';
import { CONNECTION_TYPE_LABELS } from '../connections/connectionText.ts';
import type { Criterion } from './api';
import type { SchematicLine, SchematicLink } from './SetupSchematic';

/** The limits of the API; it refuses more. */
export const MAX_LINES = 20;
export const MAX_CONNECTIONS = 40;
export const MAX_QUANTITY = 50;

export const CRITERIA: { key: Criterion; label: string }[] = [
  { key: 'category', label: 'Category' },
  { key: 'kind', label: 'Kind' },
  { key: 'type', label: 'Type' },
  { key: 'manufacturer', label: 'Manufacturer' },
  { key: 'product_model', label: 'Product model' },
];
/** Narrower criteria that a change makes meaningless. */
const NARROWER: Record<Criterion, Criterion[]> = {
  category: ['kind', 'type', 'product_model'],
  kind: ['type', 'product_model'],
  type: ['product_model'],
  manufacturer: ['product_model'],
  product_model: [],
};

/** Lines are named by `key`, because their position changes while the form is open. */
export interface DraftLine {
  key: string;
  label: string;
  quantity: number;
  isOptional: boolean;
  criteria: Partial<Record<Criterion, NamedReference>>;
}
export interface DraftConnection {
  key: string;
  source?: string;
  target?: string;
  type?: ConnectionTypeEnum;
  isOptional: boolean;
}
export interface TemplateDraft {
  name: string;
  description: string;
  benchType: NamedReference | null;
  isActive: boolean;
  lines: DraftLine[];
  connections: DraftConnection[];
}

let lastKey = 0;
const newKey = () => `row-${(lastKey += 1)}`;
export const emptyLine = (): DraftLine => ({ key: newKey(), label: '', quantity: 1, isOptional: false, criteria: {} });
export const emptyConnection = (): DraftConnection => ({ key: newKey(), isOptional: false });

export function draftOf(template: BenchSetupTemplateRead | null): TemplateDraft {
  if (!template) return { name: '', description: '', benchType: null, isActive: true, lines: [emptyLine()], connections: [] };
  const items = [...template.items].sort((a, b) => a.position - b.position);
  const lines = items.map((item): DraftLine => ({
    key: newKey(),
    label: item.label,
    quantity: item.quantity,
    isOptional: item.is_optional,
    criteria: Object.fromEntries(CRITERIA.flatMap(({ key }) => (item[key] ? [[key, item[key]]] : []))),
  }));
  const keyAt = (position: number) => lines[items.findIndex((item) => item.position === position)]?.key;
  return {
    name: template.name,
    description: template.description,
    benchType: template.bench_type,
    isActive: template.is_active,
    lines,
    connections: template.connections.map((connection) => ({
      key: newKey(),
      source: keyAt(connection.source_position),
      target: keyAt(connection.target_position),
      type: connection.connection_type.value as ConnectionTypeEnum,
      isOptional: connection.is_optional,
    })),
  };
}

export function withCriterion(line: DraftLine, criterion: Criterion, value: NamedReference | undefined): DraftLine {
  const criteria = { ...line.criteria, [criterion]: value };
  for (const narrower of NARROWER[criterion]) delete criteria[narrower];
  if (!value) delete criteria[criterion];
  return { ...line, criteria };
}

/** A removed line takes its connections with it. */
export const withoutLine = (draft: TemplateDraft, key: string): TemplateDraft => ({
  ...draft,
  lines: draft.lines.filter((line) => line.key !== key),
  connections: draft.connections.filter(({ source, target }) => source !== key && target !== key),
});

/** What to call a line in the connection lists: its label, or its narrowest criterion. */
export function lineName(line: DraftLine, index: number): string {
  if (line.label.trim()) return line.label.trim();
  const narrowest = [...CRITERIA].reverse().find(({ key }) => line.criteria[key]);
  return narrowest ? (line.criteria[narrowest.key]?.name ?? '') : `Line ${index + 1}`;
}

/** The form as a diagram: lines with a label or criterion, and connections that are filled in. */
export function draftSchematic(draft: TemplateDraft): { lines: SchematicLine[]; links: SchematicLink[] } {
  const idOf = new Map(draft.lines.map((line, index) => [line.key, index]));
  const lines = draft.lines.flatMap((line, index): SchematicLine[] => {
    const criteria = CRITERIA.flatMap(({ key }) => line.criteria[key]?.name ?? []);
    if (!line.label.trim() && criteria.length === 0) return [];
    const name = lineName(line, index);
    const detail = criteria.filter((criterion) => criterion !== name).join(' · ');
    return [{ id: index, name, detail: detail || undefined, quantity: line.quantity, isOptional: line.isOptional, kind: line.criteria.kind, category: line.criteria.category }];
  });
  const drawn = new Set(lines.map(({ id }) => id));
  const links = draft.connections.flatMap(({ source, target, type, isOptional }, index): SchematicLink[] => {
    const [from, to] = [idOf.get(source ?? ''), idOf.get(target ?? '')];
    if (from === undefined || to === undefined || !type || !drawn.has(from) || !drawn.has(to)) return [];
    return [{ id: index, sourceId: from, targetId: to, type: { value: type, label: CONNECTION_TYPE_LABELS[type] }, isOptional }];
  });
  return { lines, links };
}

/** What stops the save, in the order of the form; the API checks the same and more. */
export function draftProblems(draft: TemplateDraft): string[] {
  const problems: string[] = [];
  if (!draft.name.trim()) problems.push('Give the template a name.');
  if (draft.lines.length === 0) problems.push('Add at least one unit line.');
  draft.lines.forEach((line, index) => {
    if (Object.keys(line.criteria).length === 0) problems.push(`Unit line ${index + 1}: choose at least a category, kind, type, manufacturer or model.`);
  });
  const seen = new Set<string>();
  draft.connections.forEach(({ source, target, type }, index) => {
    const row = `Connection ${index + 1}`;
    if (!source || !target || !type) problems.push(`${row}: choose both lines and the type.`);
    else if (source === target) problems.push(`${row}: choose two different lines.`);
    else if (seen.has(`${source} ${target} ${type}`)) problems.push(`${row} is listed twice.`);
    else seen.add(`${source} ${target} ${type}`);
  });
  return problems;
}

/** Call only without `draftProblems`. Connections are always sent, so what the form shows is what is stored. */
export function toTemplateWrite(draft: TemplateDraft): BenchSetupTemplateWrite {
  const position = new Map(draft.lines.map((line, index) => [line.key, index]));
  return {
    name: draft.name.trim(),
    description: draft.description.trim(),
    bench_type_id: draft.benchType?.id ?? null,
    is_active: draft.isActive,
    items: draft.lines.map(({ label, quantity, isOptional, criteria }) => ({
      label: label.trim(),
      quantity,
      is_optional: isOptional,
      category_id: criteria.category?.id ?? null,
      kind_id: criteria.kind?.id ?? null,
      type_id: criteria.type?.id ?? null,
      manufacturer_id: criteria.manufacturer?.id ?? null,
      product_model_id: criteria.product_model?.id ?? null,
    })),
    connections: draft.connections.flatMap(({ source, target, type, isOptional }) => {
      const from = source === undefined ? undefined : position.get(source);
      const to = target === undefined ? undefined : position.get(target);
      return from === undefined || to === undefined || !type
        ? []
        : [{ source_position: from, target_position: to, connection_type: type, is_optional: isOptional }];
    }),
  };
}
