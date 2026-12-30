import { boxFaces, iso, polygon, type BuildingPlan, type FloorPlan, type Vertex } from './floorLayout';
import { floorKey, roomLabel } from './siteFormat';
import type { SiteFloor, SiteRoom } from './types';

const SLAB = 0.35;
const ROOM_HEIGHT = 2.6;

const bounds = (plan: BuildingPlan, top: number, padding: number) => {
  const [left] = iso(0, plan.depth);
  const [right] = iso(plan.width, 0);
  const [, bottom] = iso(plan.width, plan.depth, -SLAB);
  return { x: left - padding, y: -top - padding, width: right - left + 2 * padding, height: bottom + top + 2 * padding };
};
const viewBox = (box: ReturnType<typeof bounds>) => `${box.x} ${box.y} ${box.width} ${box.height}`;

function Box({ faces, className }: { faces: ReturnType<typeof boxFaces>; className: string }) {
  return (
    <g className={className}>
      <polygon data-face="left" points={polygon(faces.left as Vertex[])} />
      <polygon data-face="right" points={polygon(faces.right as Vertex[])} />
      <polygon data-face="top" points={polygon(faces.top as Vertex[])} />
    </g>
  );
}

/** Furthest from the viewer first, so nearer boxes are drawn over them. */
const backToFront = (plan: FloorPlan) => [...plan.boxes].sort((a, b) => a.x + a.y - (b.x + b.y));

interface FloorPickerProps {
  plan: BuildingPlan;
  selected: SiteFloor;
  onSelect: (floor: SiteFloor) => void;
}

/** The whole building as a stack of slabs. The floor list beside it does the same for keyboard and screen reader. */
export function FloorPicker({ plan, selected, onSelect }: FloorPickerProps) {
  const numbered = plan.floors.filter(({ floor }) => floor.number !== null);
  const stack = numbered.length ? numbered : plan.floors;
  const gap = Math.max(ROOM_HEIGHT + 1.5, (plan.width + plan.depth) * 0.26);
  const box = bounds(plan, (stack.length - 1) * gap + ROOM_HEIGHT, 2);
  const labelSize = Math.max(box.width, box.height) / 24;
  return (
    <svg
      className="site-stack" aria-hidden="true"
      viewBox={`${box.x} ${box.y} ${box.width + labelSize * 7} ${box.height}`}
    >
      {[...stack].reverse().map((floorPlan, index) => {
        const { floor } = floorPlan;
        const z = index * gap;
        const [labelX, labelY] = iso(plan.width, 0, z);
        return (
          <g
            key={floorKey(floor)} className="site-stack-floor" data-level={floor.level.value}
            data-selected={floor === selected} onClick={() => onSelect(floor)}
          >
            <Box className="site-slab" faces={boxFaces(0, 0, plan.width, plan.depth, z - SLAB, SLAB)} />
            {backToFront(floorPlan).map((room) => (
              <g key={room.room.id} data-level={room.room.level.value}>
                <Box className="site-room-box" faces={boxFaces(room.x, room.y, room.width, room.depth, z, 1)} />
              </g>
            ))}
            <text x={labelX + labelSize * 0.6} y={labelY + labelSize * 0.35} fontSize={labelSize}>{floor.name}</text>
          </g>
        );
      })}
    </svg>
  );
}

interface FloorViewProps {
  plan: BuildingPlan;
  selected: SiteFloor;
  onOpen: (room: SiteRoom) => void;
}

/** The chosen floor, lifted out of the stack with its rooms named. */
export function FloorView({ plan, selected, onOpen }: FloorViewProps) {
  const floorPlan = plan.floors.find(({ floor }) => floor === selected);
  if (!floorPlan) return null;
  const box = bounds(plan, ROOM_HEIGHT, 2.5);
  const labelSize = Math.max(box.width / 62, box.height / 36);
  const boxes = backToFront(floorPlan);
  return (
    <svg
      key={floorKey(selected)} className="site-floor" viewBox={viewBox(box)} role="img"
      aria-label={`${selected.name}, schematic with ${selected.rooms.length} rooms`}
    >
      <Box className="site-slab" faces={boxFaces(0, 0, plan.width, plan.depth, -SLAB, SLAB)} />
      {boxes.map((roomBox) => (
        <g
          key={roomBox.room.id} className="site-floor-room" data-level={roomBox.room.level.value}
          data-assumed={roomBox.isAssumed} onClick={() => onOpen(roomBox.room)}
        >
          <title>{`Open ${roomLabel(roomBox.room)}`}</title>
          <Box className="site-room-box" faces={boxFaces(roomBox.x, roomBox.y, roomBox.width, roomBox.depth, 0, ROOM_HEIGHT)} />
        </g>
      ))}
      {/* Names last, so a room in front never covers one behind it. */}
      {boxes.map(({ room, x, y, width, depth }) => {
        const [cx, cy] = iso(x + width / 2, y + depth / 2, ROOM_HEIGHT);
        const fits = Math.max(5, Math.floor(((width + depth) * 0.8) / (labelSize * 0.55)));
        return (
          <text key={room.id} className="site-room-name" x={cx} y={cy + labelSize * 0.35} fontSize={labelSize}>
            {roomLabel(room).length > fits ? `${roomLabel(room).slice(0, fits - 1)}…` : roomLabel(room)}
          </text>
        );
      })}
    </svg>
  );
}
