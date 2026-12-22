# Adding a feature to the Get Started guide

The guide lives in `src/features/onboarding`. Its content is one file, `tracks.ts`: tracks (one per kind of
user) hold parts ("modules"), and each part is a few spotlight steps on real pages. The rest (the Get started page,
the tour, the header menu, the welcome, saving progress) reads that file, so adding a feature to the guide is
almost always: mark the control, add a step or a part, run the tests.

This page is for people and for AI coding agents. Follow it in order.

## 1. Decide where it goes

| The feature is | Do this |
|---|---|
| A new control on a page the guide already visits | Add a step to that page's part. |
| A new page, or a workflow worth a minute on its own | Add a part to the track whose users can open it. |
| For a kind of user with no track yet | Add a track (section 5). This needs a backend change too. |

Pick the track by **who can use the feature**, from the permission the page or action needs
(`src/components/layout/navigation.ts` `requires`, or the `useCan` check around the control). A part must only show
pages that everyone on its track can open. The same mapping is in lab-mango
`core/users/features/onboarding/queries.py` `TRACK_REQUIREMENTS`; change both together:

| Track | Opened by | For |
|---|---|---|
| `member_v1` | `dashboard.read` | everyone who books benches |
| `coord_v1` | `lab_operations.manage` | lab coordinators |
| `finance_v1` | `finance.manage` | lab finance |
| `admin_v1` | `workbook.import` | lab administrators |

## 2. Mark the control

Steps find controls by `data-tour`, never by class names or text.

- Every page already has two anchors from `PageHeader`: `page-header` (title) and `page-actions` (the buttons on the
  right). Use them when the page header is what you want to show.
- Every sidebar link has `nav:<path>`, for example `nav:/booking-calendar`.
- For anything else, add a name that says what it is, written `area-thing` in lowercase:
  ```tsx
  <Button data-tour="maintenance-plan-button">Plan a service</Button>
  ```
  A component that drops unknown props (most of ours) gets a wrapper with no box of its own; the tour measures its
  children:
  ```tsx
  <div className="tw:contents" data-tour="maintenance-due-table">
    <MaintenanceTable … />
  </div>
  ```

## 3. Write the step or part

In `tracks.ts`, inside the right track:

```ts
{
  id: 'maintenance',            // stable key, saved on the server as "finished": never rename it
  icon: 'chart',                // one of GuideIcon; add a new one in components/icons.tsx if needed
  title: 'Plan a service',      // what the person will be able to do, sentence case
  summary: 'Book a service or calibration and see what is overdue.',
  pageLabel: 'Maintenance',     // where the part starts, as the sidebar names it
  minutes: 1,
  steps: [
    { id: 'due', path: '/maintenance', target: 'maintenance-due-table',
      title: 'What is due', body: 'Equipment whose service or calibration is due or late shows here first.' },
    { id: 'plan', target: 'maintenance-plan-button',
      title: 'Plan a service', body: 'Pick the equipment, the kind of service and a date.' },
  ],
},
```

- The first step of a part needs a `path`. Later steps on the same page leave it out; a step on another page sets
  its own `path`, and the tour opens it.
- Phones have no sidebar. A step that points at it needs a `phone` variant (`{ target, title, body }`) that
  points at the bottom dock (`dock-menu`, `dock-search`) and reads accordingly.
- A step with no `target` shows as a centred card. Use that for a rule or an idea, not to avoid adding an anchor.
- Keep a part to 2 to 6 steps and about a minute. Split a longer workflow into two parts.
- Write like the rest of the app (`docs/design-system.md`): sentence case, plain words, what the person does and
  why, one or two short sentences. Don't promise behaviour you haven't checked in the code or the backend; a rule
  (a time limit, who approves) must match the backend's policy.
- Rules shown in the member track's rules check are in `LAB_RULES`.

## 4. Check it

```bash
npm test          # includes src/features/onboarding/*.test.ts
npm run typecheck
npm run lint
```

`anchors.test.ts` fails when a step points at a `data-tour` that no source file has, or opens a page that is not in
the navigation, so a renamed or removed anchor is caught before merge. `tour.test.ts` checks that ids are unique and
valid. Then walk the part once in the app, in light and dark mode: open **Get started** (compass button in the
header) and press **Start** on the part.

## 5. Changing what people already finished

Progress is saved per person and per track on the server (`GET /api/users/me/onboarding`, lab-mango
`core/users/features/onboarding`), as the list of finished part ids.

- **Adding a part** to a track: people who finished the track see the new part as not done, and the track as not
  finished until they do it. That is usually what you want for a new feature.
- **Changing a part's text or steps**: keep its `id`. Finished stays finished.
- **Removing a part**: delete it; its saved id is ignored.
- **Renaming an `id`**: don't. It reads as a new, unfinished part for everyone.
- **Rewriting a whole track** so everyone should take it again: add a new key (`member_v2`) and retire the old one.
  That needs the backend too: the key in `UserOnboardingTrack.TrackKey`, the `users_onboarding_valid_track_key`
  check (a migration), and `TRACK_REQUIREMENTS` in `queries.py`.
- **A new track** (a new kind of user): add it to `GUIDE_TRACKS` and `TrackKey` here, and the same three backend
  places, with the permission that opens it.

## Checklist for a pull request

- [ ] The control has a `data-tour` (or the step uses `page-header`, `page-actions` or `nav:<path>`).
- [ ] The step or part is in the track whose permission opens the page.
- [ ] No existing `id` was renamed.
- [ ] `npm test`, `npm run typecheck` and `npm run lint` pass.
- [ ] The part was walked once in the app.
