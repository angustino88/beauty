# Key management and booking at /keys

## User journey

Use Key Management under Booking. Keep bench reservations separate. Open on a searchable list beside the selected key and its schedule. Operators can create a locker, specify its location and adjust the default 20 slots. Select an unassigned slot, verify the physical key and register a unique code, category and name. A key retains its home slot while absent.

Users select a locker, search by slot, name or code, and select a key to review its availability timeline. Display the current loan deadline and busy intervals before the time picker. Show local dates and times and send offset-aware timestamps. Confirm immediately on successful save. My bookings spans lockers and opens the corresponding slot. Display the operator-only activity tab with time, action, slot, holder and recorder.

## Display logic

| Condition in priority order | Label | Action |
|---|---|---|
| No key assigned | Unassigned | Operator assigns a present key |
| Disabled | Disabled | Operator enables an idle key |
| Open loan at or past due time | Overdue | Operator verifies return |
| Open loan before deadline | Checked out | Reserve after expected return |
| Active booking | Reserved | Verify the holder before collection. After an early return, keep the interval reserved |
| Otherwise | Available | Reserve or record an operator walk-in |

An early return leaves the original time range protected against overlap. Expiring a booking never closes a physical loan. Show labels alongside colors. Keep slot numbers visible and make each key reachable from the keyboard.

## Data flow and privacy

Use the shared RTK Query client for GET and POST /api/labs/keys. Poll the overview every 20 seconds and refresh it after mutations. Disable submission while saving. Surface server validation and refresh after conflict. Preserve manual mode wording because physical changes require human confirmation. Card and face authentication happen on the locker.

The server filters names and history and checks all mutations. No approval queue or bench API calls are required. Every mutation carries a request UUID. The server validates slot, booking and loan IDs on the current database state.

## Acceptance checks

Verify a new 20-slot locker, text search, narrow displays, keyboard navigation and local time conversion. Use two accounts to verify private holder information, competing bookings, cancellation and a late return. Confirm a stale return cannot affect a newer loan. Test offline refresh and retry after a failed mutation.

[Backend architecture and database constraints](https://github.com/angustino88/lab-mango/blob/feature/key-management-booking/core/labs/features/keys/docs/architecture.md)

## Physical locker layout

Open **Key Management → Locker** and select a cabinet. Every numbered position remains visible in the layout, regardless of search or filters in Keys. Selecting a position opens the same booking, assignment or custody controls as the key list. On mobile, use **Back to locker** to return to the cabinet.

The diagram assumes ascending, left-to-right slot numbering. A 20-slot locker initially shows four rails of five positions. Use the slots-per-row selector to match the cabinet, including two rails of ten. The setting belongs to this browser and locker. Wider rails scroll horizontally to preserve their physical order on phones.

A hanging key represents recorded presence. OUT and LATE indicate an open loan. A dash means there is no key assigned. The labels, counts and status lights reflect manual records from the API. They cannot confirm sensor state or unlock hardware.
