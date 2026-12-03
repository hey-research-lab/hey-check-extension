import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { cardRect, choosePlacement, isOverlayRect, mainColumnLeft, type Probe, type Rect } from '../src/placement.ts';

const DESKTOP = { width: 1440, height: 900 };
const CARD = { width: 320, height: 400 };
const PILL = { width: 300, height: 36 };

/** A probe over page controls: reports each one a rectangle overlaps. */
const controls = (...rects: Rect[]): Probe => (rect) =>
  rects.filter((c) => c.left < rect.left + rect.width && rect.left < c.left + c.width && c.top < rect.top + rect.height && rect.top < c.top + c.height);

const overlaps = (a: Rect, b: Rect): boolean => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;

// Pons's "Verify you are human" check, bottom right (seen on ponsfamily.com, 3 Dec 2026).
const TURNSTILE: Rect = { left: 1124, top: 815, width: 300, height: 65 };
// A fixed icon rail down the left edge.
const LEFT_RAIL: Rect = { left: 0, top: 0, width: 56, height: 900 };
// A cookie banner across the bottom.
const COOKIE_BAR: Rect = { left: 0, top: 820, width: 1440, height: 80 };
// DEX Screener at 1280 x 686 (3 Dec 2026): the pair panel's buttons bottom right, the sidebar's sign-in row bottom
// left, the main column (chart and transactions) starting at x = 210.
const DS = { width: 1280, height: 686 };
const DS_PANEL_BUTTONS: Rect = { left: 958, top: 595, width: 310, height: 80 };
const DS_SIDEBAR_SIGN_IN: Rect = { left: 0, top: 610, width: 209, height: 40 };
const DS_COLUMN = 210;

describe('the card never covers the page’s own controls', () => {
  it('sits bottom right when nothing is there', () => {
    assert.deepEqual(choosePlacement(DESKTOP, CARD, controls()), { side: 'right', left: 1104, bottom: 16, covers: false });
  });

  it('moves to the bottom left when a control sits bottom right', () => {
    assert.deepEqual(choosePlacement(DESKTOP, CARD, controls(TURNSTILE)), { side: 'left', left: 16, bottom: 16, covers: false });
  });

  it('when both corners hold controls: the main column’s bottom left, else the bottom centre', () => {
    const column = choosePlacement(DS, PILL, controls(DS_PANEL_BUTTONS, DS_SIDEBAR_SIGN_IN), { columnLeft: DS_COLUMN });
    assert.deepEqual(column, { side: 'column', left: DS_COLUMN + 16, bottom: 16, covers: false });
    const centre = choosePlacement(DESKTOP, CARD, controls(TURNSTILE, LEFT_RAIL));
    assert.equal(centre.side, 'centre');
    assert.equal(centre.covers, false);
    for (const placement of [column, centre]) {
      const view = placement === column ? DS : DESKTOP;
      const size = placement === column ? PILL : CARD;
      const rect = cardRect(view, size, placement.side, placement.bottom, { columnLeft: DS_COLUMN });
      for (const control of [DS_PANEL_BUTTONS, DS_SIDEBAR_SIGN_IN, TURNSTILE, LEFT_RAIL]) {
        if (view === DS && (control === TURNSTILE || control === LEFT_RAIL)) continue;
        if (view === DESKTOP && (control === DS_PANEL_BUTTONS || control === DS_SIDEBAR_SIGN_IN)) continue;
        assert.equal(overlaps(rect, control), false);
      }
    }
  });

  it('a column at the screen’s edge is just the left corner', () => {
    assert.equal(choosePlacement(DESKTOP, CARD, controls(TURNSTILE, LEFT_RAIL), { columnLeft: 0 }).side, 'centre');
  });

  it('rises above a cookie banner across the whole bottom', () => {
    const placement = choosePlacement(DESKTOP, CARD, controls(COOKIE_BAR));
    assert.equal(placement.covers, false);
    assert.equal(placement.side, 'right');
    assert.ok(cardRect(DESKTOP, CARD, placement.side, placement.bottom).top + CARD.height <= COOKIE_BAR.top);
  });

  it('with no free spot, answers the bottom centre and says it covers something (the card then shows its pill)', () => {
    const tall = { left: 0, top: 120, width: 1440, height: 780 };
    const placement = choosePlacement(DESKTOP, CARD, controls(tall));
    assert.equal(placement.covers, true);
    assert.equal(placement.side, 'centre');
    assert.equal(placement.left, Math.round((1440 - 320) / 2));
  });

  it('spans the screen on a phone and rises above a bottom control there', () => {
    const phone = { width: 375, height: 812 };
    assert.deepEqual(choosePlacement(phone, CARD, controls()), { side: 'full', left: 8, bottom: 8, covers: false });
    const bar: Rect = { left: 0, top: 740, width: 375, height: 72 };
    const placement = choosePlacement(phone, CARD, controls(bar));
    assert.equal(placement.side, 'full');
    assert.equal(placement.covers, false);
    assert.ok(cardRect(phone, CARD, 'full', placement.bottom).top + CARD.height <= bar.top);
  });

  it('a box covering most of the screen is the page, not a control', () => {
    assert.equal(isOverlayRect({ left: 0, top: 0, width: 1440, height: 900 }, DESKTOP), false);
    assert.equal(isOverlayRect(TURNSTILE, DESKTOP), true);
    assert.equal(isOverlayRect({ left: 0, top: 0, width: 0, height: 0 }, DESKTOP), false);
  });

  it('finds the main column: the widest box under the middle that does not start at the screen’s edge', () => {
    const boxes: Rect[] = [
      { left: 300, top: 300, width: 80, height: 20 }, // a row
      { left: 210, top: 446, width: 735, height: 240 }, // the transactions table
      { left: 210, top: 46, width: 735, height: 640 }, // the main column
      { left: 0, top: 0, width: 1280, height: 686 }, // the app shell
    ];
    assert.equal(mainColumnLeft(boxes, DS), 210);
    assert.equal(mainColumnLeft([{ left: 0, top: 0, width: 1280, height: 686 }], DS), null);
  });
});
