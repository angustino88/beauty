import type { LabsPermission } from '@/features/auth/permissions';
import type { BenchBookingItem } from '../types';

/** `useCanIn()`: whether the user may use a permission on a record of a department. */
export type CanIn = (permission: LabsPermission, departmentId: number | null | undefined) => boolean;

type BookingRef = Pick<BenchBookingItem, 'creator' | 'department'>;

/**
 * Whether the user may change this booking: their own, or anyone's in a department where they hold
 * `bench_booking.manage_any`. Mirrors the backend; the server still decides.
 */
export function canChangeBooking(booking: BookingRef, myUserId: number | null | undefined, canIn: CanIn): boolean {
  if (myUserId != null && booking.creator?.id === myUserId) return true;
  return canIn('bench_booking.manage_any', booking.department?.id ?? null);
}

/** Whether the user may approve or reject this booking (`bench_booking.approve` in the bench's department). */
export function canDecideBooking(booking: BookingRef, canIn: CanIn): boolean {
  return canIn('bench_booking.approve', booking.department?.id ?? null);
}
