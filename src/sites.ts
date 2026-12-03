import { BASE_CHAIN_ID, ROBINHOOD_CHAIN_ID, tokenAddress, type ChainId } from './chains.ts';

/**
 * Which token a page is about, read from the page the reader already has open. Pure: the content script collects the
 * signals, and this decides. Nothing here reads the network.
 *
 * The rule throughout: say nothing rather than guess. A page whose token cannot be told for sure gets no card, because
 * a card about the wrong contract would be worse than none.
 */

export type Site = 'dexscreener' | 'pons' | 'blockscout';

export type Target = { site: Site; chainId: ChainId; address: string };

export type PageSignals = {
  /** `location.href`. */
  url: string;
  /** `href` of the page's `<a>` elements, in page order (the first few hundred). */
  links: readonly string[];
  /** `title` attributes that are exactly one 0x address, in page order (DEX Screener puts the token's on its symbol). */
  titledAddresses: readonly string[];
  /**
   * Pairs DEX Screener embeds in the page's own data (`"pairAddress":"…","baseToken":{…"address":"…"}`), read from the
   * page's inline scripts. Keyed by the pair, so a stale entry never answers for another pair.
   */
  embeddedPairs: readonly { pair: string; token: string }[];
  /** True once the page has changed its URL without a reload (a single-page app). */
  navigatedInPage: boolean;
};

const HEX40 = '0x[0-9a-fA-F]{40}';

/** DEX Screener's chain slugs for the two chains HEY answers. */
const DEXSCREENER_CHAINS: Readonly<Record<string, ChainId>> = { robinhood: ROBINHOOD_CHAIN_ID, base: BASE_CHAIN_ID };

/** Blockscout explorers HEY answers for. */
const BLOCKSCOUT_HOSTS: Readonly<Record<string, ChainId>> = {
  'robinhoodchain.blockscout.com': ROBINHOOD_CHAIN_ID,
  'base.blockscout.com': BASE_CHAIN_ID,
};

const PONS_HOSTS = new Set(['ponsfamily.com', 'www.ponsfamily.com']);

function parseUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

function segments(url: URL): string[] {
  return url.pathname.split('/').filter((part) => part.length > 0);
}

/** Block explorers whose token links DEX Screener draws for each chain. */
const EXPLORER_HOSTS: Readonly<Record<ChainId, readonly string[]>> = {
  [ROBINHOOD_CHAIN_ID]: ['robin.etherscan.io', 'robinhoodchain.blockscout.com'],
  [BASE_CHAIN_ID]: ['basescan.org', 'base.blockscout.com'],
};

const PAIR_ID = /^0x(?:[0-9a-fA-F]{40}|[0-9a-fA-F]{64})$/;

/** The first token address an explorer `/token/<address>` link names, in page order (the base token comes first). */
function firstExplorerToken(links: readonly string[], chainId: ChainId): string | null {
  for (const href of links) {
    const link = parseUrl(href);
    if (!link || !EXPLORER_HOSTS[chainId].includes(link.hostname)) continue;
    const [kind, value] = segments(link);
    if (kind !== 'token') continue;
    const address = tokenAddress(value);
    if (address) return address;
  }
  return null;
}

/** DEX Screener's own "community takeover" link names the pair's base token and its chain. */
function takeoverToken(links: readonly string[], chainSlug: string): string | null {
  for (const href of links) {
    const link = parseUrl(href);
    if (!link || link.hostname !== 'marketplace.dexscreener.com') continue;
    if (link.searchParams.get('chainId') !== chainSlug) continue;
    const address = tokenAddress(link.searchParams.get('tokenAddress'));
    if (address) return address;
  }
  return null;
}

function firstTitled(titles: readonly string[]): string | null {
  for (const title of titles) {
    const address = tokenAddress(title);
    if (address) return address;
  }
  return null;
}

/**
 * DEX Screener: `dexscreener.com/<chain>/<pair>`. The path names a pair (often a 32-byte Uniswap v4 pool id), never
 * the token, and the share image is the pair's. The token is read from the page itself:
 * 1. the pair's own entry in the data DEX Screener embeds in the page (`baseToken.address` beside this `pairAddress`);
 * 2. otherwise two of the page's own controls agreeing: the base token's explorer link, the symbol whose title is its
 *    address, and DEX Screener's takeover link for it.
 * One control alone is not enough: a card about the wrong contract is worse than none.
 */
export function detectDexscreener(signals: PageSignals): Target | null {
  const url = parseUrl(signals.url);
  if (!url || url.hostname !== 'dexscreener.com') return null;
  const [chainSlug, second] = segments(url);
  const chainId = chainSlug ? DEXSCREENER_CHAINS[chainSlug] : undefined;
  if (!chainSlug || !chainId || !second || !PAIR_ID.test(second)) return null;
  const pair = second.toLowerCase();

  const embedded = signals.embeddedPairs.find((entry) => entry.pair.toLowerCase() === pair);
  const fromData = embedded ? tokenAddress(embedded.token) : null;
  if (fromData) return { site: 'dexscreener', chainId, address: fromData };

  const votes = [firstExplorerToken(signals.links, chainId), firstTitled(signals.titledAddresses), takeoverToken(signals.links, chainSlug)].filter(
    (value): value is string => value !== null,
  );
  for (const candidate of votes) {
    if (votes.filter((value) => value === candidate).length >= 2) return { site: 'dexscreener', chainId, address: candidate };
  }
  return null;
}

/** Every `"pairAddress":"…","baseToken":{…"address":"…"}` in a page's inline script text, at most 50. */
export function embeddedPairsIn(text: string): { pair: string; token: string }[] {
  const out: { pair: string; token: string }[] = [];
  const pattern = /"pairAddress":"(0x[0-9a-fA-F]{40}(?:[0-9a-fA-F]{24})?)","baseToken":\{[^{}]{0,400}?"address":"(0x[0-9a-fA-F]{40})"/g;
  for (const match of text.matchAll(pattern)) {
    out.push({ pair: match[1]!, token: match[2]! });
    if (out.length >= 50) break;
  }
  return out;
}

/** Pons: `ponsfamily.com/launchpad/<token>` (and `/token/<token>`), always Robinhood Chain. */
export function detectPons(signals: PageSignals): Target | null {
  const url = parseUrl(signals.url);
  if (!url || !PONS_HOSTS.has(url.hostname)) return null;
  const [kind, value] = segments(url);
  if (kind !== 'launchpad' && kind !== 'token') return null;
  const address = tokenAddress(value);
  return address ? { site: 'pons', chainId: ROBINHOOD_CHAIN_ID, address } : null;
}

/**
 * Blockscout: `/token/<address>` is a token page. `/address/<address>` can be anyone's account, so it is read only
 * when the page links that same address's token page (Blockscout's "token tracker" link on a token contract): an
 * account's address never leaves the browser.
 */
export function detectBlockscout(signals: PageSignals): Target | null {
  const url = parseUrl(signals.url);
  const chainId = url ? BLOCKSCOUT_HOSTS[url.hostname] : undefined;
  if (!url || !chainId) return null;
  const [kind, value] = segments(url);
  const address = tokenAddress(value);
  if (!address) return null;
  if (kind === 'token') return { site: 'blockscout', chainId, address };
  if (kind === 'address') {
    const tokenPath = `/token/${address}`;
    const linksToken = signals.links.some((href) => {
      const link = parseUrl(href);
      return link !== null && link.hostname === url.hostname && link.pathname.toLowerCase().replace(/\/$/, '') === tokenPath;
    });
    return linksToken ? { site: 'blockscout', chainId, address } : null;
  }
  return null;
}

export function detectTarget(signals: PageSignals): Target | null {
  return detectDexscreener(signals) ?? detectPons(signals) ?? detectBlockscout(signals);
}

export const targetKey = (target: Target): string => `${target.chainId}:${target.address}`;
