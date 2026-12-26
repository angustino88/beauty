import { useMemo } from 'react';
import type { LabsNamedReferenceRead } from '@/shared/api/generated/api';
import { DeviceTile } from '../connections/connectionIcons';
import { Schematic, type SchematicUnit, type SchematicWire } from '../connections/Schematic';

/** A unit line of a setup, with the id its connections use. */
export interface SchematicLine {
  id: number;
  name: string;
  detail?: string;
  quantity: number;
  isOptional: boolean;
  kind?: LabsNamedReferenceRead | null;
  category?: LabsNamedReferenceRead | null;
}
export interface SchematicLink { id: number; sourceId: number; targetId: number; type: { value: string; label: string }; isOptional: boolean }

/** A setup as a wiring diagram: every unit line, also those that nothing connects. */
export function SetupSchematic({ label, lines, links }: { label: string; lines: SchematicLine[]; links: SchematicLink[] }) {
  const units = useMemo(() => lines.map((line): SchematicUnit => ({
    id: line.id,
    code: line.name,
    detail: line.detail,
    tile: <DeviceTile kind={line.kind} category={line.category} />,
    badge: [line.quantity > 1 && `× ${line.quantity}`, line.isOptional && 'Optional'].filter(Boolean).join(' · ') || undefined,
  })), [lines]);
  const wires = useMemo(() => links.map((link): SchematicWire => ({
    id: link.id, source: { id: link.sourceId }, target: { id: link.targetId }, type: link.type, look: link.isOptional ? 'optional' : undefined,
  })), [links]);
  return <Schematic label={label} units={units} wires={wires} includeLoose />;
}
