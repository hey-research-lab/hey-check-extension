/**
 * Draws the card from saved answers on a local page, for screenshots and visual checks. Not shipped in the extension.
 *
 * `harness.html?state=gloam&theme=dark&mode=float` draws one card the way the extension places it;
 * `?mode=gallery&theme=light` draws every state side by side.
 */
import { mergeBuilder, readScan, type CheckResult } from '../src/api.ts';
import { CheckCard } from '../src/card.ts';
import type { ChainId } from '../src/chains.ts';
import { cardView, loadingView } from '../src/view.ts';

import builderCyberia from './fixtures/builder-4663-cyberia.json';
import builderDarkroute from './fixtures/builder-4663-darkroute.json';
import builderGloam from './fixtures/builder-4663-gloam.json';
import builderHey from './fixtures/builder-4663-hey.json';
import builderRunecurve from './fixtures/builder-4663-runecurve.json';
import builderWafermap from './fixtures/builder-4663-wafermap.json';
import scanCyberia from './fixtures/scan-4663-cyberia.json';
import scanDarkroute from './fixtures/scan-4663-darkroute.json';
import scanGloam from './fixtures/scan-4663-gloam.json';
import scanRunecurve from './fixtures/scan-4663-runecurve.json';
import scanUnknown from './fixtures/scan-4663-unknown.json';
import scanVerified from './fixtures/scan-4663-verified.json';
import scanWafermap from './fixtures/scan-4663-wafermap.json';
import scanBaseUsdc from './fixtures/scan-8453-usdc.json';
import builderBaseNotScored from './fixtures/synthetic-builder-8453-not-scored.json';
import scanNamesake from './fixtures/synthetic-scan-4663-namesake.json';
import scanBaseNotScored from './fixtures/synthetic-scan-8453-not-scored.json';

const NOW = new Date('2026-12-02T21:30:00Z');

function result(scan: unknown, builder: unknown, chainId: ChainId): CheckResult {
  const address = String((scan as { contractAddress: string }).contractAddress);
  const { result: read } = readScan(scan, chainId, address);
  return builder && read.kind === 'builder' ? mergeBuilder(read, builder) : read;
}

const HEY_SCAN = { ...scanGloam, contractAddress: '0xb33eb16782776b4d738c0fd643577cb0284db610', project: { slug: 'hey-research-lab', name: 'HEY Research Lab', symbol: 'HEY' } };

const STATES: Record<string, () => CheckResult | 'loading'> = {
  gloam: () => result(scanGloam, builderGloam, 4663),
  wafermap: () => result(scanWafermap, builderWafermap, 4663),
  cyberia: () => result(scanCyberia, builderCyberia, 4663),
  hey: () => result(HEY_SCAN, builderHey, 4663),
  runecurve: () => result(scanRunecurve, builderRunecurve, 4663),
  'not-tied': () => result(scanVerified, null, 4663),
  'not-tied-site': () => result(scanDarkroute, builderDarkroute, 4663),
  unknown: () => result(scanUnknown, null, 4663),
  namesake: () => result(scanNamesake, null, 4663),
  'base-not-scored': () => result(scanBaseNotScored, builderBaseNotScored, 8453),
  'base-issuer': () => result(scanBaseUsdc, null, 8453),
  busy: () => ({ kind: 'error', reason: 'busy' }),
  loading: () => 'loading',
};

const params = new URLSearchParams(location.search);
const theme = params.get('theme') === 'dark' ? 'dark' : 'light';
document.documentElement.dataset['theme'] = theme;

function draw(name: string, inline: boolean): HTMLElement | null {
  const make = STATES[name];
  if (!make) return null;
  const value = make();
  const view = value === 'loading' ? loadingView() : cardView(value, NOW);
  if (!view) return null;
  const card = new CheckCard({ onRetry: () => undefined, onClose: () => undefined }, { inline, theme });
  card.render(view);
  if (params.get('min') === '1') card.setMinimised(true);
  return card.host;
}

if (params.get('mode') === 'gallery') {
  const grid = document.getElementById('gallery')!;
  for (const name of Object.keys(STATES)) {
    const cell = document.createElement('figure');
    const caption = document.createElement('figcaption');
    caption.textContent = name;
    const host = draw(name, true);
    if (host) cell.append(caption, host);
    grid.append(cell);
  }
} else {
  const host = draw(params.get('state') ?? 'gloam', false);
  if (host) document.documentElement.append(host);
}
document.body.dataset['ready'] = 'true';
