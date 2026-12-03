import { CheckCard } from './card.ts';
import { extensionApi } from './ext.ts';
import { isToggleMessage, type LookupMessage, type LookupReply } from './messages.ts';
import { cardRect, choosePlacement, isOverlayRect, mainColumnLeft, type Placement, type PlacementOptions, type Rect } from './placement.ts';
import { detectTarget, embeddedPairsIn, targetKey, type PageSignals, type Target } from './sites.ts';
import { cardView, loadingView } from './view.ts';

/**
 * Runs on DEX Screener, Pons and the Robinhood Chain and Base Blockscout explorers. It reads which token the page is
 * about, asks the background worker (never HEY directly, so the page's address never travels as a referrer), and draws
 * the card. Single-page sites change their URL without reloading, so the page is looked at again once a second while
 * the tab is visible.
 *
 * The card never sits on the page's own controls: each time it is drawn, and once a second, it looks for the page's
 * fixed or sticky elements and iframes (cookie banners, chat bubbles, "verify you are human" checks) where it would sit,
 * and moves to a free corner or above them. With no free spot it waits as a small pill. Minimising is remembered per
 * site (only the site's name is stored, on this device).
 */

const api = extensionApi();
const MAX_NODES = 400;
const startUrl = location.href;

let current: Target | null = null;
let closedKey: string | null = null;
let card: CheckCard | null = null;
let request = 0;
/** The reader opened the pill for this card: it stays open even where it covers something. */
let openedByReader = false;
const MINIMISED_KEY = `hey-check:minimised:${location.hostname}`;
let rememberedMinimised = false;

void api.storage?.local
  ?.get(MINIMISED_KEY)
  .then((stored) => {
    rememberedMinimised = stored[MINIMISED_KEY] === true;
    if (rememberedMinimised && card && !openedByReader) {
      card.setMinimised(true);
      place();
    }
  })
  .catch(() => undefined);

function rememberMinimised(minimised: boolean): void {
  openedByReader = !minimised;
  rememberedMinimised = minimised;
  held = null;
  void api.storage?.local?.set({ [MINIMISED_KEY]: minimised }).catch(() => undefined);
  place();
}

const viewport = () => ({ width: document.documentElement.clientWidth || innerWidth, height: innerHeight });

/** The page's own element a point lands on that the card must not cover: an iframe, or a fixed or sticky box. */
function overlayOf(node: Element, seen: Map<Element, Element | null>): Element | null {
  const chain: Element[] = [];
  let found: Element | null = null;
  for (let el: Element | null = node, depth = 0; el && el !== document.body && el !== document.documentElement && depth < 16; el = el.parentElement, depth += 1) {
    const known = seen.get(el);
    if (known !== undefined) {
      found = known;
      break;
    }
    chain.push(el);
    if (el.tagName === 'IFRAME') {
      found = el;
      break;
    }
    const position = getComputedStyle(el).position;
    if (position === 'fixed' || position === 'sticky') {
      found = el;
      break;
    }
  }
  for (const el of chain) seen.set(el, found);
  return found;
}

/**
 * The page's interactive controls: buttons, form fields, tabs and links drawn as buttons. Plain text links are not
 * counted, so a page of links (an explorer's table) still has room for the card.
 */
const CONTROL_SELECTOR = [
  'button',
  'input:not([type="hidden"])',
  'select',
  'textarea',
  'summary',
  '[role="button"]',
  '[role="tab"]',
  '[role="switch"]',
  '[role="checkbox"]',
  '[role="menuitem"]',
  '[role="combobox"]',
  '[contenteditable="true"]',
  'a[class*="button" i]',
  'a[class*="btn" i]',
].join(',');

const toRect = (box: DOMRect): Rect => ({ left: box.left, top: box.top, width: box.width, height: box.height });

/**
 * What a rectangle would cover: the page's fixed or sticky elements and iframes (sampled 5 × 5), and, with
 * `controls`, the page's own interactive controls under it (sampled about every 24 px, the topmost element only).
 */
function probeWith(rect: Rect, controls: boolean): Rect[] {
  const host = card?.host;
  const view = viewport();
  const seen = new Map<Element, Element | null>();
  const hits = new Map<Element, Rect>();
  const inView = (x: number, y: number) => x >= 0 && y >= 0 && x < view.width && y < view.height;
  for (let i = 0; i < 5; i += 1) {
    for (let j = 0; j < 5; j += 1) {
      const x = rect.left + ((i + 0.5) * rect.width) / 5;
      const y = rect.top + ((j + 0.5) * rect.height) / 5;
      if (!inView(x, y)) continue;
      for (const el of document.elementsFromPoint(x, y)) {
        if (host && (el === host || host.contains(el))) continue;
        const overlay = overlayOf(el, seen);
        if (!overlay || hits.has(overlay)) continue;
        const box = toRect(overlay.getBoundingClientRect());
        if (isOverlayRect(box, view)) hits.set(overlay, box);
      }
    }
  }
  if (controls) {
    const cols = Math.max(2, Math.ceil(rect.width / 40));
    const rows = Math.max(2, Math.ceil(rect.height / 24));
    for (let i = 0; i < cols; i += 1) {
      for (let j = 0; j < rows; j += 1) {
        const x = rect.left + ((i + 0.5) * rect.width) / cols;
        const y = rect.top + ((j + 0.5) * rect.height) / rows;
        if (!inView(x, y)) continue;
        const top = document.elementsFromPoint(x, y).find((el) => !(host && (el === host || host.contains(el))));
        const control = top?.closest(CONTROL_SELECTOR);
        if (!control || hits.has(control)) continue;
        const box = toRect(control.getBoundingClientRect());
        if (isOverlayRect(box, view)) hits.set(control, box);
      }
    }
  }
  return [...hits.values()];
}

/** The page's main content column, read under the middle of the screen (the card's own host is skipped). */
function columnOptions(): PlacementOptions {
  const view = viewport();
  const host = card?.host;
  const boxes: Rect[] = [];
  for (const el of document.elementsFromPoint(view.width / 2, view.height * 0.6)) {
    if (host && (el === host || host.contains(el))) continue;
    for (let node: Element | null = el, depth = 0; node && node !== document.documentElement && depth < 24; node = node.parentElement, depth += 1) {
      boxes.push(toRect(node.getBoundingClientRect()));
    }
    break;
  }
  return { columnLeft: mainColumnLeft(boxes, view) };
}

/** The spot chosen for this card, kept while no fixed control or iframe arrives on it (scrolling content never moves it). */
let held: { placement: Placement; options: PlacementOptions; minimised: boolean; width: number; height: number } | null = null;

function place(): void {
  if (!card || !card.host.isConnected) return;
  const view = viewport();
  const size = card.size();
  if (
    held &&
    held.minimised === card.isMinimised &&
    Math.abs(held.width - size.width) < 2 &&
    Math.abs(held.height - size.height) < 2 &&
    probeWith(cardRect(view, size, held.placement.side, held.placement.bottom, held.options), false).length === 0
  ) {
    card.place(held.placement);
    return;
  }
  const full = (rect: Rect) => probeWith(rect, true);
  const options = columnOptions();
  let placement = choosePlacement(view, size, full, options);
  if (placement.covers && !card.isMinimised && !openedByReader) {
    card.setMinimised(true);
    placement = choosePlacement(view, card.size(), full, options);
  }
  card.place(placement);
  const now = card.size();
  held = { placement, options, minimised: card.isMinimised, width: now.width, height: now.height };
}

/** DEX Screener's embedded pair data, read once per address of the page (the scripts are large). */
let embeddedCache: { url: string; pairs: { pair: string; token: string }[] } | null = null;

function embeddedPairs(): { pair: string; token: string }[] {
  if (embeddedCache && embeddedCache.url === location.href && embeddedCache.pairs.length > 0) return embeddedCache.pairs;
  const pairs: { pair: string; token: string }[] = [];
  for (const script of document.scripts) {
    if (script.src || pairs.length >= 50) continue;
    const text = script.textContent ?? '';
    if (text.length > 8_000_000 || !text.includes('"pairAddress"')) continue;
    pairs.push(...embeddedPairsIn(text));
  }
  embeddedCache = { url: location.href, pairs };
  return pairs;
}

function signals(): PageSignals {
  const host = location.hostname;
  const dexscreener = host === 'dexscreener.com';
  const needsPage = dexscreener || host.endsWith('blockscout.com');
  const links: string[] = [];
  const titledAddresses: string[] = [];
  if (needsPage) {
    const anchors = document.links;
    for (let i = 0; i < anchors.length && i < MAX_NODES; i += 1) {
      const anchor = anchors[i]!;
      if (anchor instanceof HTMLAnchorElement) links.push(anchor.href);
    }
  }
  if (dexscreener) {
    for (const node of document.querySelectorAll('[title^="0x"]')) {
      const title = node.getAttribute('title') ?? '';
      if (/^0x[0-9a-fA-F]{40}$/.test(title)) titledAddresses.push(title);
      if (titledAddresses.length >= 20) break;
    }
  }
  return { url: location.href, links, titledAddresses, embeddedPairs: dexscreener ? embeddedPairs() : [], navigatedInPage: location.href !== startUrl };
}

/** Whether the page itself is dark, read from its own background; null when the page paints none. */
function pageTheme(): 'light' | 'dark' | null {
  for (const node of [document.body, document.documentElement]) {
    if (!node) continue;
    const match = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?/.exec(getComputedStyle(node).backgroundColor);
    if (!match) continue;
    const alpha = match[4] === undefined ? 1 : Number(match[4]);
    if (alpha < 0.5) continue;
    const [r, g, b] = [Number(match[1]), Number(match[2]), Number(match[3])];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128 ? 'dark' : 'light';
  }
  return null;
}

function ensureCard(): CheckCard {
  if (!card) {
    card = new CheckCard({ onRetry: () => void show(true), onClose: close, onMinimise: rememberMinimised });
  }
  card.setTheme(pageTheme());
  attach(card);
  wanted = true;
  return card;
}

/** True while the card should be on the page (shown for the current token, not closed by the reader). */
let wanted = false;

/** On `<body>` when there is one: a page that redraws its whole document (hydration) may drop a child of `<html>`. */
function attach(target: CheckCard): void {
  const parent = document.body ?? document.documentElement;
  if (target.host.parentNode !== parent) parent.append(target.host);
}

function removeCard(): void {
  wanted = false;
  card?.host.remove();
}

/** A page that redraws itself can remove the card: put it back, as it was. */
function keepAttached(): void {
  if (wanted && card && !card.host.isConnected) attach(card);
}

function close(): void {
  if (current) closedKey = targetKey(current);
  removeCard();
}

async function show(fresh = false): Promise<void> {
  const target = current;
  if (!target) return;
  const mine = (request += 1);
  const view = ensureCard();
  held = null;
  if (!fresh) {
    openedByReader = false;
    view.setMinimised(rememberedMinimised);
  }
  view.render(loadingView());
  place();
  let reply: LookupReply;
  try {
    const message: LookupMessage = { type: 'hey-check/lookup', chainId: target.chainId, address: target.address, ...(fresh ? { fresh: true } : {}) };
    reply = ((await api.runtime.sendMessage(message)) as LookupReply | undefined) ?? { ok: false };
  } catch {
    reply = { ok: false };
  }
  if (mine !== request || current !== target) return;
  const next = reply.ok ? cardView(reply.result, new Date()) : cardView({ kind: 'error', reason: 'unavailable' }, new Date());
  if (!next) {
    removeCard();
    return;
  }
  view.render(next);
  place();
}

/** A changed reading must hold for two looks in a row: a single-page site redraws in steps. */
let pendingKey: string | null | undefined;
let decided = false;

function look(): void {
  const target = detectTarget(signals());
  const key = target ? targetKey(target) : null;
  if (key === (current ? targetKey(current) : null)) {
    pendingKey = undefined;
    if (decided) return;
  }
  if (decided && pendingKey !== key) {
    pendingKey = key;
    return;
  }
  decided = true;
  pendingKey = undefined;
  current = target;
  if (!target) {
    request += 1;
    removeCard();
    return;
  }
  if (key === closedKey) return;
  closedKey = null;
  void show();
}

api.runtime.onMessage.addListener((message) => {
  if (!isToggleMessage(message)) return undefined;
  if (!current) return undefined;
  if (card?.host.isConnected) close();
  else {
    closedKey = null;
    void show().then(() => {
      // The reader asked for the card: open it, wherever it has to sit.
      openedByReader = true;
      card?.restore();
      place();
    });
  }
  return undefined;
});

look();
setInterval(() => {
  if (document.visibilityState !== 'visible') return;
  look();
  keepAttached();
  place();
}, 1000);
addEventListener(
  'resize',
  () => {
    held = null;
    place();
  },
  { passive: true },
);
