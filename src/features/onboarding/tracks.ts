import type { LabsPermission } from '../auth/permissions.ts';

/**
 * The Get Started guide: tracks of short modules, each a few spotlight steps on real pages.
 *
 * A track opens by permission, never by role name, so a custom role or a later permission change picks the right
 * guide with no code change. The backend keeps the same mapping (`core/users/features/onboarding/queries.py`
 * `TRACK_REQUIREMENTS`) and stores progress by the track and module keys below, so keep the keys stable: rename a
 * key only together with a new track version (`member_v2`), which people then see as new.
 *
 * To add a feature to the guide, follow `docs/get-started-guide.md`.
 */

export type TrackKey = 'member_v1' | 'coord_v1' | 'finance_v1' | 'admin_v1';

export interface TourStep {
  /** Unique inside its module. */
  id: string;
  /** Route to open first; the step waits there until its target renders. Omit to stay on the current page. */
  path?: string;
  /** `data-tour` value to spotlight. Omit (or when it never renders) to show the step as a centred card. */
  target?: string;
  title: string;
  body: string;
  /** What changes on a phone, where the sidebar is replaced by the bottom dock. */
  phone?: { target?: string; title?: string; body?: string };
}

/** Icon names drawn by `components/icons.tsx` (kept as names so this file stays free of React). */
export type GuideIcon =
  | 'compass' | 'dashboard' | 'calendar' | 'help' | 'approve' | 'spaces' | 'equipment' | 'monitor' | 'chart'
  | 'tickets' | 'finance' | 'admin' | 'member' | 'coordinator';

export interface GuideModule {
  /** Stable key stored on the server as a finished step. Lowercase letters, digits and hyphens. */
  id: string;
  icon: GuideIcon;
  title: string;
  summary: string;
  /** Where the module starts, shown on its card. */
  pageLabel: string;
  minutes: number;
  steps: TourStep[];
}

export interface GuideTrack {
  key: TrackKey;
  icon: GuideIcon;
  /** Who the track is for, shown above its title. */
  audience: string;
  title: string;
  description: string;
  /** Any one of these opens the track. Keep in step with lab-mango `TRACK_REQUIREMENTS`, which refuses to save
   * progress on a track the person's permissions don't open. */
  requires: readonly LabsPermission[];
  /** The member track ends with a short lab rules check. */
  hasRulesCheck: boolean;
  modules: GuideModule[];
}

/** Lab rules shown in the rules check. Each one is enforced by the backend's booking policy. */
export const LAB_RULES: readonly string[] = [
  'A booking longer than 4 hours waits for a coordinator to approve it.',
  'Check in on the bench PC within 10 minutes of your booking start, using your booking code, or the booking lapses.',
  'Cancel a booking you no longer need, so someone else can take the bench.',
  'Report a broken bench or instrument in the service desk, so it can be fixed and marked out of service.',
];

const member: GuideTrack = {
  key: 'member_v1',
  icon: 'member',
  audience: 'Lab members',
  title: 'Lab member guide',
  description: 'Find your way around, read bench status, book a bench and ask for help.',
  requires: ['dashboard.read'],
  hasRulesCheck: true,
  modules: [
    {
      id: 'workspace',
      icon: 'compass',
      title: 'Find your way around',
      summary: 'The sidebar, page search, alerts, help and the light or dark theme.',
      pageLabel: 'Any page',
      minutes: 1,
      steps: [
        { id: 'nav', path: '/dashboard', target: 'nav-main', title: 'Every page lives in the sidebar', body: 'Pages are grouped by what you do: your workspace, bookings, inventory and support. Pin a page you use often to keep it on top.', phone: { target: 'dock-menu', title: 'Every page lives in Menu', body: 'Menu at the bottom opens all pages, grouped by what you do. Home and Bookings are one tap away.' } },
        { id: 'search', target: 'nav-search', title: 'Jump to any page', body: 'Search for a page by name. Ctrl K (⌘K on a Mac) opens it from anywhere.', phone: { target: 'dock-search', body: 'Tap Jump and type the name of the page you want.' } },
        { id: 'bell', target: 'header-notifications', title: 'Alerts and reminders', body: 'Booking reminders and other notices arrive here, with a count of what you have not read yet.' },
        { id: 'support', target: 'header-support', title: 'Ask for help or share feedback', body: 'Send feedback or report a problem from any page.' },
        { id: 'theme', target: 'header-theme', title: 'Light or dark', body: 'Switch the theme here. Your choice follows you to every open tab.' },
        { id: 'guide', target: 'header-guide', title: 'Come back to this guide', body: 'Open Get started again, or ask for a short guide of the page you are on.' },
      ],
    },
    {
      id: 'dashboard',
      icon: 'dashboard',
      title: 'Read live bench status',
      summary: 'What the status colours mean, starring benches, and opening a bench to book it.',
      pageLabel: 'Dashboard',
      minutes: 1,
      steps: [
        { id: 'summary', path: '/dashboard', target: 'dashboard-summary', title: 'Bench status at a glance', body: 'Free benches show in green and active ones in red. Inactive, maintenance and offline have their own colours. Click a chip to show only those benches.' },
        { id: 'up-next', target: 'dashboard-up-next', title: 'Up next for you', body: 'Your coming bookings and your slot alerts. Click a tile to open it.' },
        { id: 'benches', target: 'dashboard-benches', title: 'Every bench, live', body: 'Star a bench to keep it near the top. Click a row to see its hardware and book it straight away.' },
        { id: '3d', target: 'nav:/dashboard/3d', title: 'The lab in 3D', body: 'The 3D dashboard shows the same benches on a floor plan, rack by rack. Its own button brings you back here.', phone: { target: 'dock-menu', body: 'Open Menu and choose 3D dashboard to see the same benches on a floor plan, rack by rack.' } },
      ],
    },
    {
      id: 'booking',
      icon: 'calendar',
      title: 'Book a bench',
      summary: 'The booking calendar, your bookings, booking codes and slot alerts.',
      pageLabel: 'Booking calendar',
      minutes: 1,
      steps: [
        { id: 'calendar-actions', path: '/booking-calendar', target: 'page-actions', title: 'Pick benches, then book', body: 'Choose the benches you care about, then use New booking. You can also drag across free time on the calendar.' },
        { id: 'calendar', target: 'booking-calendar-grid', title: 'Who has which bench, and when', body: 'Your bookings stand out from other people\'s. Click a booking to see it, move it or cancel it.' },
        { id: 'rules', title: 'Two booking rules to know', body: 'A booking longer than 4 hours waits for a coordinator to approve it. Check in on the bench PC within 10 minutes of the start, with your booking code.' },
        { id: 'my-bookings', path: '/my-bookings', target: 'my-bookings-table', title: 'Your bookings in one list', body: 'Each booking shows its code, status and time. Use the buttons at the end of a row to change it.' },
        { id: 'slot-alerts', target: 'my-bookings-slot-alerts', title: 'Wait for a busy bench', body: 'Slot alerts tell you when a bench you want frees up.' },
      ],
    },
    {
      id: 'help',
      icon: 'help',
      title: 'Your usage and getting help',
      summary: 'The leaderboard, and reporting a fault in the service desk.',
      pageLabel: 'Leaderboard',
      minutes: 1,
      steps: [
        { id: 'leaderboard', path: '/leaderboard', target: 'page-header', title: 'Who uses the lab most', body: 'Usage by person and by lab, for the period you pick.' },
        { id: 'service-desk', path: '/service-desk', target: 'page-actions', title: 'Report a fault or ask for something', body: 'Open a ticket for a broken bench, a faulty instrument or a lab request, and follow it here.' },
      ],
    },
  ],
};

const coordinator: GuideTrack = {
  key: 'coord_v1',
  icon: 'coordinator',
  audience: 'Lab coordinators',
  title: 'Lab coordinator guide',
  description: 'Approve bookings, keep spaces and equipment in order, watch the lab and handle tickets.',
  requires: ['lab_operations.manage'],
  hasRulesCheck: false,
  modules: [
    {
      id: 'approvals',
      icon: 'approve',
      title: 'Approve bookings',
      summary: 'Long bookings that wait for you, and who may decide them.',
      pageLabel: 'My bookings',
      minutes: 1,
      steps: [
        { id: 'queue', path: '/my-bookings', target: 'my-bookings-table', title: 'Bookings waiting for you', body: 'Turn on the switch in the Creator column header to see everyone\'s bookings. Bookings waiting for a decision have approve and reject buttons at the end of the row.' },
        { id: 'duties', title: 'Someone else decides your own', body: 'You can\'t approve or reject your own booking. Another coordinator or an administrator decides it.' },
      ],
    },
    {
      id: 'spaces',
      icon: 'spaces',
      title: 'Rooms, stations and benches',
      summary: 'How spaces nest, mapping benches to equipment, and downtime.',
      pageLabel: 'Mapping',
      minutes: 1,
      steps: [
        { id: 'mapping', path: '/spaces/mapping', target: 'page-header', title: 'Room, station, bench', body: 'Benches sit in stations and stations in rooms. Mapping shows which benches still need equipment.' },
        { id: 'downtime', path: '/spaces/bench', target: 'page-header', title: 'Downtime travels down', body: 'Downtime on a room or a station also blocks bookings on the benches inside it. Open a row to change its lifecycle or plan downtime.' },
      ],
    },
    {
      id: 'bench-setups',
      icon: 'spaces',
      title: 'Setup templates and connections',
      summary: 'What a bench needs, and what is connected to what.',
      pageLabel: 'Setup templates',
      minutes: 1,
      steps: [
        { id: 'setups', path: '/spaces/bench-setups', target: 'page-header', title: 'What a kind of bench needs', body: 'A template lists units, such as a PC, a debugger and a power supply, and how they are connected. Choose one on a bench to see what is missing there.' },
        { id: 'connections', path: '/spaces/bench', target: 'page-header', title: 'What is connected to what', body: 'Open a bench, go to Connections and select Add connection. Choose the unit that feeds, drives or sends, the unit it goes to, and the type. Moving a unit to another place ends its connections.' },
      ],
    },
    {
      id: 'equipment',
      icon: 'equipment',
      title: 'Equipment and licenses',
      summary: 'One inventory pattern for every category, lending and returns, and license expiry.',
      pageLabel: 'Computing',
      minutes: 1,
      steps: [
        { id: 'inventory', path: '/lab-equipment/computing', target: 'page-header', title: 'Every category works the same way', body: 'Each equipment category has the same table, details and actions, so what you learn here works everywhere.' },
        { id: 'actions', target: 'page-actions', title: 'Search, add and expand', body: 'Filter the table, choose its columns, open it full screen or add an item. Open a row for an item\'s details and actions.' },
        { id: 'licenses', path: '/lab-equipment/license', target: 'page-header', title: 'Licenses and their expiry', body: 'Licenses that expire soon show up here and in your alerts.' },
      ],
    },
    {
      id: 'software',
      icon: 'equipment',
      title: 'Install software on lab computers',
      summary: 'Install, update or remove software on many computers without going to them.',
      pageLabel: 'Software',
      minutes: 1,
      steps: [
        { id: 'overview', path: '/software', target: 'page-header', title: 'Where the lab stands', body: 'See how much software is up to date, what is being installed, and what needs somebody.' },
        { id: 'computer', path: '/software/catalog', target: 'page-header', title: 'What, where and when', body: 'Tick the software and choose Deploy, then tick the computers. Each one shows the version it has and the one it gets. Start deployment does the rest.' },
        { id: 'booking', title: 'A booking comes first', body: 'On a computer that someone has booked, the change waits until the booking ends, unless you give a reason to go ahead. A computer that is switched off gets it when it is back.' },
        { id: 'jobs', path: '/software/deployments', target: 'page-header', title: 'Every deployment in one list', body: 'Open one to see each computer, what the installer wrote, and to try again what failed.' },
        { id: 'updates', path: '/software/updates', target: 'page-header', title: 'Updates without asking', body: 'Keep a program at the newest or at one version. New versions can go to a few test computers first, and you see which computers are done.' },
      ],
    },
    {
      id: 'monitoring',
      icon: 'monitor',
      title: 'Watch the lab',
      summary: 'Sensors and gateways, and what the bench agents report.',
      pageLabel: 'Sensors & gateways',
      minutes: 1,
      steps: [
        { id: 'telemetry', path: '/telemetry/devices', target: 'page-header', title: 'Sensors and gateways', body: 'Converters, meters and probes, where they are installed, and the gateway PCs that read them.' },
        { id: 'live', path: '/lab-monitoring', target: 'page-header', title: 'What the bench agents report', body: 'The agent on each computing unit reports devices plugged in, missing, or not yet matched to inventory.' },
      ],
    },
    {
      id: 'insights',
      icon: 'chart',
      title: 'Usage and maintenance',
      summary: 'How benches and equipment are used, and service records that are due.',
      pageLabel: 'Lab analytics',
      minutes: 1,
      steps: [
        { id: 'analytics', path: '/lab-analytics', target: 'page-header', title: 'How the lab is used', body: 'How benches and equipment are used over time.' },
        { id: 'maintenance', path: '/maintenance', target: 'page-header', title: 'Service and calibration', body: 'Calibrations, inspections, maintenance and safety tests: what is late, what is coming up and what is done.' },
      ],
    },
    {
      id: 'tickets',
      icon: 'tickets',
      title: 'Handle tickets',
      summary: 'Triage the queue and log the time you spend.',
      pageLabel: 'Service desk',
      minutes: 1,
      steps: [
        { id: 'queue', path: '/service-desk', target: 'page-header', title: 'The ticket queue', body: 'Filter the queue, assign tickets and move them along. Members see only their own requests.' },
        { id: 'work-logs', target: 'page-actions', title: 'Log your support time', body: 'Work logs record the time you spend on tickets.' },
      ],
    },
  ],
};

const finance: GuideTrack = {
  key: 'finance_v1',
  icon: 'finance',
  audience: 'Lab finance',
  title: 'Lab finance guide',
  description: 'Expenses and the finance report.',
  requires: ['finance.manage'],
  hasRulesCheck: false,
  modules: [
    {
      id: 'finance',
      icon: 'finance',
      title: 'Expenses and reports',
      summary: 'Record spending and read the finance report.',
      pageLabel: 'Expenses',
      minutes: 1,
      steps: [
        { id: 'expenses', path: '/expenses', target: 'page-header', title: 'Lab expenses', body: 'Record lab costs such as licences, service contracts and repairs, and keep ahead of recurring ones.' },
        { id: 'report', path: '/finance-report', target: 'page-header', title: 'Finance report', body: 'Cash flow, commitments and where the lab\'s money goes.' },
      ],
    },
  ],
};

const admin: GuideTrack = {
  key: 'admin_v1',
  icon: 'admin',
  audience: 'Lab administrators',
  title: 'Lab administrator guide',
  description: 'Importing the lab workbook, approving device profiles and giving the chat assistant its documents.',
  requires: ['workbook.import'],
  hasRulesCheck: false,
  modules: [
    {
      id: 'admin',
      icon: 'admin',
      title: 'Lab data and device profiles',
      summary: 'Import the lab data workbook and approve new device profiles.',
      pageLabel: 'Mapping',
      minutes: 1,
      steps: [
        { id: 'import', path: '/spaces/mapping', target: 'workbook-import', title: 'Import the lab workbook', body: 'Bring rooms, stations, benches, equipment and connections in from the lab data workbook. You see every change before it is applied.' },
        { id: 'profiles', path: '/telemetry/profiles', target: 'page-header', title: 'Approve device profiles', body: 'A profile says how to read a sensor model. Approve one after a bench test confirms it; until then sensors can\'t use it.' },
      ],
    },
    {
      id: 'assistant-documents',
      icon: 'help',
      title: 'Teach the chat assistant the lab rules',
      summary: 'Upload the policies and procedures the assistant answers questions from.',
      pageLabel: 'Assistant documents',
      minutes: 1,
      steps: [
        { id: 'list', path: '/assistant-documents', target: 'page-header', title: 'What the assistant has read', body: 'The assistant answers questions about lab rules only from these documents, and names the one it used.' },
        { id: 'upload', target: 'page-actions', title: 'Upload a policy', body: 'Add Word, PDF, Markdown or text files. Everyone who uses the assistant can ask about them, so leave out anything confidential.' },
      ],
    },
    {
      id: 'assistant-usage',
      icon: 'chart',
      title: 'Watch what the chat assistant costs',
      summary: 'See the tokens, the estimated cost and who uses the assistant most.',
      pageLabel: 'Assistant usage',
      minutes: 1,
      steps: [
        { id: 'period', path: '/assistant-usage', target: 'page-actions', title: 'Pick a period', body: 'Everything on the page follows it. Days start at 00:00 UTC.' },
        { id: 'totals', target: 'assistant-usage-totals', title: 'Tokens and cost', body: 'The model charges per token. The cost is an estimate; the provider\'s bill is the real one.' },
      ],
    },
  ],
};

export const GUIDE_TRACKS: readonly GuideTrack[] = [member, coordinator, finance, admin];

/** Tracks the user's permissions open, in guide order. */
export function tracksFor(can: (permission: LabsPermission) => boolean): GuideTrack[] {
  return GUIDE_TRACKS.filter((track) => track.requires.some(can));
}

export function findTrack(key: string): GuideTrack | undefined {
  return GUIDE_TRACKS.find((track) => track.key === key);
}

export function findModule(track: GuideTrack, moduleId: string): GuideModule | undefined {
  return track.modules.find((module) => module.id === moduleId);
}

/** Total minutes of a track, as shown on its card. */
export function trackMinutes(track: GuideTrack): number {
  return track.modules.reduce((total, module) => total + module.minutes, 0);
}

/** The first module of `tracks` with a step on `pathname`, for "Guide me on this page". */
export function moduleForPath(
  tracks: readonly GuideTrack[],
  pathname: string,
): { track: GuideTrack; module: GuideModule; stepIndex: number } | null {
  for (const track of tracks) {
    for (const module of track.modules) {
      let current: string | undefined;
      for (let index = 0; index < module.steps.length; index += 1) {
        current = module.steps[index].path ?? current;
        if (current === pathname) return { track, module, stepIndex: index };
      }
    }
  }
  return null;
}
