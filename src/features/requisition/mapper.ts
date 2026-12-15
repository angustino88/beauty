import type {
  IChoice,
  IOrgUnitRef,
  ISourceUnit,
  ICollaboratorCandidate,
  IRequisition,
  IRequisitionAccess,
  IRequisitionCollaborator,
  IRequisitionCollaborators,
  IRequisitionEditing,
  IRequisitionPresence,
  IUserRef,
  RequisitionLiveMessage,
  ILineChangesResult,
  LineConflictReason,
  SheetField,
  ILineCellChange,
  RequisitionAccessRole,
  IRequisitionItem,
  IRequisitionItemResource,
  IRequisitionListPagination,
  IRequisitionListResponse,
  IRequisitionPriority,
  IRequisitionTransaction,
  LineCloseReason,
  TransactionType,
} from './types';
import { readWireMoney } from './wire.ts';
import { mapChoice, mapReceivingSummary, mapRequisitionApproval } from './receivingMapper.ts';

function extractStatus(status: unknown): { code: string; label: string } {
  if (typeof status === 'string') {
    return { code: status, label: status.toUpperCase() };
  }
  if (status && typeof status === 'object') {
    const s = status as Record<string, unknown>;
    const code = (s.value ?? s.code ?? s.key ?? s.status ?? 'unknown') as string;
    const label = (s.label ?? s.name ?? code) as string;
    return { code: String(code), label: String(label) };
  }
  return { code: 'unknown', label: 'Unknown' };
}

function extractIdFromObject(obj: unknown): number | undefined {
  if (typeof obj === 'number') return obj;
  if (obj && typeof obj === 'object') {
    const rec = obj as Record<string, unknown>;
    if (typeof rec.id === 'number') return rec.id;
  }
  return undefined;
}

/**
 * Generates or extracts the strong entity tag (ETag) for a requisition.
 * Follows backend format: "requisition-{id}-v{version}".
 * Returns '' when the version is unknown: draft writes then fail with 428 instead of
 * overwriting another person's change (the backend refuses `If-Match: *` on drafts).
 */
export function getRequisitionEtag(
  requisition: { id: number; version?: number; etag?: string } | null | undefined,
): string {
  if (!requisition) return '';
  if (requisition.etag) return requisition.etag;
  if (typeof requisition.version === 'number') {
    return `"requisition-${requisition.id}-v${requisition.version}"`;
  }
  return '';
}

/**
 * Generates or extracts the strong entity tag (ETag) for a requisition line item.
 * Follows backend format: "item-{id}-v{version}". Returns '' when the version is unknown.
 */
export function getItemEtag(
  item: { id: number; version?: number; etag?: string } | null | undefined,
): string {
  if (!item) return '';
  if (item.etag) return item.etag;
  if (typeof item.version === 'number') {
    return `"item-${item.id}-v${item.version}"`;
  }
  return '';
}

function mapUserRef(raw: unknown): IUserRef | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  if (typeof rec.id !== 'number') return null;
  return { id: rec.id, name: typeof rec.name === 'string' ? rec.name : String(rec.id) };
}

const ACCESS_ROLES: RequisitionAccessRole[] = ['owner', 'editor', 'viewer', 'receiver', 'approver', 'auditor', 'none'];

export function mapRequisitionAccess(raw: unknown): IRequisitionAccess | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const rec = raw as Record<string, unknown>;
  const role = mapChoice(rec.role);
  const value = ACCESS_ROLES.find((candidate) => candidate === role?.value) ?? 'none';
  return {
    role: value,
    role_label: role?.label ?? value,
    can_edit_draft: rec.can_edit_draft === true,
    can_manage_collaborators: rec.can_manage_collaborators === true,
    can_read: rec.can_read === true,
    can_act: rec.can_act === true,
    can_receive: rec.can_receive === true,
  };
}

export function mapRequisitionCollaborators(raw: unknown): IRequisitionCollaborators {
  const envelope = ((raw as { data?: unknown })?.data ?? raw) as Record<string, unknown> | null;
  const rows = Array.isArray(envelope?.collaborators) ? envelope.collaborators : [];
  return {
    owner: mapUserRef(envelope?.owner),
    access: mapRequisitionAccess(envelope?.access) ?? {
      role: 'none', role_label: 'No access', can_edit_draft: false, can_manage_collaborators: false,
      can_read: false, can_act: false, can_receive: false,
    },
    collaborators: rows.flatMap((row): IRequisitionCollaborator[] => {
      const rec = row as Record<string, unknown>;
      const user = mapUserRef(rec.user);
      const role = mapChoice(rec.role);
      if (!user || (role?.value !== 'editor' && role?.value !== 'viewer')) return [];
      return [{
        user,
        role: role.value,
        role_label: role.label,
        invited_by: mapUserRef(rec.invited_by),
        created_at: typeof rec.created_at === 'string' ? rec.created_at : '',
        updated_at: typeof rec.updated_at === 'string' ? rec.updated_at : '',
      }];
    }),
  };
}

export function mapCollaboratorCandidates(raw: unknown): ICollaboratorCandidate[] {
  const rows = (raw as { data?: unknown })?.data ?? raw;
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row): ICollaboratorCandidate[] => {
    const user = mapUserRef(row);
    if (!user) return [];
    const rec = row as Record<string, unknown>;
    return [{
      ...user,
      username: typeof rec.username === 'string' ? rec.username : '',
      email: typeof rec.email === 'string' ? rec.email : '',
    }];
  });
}

const SHEET_FIELDS: readonly SheetField[] = ['description', 'quantity', 'unit', 'unit_price', 'purpose', 'priority_id', 'notes'];

function mapUserRefs(raw: unknown): IUserRef[] {
  return Array.isArray(raw) ? raw.map(mapUserRef).filter((u): u is IUserRef => u !== null) : [];
}

function mapEditing(raw: unknown): IRequisitionEditing[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    const rec = (entry ?? {}) as Record<string, unknown>;
    const user = mapUserRef(rec.user);
    const field = mapChoice(rec.field)?.value as SheetField;
    if (!user || typeof rec.item_id !== 'number' || !SHEET_FIELDS.includes(field)) return [];
    return [{ user, item_id: rec.item_id, field, is_typing: rec.is_typing === true }];
  });
}

export function mapLineCellChanges(raw: unknown): ILineCellChange[] {
  const rows = (raw as { data?: unknown })?.data ?? raw;
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((entry) => {
    const rec = (entry ?? {}) as Record<string, unknown>;
    const field = mapChoice(rec.field)?.value as SheetField;
    if (typeof rec.item_id !== 'number' || !SHEET_FIELDS.includes(field) || typeof rec.changed_at !== 'string') return [];
    return [{ item_id: rec.item_id, field, actor: mapUserRef(rec.actor), changed_at: rec.changed_at, is_creation: rec.is_creation === true }];
  });
}

export function mapRequisitionPresence(raw: unknown): IRequisitionPresence {
  const rec = ((raw as { data?: unknown })?.data ?? raw) as Record<string, unknown> | null;
  return {
    version: typeof rec?.version === 'number' ? rec.version : 0,
    online: mapUserRefs(rec?.online),
    editing: mapEditing(rec?.editing),
  };
}

/** Reads one ws/requisitions/{id} message; heartbeats and unknown types read as null. */
export function mapRequisitionLiveMessage(raw: unknown): RequisitionLiveMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  if (rec.type === 'requisition.changed') {
    return {
      kind: 'changed',
      version: typeof rec.version === 'number' ? rec.version : null,
      item_id: typeof rec.item_id === 'number' ? rec.item_id : null,
      item_ids: Array.isArray(rec.item_ids) ? rec.item_ids.filter((id): id is number => typeof id === 'number') : [],
      action: typeof rec.action === 'string' ? rec.action : '',
      actor: mapUserRef(rec.actor),
    };
  }
  if (rec.type === 'requisition.presence') {
    return { kind: 'presence', online: mapUserRefs(rec.online), editing: mapEditing(rec.editing) };
  }
  return null;
}

/** A department or group relation (`{id, name}`), or null. */
export function mapOrgUnitRef(raw: unknown): IOrgUnitRef | null {
  if (!raw || typeof raw !== 'object') return null;
  const ref = raw as Record<string, unknown>;
  return typeof ref.id === 'number' ? { id: ref.id, name: typeof ref.name === 'string' ? ref.name : `#${ref.id}` } : null;
}

/** The choices for a transfer's source unit. */
export function mapSourceUnits(raw: unknown): ISourceUnit[] {
  const rows = (raw as { data?: unknown })?.data ?? raw;
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => {
    const unit = mapOrgUnitRef(row);
    if (!unit) return [];
    const groups = Array.isArray((row as { groups?: unknown }).groups) ? (row as { groups: unknown[] }).groups : [];
    return [{ ...unit, groups: groups.map(mapOrgUnitRef).filter((g): g is IOrgUnitRef => g !== null) }];
  });
}

export function mapRequisition(raw: unknown): IRequisition {
  if (!raw || typeof raw !== 'object') {
    return {
      id: 0,
      requisition_number: '',
      supplier: '',
      purchase_order_number: '',
      request_date: '',
      currency: 'EUR',
      status: 'unknown',
      status_label: 'Unknown',
      total_amount: '0.00',
      total_display: 'EUR 0.00',
      item_count: 0,
      notes: '',
      created_at: '',
      updated_at: '',
    };
  }

  const p = raw as Record<string, unknown>;
  const statusInfo = extractStatus(p.status);
  // `total` is one money object ({amount, currency}); the UI reads it as decimal + currency.
  const totalMoney = readWireMoney(p.total);
  const currency = totalMoney.currency;
  const totalAmount = totalMoney.amount;
  const totalDisplay = `${currency} ${totalAmount}`;
  const version = typeof p.version === 'number' ? p.version : undefined;
  const etag = typeof p.etag === 'string' ? p.etag : undefined;

  return {
    id: typeof p.id === 'number' ? p.id : Number(p.id ?? 0),
    requisition_number: typeof p.requisition_number === 'string' ? p.requisition_number : '',
    supplier: typeof p.supplier === 'string' ? p.supplier : '',
    purchase_order_number: typeof p.purchase_order_number === 'string' ? p.purchase_order_number : '',
    request_date: typeof p.request_date === 'string' ? p.request_date : '',
    currency,
    status: statusInfo.code,
    status_label: statusInfo.label,
    total_amount: totalAmount,
    total_display: totalDisplay,
    item_count: typeof p.item_count === 'number' ? p.item_count : Number(p.item_count ?? 0),
    notes: typeof p.notes === 'string' ? p.notes : '',
    version,
    etag,
    created_at: typeof p.created_at === 'string' ? p.created_at : '',
    updated_at: typeof p.updated_at === 'string' ? p.updated_at : '',
    items: Array.isArray(p.items) ? p.items.map(mapRequisitionItem) : undefined,
    receiving: mapReceivingSummary(p.receiving),
    company_request_number: typeof p.company_request_number === 'string' ? p.company_request_number : '',
    channel: mapChoice(p.channel) ?? undefined,
    lifecycle: Array.isArray(p.lifecycle) ? p.lifecycle.map(mapChoice).filter((c): c is IChoice => c !== null) : undefined,
    counterparty_label: typeof p.counterparty_label === 'string' ? p.counterparty_label : undefined,
    commit_evidence: Array.isArray(p.commit_evidence)
      ? p.commit_evidence.map(mapChoice).filter((c): c is IChoice => c !== null)
      : undefined,
    loan_return_date: typeof p.loan_return_date === 'string' ? p.loan_return_date : null,
    source_department: mapOrgUnitRef(p.source_department),
    source_group: mapOrgUnitRef(p.source_group),
    source_user: mapUserRef(p.source_user),
    source_name: typeof p.source_name === 'string' ? p.source_name : '',
    lines_total: p.lines_total !== undefined ? readWireMoney(p.lines_total).amount : undefined,
    needed_by_date: typeof p.needed_by_date === 'string' ? p.needed_by_date : null,
    submitted_at: typeof p.submitted_at === 'string' ? p.submitted_at : null,
    allowed_transitions: Array.isArray(p.allowed_transitions)
      ? p.allowed_transitions.map(mapChoice).filter((c): c is IChoice => c !== null)
      : undefined,
    owner: p.owner === undefined ? undefined : mapUserRef(p.owner),
    access: mapRequisitionAccess(p.access),
    collaborator_count: typeof p.collaborator_count === 'number' ? p.collaborator_count : undefined,
    is_overdue: p.is_overdue === true,
    amendment_number: typeof p.amendment_number === 'number' ? p.amendment_number : undefined,
    returned_at: typeof p.returned_at === 'string' ? p.returned_at : null,
    approval: mapRequisitionApproval(p.approval),
    can_close_remaining: p.can_close_remaining === true,
    can_replace_lines: p.can_replace_lines === true,
    can_record_return: p.can_record_return === true,
    can_amend_order: p.can_amend_order === true,
  };
}

export function mapRequisitionListResponse(raw: unknown): IRequisitionListResponse {
  if (!raw || typeof raw !== 'object') {
    return {
      data: [],
      pagination: { count: 0, page: 1, page_size: 10, next: null, previous: null },
    };
  }

  const envelope = raw as Record<string, unknown>;
  const rawList = Array.isArray(envelope.data) ? envelope.data : [];

  const metaPagination = (envelope.meta as Record<string, unknown> | undefined)?.pagination as
    | Record<string, unknown>
    | undefined;

  const pagination: IRequisitionListPagination = {
    count: Number(metaPagination?.count ?? rawList.length),
    page: Number(metaPagination?.page ?? 1),
    page_size: Number(metaPagination?.page_size ?? 10),
    next: (metaPagination?.next ?? null) as string | null,
    previous: (metaPagination?.previous ?? null) as string | null,
  };

  return {
    data: rawList.map(mapRequisition),
    pagination,
  };
}

export function mapRequisitionItem(raw: unknown): IRequisitionItem {
  if (!raw || typeof raw !== 'object') {
    return {
      id: 0,
      description: '',
      quantity: 1,
      unit: 'pcs',
      unit_price: '0.00',
      line_value: '0.00',
      notes: '',
      created_at: '',
    };
  }

  const it = raw as Record<string, unknown>;
  const quantity = typeof it.quantity === 'number' ? it.quantity : Number(it.quantity ?? 1);
  const unitPrice = readWireMoney(it.unit_price).amount;

  let priorityId: number | undefined;
  let priorityCode: string | undefined;
  let priorityName: string | undefined;
  if (it.priority && typeof it.priority === 'object') {
    const pri = it.priority as Record<string, unknown>;
    priorityId = typeof pri.id === 'number' ? pri.id : undefined;
    priorityCode = typeof pri.code === 'string' ? pri.code : undefined;
    priorityName = typeof pri.name === 'string' ? pri.name : undefined;
  }

  // `line_value` is a money object; keep its decimal (the currency is the requisition's).
  const lineValue = it.line_value
    ? readWireMoney(it.line_value).amount
    : (quantity * parseFloat(unitPrice || '0')).toFixed(2);

  const version = typeof it.version === 'number' ? it.version : undefined;
  const etag = typeof it.etag === 'string' ? it.etag : undefined;

  return {
    id: typeof it.id === 'number' ? it.id : Number(it.id ?? 0),
    requisition_id: extractIdFromObject(it.requisition),
    description: typeof it.description === 'string' ? it.description : '',
    quantity,
    unit: typeof it.unit === 'string' && it.unit ? it.unit : 'pcs',
    unit_price: unitPrice,
    line_value: lineValue,
    priority_id: priorityId,
    priority_code: priorityCode,
    priority_name: priorityName,
    purpose: typeof it.purpose === 'string' ? it.purpose : undefined,
    notes: typeof it.notes === 'string' ? it.notes : '',
    version,
    etag,
    quantity_accepted: typeof it.quantity_accepted === 'number' ? it.quantity_accepted : undefined,
    quantity_rejected: typeof it.quantity_rejected === 'number' ? it.quantity_rejected : undefined,
    quantity_closed: typeof it.quantity_closed === 'number' ? it.quantity_closed : undefined,
    quantity_outstanding: typeof it.quantity_outstanding === 'number' ? it.quantity_outstanding : undefined,
    allocated_count: typeof it.allocated_count === 'number' ? it.allocated_count : undefined,
    close_reason: typeof it.close_reason === 'string' ? (it.close_reason as LineCloseReason | '') : '',
    replaces_id: typeof it.replaces_id === 'number' ? it.replaces_id : null,
    replaced_by: Array.isArray(it.replaced_by) ? it.replaced_by.filter((id): id is number => typeof id === 'number') : [],
    created_at: typeof it.created_at === 'string' ? it.created_at : '',
  };
}

export function mapRequisitionPriority(raw: unknown): IRequisitionPriority {
  if (!raw || typeof raw !== 'object') {
    return { id: 0, code: 'normal', name: 'Normal' };
  }
  const p = raw as Record<string, unknown>;
  return {
    id: typeof p.id === 'number' ? p.id : Number(p.id ?? 0),
    code: typeof p.code === 'string' ? p.code : 'normal',
    name: typeof p.name === 'string' ? p.name : 'Normal',
  };
}

export function mapRequisitionPriorityListResponse(raw: unknown): IRequisitionPriority[] {
  if (!raw || typeof raw !== 'object') return [];
  const envelope = raw as Record<string, unknown>;
  const rawList = Array.isArray(envelope.data) ? envelope.data : [];
  return rawList.map(mapRequisitionPriority);
}

export function mapRequisitionItemListResponse(raw: unknown): {
  data: IRequisitionItem[];
  pagination: IRequisitionListPagination;
} {
  if (!raw || typeof raw !== 'object') {
    return {
      data: [],
      pagination: { count: 0, page: 1, page_size: 10, next: null, previous: null },
    };
  }

  const envelope = raw as Record<string, unknown>;
  const rawList = Array.isArray(envelope.data) ? envelope.data : [];

  const metaPagination = (envelope.meta as Record<string, unknown> | undefined)?.pagination as
    | Record<string, unknown>
    | undefined;

  return {
    data: rawList.map(mapRequisitionItem),
    pagination: {
      count: Number(metaPagination?.count ?? rawList.length),
      page: Number(metaPagination?.page ?? 1),
      page_size: Number(metaPagination?.page_size ?? 10),
      next: (metaPagination?.next ?? null) as string | null,
      previous: (metaPagination?.previous ?? null) as string | null,
    },
  };
}

export function mapRequisitionTransaction(raw: unknown): IRequisitionTransaction {
  if (!raw || typeof raw !== 'object') {
    return {
      id: 0,
      transaction_type: 'payment',
      amount: '0.00',
      settled_at: '',
      reference: '',
      notes: '',
      created_at: '',
    };
  }

  const tr = raw as Record<string, unknown>;
  const rawType = extractStatus(tr.transaction_type ?? 'payment').code.toLowerCase();
  const txType: TransactionType = rawType === 'refund' ? 'refund' : 'payment';

  return {
    id: typeof tr.id === 'number' ? tr.id : Number(tr.id ?? 0),
    requisition_id: extractIdFromObject(tr.requisition),
    transaction_type: txType,
    amount: readWireMoney(tr.total).amount,
    settled_at: typeof tr.settled_at === 'string' ? tr.settled_at : '',
    reference: typeof tr.reference === 'string' ? tr.reference : '',
    notes: typeof tr.notes === 'string' ? tr.notes : '',
    created_at: typeof tr.created_at === 'string' ? tr.created_at : '',
  };
}

export function mapRequisitionTransactionListResponse(raw: unknown): {
  data: IRequisitionTransaction[];
  pagination: IRequisitionListPagination;
} {
  if (!raw || typeof raw !== 'object') {
    return {
      data: [],
      pagination: { count: 0, page: 1, page_size: 10, next: null, previous: null },
    };
  }

  const envelope = raw as Record<string, unknown>;
  const rawList = Array.isArray(envelope.data) ? envelope.data : [];

  const metaPagination = (envelope.meta as Record<string, unknown> | undefined)?.pagination as
    | Record<string, unknown>
    | undefined;

  return {
    data: rawList.map(mapRequisitionTransaction),
    pagination: {
      count: Number(metaPagination?.count ?? rawList.length),
      page: Number(metaPagination?.page ?? 1),
      page_size: Number(metaPagination?.page_size ?? 10),
      next: (metaPagination?.next ?? null) as string | null,
      previous: (metaPagination?.previous ?? null) as string | null,
    },
  };
}

export function mapRequisitionItemResource(raw: unknown): IRequisitionItemResource {
  if (!raw || typeof raw !== 'object') {
    return {
      id: 0,
      requisition_item_id: 0,
      resource_id: 0,
      created_at: '',
    };
  }

  const res = raw as Record<string, unknown>;
  let resourceName: string | undefined;
  if (res.resource && typeof res.resource === 'object') {
    const rObj = res.resource as Record<string, unknown>;
    resourceName = String(rObj.name ?? rObj.sku ?? rObj.title ?? '');
  }

  const rawKind = extractStatus(res.resource_kind).code;
  const resourceKind =
    rawKind === 'bench' || rawKind === 'equipment' || rawKind === 'license' || rawKind === 'station'
      ? rawKind
      : undefined;

  const rawPrice = res.acquisition_price;
  const acquisitionPrice =
    typeof rawPrice === 'string'
      ? rawPrice
      : rawPrice && typeof rawPrice === 'object'
        ? readWireMoney(rawPrice).amount
        : undefined;

  return {
    id: typeof res.id === 'number' ? res.id : Number(res.id ?? 0),
    requisition_item_id: extractIdFromObject(res.requisition_item) ?? Number(res.requisition_item_id ?? 0),
    resource_kind: resourceKind,
    resource_id: Number(res.resource_id ?? 0),
    resource_name: resourceName,
    acquisition_price: acquisitionPrice,
    created_at: typeof res.created_at === 'string' ? res.created_at : '',
  };
}

export function mapRequisitionItemResourceListResponse(raw: unknown): {
  data: IRequisitionItemResource[];
  pagination: IRequisitionListPagination;
} {
  if (!raw || typeof raw !== 'object') {
    return {
      data: [],
      pagination: { count: 0, page: 1, page_size: 10, next: null, previous: null },
    };
  }

  const envelope = raw as Record<string, unknown>;
  const rawList = Array.isArray(envelope.data) ? envelope.data : [];

  const metaPagination = (envelope.meta as Record<string, unknown> | undefined)?.pagination as
    | Record<string, unknown>
    | undefined;

  return {
    data: rawList.map(mapRequisitionItemResource),
    pagination: {
      count: Number(metaPagination?.count ?? rawList.length),
      page: Number(metaPagination?.page ?? 1),
      page_size: Number(metaPagination?.page_size ?? 10),
      next: (metaPagination?.next ?? null) as string | null,
      previous: (metaPagination?.previous ?? null) as string | null,
    },
  };
}

const CONFLICT_REASONS: readonly LineConflictReason[] = ['changed', 'removed', 'locked'];

export function mapLineChangesResult(raw: unknown): ILineChangesResult {
  const rec = (((raw as { data?: unknown })?.data ?? raw) ?? {}) as Record<string, unknown>;
  const lines = (value: unknown) => (Array.isArray(value) ? value.map(mapRequisitionItem) : []);
  return {
    updated: lines(rec.updated),
    created: lines(rec.created),
    deleted: Array.isArray(rec.deleted) ? rec.deleted.filter((id): id is number => typeof id === 'number') : [],
    conflicts: Array.isArray(rec.conflicts)
      ? rec.conflicts.flatMap((entry) => {
          const row = (entry ?? {}) as Record<string, unknown>;
          const reason = mapChoice(row.reason)?.value as LineConflictReason;
          if (typeof row.item_id !== 'number' || !CONFLICT_REASONS.includes(reason)) return [];
          return [{ item_id: row.item_id, reason, current: row.current ? mapRequisitionItem(row.current) : null }];
        })
      : [],
  };
}
