# Lab Mango pixel mascot

Lab Mango is the app's pixel mascot. The art is drawn by `scripts/pixel-art/mango/engine.mjs`;
`node scripts/pixel-art/mango/build.mjs` writes it to `mangoData.ts`, which loads in its own chunk the
first time a mango is shown.

## Where it belongs

LabMango is a work tool. The mascot is for the rare moments when the normal page cannot do its job,
not for everyday screens. Enterprise design systems (SAP Fiori, Carbon, Genesys Spark) keep
illustrations to places with room and a pause in the work, and use text-only empty states in tables
and small containers.

| Use it | Do not use it |
| --- | --- |
| 404, 403 and 500 pages, and "category not found" (`BuddyResultArt`) | Empty tables, lists, drawers and cards: use `<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />` |
| Offline and back-online banners (`PixelConnectionCard` in the banner action slot, from `OfflineNotification`) | Route and data loading: use `Spin` (a mascot that flashes on every navigation looks unserious) |
| Sign-in card: the closed door, then the badge opens it after Log In; sign-in failed (`PixelAuthArt`) | Inside forms, modals, tooltips or toasts (the Get Started guide below is the one exception) |
| Whole-page crash (`ErrorBoundary variant="page"`) | Fixed on screen (a corner companion): it competes with the work on every page |
| Workbook import, while checking and saving, and once saved (`import`, `imported`) | |
| The Get Started guide (`src/features/onboarding`, asked for by the product owner on 21 Dec 2026): Mango hosts each tour step (waves on the first, points at the spotlit control, looks on beside a plain card), cheers on the closing card, waves in the new-account welcome, and stands in Get started's overview while no tour runs | |
| | Next to serious content: incidents, finance, approvals |

At most one mango on screen at a time.

## How it moves

- Scenes act out the moment once and hold still. A scene with an intro (offline) repeats its loop
  twice (`maxLoops`) first.
- `repeat` keeps a scene looping while a long state lasts and is already moving on screen (the
  import, beside its progress bar). The scene's own machine shows activity, never a percentage.
- A scene that stands in for a wait stays up at least `SCENE_MIN_SHOW_MS` (`holdScene`), so a quick
  wait never flashes it past. With reduced motion there is no hold, because the still picture has
  nothing to finish.
- The import dialog preloads the art when it opens, so the scene is drawn as soon as the check starts.
- No card around a scene: it stands on the page background, and the floor fades out at both ends.
- Everything pauses in a background tab. With reduced motion, scenes show their final picture.
- The offline art waits 2 seconds, so short network blips pass without it. It lives inside the banner, never floating over the page.

## No setting

There is no switch. The mascot appears in so few places, each a moment that already interrupts the
work, that turning it off would not be worth a setting. Reduced motion is the only control: it
turns the scenes into still pictures.

## Kept for later

All 19 scenes stay in `mangoData.ts`, ready for a feature that has a real moment for them:
`booked`, `received`, `deviceOffline`, `alert`, `maintenance`, `keys`, `notify`,
`leaderboard`, `session`, `sleep`, `empty`, `loading`. `PixelEmpty` and `PixelLoader` also stay,
for full-page states with room (for example, a first-run screen), not for tables.

## The chat assistant has its own Mango

The chat panel and its launcher button do not use this pixel art. At about 60 px, next to the logo, it reads as noise,
so they use a smooth Mango drawn like the logo: `src/features/chat-widget/components/MangoCharacter.tsx`. One pose for
each thing the assistant does (`mangoMoment.ts` decides which), and one item for each header season
(`SEASON_ITEMS`; TypeScript asks for one when a season is added). With seasons off it wears nothing extra.
