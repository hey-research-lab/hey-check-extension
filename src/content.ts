import { CheckCard } from './card.ts';
import { extensionApi } from './ext.ts';
import { isToggleMessage, type LookupMessage, type LookupReply } from './messages.ts';
import { choosePlacement, isOverlayRect, type Rect } from './placement.ts';
import { detectTarget, targetKey, type PageSignals, type Target } from './sites.ts';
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

/** The page's own controls a rectangle would cover, sampled on a 5 × 5 grid. */
function probe(rect: Rect): Rect[] {
  const host = card?.host;
  const view = viewport();
  const seen = new Map<Element, Element | null>();
  const hits = new Map<Element, Rect>();
  for (let i = 0; i < 5; i += 1) {
    for (let j = 0; j < 5; j += 1) {
      const x = rect.left + ((i + 0.5) * rect.width) / 5;
      const y = rect.top + ((j + 0.5) * rect.height) / 5;
      if (x < 0 || y < 0 || x >= view.width || y >= view.height) continue;
      for (const el of document.elementsFromPoint(x, y)) {
        if (host && (el === host || host.contains(el))) continue;
        const overlay = overlayOf(el, seen);
        if (!overlay || hits.has(overlay)) continue;
        const box = overlay.getBoundingClientRect();
        const box2 = { left: box.left, top: box.top, width: box.width, height: box.height };
        if (isOverlayRect(box2, view)) hits.set(overlay, box2);
      }
    }
  }
  return [...hits.values()];
}

function place(): void {
  if (!card || !card.host.isConnected) return;
  const view = viewport();
  let placement = choosePlacement(view, card.size(), probe);
  if (placement.covers && !card.isMinimised && !openedByReader) {
    card.setMinimised(true);
    placement = choosePlacement(view, card.size(), probe);
  }
  card.place(placement);
}

function signals(): PageSignals {
  const host = location.hostname;
  const needsPage = host === 'dexscreener.com' || host.endsWith('blockscout.com');
  const metaImages: string[] = [];
  const imageSrcs: string[] = [];
  const links: string[] = [];
  if (needsPage) {
    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[property="og:image"], meta[name="twitter:image"]')) metaImages.push(meta.content);
    const images = document.images;
    for (let i = 0; i < images.length && i < MAX_NODES; i += 1) imageSrcs.push(images[i]!.src);
    const anchors = document.links;
    for (let i = 0; i < anchors.length && i < MAX_NODES; i += 1) {
      const anchor = anchors[i]!;
      if (anchor instanceof HTMLAnchorElement) links.push(anchor.href);
    }
  }
  return { url: location.href, metaImages, imageSrcs, links, navigatedInPage: location.href !== startUrl };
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
  if (!card.host.isConnected) document.documentElement.append(card.host);
  return card;
}

function removeCard(): void {
  card?.host.remove();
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

function look(): void {
  const target = detectTarget(signals());
  const key = target ? targetKey(target) : null;
  if (key === (current ? targetKey(current) : null)) return;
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
  place();
}, 1000);
addEventListener('resize', () => place(), { passive: true });
