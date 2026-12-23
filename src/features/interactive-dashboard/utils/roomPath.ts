import { toRoomSlug } from './stationMapper.ts';

interface NamedRoom {
  id: number;
  name: string;
}

/** `/dashboard/3d/12-data-hall-01`. The id decides; room names are not unique and the name is only there to read. */
export function roomPath({ id, name }: NamedRoom): string {
  return `/dashboard/3d/${id}-${toRoomSlug(name) || 'room'}`;
}

/**
 * The room a 3D dashboard address means, or -1.
 *
 * An exact id and name wins. Then the name alone, because links from before ids look like that (and a room may be
 * called "101"). Then the id alone, for a link made before the room was renamed.
 */
export function findRoomIndex(rooms: NamedRoom[], segment: string): number {
  const id = Number(/^(\d+)(?:-|$)/.exec(segment)?.[1] ?? NaN);
  const byId = rooms.findIndex((room) => room.id === id);
  if (byId !== -1 && roomPath(rooms[byId]).endsWith(`/${segment}`)) return byId;
  const byName = rooms.findIndex((room) => toRoomSlug(room.name) === segment);
  return byName !== -1 ? byName : byId;
}
