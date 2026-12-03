/**
 * Where the card sits, so it never covers the page's own controls: buttons and fields, a cookie banner, a chat
 * bubble, a "verify you are human" check. Pure: the content script supplies a probe that reports which of the page's
 * controls a rectangle would cover, and this picks the first spot that covers none.
 *
 * Spots, in order: the bottom-right corner, the bottom-left corner, the bottom-left of the page's main column (the
 * widest content column, when it does not start at the screen's edge), the bottom centre; then each of them lifted
 * just above what sits under it. With no free spot it answers the bottom centre and says it covers something: the
 * content script then shows the small pill, placed by the same rules.
 */

export type Rect = { left: number; top: number; width: number; height: number };

export type Viewport = { width: number; height: number };

export type Side = 'right' | 'left' | 'column' | 'centre' | 'full';

/** `left` is the card's left edge on screen (for `right` too, so a caller can draw it anywhere). */
export type Placement = { side: Side; left: number; bottom: number; covers: boolean };

/** The page's own controls a rectangle would cover. */
export type Probe = (rect: Rect) => Rect[];

export type PlacementOptions = {
  /** The left edge of the page's main content column, when the content script found one. */
  columnLeft?: number | null;
};

const EDGE = 16;
const NARROW_EDGE = 8;
const GAP = 12;
/** At or below this width the card spans the screen (see styles.ts). */
export const NARROW_MAX = 480;

/** The left edge of a spot, or null when the spot does not exist on this screen. */
function leftOf(viewport: Viewport, width: number, side: Side, options: PlacementOptions): number | null {
  switch (side) {
    case 'full':
      return NARROW_EDGE;
    case 'right':
      return viewport.width - EDGE - width;
    case 'left':
      return EDGE;
    case 'centre':
      return Math.round((viewport.width - width) / 2);
    case 'column': {
      const column = options.columnLeft;
      if (typeof column !== 'number' || !Number.isFinite(column)) return null;
      const left = Math.round(column + EDGE);
      // A column at the screen's edge is the left corner, and one too far right leaves no room.
      if (left <= EDGE * 2 || left + width > viewport.width - EDGE) return null;
      return left;
    }
  }
}

export function cardRect(viewport: Viewport, size: { width: number; height: number }, side: Side, bottom: number, options: PlacementOptions = {}): Rect {
  const width = side === 'full' ? viewport.width - 2 * NARROW_EDGE : Math.min(size.width, viewport.width - 2 * EDGE);
  const left = leftOf(viewport, width, side, options) ?? EDGE;
  return { left, top: viewport.height - bottom - size.height, width, height: size.height };
}

const area = (rect: Rect): number => Math.max(0, rect.width) * Math.max(0, rect.height);

function overlap(a: Rect, b: Rect): number {
  const width = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
  const height = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
  return width > 0 && height > 0 ? width * height : 0;
}

export function choosePlacement(viewport: Viewport, size: { width: number; height: number }, probe: Probe, options: PlacementOptions = {}): Placement {
  const narrow = viewport.width <= NARROW_MAX;
  const width = Math.min(size.width, viewport.width - 2 * EDGE);
  const sides: Side[] = (narrow ? (['full'] as Side[]) : (['right', 'left', 'column', 'centre'] as Side[])).filter((side) => leftOf(viewport, width, side, options) !== null);
  const base = narrow ? NARROW_EDGE : EDGE;
  const fallback: Side = narrow ? 'full' : 'centre';

  const spot = (side: Side, bottom: number, covers: boolean): Placement => ({ side, left: cardRect(viewport, size, side, bottom, options).left, bottom, covers });
  const free = (side: Side, bottom: number): boolean => {
    const rect = cardRect(viewport, size, side, bottom, options);
    if (rect.top < base) return false;
    return probe(rect).reduce((sum, hit) => sum + overlap(rect, hit), 0) === 0;
  };

  // 1. Each spot at the bottom.
  for (const side of sides) if (free(side, base)) return spot(side, base, false);
  // 2. Each spot, lifted just above whatever sits under it.
  for (const side of sides) {
    const hits = probe(cardRect(viewport, size, side, base, options));
    if (hits.length === 0) continue;
    const top = Math.min(...hits.map((hit) => hit.top));
    const bottom = Math.max(base, Math.ceil(viewport.height - top + GAP));
    if (free(side, bottom)) return spot(side, bottom, false);
  }
  // 3. Nowhere is free: the bottom centre, and the card waits there as its pill.
  return spot(fallback, base, true);
}

/**
 * Whether an element of the page counts as one of its own controls the card must not cover: anything on screen that
 * is not the page's whole frame. A box covering much of the screen is the page itself, not a control.
 */
export function isOverlayRect(rect: Rect, viewport: Viewport): boolean {
  return area(rect) > 0 && area(rect) <= 0.4 * viewport.width * viewport.height;
}

/**
 * The left edge of the page's main content column: of the boxes stacked under the middle of the screen, the widest
 * that does not start at the screen's edge and is at least 40 % of its width. Null when there is none.
 */
export function mainColumnLeft(boxes: readonly Rect[], viewport: Viewport): number | null {
  let best: Rect | null = null;
  for (const box of boxes) {
    if (box.left <= EDGE || box.width < 0.4 * viewport.width || box.left + box.width > viewport.width + 1) continue;
    if (!best || box.width > best.width) best = box;
  }
  return best ? best.left : null;
}
