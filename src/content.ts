import { CheckCard } from './card.ts';
import { extensionApi } from './ext.ts';
import { isToggleMessage, type LookupMessage, type LookupReply } from './messages.ts';
import { detectTarget, targetKey, type PageSignals, type Target } from './sites.ts';
import { cardView, loadingView } from './view.ts';

/**
 * Runs on DEX Screener, Pons and the Robinhood Chain and Base Blockscout explorers. It reads which token the page is
 * about, asks the background worker (never HEY directly, so the page's address never travels as a referrer), and draws
 * the card. Single-page sites change their URL without reloading, so the page is looked at again once a second while
 * the tab is visible.
 */

const api = extensionApi();
const MAX_NODES = 400;
const startUrl = location.href;

let current: Target | null = null;
let closedKey: string | null = null;
let card: CheckCard | null = null;
let request = 0;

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
    card = new CheckCard({ onRetry: () => void show(true), onClose: close });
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
  view.render(loadingView());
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
    card?.restore();
    void show();
  }
  return undefined;
});

look();
setInterval(() => {
  if (document.visibilityState === 'visible') look();
}, 1000);
