import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { cardRect, choosePlacement, isOverlayRect, type Probe, type Rect } from '../src/placement.ts';

const DESKTOP = { width: 1440, height: 900 };
const CARD = { width: 320, height: 400 };

/** A probe over fixed page controls: reports each one a rectangle overlaps. */
const controls = (...rects: Rect[]): Probe => (rect) =>
  rects.filter((c) => c.left < rect.left + rect.width && rect.left < c.left + c.width && c.top < rect.top + rect.height && rect.top < c.top + c.height);

// Pons's "Verify you are human" check, bottom right (seen on ponsfamily.com, 3 Dec 2026).
const TURNSTILE: Rect = { left: 1124, top: 815, width: 300, height: 65 };
// A fixed icon rail down the left edge.
const LEFT_RAIL: Rect = { left: 0, top: 0, width: 56, height: 900 };
// A cookie banner across the bottom.
const COOKIE_BAR: Rect = { left: 0, top: 820, width: 1440, height: 80 };

describe('the card never covers the page’s own controls', () => {
  it('sits bottom right when nothing is there', () => {
    assert.deepEqual(choosePlacement(DESKTOP, CARD, controls()), { side: 'right', bottom: 16, covers: false });
  });

  it('moves to the bottom left when a control sits bottom right', () => {
    assert.deepEqual(choosePlacement(DESKTOP, CARD, controls(TURNSTILE)), { side: 'left', bottom: 16, covers: false });
  });

  it('rises above the control when both bottom corners are taken', () => {
    const placement = choosePlacement(DESKTOP, CARD, controls(TURNSTILE, LEFT_RAIL));
    assert.equal(placement.side, 'right');
    assert.equal(placement.covers, false);
    const rect = cardRect(DESKTOP, CARD, placement.side, placement.bottom);
    assert.ok(rect.top + rect.height <= TURNSTILE.top, 'the card ends above the check');
  });

  it('rises above a cookie banner across the whole bottom', () => {
    const placement = choosePlacement(DESKTOP, CARD, controls(COOKIE_BAR));
    assert.equal(placement.covers, false);
    assert.ok(cardRect(DESKTOP, CARD, placement.side, placement.bottom).top + CARD.height <= COOKIE_BAR.top);
  });

  it('says it would cover something when no spot is free (the card then waits as its pill)', () => {
    const tall = { left: 0, top: 120, width: 1440, height: 780 };
    assert.equal(choosePlacement(DESKTOP, CARD, controls(tall)).covers, true);
  });

  it('spans the screen on a phone and rises above a bottom control there', () => {
    const phone = { width: 375, height: 812 };
    assert.deepEqual(choosePlacement(phone, CARD, controls()), { side: 'full', bottom: 8, covers: false });
    const bar: Rect = { left: 0, top: 740, width: 375, height: 72 };
    const placement = choosePlacement(phone, CARD, controls(bar));
    assert.equal(placement.side, 'full');
    assert.equal(placement.covers, false);
    assert.ok(cardRect(phone, CARD, 'full', placement.bottom).top + CARD.height <= bar.top);
  });

  it('a fixed shell covering most of the screen is the page, not an overlay', () => {
    assert.equal(isOverlayRect({ left: 0, top: 0, width: 1440, height: 900 }, DESKTOP), false);
    assert.equal(isOverlayRect(TURNSTILE, DESKTOP), true);
    assert.equal(isOverlayRect({ left: 0, top: 0, width: 0, height: 0 }, DESKTOP), false);
  });
});
