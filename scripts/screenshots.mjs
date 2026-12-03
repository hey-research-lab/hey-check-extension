// Draws the card from saved answers on a local test page and screenshots it with headless Chromium: the store
// screenshots (1280x800) in store/screenshots/, and development views (light, dark, narrow, wide) in test/out/.
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { build } from 'esbuild';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'test/out');
const store = join(root, 'store/screenshots');
mkdirSync(out, { recursive: true });
mkdirSync(store, { recursive: true });

await build({
  entryPoints: [join(root, 'test/harness.ts')],
  outfile: join(out, 'harness.js'),
  bundle: true,
  format: 'iife',
  loader: { '.png': 'dataurl' },
  target: ['chrome110'],
  logLevel: 'warning',
});

const page = (query) => `${pathToFileURL(join(root, 'test/pages/harness.html')).href}?${query}`;
const browser = await chromium.launch();

async function shot(file, query, viewport, { colorScheme = 'light', fullPage = false } = {}) {
  const context = await browser.newContext({ viewport, colorScheme, deviceScaleFactor: 1 });
  const tab = await context.newPage();
  await tab.goto(page(query));
  await tab.waitForSelector('body[data-ready="true"]');
  await tab.waitForTimeout(250);
  await tab.screenshot({ path: file, fullPage });
  await context.close();
  console.log(file.replace(`${root}/`, ''));
}

const STORE = { width: 1280, height: 800 };
const caption = (head, sub) => `&caption=${encodeURIComponent(`${head}|${sub}`)}`;
await shot(join(store, '1-verified-builder-light.png'), `state=gloam&theme=light${caption('See who’s building behind any token', 'HEY Check shows HEY Research Lab’s builder record on the token page you already have open.')}`, STORE);
await shot(join(store, '2-verified-builder-dark.png'), `state=wafermap&theme=dark${caption('The latest counted ship, with its evidence', 'Status, the last thing the team shipped, and how many counted ships in 30 days.')}`, STORE, { colorScheme: 'dark' });
await shot(join(store, '3-base-not-scored-light.png'), `state=base-not-scored&theme=light${caption('Robinhood Chain and Base', 'On Base pages it asks HEY about Base. What HEY has not measured says so, never 0.')}`, STORE);
await shot(join(store, '4-no-page-dark.png'), `state=unknown&theme=dark${caption('No page? It says so', 'A statement about HEY’s index, not about the token, with a link to HEY Scan.')}`, STORE, { colorScheme: 'dark' });
await shot(join(store, '5-not-tied-light.png'), `state=not-tied&theme=light${caption('A token is not a project', 'When HEY does not tie a token to a project, the card never lends it the project’s building.')}`, STORE);

for (const theme of ['light', 'dark']) {
  const colorScheme = theme;
  await shot(join(out, `gallery-${theme}.png`), `mode=gallery&theme=${theme}`, { width: 1400, height: 900 }, { colorScheme, fullPage: true });
  await shot(join(out, `narrow-${theme}.png`), `state=gloam&theme=${theme}`, { width: 375, height: 812 }, { colorScheme });
  await shot(join(out, `narrow-unknown-${theme}.png`), `state=namesake&theme=${theme}`, { width: 375, height: 812 }, { colorScheme });
  await shot(join(out, `wide-${theme}.png`), `state=runecurve&theme=${theme}`, { width: 1440, height: 900 }, { colorScheme });
}

await browser.close();
