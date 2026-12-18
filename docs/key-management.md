# Key management and booking at /keys

## User journey

Use Key Management under Booking; it needs the `key_booking.manage_own` permission (Lab Coordinator and above; Lab Members do not see the page). Keep bench reservations separate. Open on a searchable list beside the selected key and its schedule. Operators can create a locker, specify its location and adjust the default 20 slots. Select an unassigned slot, verify the physical key and register a unique code, category and name. A key retains its home slot while absent.

Users select a locker, search by slot, name or code, and select a key to review its availability timeline. Display the current loan deadline and busy intervals before the time picker. Show local dates and times and send offset-aware timestamps. Confirm immediately on successful save. My bookings spans lockers and opens the corresponding slot. Display the operator-only activity tab with time, action, slot, holder and recorder.

## Display logic

| Condition in priority order | Label | Action |
|---|---|---|
| No key assigned | Unassigned | Operator assigns a present key |
| Disabled | Disabled | Operator enables the key |
| Open loan at or past due time | Overdue | Operator records the return, or marks the key lost (disables it and cancels its upcoming reservations) |
| Open loan before deadline | Checked out | Reserve after expected return |
| Active booking | Reserved | Verify the holder before collection. After an early return, keep the interval reserved |
| Otherwise | Available | Reserve or record an operator walk-in |

An early return leaves the original time range protected against overlap. Expiring a booking never closes a physical loan. Show labels alongside colors. Keep slot numbers visible and make each key reachable from the keyboard.

## Data flow and privacy

`src/features/keys/api.ts` calls the resource endpoints with the shared RTK Query client: the locker list,
the selected locker's board (`GET /api/labs/key-lockers/{id}`, polled every 20 seconds), your reservations,
the booking policy and, for operators, the audit trail. Writes go to `key-bookings`, `lab-keys` and
`key-loans`, and invalidate those reads. Operator controls follow the `lab_operations.manage` permission; the
server still checks every write.

The booking form applies the server's limits from `GET /api/labs/key-bookings/policy` (length, horizon, the
hold after an overdue key) so the button explains why a time is unavailable; the server's answer is final
and its message is shown. Every write sends an `Idempotency-Key`; a retry of the same attempt reuses the key,
so a lost response cannot record a booking or a return twice. The key is generated without
`crypto.randomUUID`, so it also works on plain-HTTP intranet hosts.

Names of holders and reservation owners arrive only for operators and the person concerned. Disabling a key
with upcoming reservations asks for confirmation and cancels them.

## Acceptance checks

Verify a new 20-slot locker, text search, narrow displays, keyboard navigation and local time conversion. Use two accounts to verify private holder information, competing bookings, cancellation and a late return. Confirm a stale return cannot affect a newer loan. Test offline refresh and retry after a failed mutation.

[Backend architecture and database constraints](https://github.com/angustino88/lab-mango/blob/claude/tender-wright-jiswij/core/labs/features/keys/docs/architecture.md)

## Physical locker layout

Open **Key Management → Locker** and select a cabinet. Every numbered position remains visible in the layout, regardless of search or filters in Keys. Selecting a position opens the same booking, assignment or custody controls as the key list. On mobile, use **Back to locker** to return to the cabinet.

The diagram assumes ascending, left-to-right slot numbering. A 20-slot locker initially shows four rails of five positions. Use the slots-per-row selector to match the cabinet, including two rails of ten. The setting belongs to this browser and locker. Wider rails scroll horizontally to preserve their physical order on phones.

A hanging key represents recorded presence. OUT and LATE indicate an open loan. A dash means there is no key assigned. The labels, counts and status lights reflect manual records from the API. They cannot confirm sensor state or unlock hardware.
