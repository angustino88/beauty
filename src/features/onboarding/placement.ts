/** Where the tour card goes next to a spotlit element. Pure, so it is tested without a browser. */

export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface Viewport {
  width: number;
  height: number;
}

const GAP = 12;
const MARGIN = 12;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));

/** The spotlight hole: the target padded a little and kept inside the viewport. */
export function spotlightBox(target: Box, viewport: Viewport, padding = 6): Box {
  const top = Math.max(target.top - padding, 4);
  const left = Math.max(target.left - padding, 4);
  const bottom = Math.min(target.top + target.height + padding, viewport.height - 4);
  const right = Math.min(target.left + target.width + padding, viewport.width - 4);
  return { top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

/** Below the target when it fits, else above, else beside it, else pinned to the bottom of the screen. */
/** Which side of the spotlight the card sits on, so its pointer can face the control; `none` has no pointer. */
export type CardSide = 'top' | 'bottom' | 'left' | 'right' | 'none';

export interface CardPlacement {
  top: number;
  left: number;
  side: CardSide;
}

export function cardPosition(hole: Box | null, card: { width: number; height: number }, viewport: Viewport): CardPlacement {
  const centredLeft = clamp((viewport.width - card.width) / 2, MARGIN, viewport.width - card.width - MARGIN);
  if (!hole) return { top: clamp((viewport.height - card.height) / 2, MARGIN, viewport.height - card.height - MARGIN), left: centredLeft, side: 'none' };
  // Narrow screens: a sheet along the bottom, moved off the spotlit control when that is down there too.
  if (viewport.width < 768) {
    const sheet = viewport.height - card.height - MARGIN;
    if (hole.top + hole.height + GAP <= sheet) return { top: sheet, left: centredLeft, side: 'none' };
    const over = hole.top - GAP - card.height;
    return over >= MARGIN ? { top: over, left: centredLeft, side: 'top' } : { top: MARGIN, left: centredLeft, side: 'none' };
  }

  const alignedLeft = clamp(hole.left + hole.width / 2 - card.width / 2, MARGIN, viewport.width - card.width - MARGIN);
  const below = hole.top + hole.height + GAP;
  if (below + card.height <= viewport.height - MARGIN) return { top: below, left: alignedLeft, side: 'bottom' };
  const above = hole.top - GAP - card.height;
  if (above >= MARGIN) return { top: above, left: alignedLeft, side: 'top' };

  const besideTop = clamp(hole.top, MARGIN, viewport.height - card.height - MARGIN);
  const right = hole.left + hole.width + GAP;
  if (right + card.width <= viewport.width - MARGIN) return { top: besideTop, left: right, side: 'right' };
  const left = hole.left - GAP - card.width;
  if (left >= MARGIN) return { top: besideTop, left, side: 'left' };

  return { top: viewport.height - card.height - MARGIN, left: viewport.width - card.width - MARGIN, side: 'none' };
}

/** A box that shows at least partly on screen and has a size. */
export function isOnScreen(box: Box | null, viewport: Viewport): box is Box {
  return Boolean(
    box &&
      box.width > 0 &&
      box.height > 0 &&
      box.left < viewport.width &&
      box.top < viewport.height &&
      box.left + box.width > 0 &&
      box.top + box.height > 0,
  );
}

/**
 * Where the card's pointer sits along the card's edge (px from its top or left), facing the spotlight's centre and
 * kept clear of the card's rounded corners.
 */
export function pointerOffset(placement: CardPlacement, hole: Box | null, card: { width: number; height: number }): number | null {
  if (!hole || placement.side === 'none') return null;
  const inset = 20;
  if (placement.side === 'top' || placement.side === 'bottom') {
    return clamp(hole.left + hole.width / 2 - placement.left, inset, card.width - inset);
  }
  return clamp(hole.top + Math.min(hole.height / 2, 24) - placement.top, inset, card.height - inset);
}
