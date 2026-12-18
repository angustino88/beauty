import type { StatusTone } from '@/shared/status/statusTone';
import type { ApprovalStatus, IRequisitionApproval, IUserRef } from './types';

/** "Dana Lee", "Dana Lee and Sam Ortiz", "Dana Lee, Sam Ortiz and Kim Tran". Empty when nobody is named. */
export function approverNames(approvers: readonly IUserRef[] | null | undefined): string {
  const names = (approvers ?? []).map((user) => user.display_name?.trim() || user.username).filter(Boolean);
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

const APPROVAL_TONE: Record<ApprovalStatus, StatusTone> = {
  not_requested: 'neutral',
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  stale: 'warning',
};

export function approvalTone(status: ApprovalStatus): StatusTone {
  return APPROVAL_TONE[status] ?? 'neutral';
}

/** The headline of the pending-approval banner: who the draft waits on. */
export function pendingApprovalTitle(approval: Pick<IRequisitionApproval, 'approvers' | 'can_decide'>): string {
  if (approval.can_decide) return 'Waiting for your approval';
  const names = approverNames(approval.approvers);
  return names ? `Waiting for approval from ${names}` : 'Waiting for approval';
}
