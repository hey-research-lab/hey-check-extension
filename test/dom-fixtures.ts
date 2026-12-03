import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { embeddedPairsIn, type PageSignals } from '../src/sites.ts';

const here = dirname(fileURLToPath(import.meta.url));

const unescape = (value: string): string => value.replace(/&amp;/g, '&');

/**
 * The signals the content script collects, read from a saved page with plain text matching (the tests have no DOM):
 * every `href` in order, every `title` that is one address, and the pairs in the inline scripts.
 */
export function signalsFromHtml(url: string, html: string): PageSignals {
  const body = html.replace(/<!--[\s\S]*?-->/g, '');
  const links = [...body.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map((m) => unescape(m[1]!));
  const titledAddresses = [...body.matchAll(/\btitle="(0x[0-9a-fA-F]{40})"/g)].map((m) => m[1]!);
  const scripts = [...body.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]!);
  return { url, links, titledAddresses, embeddedPairs: scripts.flatMap((text) => embeddedPairsIn(text)), navigatedInPage: false };
}

export function dexscreenerFixture(): PageSignals {
  const html = readFileSync(join(here, 'fixtures', 'dexscreener-hey-eth.html'), 'utf8');
  return signalsFromHtml('https://dexscreener.com/robinhood/0x1f0da4872bea85b2f95064d1c89671a5e578d114c375597d23962a0579771d16', html);
}
