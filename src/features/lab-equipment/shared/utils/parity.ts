type UnknownRecord = Record<string, unknown>;
import { EQUIPMENT_DISPLAY_STATUSES, equipmentStatusValue } from './equipmentStatus';

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Status filter options: the equipment display statuses the backend filters by. */
export const EQUIPMENT_STATUS_FILTER_OPTIONS = EQUIPMENT_DISPLAY_STATUSES.map(({ value, label }) => ({ text: label, value }));

/** Hardcoded status filter options for License page (from backend STATUS_TYPES). */
export const LICENSE_STATUS_FILTER_OPTIONS = [
  { text: "Active", value: "active" },
  { text: "Inactive", value: "inactive" },
  { text: "Deactivated", value: "deactivated" },
  { text: "Revoked", value: "revoked" },
  { text: "Expired", value: "expired" },
  { text: "Trial", value: "trial" },
  { text: "Suspended", value: "suspended" },
];

export const normalizeStatusValue = (value: unknown) =>
  equipmentStatusValue(value);

/** Equipment `display_status` (a choice), or a license's `status`, normalized to its value. */
export const readStatusFromRecord = (record: unknown) => {
  if (!isRecord(record)) return "";
  return normalizeStatusValue(record.display_status ?? record.status ?? "");
};

const relationName = (value: unknown): string =>
  isRecord(value) && typeof value.name === "string" ? value.name : "";

/** One line of context for the status: where an in-use unit is placed, or who borrowed it. */
export const buildEquipmentInfo = (record: unknown): string => {
  if (!isRecord(record)) return "";
  const status = readStatusFromRecord(record);
  if (status === "in_use" && isRecord(record.placement)) {
    const place = relationName(record.placement.bench) || relationName(record.placement.station)
      || relationName(record.placement.room);
    return place ? `Placed at ${place}` : "";
  }
  if (status === "borrowed" && isRecord(record.loan)) {
    const borrower = isRecord(record.loan.borrower)
      ? String(record.loan.borrower.display_name ?? record.loan.borrower.username ?? "")
      : String(record.loan.borrower_name ?? "");
    const due = typeof record.loan.due_at === "string" ? ` · due ${record.loan.due_at.slice(0, 10)}` : "";
    return borrower ? `Borrower: ${borrower}${due}` : "";
  }
  return "";
};

export const sortRowsByIdAsc = <T extends { id: number | string }>(rows: T[]) =>
  [...rows].sort((a, b) => Number(a.id) - Number(b.id));
