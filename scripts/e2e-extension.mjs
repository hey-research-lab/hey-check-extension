// Loads the built Chrome extension (dist/chrome) into Chromium and opens stand-in pages served at the real sites'
// URLs (Playwright answers those requests locally; the real sites are never fetched). The extension's own requests go
// to heyresearch.xyz for real, so this checks the whole path against HEY's live API. Run `pnpm build` first.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const extension = join(root, 'dist/chrome');
const profile = mkdtempSync(join(tmpdir(), 'hey-check-e2e-'));

const GLOAM = '0xdcd885f5c60b3ad49f6d58718696417314e8724d';
const HEY = '0xb33eb16782776b4d738c0fd643577cb0284db610';
const UNKNOWN = '0x1111111111111111111111111111111111111111';
const USDC_BASE = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
// HEY / ETH on Uniswap v4: the stand-in is the trimmed copy of the live page's structure (test/fixtures).
const V4_POOL = '0x1f0da4872bea85b2f95064d1c89671a5e578d114c375597d23962a0579771d16';
const DEX_FIXTURE = readFileSync(join(root, 'test/fixtures/dexscreener-hey-eth.html'), 'utf8');

const html = (head, body = '') => `<!doctype html><html><head><meta charset="utf-8"><title>stand-in</title>${head}</head><body style="background:#0b0e11;color:#eee;min-height:100vh">${body}</body></html>`;

const PAGES = {
  // ...with, in the page's flow (neither fixed nor sticky), a sidebar whose sign-in row sits bottom left, the main column
  // beside it, and the pair panel's buttons bottom right: both corners hold controls, as on the live page.
  [`https://dexscreener.com/robinhood/${V4_POOL}`]: DEX_FIXTURE.replace(
    '</body>',
    '<div style="position:absolute;left:0;top:0;width:209px;height:100vh"><button data-control style="position:absolute;left:8px;bottom:30px;width:190px;height:36px">anon · Sign in</button></div>' +
      '<main style="position:absolute;left:210px;top:0;width:735px;height:100vh"></main>' +
      '<div data-control style="position:absolute;right:0;top:calc(100vh - 140px);width:360px;height:120px;display:grid;gap:6px;padding:8px"><button>Watchlist</button><button>Alerts</button><a class="chakra-link chakra-button" href="#">Trade on Uniswap</a></div></body>',
  ),
  // A "verify you are human" check fixed in the bottom-right corner, as Pons shows one.
  [`https://ponsfamily.com/launchpad/${GLOAM}`]: html('', '<div id="control" style="position:fixed;right:16px;bottom:20px;width:300px;height:65px;background:#fff;border:1px solid #ccc"><iframe title="check" srcdoc="<p>Verify you are human</p>" style="width:100%;height:100%;border:0"></iframe></div>'),
  [`https://robinhoodchain.blockscout.com/address/${UNKNOWN}`]: html('', '<p>an account page</p>'),
  // A cookie banner across the whole bottom, as Blockscout shows one.
  [`https://robinhoodchain.blockscout.com/token/${UNKNOWN}`]: html('', '<div id="control" style="position:fixed;left:0;right:0;bottom:0;height:90px;background:#222">cookies</div>'),
  [`https://base.blockscout.com/token/${USDC_BASE}`]: html(''),
};

const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
});

const asked = [];
context.on('request', (request) => {
  if (request.url().startsWith('https://heyresearch.xyz/')) asked.push({ url: request.url(), headers: request.headers() });
});
for (const url of Object.keys(PAGES)) {
  await context.route(url, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: PAGES[url] }));
}

async function cardText(url, { expectCard = true, redraw = false } = {}) {
  const page = await context.newPage();
  await page.goto(url);
  const card = page.locator('hey-check-card');
  if (!expectCard) {
    await page.waitForTimeout(2500);
    assert.equal(await card.count(), 0, `no card expected on ${url}`);
    await page.close();
    return '';
  }
  await page.waitForFunction(() => {
    const host = document.querySelector('hey-check-card');
    const body = host?.shadowRoot?.querySelector('.body');
    return body && body.getAttribute('aria-busy') === 'false';
  }, undefined, { timeout: 20_000 });
  const text = await page.locator('hey-check-card .card, hey-check-card .pill').first().innerText();
  // The card never sits on the page's own controls.
  const clash = await page.evaluate(() => {
    const controls = [...document.querySelectorAll('#control, [data-control]')];
    const drawn = document.querySelector('hey-check-card')?.shadowRoot?.querySelector('.card, .pill');
    if (controls.length === 0 || !drawn) return null;
    const b = drawn.getBoundingClientRect();
    const overlaps = controls.some((control) => {
      const a = control.getBoundingClientRect();
      return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    });
    return { overlaps, kind: drawn.className, card: [b.left, b.top, b.right, b.bottom].map(Math.round) };
  });
  if (redraw) {
    // A page that redraws its whole document (a hydration retry) can drop the card: it must come back.
    await page.evaluate(() => document.querySelector('hey-check-card')?.remove());
    await page.waitForSelector('hey-check-card .card, hey-check-card .pill', { timeout: 5000 });
    console.log('  came back after the page removed it');
  }
  if (clash) {
    assert.equal(clash.overlaps, false, `the card covers the page's control on ${url}: ${clash.card}`);
    console.log(`  clear of the page's own controls, ${clash.kind} at ${clash.card.join(',')}`);
  }
  await page.close();
  return text;
}

try {
  const dex = await cardText(`https://dexscreener.com/robinhood/${V4_POOL}`);
  console.log(`DEX Screener (HEY / ETH, v4 pool):\n${dex}\n`);
  assert.match(dex, /HEY Research Lab/);
  assert.match(dex, /Open on HEY/);

  const pons = await cardText(`https://ponsfamily.com/launchpad/${GLOAM}`, { redraw: true });
  console.log(`Pons stand-in (Gloam):\n${pons}\n`);
  assert.match(pons, /Gloam/);

  await cardText(`https://robinhoodchain.blockscout.com/address/${UNKNOWN}`, { expectCard: false });
  assert.ok(!asked.some((call) => call.url.includes(UNKNOWN)), 'an account page sent its address to HEY');

  const unknown = await cardText(`https://robinhoodchain.blockscout.com/token/${UNKNOWN}`);
  console.log(`Blockscout (unknown):\n${unknown}\n`);
  assert.match(unknown, /HEY has no page for this token/);

  const base = await cardText(`https://base.blockscout.com/token/${USDC_BASE}`);
  console.log(`Base Blockscout (USDC):\n${base}\n`);
  assert.match(base, /issued by Circle/);

  for (const call of asked) {
    assert.equal(call.headers['x-hey-integration'], 'hey-check-extension/1.0', call.url);
    assert.equal(call.headers['cookie'], undefined, call.url);
    assert.equal(call.headers['referer'], undefined, call.url);
  }
  console.log(`${asked.length} requests to heyresearch.xyz, each with only chain and token: ${asked.map((c) => new URL(c.url).pathname + new URL(c.url).search).join(', ')}`);
  console.log('e2e: ok');
} finally {
  await context.close();
  rmSync(profile, { recursive: true, force: true });
}
