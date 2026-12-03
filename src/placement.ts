/**
 * Where the card sits, so it never covers the page's own controls: a cookie banner, a chat bubble, a "verify you are
 * human" check, a toast. Pure: the content script supplies a probe that reports which of the page's own fixed or
 * sticky elements and iframes a rectangle would cover, and this picks the first spot that covers none.
 *
 * Order: bottom right, bottom left, then each side lifted just above what sits in its corner. When every spot covers
 * something, the card starts as its small pill in the spot that covers least, and the reader opens it when they want.
 */

export type Rect = { left: number; top: number; width: number; height: number };

export type Viewport = { width: number; height: number };

export type Placement = { side: 'right' | 'left' | 'full'; bottom: number; covers: boolean };

/** The page's own controls a rectangle would cover. */
export type Probe = (rect: Rect) => Rect[];

const EDGE = 16;
const NARROW_EDGE = 8;
const GAP = 12;
/** At or below this width the card spans the screen (see styles.ts). */
export const NARROW_MAX = 480;

export function cardRect(viewport: Viewport, size: { width: number; height: number }, side: Placement['side'], bottom: number): Rect {
  if (side === 'full') {
    const width = viewport.width - 2 * NARROW_EDGE;
    return { left: NARROW_EDGE, top: viewport.height - bottom - size.height, width, height: size.height };
  }
  const width = Math.min(size.width, viewport.width - 2 * EDGE);
  const left = side === 'right' ? viewport.width - EDGE - width : EDGE;
  return { left, top: viewport.height - bottom - size.height, width, height: size.height };
}

const area = (rect: Rect): number => Math.max(0, rect.width) * Math.max(0, rect.height);

function overlap(a: Rect, b: Rect): number {
  const width = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
  const height = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
  return width > 0 && height > 0 ? width * height : 0;
}

export function choosePlacement(viewport: Viewport, size: { width: number; height: number }, probe: Probe): Placement {
  const narrow = viewport.width <= NARROW_MAX;
  const sides: Placement['side'][] = narrow ? ['full'] : ['right', 'left'];
  const base = narrow ? NARROW_EDGE : EDGE;
  const tried: { side: Placement['side']; bottom: number; covered: number }[] = [];

  const attempt = (side: Placement['side'], bottom: number): number => {
    const rect = cardRect(viewport, size, side, bottom);
    if (rect.top < base) return Number.POSITIVE_INFINITY;
    const covered = probe(rect).reduce((sum, hit) => sum + overlap(rect, hit), 0);
    tried.push({ side, bottom, covered });
    return covered;
  };

  // 1. Each corner as it is.
  for (const side of sides) if (attempt(side, base) === 0) return { side, bottom: base, covers: false };
  // 2. Each side, lifted just above whatever sits in its corner.
  for (const side of sides) {
    const hits = probe(cardRect(viewport, size, side, base));
    if (hits.length === 0) continue;
    const top = Math.min(...hits.map((hit) => hit.top));
    const bottom = Math.max(base, Math.ceil(viewport.height - top + GAP));
    if (attempt(side, bottom) === 0) return { side, bottom, covers: false };
  }
  // 3. Nowhere is free: the spot that covers least, and the card waits as a pill.
  const best = tried.filter((spot) => Number.isFinite(spot.covered)).sort((a, b) => a.covered - b.covered)[0];
  return best ? { side: best.side, bottom: best.bottom, covers: true } : { side: sides[0]!, bottom: base, covers: true };
}

/**
 * Whether an element of the page counts as one of its own controls the card must not cover: an iframe (a challenge,
 * a chat, an embedded widget) or anything fixed or sticky on screen (banners, bubbles, toasts) that is not the page's
 * whole frame. A fixed shell covering much of the screen is the page itself, not an overlay.
 */
export function isOverlayRect(rect: Rect, viewport: Viewport): boolean {
  return area(rect) > 0 && area(rect) <= 0.4 * viewport.width * viewport.height;
}
