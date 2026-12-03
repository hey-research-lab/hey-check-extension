// Builds the extension for Chrome and Firefox into dist/, and with --package writes release/*.zip and *.xpi.
// No minification: reviewers (and anyone) can read exactly what runs.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';

import { manifest } from '../src/manifest.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const pack = process.argv.includes('--package');

rmSync(join(root, 'dist'), { recursive: true, force: true });

const common = {
  bundle: true,
  format: 'iife',
  minify: false,
  legalComments: 'none',
  charset: 'utf8',
  loader: { '.png': 'dataurl' },
  logLevel: 'warning',
};

for (const browser of ['chrome', 'firefox']) {
  const out = join(root, 'dist', browser);
  mkdirSync(join(out, 'icons'), { recursive: true });
  await build({
    ...common,
    entryPoints: { background: join(root, 'src/background.ts'), content: join(root, 'src/content.ts') },
    outdir: out,
    target: browser === 'chrome' ? ['chrome110'] : ['firefox128'],
  });
  for (const size of [16, 32, 48, 128]) copyFileSync(join(root, `assets/icons/icon-${size}.png`), join(out, `icons/icon-${size}.png`));
  copyFileSync(join(root, 'LICENSE'), join(out, 'LICENSE'));
  writeFileSync(join(out, 'manifest.json'), `${JSON.stringify(manifest(browser, version), null, 2)}\n`);
}
console.log(`built dist/chrome and dist/firefox (v${version})`);

if (pack) {
  const release = join(root, 'release');
  rmSync(release, { recursive: true, force: true });
  mkdirSync(release);
  const targets = [
    ['chrome', `hey-check-chrome-${version}.zip`],
    ['firefox', `hey-check-firefox-${version}.xpi`],
  ];
  for (const [browser, file] of targets) {
    // -X: no extra file attributes; files at the archive's root, as both stores require.
    execFileSync('zip', ['-q', '-r', '-X', join(release, file), '.'], { cwd: join(root, 'dist', browser) });
    if (!existsSync(join(release, file))) throw new Error(`zip did not write ${file}`);
    console.log(`release/${file}`);
  }
}
