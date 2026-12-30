import type { BenchBookingItem, IBookingBenchChoice } from '../types';

/**
 * Second line of a booked bench: its SKU and computers. A booking names only its bench, so both come from the bench
 * choices. Empty while those are unknown: "No computer assigned" is said only of a bench known to have none.
 */
export function bookedBenchDetail(
  booking: Pick<BenchBookingItem, 'bench' | 'computer'>,
  choice: IBookingBenchChoice | undefined,
): string {
  const computers = booking.computer?.computer_name
    ? [booking.computer.computer_name]
    : (choice?.computers ?? []).map((computer) => computer.name || computer.sku).filter(Boolean);
  const computerText = computers.join(', ') || (choice ? 'No computer assigned' : '');
  return [booking.bench?.sku || choice?.sku, computerText].filter(Boolean).join(' · ');
}
