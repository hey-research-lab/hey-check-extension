import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { detectBlockscout, detectDexscreener, detectPons, detectTarget, embeddedPairsIn, type PageSignals } from '../src/sites.ts';
import { dexscreenerFixture } from './dom-fixtures.ts';

const HEY = '0xb33eb16782776b4d738c0fd643577cb0284db610';
const HEY_MIXED = '0xB33eb16782776b4D738c0Fd643577cb0284Db610';
const USDG = '0x5fc5360d0400a0fd4f2af552add042d716f1d168';
const V4_POOL = '0xeac09fc12a4328f4232a3376226e8d4407b7080e21c7f9dd1a01a9a65488b548';

const page = (url: string, extra: Partial<PageSignals> = {}): PageSignals => ({ url, links: [], titledAddresses: [], embeddedPairs: [], navigatedInPage: false, ...extra });

describe('DEX Screener', () => {
  // What the live HEY/ETH page held on 3 Dec 2026, read in Firefox (test/fixtures/dexscreener-hey-eth.html).
  const LIVE = dexscreenerFixture();

  it('reads the base token from the live page (v4 pool path, share image of the pair)', () => {
    assert.deepEqual(detectDexscreener(LIVE), { site: 'dexscreener', chainId: 4663, address: HEY });
  });

  it('reads the pair’s own entry in the embedded data, never another pair’s', () => {
    const only = page(LIVE.url, { embeddedPairs: LIVE.embeddedPairs });
    assert.equal(detectDexscreener(only)?.address, HEY);
    const otherPair = page(`https://dexscreener.com/robinhood/0x${'9'.repeat(64)}`, { embeddedPairs: LIVE.embeddedPairs });
    assert.equal(detectDexscreener(otherPair), null);
  });

  it('without the embedded data, needs two of the page’s own controls to agree', () => {
    const controls = page(LIVE.url, { links: LIVE.links, titledAddresses: LIVE.titledAddresses });
    assert.equal(detectDexscreener(controls)?.address, HEY);
    assert.equal(detectDexscreener(page(LIVE.url, { titledAddresses: LIVE.titledAddresses })), null);
    assert.equal(detectDexscreener(page(LIVE.url, { links: [`https://robin.etherscan.io/token/${HEY}`] })), null);
    const disagree = page(LIVE.url, { links: [`https://robin.etherscan.io/token/${HEY}`], titledAddresses: [USDG] });
    assert.equal(detectDexscreener(disagree), null);
  });

  it('skips the native coin’s zero address and takes the base token first', () => {
    const links = [`https://robin.etherscan.io/token/${HEY}`, 'https://robin.etherscan.io/token/0x0000000000000000000000000000000000000000'];
    assert.equal(detectDexscreener(page(LIVE.url, { links, titledAddresses: [HEY, '0x0000000000000000000000000000000000000000'] }))?.address, HEY);
  });

  it('sends chain 8453 for a Base page, read from Base’s explorers', () => {
    const url = `https://dexscreener.com/base/${V4_POOL}`;
    const target = detectDexscreener(page(url, { links: [`https://basescan.org/token/${HEY}`], titledAddresses: [HEY] }));
    assert.deepEqual(target, { site: 'dexscreener', chainId: 8453, address: HEY });
    // Robinhood Chain's explorer is no evidence on a Base page: one control alone is not enough.
    assert.equal(detectDexscreener(page(url, { links: [`https://robin.etherscan.io/token/${HEY}`], titledAddresses: [HEY] })), null);
  });

  it('says nothing for another chain, list pages and the home page', () => {
    assert.equal(detectDexscreener(page(`https://dexscreener.com/ethereum/${V4_POOL}`, { links: LIVE.links, titledAddresses: LIVE.titledAddresses, embeddedPairs: LIVE.embeddedPairs })), null);
    assert.equal(detectDexscreener(page('https://dexscreener.com/robinhood', { links: LIVE.links, titledAddresses: LIVE.titledAddresses })), null);
    assert.equal(detectDexscreener(page('https://dexscreener.com/')), null);
  });

  it('a takeover link counts only for its own chain', () => {
    const takeover = `https://marketplace.dexscreener.com/product/token-community-takeover/order?chainId=base&tokenAddress=${HEY_MIXED}`;
    assert.equal(detectDexscreener(page(LIVE.url, { links: [takeover], titledAddresses: [HEY] })), null);
  });

  it('pulls pairs out of DEX Screener’s embedded data', () => {
    const text = `x={"dexId":"uniswap","pairAddress":"${V4_POOL}","baseToken":{"$typeName":"dex_screener_schema.Pair.Token","address":"${HEY_MIXED}","name":"Hey Research Lab","symbol":"HEY"},"quoteToken":{"address":"0x0000000000000000000000000000000000000000"}}`;
    assert.deepEqual(embeddedPairsIn(text), [{ pair: V4_POOL, token: HEY_MIXED }]);
    assert.deepEqual(embeddedPairsIn('{"pairAddress":"0x12","baseToken":{"address":"0x34"}}'), []);
  });
});

describe('Pons', () => {
  it('reads /launchpad/<token> on Robinhood Chain', () => {
    assert.deepEqual(detectPons(page(`https://ponsfamily.com/launchpad/${HEY_MIXED}`)), { site: 'pons', chainId: 4663, address: HEY });
    assert.equal(detectPons(page(`https://www.ponsfamily.com/token/${HEY}?tab=trades`))?.address, HEY);
  });

  it('says nothing on other Pons pages', () => {
    assert.equal(detectPons(page('https://ponsfamily.com/launchpad')), null);
    assert.equal(detectPons(page('https://ponsfamily.com/docs')), null);
    assert.equal(detectPons(page(`https://ponsfamily.com/profile/${HEY}`)), null);
    assert.equal(detectPons(page(`http://ponsfamily.com/launchpad/${HEY}`)), null);
  });
});

describe('Blockscout', () => {
  it('reads /token/<address> on the Robinhood Chain and Base explorers', () => {
    assert.deepEqual(detectBlockscout(page(`https://robinhoodchain.blockscout.com/token/${HEY}`)), { site: 'blockscout', chainId: 4663, address: HEY });
    assert.equal(detectBlockscout(page(`https://base.blockscout.com/token/${HEY}?tab=holders`))?.chainId, 8453);
  });

  it('reads /address/<address> only when the page links its token page (an account never leaves the browser)', () => {
    const url = `https://robinhoodchain.blockscout.com/address/${HEY}`;
    assert.equal(detectBlockscout(page(url)), null);
    assert.equal(detectBlockscout(page(url, { links: [`https://robinhoodchain.blockscout.com/token/${USDG}`] })), null);
    assert.equal(detectBlockscout(page(url, { links: [`https://robinhoodchain.blockscout.com/token/${HEY_MIXED}`] }))?.address, HEY);
    // A link to another explorer's token page proves nothing here.
    assert.equal(detectBlockscout(page(url, { links: [`https://base.blockscout.com/token/${HEY}`] })), null);
  });

  it('says nothing on transactions, blocks or other explorers', () => {
    assert.equal(detectBlockscout(page(`https://robinhoodchain.blockscout.com/tx/0x${'a'.repeat(64)}`)), null);
    assert.equal(detectBlockscout(page(`https://eth.blockscout.com/token/${HEY}`)), null);
  });
});

describe('detectTarget', () => {
  it('reads nothing on a site HEY Check does not cover', () => {
    assert.equal(detectTarget(page(`https://example.com/token/${HEY}`)), null);
    assert.equal(detectTarget(page('not a url')), null);
  });
});
