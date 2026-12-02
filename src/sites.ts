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
  /** `content` of `<meta property="og:image">` and `<meta name="twitter:image">`. */
  metaImages: readonly string[];
  /** `src` of the page's `<img>` elements (the first few hundred). */
  imageSrcs: readonly string[];
  /** `href` of the page's `<a>` elements (the first few hundred). */
  links: readonly string[];
  /**
   * True once the page has changed its URL without a reload (a single-page app). A page's head can lag such a change,
   * so DEX Screener's share image is then believed only when something rendered on the page names the same token.
   */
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

/** The token a DEX Screener share image or token icon names, for this chain slug. */
function dexscreenerTokenIn(value: string, chainSlug: string): string | null {
  const url = parseUrl(value);
  if (!url) return null;
  if (url.hostname !== 'dexscreener.com' && !url.hostname.endsWith('.dexscreener.com')) return null;
  const match = new RegExp(`/(?:token-images/og|ds-data/tokens)/([a-z0-9-]+)/(${HEX40})(?:[./?]|$)`).exec(url.pathname);
  if (!match || match[1] !== chainSlug) return null;
  return tokenAddress(match[2]);
}

function mentions(values: readonly string[], address: string): boolean {
  return values.some((value) => value.toLowerCase().includes(address));
}

/**
 * DEX Screener: `dexscreener.com/<chain>/<pair or token>`. The path holds a pair (often a 32-byte Uniswap v4 pool id),
 * so the token is read from the page's share image (`/token-images/og/<chain>/<token>`), the image DEX Screener draws
 * for the base token. After an in-page navigation the share image must be backed by the URL, a token icon or a link
 * naming the same address.
 */
export function detectDexscreener(signals: PageSignals): Target | null {
  const url = parseUrl(signals.url);
  if (!url || url.hostname !== 'dexscreener.com') return null;
  const [chainSlug, second] = segments(url);
  const chainId = chainSlug ? DEXSCREENER_CHAINS[chainSlug] : undefined;
  if (!chainSlug || !chainId || !second) return null;
  const fromPath = tokenAddress(second);

  for (const image of signals.metaImages) {
    const token = dexscreenerTokenIn(image, chainSlug);
    if (!token) continue;
    const backed = token === fromPath || signals.imageSrcs.some((src) => dexscreenerTokenIn(src, chainSlug) === token) || mentions(signals.links, token);
    if (!signals.navigatedInPage || backed) return { site: 'dexscreener', chainId, address: token };
    return null;
  }
  // No share image: the path's address counts only when the page draws that very token's icon (the path is a token).
  if (fromPath && signals.imageSrcs.some((src) => dexscreenerTokenIn(src, chainSlug) === fromPath)) {
    return { site: 'dexscreener', chainId, address: fromPath };
  }
  return null;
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
