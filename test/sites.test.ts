import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { detectBlockscout, detectDexscreener, detectPons, detectTarget, type PageSignals } from '../src/sites.ts';

const HEY = '0xb33eb16782776b4d738c0fd643577cb0284db610';
const HEY_MIXED = '0xB33eb16782776b4D738c0Fd643577cb0284Db610';
const USDG = '0x5fc5360d0400a0fd4f2af552add042d716f1d168';
const V4_POOL = '0xeac09fc12a4328f4232a3376226e8d4407b7080e21c7f9dd1a01a9a65488b548';

const page = (url: string, extra: Partial<PageSignals> = {}): PageSignals => ({ url, metaImages: [], imageSrcs: [], links: [], navigatedInPage: false, ...extra });
const og = (chain: string, token: string): string => `https://cdn.dexscreener.com/token-images/og/${chain}/${token}?timestamp=1796208809000`;
const icon = (chain: string, token: string): string => `https://dd.dexscreener.com/ds-data/tokens/${chain}/${token}.png?size=lg`;

describe('DEX Screener', () => {
  it('reads the base token from the share image on a v4 pool page (the path is a 32-byte pool id)', () => {
    assert.deepEqual(detectDexscreener(page(`https://dexscreener.com/robinhood/${V4_POOL}`, { metaImages: [og('robinhood', HEY_MIXED)] })), {
      site: 'dexscreener',
      chainId: 4663,
      address: HEY,
    });
  });

  it('sends chain 8453 for a Base page', () => {
    const target = detectDexscreener(page(`https://dexscreener.com/base/${V4_POOL}`, { metaImages: [og('base', HEY)] }));
    assert.equal(target?.chainId, 8453);
  });

  it('says nothing for another chain, or a share image for a different chain than the path', () => {
    assert.equal(detectDexscreener(page(`https://dexscreener.com/ethereum/${V4_POOL}`, { metaImages: [og('ethereum', HEY)] })), null);
    assert.equal(detectDexscreener(page(`https://dexscreener.com/robinhood/${V4_POOL}`, { metaImages: [og('base', HEY)] })), null);
  });

  it('says nothing on list pages and the home page', () => {
    assert.equal(detectDexscreener(page('https://dexscreener.com/robinhood', { metaImages: [og('robinhood', HEY)] })), null);
    assert.equal(detectDexscreener(page('https://dexscreener.com/')), null);
  });

  it('never takes a pair address from the path as the token', () => {
    const pair = '0x1f0d000000000000000000000000000000000001';
    assert.equal(detectDexscreener(page(`https://dexscreener.com/robinhood/${pair}`)), null);
    // ...unless the page draws that very address as a token icon (the path was a token).
    assert.equal(detectDexscreener(page(`https://dexscreener.com/robinhood/${HEY}`, { imageSrcs: [icon('robinhood', HEY)] }))?.address, HEY);
  });

  it('after an in-page navigation, believes the share image only when the page backs it', () => {
    const stale = page(`https://dexscreener.com/robinhood/${V4_POOL}`, { metaImages: [og('robinhood', USDG)], navigatedInPage: true });
    assert.equal(detectDexscreener(stale), null);
    const backedByIcon = { ...stale, imageSrcs: [icon('robinhood', USDG)] };
    assert.equal(detectDexscreener(backedByIcon)?.address, USDG);
    const backedByLink = { ...stale, links: [`https://robinhoodchain.blockscout.com/token/${USDG}`] };
    assert.equal(detectDexscreener(backedByLink)?.address, USDG);
  });

  it('refuses the zero address and anything not 40 hex characters', () => {
    assert.equal(detectDexscreener(page(`https://dexscreener.com/robinhood/${V4_POOL}`, { metaImages: [og('robinhood', '0x0000000000000000000000000000000000000000')] })), null);
    assert.equal(detectDexscreener(page(`https://dexscreener.com/robinhood/${V4_POOL}`, { metaImages: [og('robinhood', '0x1234')] })), null);
  });

  it('ignores a share image from another host', () => {
    assert.equal(detectDexscreener(page(`https://dexscreener.com/robinhood/${V4_POOL}`, { metaImages: [`https://evil.example/token-images/og/robinhood/${HEY}`] })), null);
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
  it('reads nothing on a site HEY X-Ray does not cover', () => {
    assert.equal(detectTarget(page(`https://example.com/token/${HEY}`)), null);
    assert.equal(detectTarget(page('not a url')), null);
  });
});
