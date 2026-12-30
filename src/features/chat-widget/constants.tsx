import React from 'react';
import {
  CalendarDays, CalendarPlus, CalendarX2, ClipboardCheck, FileText, Gauge, Microscope, Monitor,
} from 'lucide-react';
import type { LabsPermission } from '@/features/auth/permissions';
import { LogoutOutlined, MenuOutlined, PieChartOutlined } from '@/shared/icons';

export interface SlashCommand {
  command: string;
  label: string;
  description: string;
  icon: React.ReactNode;
}

export interface QuickAction {
  label: string;
  /** Sent as the person's message. */
  prompt: string;
  icon: React.ReactNode;
  /** Only for people who hold this permission: the assistant refuses the others. */
  requires?: LabsPermission;
}

export const SLASH_COMMANDS: SlashCommand[] = [
  {
    command: '/menu',
    label: 'Start over',
    description: 'Start a new conversation and show what I can do',
    icon: <MenuOutlined />,
  },
  {
    command: '/usage',
    label: 'Usage today',
    description: 'How much of the assistant you have used today',
    icon: <PieChartOutlined />,
  },
  {
    command: '/exit',
    label: 'End chat',
    description: 'End this chat and close the window',
    icon: <LogoutOutlined />,
  },
];

const ICON = { size: 16, 'aria-hidden': true } as const;

/** What the assistant can do, as conversation starters. It asks for whatever is missing, such as the bench or the time. */
export const QUICK_ACTIONS: readonly QuickAction[] = [
  { label: 'Book a bench', prompt: 'I want to book a bench', icon: <CalendarPlus {...ICON} /> },
  { label: 'My bookings', prompt: 'Show my upcoming bookings', icon: <CalendarDays {...ICON} /> },
  { label: 'Change or cancel', prompt: 'I want to change or cancel a booking', icon: <CalendarX2 {...ICON} /> },
  { label: 'Bench status', prompt: 'I want to check the status of a bench', icon: <Monitor {...ICON} /> },
  { label: 'How busy is it?', prompt: 'How busy is the lab right now?', icon: <Gauge {...ICON} /> },
  { label: 'Lab rules', prompt: 'Which lab rules and policies can you tell me about?', icon: <FileText {...ICON} /> },
  { label: 'Find equipment', prompt: 'I want to find equipment', icon: <Microscope {...ICON} />, requires: 'lab_operations.manage' },
  { label: 'Check a setup', prompt: 'I want to check a bench setup template', icon: <ClipboardCheck {...ICON} />, requires: 'lab_operations.manage' },
];

/** The buttons under a booking, change or cancellation the assistant proposes. Nothing is saved until Confirm. */
export const CONFIRM_CHOICE = 'Confirm';
const CONFIRMATION_CHOICES = [CONFIRM_CHOICE, 'Change details', 'Discard'];

export const isConfirmation = (choices: readonly string[]): boolean =>
  choices.length === CONFIRMATION_CHOICES.length && CONFIRMATION_CHOICES.every((choice) => choices.includes(choice));

/** The assistant reads no further than this. */
export const MAX_MESSAGE_CHARS = 2000;
